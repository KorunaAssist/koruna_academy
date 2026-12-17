import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Newspaper } from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';
import './aiNews.css';

type Article = { id: number; title: string; description: string; source: string; url: string; published_at: string; fetched_at: string };
function useAiNews() {
  const [articles, setArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    setLoading(true);
    try {
      if (!isSupabaseConfigured()) throw new Error('News is unavailable right now.');
      const { data, error: reason } = await supabase.from('ai_news_articles').select('id,title,description,source,url,published_at,fetched_at').order('published_at', { ascending: false }).limit(100);
      if (reason) throw reason;
      setArticles((data || []) as Article[]); setError('');
    } catch { setError('Unable to load AI news. Please try again.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  return { articles, loading, error, reload: load };
}
const date = (value: string) => new Date(value).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
function NewsItem({ article }: { article: Article }) {
  // The source feed is validated server-side; also reject unexpected URLs here.
  let safeUrl = '';
  try { const parsed = new URL(article.url); if (parsed.protocol === 'https:' && !parsed.username && !parsed.password && parsed.hostname.includes('.') && !/\.(localhost|local|internal)$/i.test(parsed.hostname) && !/^\d+\.\d+\.\d+\.\d+$/.test(parsed.hostname)) safeUrl = parsed.href; } catch { /* Ignore invalid URLs. */ }
  if (!safeUrl) return null;
  return <a className="kc-news-item" href={safeUrl} target="_blank" rel="noopener noreferrer"><span className="kc-news-icon"><Newspaper size={18}/></span><span className="kc-news-copy"><strong>{article.title}</strong><small>{article.source} · {date(article.published_at)}</small>{article.description && <span>{article.description}</span>}</span><ArrowRight size={16}/></a>;
}
export function AiNewsPreview({ onViewAll }: { onViewAll: () => void }) {
  const { articles, loading, error, reload } = useAiNews();
  return <section className="kc-dash-card kc-news" aria-labelledby="kc-news-title"><div className="kc-section-heading"><h2 id="kc-news-title"><Newspaper size={19}/> Latest AI News</h2></div>
    {loading && <p className="kc-muted" role="status">Loading AI news...</p>}
    {error && <p className="kc-muted" role="alert">{error} <button type="button" className="kc-text-action" onClick={() => void reload()}>Retry</button></p>}
    {!loading && !error && !articles.length && <p className="kc-muted">No AI news updates are available yet.</p>}
    {articles.slice(0, 4).map(article => <NewsItem key={article.id} article={article}/>)}
    {articles.length > 0 && <button type="button" className="kc-text-action kc-news-all" onClick={onViewAll}>View all updates <ArrowRight size={15}/></button>}
  </section>;
}
export function AiNewsPage({ searchQuery, onBack }: { searchQuery: string; onBack: () => void }) {
  const { articles, loading, error, reload } = useAiNews();
  const [source, setSource] = useState('all');
  const visible = articles.filter(article => (source === 'all' || article.source === source) && `${article.title} ${article.description} ${article.source}`.toLowerCase().includes(searchQuery.trim().toLowerCase()));
  const lastUpdated = articles.reduce((latest, article) => article.fetched_at > latest ? article.fetched_at : latest, '');
  const sourceNames = [...new Set(articles.map(article => article.source))].sort((a,b) => a.localeCompare(b));
  return <div className="kc-training-dashboard"><div className="kc-dashboard-greeting"><h1>AI News</h1><span>Updates from AI tool providers.</span></div><div className="kc-news-toolbar"><button type="button" className="kc-text-action" onClick={onBack}><ArrowLeft size={16}/> Back to Home</button><label>Source <select value={source} onChange={event => setSource(event.target.value)}><option value="all">All sources</option>{sourceNames.map(name => <option key={name} value={name}>{name}</option>)}</select></label></div><section className="kc-dash-card"><div className="kc-section-heading"><h2>Latest updates</h2>{lastUpdated && <small className="kc-muted">Last refreshed {date(lastUpdated)}</small>}</div>{loading && <p className="kc-muted" role="status">Loading AI news...</p>}{error && <p className="kc-muted" role="alert">{error} <button type="button" className="kc-text-action" onClick={() => void reload()}>Retry</button></p>}{!loading && !error && !visible.length && <p className="kc-muted">{searchQuery || source !== 'all' ? 'No updates match your filters.' : 'No AI news updates are available yet.'}</p>}{visible.map(article => <NewsItem key={article.id} article={article}/>)}</section></div>;
}
