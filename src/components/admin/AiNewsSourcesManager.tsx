import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';

type Source = { id: string; name: string; feed_url: string; enabled: boolean; last_checked_at: string | null; last_success_at: string | null; last_error: string | null };
export function AiNewsSourcesManager() {
  const [sources,setSources] = useState<Source[]>([]);
  const [name,setName] = useState('');
  const [url,setUrl] = useState('');
  const [loading,setLoading] = useState(true);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [notice,setNotice] = useState('');
  const load = useCallback(async () => {
    const {data,error: reason} = await supabase.from('ai_news_sources').select('id,name,feed_url,enabled,last_checked_at,last_success_at,last_error').order('name');
    if (reason) throw reason;
    setSources((data || []) as Source[]);
  }, []);
  useEffect(() => { void load().catch(() => setError('Unable to load news sources. Check that the database migration has been applied.')).finally(() => setLoading(false)); }, [load]);
  const add = async (event: React.FormEvent) => {
    event.preventDefault(); setError(''); setNotice('');
    try {
      if (sources.filter(item => item.enabled).length >= 50) throw new Error('At most 50 sources can be enabled. Disable one before adding another.');
      const feed = new URL(url.trim());
      if (feed.protocol !== 'https:' || feed.username || feed.password || (feed.port && feed.port !== '443') || !feed.hostname.includes('.')) throw new Error('Enter a public HTTPS RSS feed URL.');
      setBusy(true);
      const {error: reason} = await supabase.from('ai_news_sources').insert({ name:name.trim(), feed_url:feed.href, enabled:true });
      if (reason) throw reason;
      setName(''); setUrl(''); await load(); setNotice('Source added. It will be checked during the next scheduled refresh.');
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to add the source. Check whether the name or URL is already in use.'); }
    finally { setBusy(false); }
  };
  const toggle = async (item: Source) => {
    setBusy(true); setError(''); setNotice('');
    try { if (!item.enabled && sources.filter(source => source.enabled).length >= 50) throw new Error('At most 50 sources can be enabled.'); const {error: reason} = await supabase.from('ai_news_sources').update({ enabled:!item.enabled }).eq('id',item.id); if (reason) throw reason; await load(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to update the source. Please try again.'); }
    finally { setBusy(false); }
  };
  return <div className="lp-workspace lp-stack"><section className="lp-panel lp-stack"><h2>Add RSS source</h2><p className="lp-muted">Add a verified public HTTPS RSS or Atom feed. Sources are checked during the scheduled refresh; a regular website address may not be a feed.</p><form className="lp-stack" onSubmit={add}><label className="lp-field">Source name<input required maxLength={80} value={name} onChange={e => setName(e.target.value)} placeholder="For example, Notion"/></label><label className="lp-field">RSS feed URL<input type="url" required value={url} onChange={e => setUrl(e.target.value)} placeholder="https://example.com/feed.xml"/></label><div><button type="submit" className="lp-button primary" disabled={busy}>Add source</button></div></form></section>
    {error && <p className="lp-alert" role="alert">{error}</p>}{notice && <p className="lp-notice" role="status">{notice}</p>}
    <section className="lp-panel lp-stack"><h2>Configured sources</h2>{loading && <p role="status">Loading sources...</p>}{!loading && !sources.length && <p>No news sources configured.</p>}{sources.map(item => <article key={item.id} style={{borderTop:'1px solid var(--koruna-border-color)',paddingTop:'1rem'}}><div className="lp-toolbar"><div><strong>{item.name}</strong><p className="lp-muted" style={{overflowWrap:'anywhere'}}>{item.feed_url}</p><small>{!item.enabled ? 'Disabled' : item.last_error ? `Last check failed: ${item.last_error}` : item.last_success_at ? `Last updated: ${new Date(item.last_success_at).toLocaleString()}` : 'Waiting for first check'}</small></div><button type="button" className="lp-button" disabled={busy} onClick={() => void toggle(item)}>{item.enabled ? 'Disable' : 'Enable'}</button></div></article>)}</section>
  </div>;
}
