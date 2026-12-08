import { useCallback,useEffect,useState } from 'react';
import { Globe } from 'lucide-react';
import { learningPathService,type SharedManagerPath } from '../../services/learningPaths';

export function SharedLearningPathsForManagers({organizationCode,active,query,onCount}: {organizationCode:'KA'|'KC'; active:boolean; query:string; onCount:(count:number|null) => void}) {
  const [paths,setPaths] = useState<SharedManagerPath[]>([]);
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState('');
  const load = useCallback(async () => {
    setLoading(true);setError('');
    try {const result=await learningPathService.sharedForManager();setPaths(result);onCount(result.length);}
    catch (reason) {onCount(null);setError(reason instanceof Error ? reason.message : 'Unable to load shared learning paths.');}
    finally {setLoading(false);}
  },[organizationCode,onCount]);
  useEffect(() => {void load();},[load]);
  const visiblePaths = paths.filter(path => `${path.name} ${path.description}`.toLowerCase().includes(query.trim().toLowerCase()));
  return <section className="lp-stack" aria-labelledby="shared-manager-paths-title" style={active ? undefined : {display:'none'}}>
    <div><h2 id="shared-manager-paths-title">Shared with your organisation</h2><p className="lp-muted">Published learning paths from the other organisation. The owner manages edits and assignments.</p></div>
    {loading && <p role="status">Loading shared learning paths…</p>}
    {error && <div className="lp-alert" role="alert">Unable to load shared learning paths: {error} <button type="button" className="lp-button" onClick={() => void load()}>Retry</button></div>}
    {!loading && !error && !visiblePaths.length && <p className="lp-muted">{paths.length ? 'No shared learning paths match your search.' : 'No learning paths have been shared by the other organisation yet.'}</p>}
    <div className="lp-card-grid">{visiblePaths.map(path => <article className="lp-panel lp-stack lpa-path-card" key={path.version_id}>
      <div className="lp-toolbar"><span className="lpa-path-icon"><Globe size={22}/></span><span className="lp-badge published">Shared · Read only</span></div>
      <div className="lpa-card-copy"><small className="lpa-version">VERSION {path.version_number} · {path.organization_code === 'KC' ? 'KC Training' : 'Koruna Academy'}</small><h3>{path.name}</h3><p className="lp-muted">{path.description || 'A guided sequence of courses to build practical skills.'}</p></div>
      <small className="lp-muted">Learner access depends on the path’s department and course visibility.</small>
    </article>)}</div>
  </section>;
}
