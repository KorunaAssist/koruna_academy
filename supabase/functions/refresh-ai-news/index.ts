import { withSupabase } from 'npm:@supabase/server@1';
import { XMLParser } from 'npm:fast-xml-parser@4.5.3';
import { resolve4 } from 'node:dns/promises';
import { isIP } from 'node:net';
import { Buffer } from 'node:buffer';

type Source = { id: string; name: string; feed_url: string };
function isPublicIPv4(address: string) {
  if (isIP(address) !== 4) return false;
  const [a,b,c] = address.split('.').map(Number);
  return !(a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && (b === 0 || b === 168)) ||
    (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) || (a === 203 && b === 0 && c === 113));
}
async function readPublicFeed(feedUrl: string): Promise<string> {
  const url = new URL(feedUrl);
  if (url.protocol !== 'https:' || url.username || url.password || (url.port && url.port !== '443') || isIP(url.hostname) || !url.hostname.includes('.') || /\.(localhost|local|internal)$/i.test(url.hostname)) throw new Error('Feed must use a public HTTPS hostname.');
  const addresses = await resolve4(url.hostname);
  if (!addresses.length || addresses.some(address => !isPublicIPv4(address))) throw new Error('Feed hostname does not resolve to a public address.');
  // Connect to the checked IP, then verify TLS against the original hostname.
  let conn: Deno.TcpConn | Deno.TlsConn | undefined;
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; try { conn?.close(); } catch { /* Already closed. */ } }, 15000);
  try {
    conn = await Deno.connect({ hostname: addresses[0], port: 443 });
    if (timedOut) throw new Error('Feed timed out.');
    conn = await Deno.startTls(conn, { hostname: url.hostname });
    if (timedOut) throw new Error('Feed timed out.');
    const request = new TextEncoder().encode(`GET ${url.pathname}${url.search} HTTP/1.1\r\nHost: ${url.hostname}\r\nAccept: application/rss+xml, application/atom+xml, application/xml, text/xml\r\nAccept-Encoding: identity\r\nConnection: close\r\n\r\n`);
    for (let offset = 0; offset < request.length;) offset += await conn.write(request.subarray(offset));
    const chunks: Uint8Array[] = []; let size = 0; let uncleanClose = false; const buffer = new Uint8Array(16384);
    while (true) {
      let count: number | null;
      try { count = await conn.read(buffer); }
      catch (reason) {
        if (reason instanceof Error && reason.message.includes('peer closed connection without sending TLS close_notify')) { uncleanClose = true; break; }
        throw reason;
      }
      if (count === null) break;
      size += count;
      if (size > 3_100_000) throw new Error('Feed is too large.');
      chunks.push(buffer.slice(0, count));
    }
    const response = Buffer.concat(chunks);
    const headerEnd = response.indexOf('\r\n\r\n');
    if (headerEnd < 0 || headerEnd > 65536) throw new Error('Invalid feed response.');
    const headers = response.subarray(0, headerEnd).toString('latin1');
    const status = Number(headers.match(/^HTTP\/\d(?:\.\d)?\s+(\d{3})/)?.[1]);
    if (status !== 200) throw new Error(`Feed returned HTTP ${status || 'invalid'}; redirects are not followed.`);
    if (/\r\ncontent-encoding:\s*(?!identity\s*(?:\r\n|$))/i.test(headers)) throw new Error('Compressed feeds are not supported.');
    let body = response.subarray(headerEnd + 4);
    const chunked = /\r\ntransfer-encoding:[^\r\n]*\bchunked\b/i.test(headers);
    if (chunked) {
      const decoded: Buffer[] = []; let cursor = 0; let total = 0;
      while (true) {
        const end = body.indexOf('\r\n', cursor);
        if (end < 0 || end - cursor > 100) throw new Error('Invalid chunked feed response.');
        const lengthText = body.subarray(cursor, end).toString('ascii').split(';')[0].trim();
        if (!/^[0-9a-f]+$/i.test(lengthText)) throw new Error('Invalid chunked feed response.');
        const length = parseInt(lengthText, 16); cursor = end + 2;
        if (!length) { if (body.indexOf('\r\n', cursor) < 0) throw new Error('Incomplete chunked feed response.'); break; }
        if (length > 3_000_000 - total || cursor + length + 2 > body.length || body.subarray(cursor + length, cursor + length + 2).toString('ascii') !== '\r\n') throw new Error('Invalid or oversized feed response.');
        decoded.push(body.subarray(cursor, cursor + length)); total += length; cursor += length + 2;
      }
      body = Buffer.concat(decoded);
    }
    if (!chunked) {
      const declared = headers.match(/\r\ncontent-length:\s*(\d+)\s*(?:\r\n|$)/i);
      if (declared && Number(declared[1]) !== body.length) throw new Error('Incomplete feed response.');
      if (uncleanClose && !declared) throw new Error('Feed connection closed before its response could be verified.');
    }
    if (body.length > 3_000_000) throw new Error('Feed is too large.');
    return body.toString('utf8');
  } catch (reason) {
    if (timedOut) throw new Error('Feed timed out.');
    throw reason;
  } finally { clearTimeout(timer); try { conn?.close(); } catch { /* Already closed. */ } }
}
const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@_', textNodeName: '#text' });
const text = (value: unknown): string => {
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  if (value && typeof value === 'object' && '#text' in value) return text((value as Record<string, unknown>)['#text']);
  return '';
};
const clean = (value: unknown) => text(value).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

async function fetchSource(source: Source) {
  const xml = await readPublicFeed(source.feed_url);
  const data = parser.parse(xml);
  const raw = data?.rss?.channel?.item ?? data?.feed?.entry;
  if (!raw) throw new Error(`${source.name} feed contains no articles`);
  const items = Array.isArray(raw) ? raw : [raw];
  const now = new Date().toISOString();
  return items.slice(0, 50).flatMap((item: Record<string, unknown>) => {
    const link = Array.isArray(item.link) ? item.link.find((entry: Record<string, unknown>) => !entry['@_rel'] || entry['@_rel'] === 'alternate') : item.link;
    const rawUrl = typeof link === 'object' && link ? text((link as Record<string, unknown>)['@_href']) : text(link);
    let url: URL;
    try { url = new URL(rawUrl); } catch { return []; }
    if (url.protocol !== 'https:' || url.username || url.password || isIP(url.hostname) || !url.hostname.includes('.') || /\.(localhost|local|internal)$/i.test(url.hostname)) return [];
    const title = clean(item.title).slice(0, 300);
    const date = new Date(text(item.pubDate || item.published || item.updated));
    if (!title || Number.isNaN(date.valueOf())) return [];
    return [{ source: source.name, title, description: clean(item.description || item.summary).slice(0, 400), url: url.href, published_at: date.toISOString(), fetched_at: now }];
  });
}

export default {
  fetch: withSupabase({ auth: 'secret' }, async (request, { supabaseAdmin }) => {
    if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });
    const { data, error: sourceError } = await supabaseAdmin.from('ai_news_sources').select('id,name,feed_url').eq('enabled', true).order('created_at').limit(51);
    if (sourceError) { console.error('AI news source list failed', sourceError.message); return Response.json({ error: 'Unable to load sources' }, { status: 500 }); }
    const sources = (data || []) as Source[];
    if (sources.length > 50) return Response.json({ error: 'At most 50 sources may be enabled.' }, { status: 400 });
    const failures: string[] = [];
    let saved = 0;
    let succeeded = 0;
    const refreshSource = async (source: Source) => {
      const checked = new Date().toISOString();
      try {
        const articles = await fetchSource(source);
        if (!articles.length) throw new Error('No valid articles found in the feed.');
        const unique = [...new Map(articles.map(article => [article.url, article])).values()];
        const { error } = await supabaseAdmin.from('ai_news_articles').upsert(unique, { onConflict: 'url' });
        if (error) throw new Error('Unable to save articles.');
        await supabaseAdmin.from('ai_news_sources').update({ last_checked_at: checked, last_success_at: checked, last_error: null }).eq('id', source.id);
        saved += unique.length;
        succeeded++;
      } catch (reason) {
        const message = reason instanceof Error ? reason.message.slice(0, 200) : 'Unable to read feed.';
        console.error('AI news source failed', source.name, message); failures.push(source.name);
        await supabaseAdmin.from('ai_news_sources').update({ last_checked_at: checked, last_error: message }).eq('id', source.id);
      }
    };
    for (let index = 0; index < sources.length; index += 5) {
      await Promise.all(sources.slice(index, index + 5).map(refreshSource));
    }
    let removed = 0;
    if (succeeded > 0) {
      const { data: count, error } = await supabaseAdmin.rpc('prune_ai_news_articles');
      if (error) { console.error('AI news cleanup failed', error.message); return Response.json({ saved, failedSources: failures, cleanupFailed: true }, { status: 500 }); }
      removed = count ?? 0;
    }
    return Response.json({ saved, removed, failedSources: failures }, { status: succeeded || !sources.length ? 200 : 503 });
  }),
};
