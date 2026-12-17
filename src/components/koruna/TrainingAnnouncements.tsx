import { useEffect, useRef, useState } from 'react';
import { Bell, X } from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';

type Announcement = { id: string; kind: 'manual' | 'course' | 'learning_path'; title: string; description: string; published_at: string; course_id?: string; version_id?: string };
export function TrainingAnnouncements({ onCourse, onPath }: { onCourse: (title: string) => void; onPath: (versionId: string) => void }) {
  const [items,setItems] = useState<Announcement[]>([]);
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState('');
  const [open,setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (open) dialog.current?.showModal(); else dialog.current?.close(); },[open]);
  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!isSupabaseConfigured()) { if (active) setLoading(false); return; }
      const [events,posts] = await Promise.all([
        supabase.rpc('get_training_announcements'),
        supabase.from('posts').select('id,content,created_at').eq('category','Announcements').order('created_at',{ascending:false}).limit(20),
      ]);
      if (!active) return;
      const automatic: Announcement[] = (events.data || []).map((item: Announcement) => ({...item,description:(item.description || '').split('\n\n[')[0]}));
      const manual: Announcement[] = (posts.data || []).map((item: {id: string; content: string; created_at: string}) => ({id:`post-${item.id}`,kind:'manual',title:'Announcement',description:item.content,published_at:item.created_at}));
      setItems([...automatic,...manual].sort((a,b) => b.published_at.localeCompare(a.published_at)));
      if (events.error || posts.error) setError('Some announcements could not be loaded.'); else setError('');
      setLoading(false);
    };
    void load().catch(() => { if (active) { setError('Unable to load announcements.'); setLoading(false); } });
    return () => { active = false; };
  }, []);
  const title = (item: Announcement) => item.kind === 'course' ? `New course: ${item.title}` : item.kind === 'learning_path' ? `New Learning Path: ${item.title}` : item.title;
  const action = (item: Announcement) => {
    setOpen(false);
    if (item.kind === 'course') onCourse(item.title);
    if (item.kind === 'learning_path' && item.version_id) onPath(item.version_id);
  };
  const latest = items[0];
  return <section className="kc-dash-card kc-announcement" aria-labelledby="kc-announcement-title"><div className="kc-section-heading"><h2 id="kc-announcement-title"><Bell size={19}/> Announcement</h2></div>
    {loading && <p className="kc-muted" role="status">Loading announcements...</p>}
    {error && <p className="kc-muted" role="status">{error}</p>}
    {!loading && !latest && !error && <p className="kc-muted">No announcements available.</p>}
    {latest && <><strong>{title(latest)}</strong><p>{latest.description || (latest.kind === 'course' ? 'A new course is available to you.' : 'A new learning path is available to you.')}</p><div className="kc-announcement-actions"><button type="button" className="kc-text-action" onClick={() => latest.kind === 'manual' ? setOpen(true) : action(latest)}>{latest.kind === 'course' ? 'View course' : latest.kind === 'learning_path' ? 'View learning path' : 'Read more'}</button><button type="button" className="kc-text-action" onClick={() => setOpen(true)}>View all</button></div></>}
    <dialog ref={dialog} className="kc-announcement-dialog" aria-labelledby="kc-announcements-dialog-title" onCancel={() => setOpen(false)} onClose={() => setOpen(false)}><div className="kc-announcement-dialog-head"><h2 id="kc-announcements-dialog-title">Announcements</h2><button type="button" aria-label="Close announcements" onClick={() => setOpen(false)}><X size={20}/></button></div><div className="kc-announcement-dialog-list">{items.map(item => <article key={item.id}><strong>{title(item)}</strong><small>{new Date(item.published_at).toLocaleDateString()}</small><p>{item.description}</p>{item.kind !== 'manual' && <button type="button" className="kc-text-action" onClick={() => action(item)}>{item.kind === 'course' ? 'View course' : 'View learning path'}</button>}</article>)}</div></dialog>
  </section>;
}
