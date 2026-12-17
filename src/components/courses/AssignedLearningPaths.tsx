import type { UserSessionData } from '../../services/auth';
import { useCallback, useEffect, useState } from 'react';
import type { UserProgress } from '../../services/db';
import { learningPathService, type PathEnrolment, type PathVersion, type PathCourse } from '../../services/learningPaths';
import { learningPathPercent } from '../../services/learningPathRules';
import { Route } from 'lucide-react';
import './learningPaths.css';

export function AssignedLearningPaths({ userSession, userProgress, onOpen, layout = 'cards' }: { userSession: UserSessionData; userProgress: UserProgress[]; onOpen: () => void; layout?: 'cards' | 'rows' }) {
  const [data,setData] = useState<{enrolments:PathEnrolment[];versions:PathVersion[];courses:PathCourse[]}>({enrolments:[],versions:[],courses:[]});
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState('');
  const reload = useCallback(async () => {
    if (!userSession.id) throw new Error('Unable to identify your account. Please sign in again.');
    const result = await learningPathService.loadAssignedForUser(userSession.id);
    setData(result);setError('');
  },[userSession.id]);
  useEffect(() => {
    let active=true;
    setLoading(true);setData({enrolments:[],versions:[],courses:[]});setError('');
    if (!userSession.id) {setError('Unable to identify your account. Please sign in again.');setLoading(false);return;}
    const refresh = async () => {
      try {const result = await learningPathService.loadAssignedForUser(userSession.id!);if(active) {setData(result);setError('');}}
      catch (reason) {if(active) setError(reason instanceof Error ? reason.message : 'Unable to load assigned learning paths.');}
      finally {if(active) setLoading(false);}
    };
    void refresh();
    const onFocus = () => {if(document.visibilityState !== 'hidden') void refresh();};
    window.addEventListener('focus',onFocus);
    return () => {active=false;window.removeEventListener('focus',onFocus);};
  },[userSession.id]);
  const assignments = data.enrolments;
  if (layout === 'rows') return <section className="kc-dash-card" aria-label="Assigned learning paths">
    <div className="kc-section-heading"><h2><Route size={19}/> Assigned learning paths</h2><button type="button" className="kc-text-action" onClick={onOpen}>View all learning paths</button></div>
    {loading && <p role="status">Loading assigned learning paths...</p>}
    {error && <div className="lp-alert" role="alert">{error}<button type="button" className="lp-button" onClick={() => {setLoading(true);void reload().catch(reason => setError(reason instanceof Error ? reason.message : 'Unable to load assigned learning paths.')).finally(() => setLoading(false));}}>Retry</button></div>}
    {!loading && !error && !assignments.length && <p className="kc-muted">Learning paths assigned by your admin will appear here.</p>}
    <div className="kc-course-list">{assignments.map(enrolment => {const version=data.versions.find(v => v.id===enrolment.version_id);const percent=learningPathPercent(enrolment.version_id,data.courses,userProgress);return <article className="kc-course-row" key={enrolment.id}><div className="kc-course-title"><strong>{version?.name || 'Assigned learning path'}</strong><span className="kc-course-status">{percent>=100 ? 'Completed' : percent>0 ? 'In progress' : 'Not started'}{enrolment.due_at ? ` · Due ${new Date(enrolment.due_at).toLocaleDateString()}` : ''}</span></div><div className="kc-course-progress"><progress max={100} value={percent} aria-label={`${version?.name || 'Learning path'} progress`}/><span>{percent}%</span></div><button type="button" className="btn-koruna-outline" onClick={onOpen}>{percent>=100 ? 'View' : percent>0 ? 'Continue' : 'Start'}</button></article>;})}</div>
  </section>;
  return <section className="lp-stack" aria-label="Assigned learning paths" style={{ marginBottom: '1.5rem' }}>
    <div className="lp-toolbar"><h2>Assigned learning paths</h2><button className="lp-button" onClick={onOpen}>View learning paths</button></div>
    {loading && <p role="status">Loading assigned learning paths...</p>}
    {error && <div className="lp-alert" role="alert">{error}<button className="lp-button" onClick={() => { setLoading(true);void reload().catch(reason => setError(reason instanceof Error ? reason.message : 'Unable to load assigned learning paths.')).finally(() => setLoading(false)); }}>Retry</button></div>}
    {!loading && !error && !assignments.length && <p className="lp-muted">Learning paths assigned by your admin will appear here.</p>}
    <div className="lp-card-grid">{assignments.map(enrolment => {
      const version = data.versions.find(v => v.id === enrolment.version_id);
      const progress = learningPathPercent(enrolment.version_id,data.courses,userProgress);
      return <button className="lp-roadmap-card" key={enrolment.id} onClick={onOpen}>
        <span className="lp-badge">Assigned</span>
        <h3>{version?.name || 'Assigned learning path'}</h3>
        {version?.description && <p>{version.description}</p>}
        {enrolment.due_at && <small>Due {new Date(enrolment.due_at).toLocaleDateString()}</small>}
        <progress aria-label={`${version?.name || 'Learning path'} progress`} max={100} value={progress}/>
        <strong>{progress}% complete</strong><span className="lp-card-link">View learning path</span>
      </button>;
    })}</div>
  </section>;
}
