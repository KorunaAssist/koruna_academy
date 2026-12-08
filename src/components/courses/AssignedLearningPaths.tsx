import type { UserSessionData } from '../../services/auth';
import { useCallback, useEffect, useState } from 'react';
import type { UserProgress } from '../../services/db';
import { learningPathService, type PathEnrolment, type PathVersion, type PathCourse } from '../../services/learningPaths';
import { coursePercent } from '../../services/learningPathRules';
import './learningPaths.css';

export function AssignedLearningPaths({ userSession, userProgress, onOpen }: { userSession: UserSessionData; userProgress: UserProgress[]; onOpen: () => void }) {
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
  return <section className="lp-stack" aria-label="Assigned learning paths" style={{ marginBottom: '1.5rem' }}>
    <div className="lp-toolbar"><h2>Assigned learning paths</h2><button className="lp-button" onClick={onOpen}>View learning paths</button></div>
    {loading && <p role="status">Loading assigned learning paths...</p>}
    {error && <div className="lp-alert" role="alert">{error}<button className="lp-button" onClick={() => { setLoading(true);void reload().catch(reason => setError(reason instanceof Error ? reason.message : 'Unable to load assigned learning paths.')).finally(() => setLoading(false)); }}>Retry</button></div>}
    {!loading && !error && !assignments.length && <p className="lp-muted">Learning paths assigned by your admin will appear here.</p>}
    <div className="lp-card-grid">{assignments.map(enrolment => {
      const version = data.versions.find(v => v.id === enrolment.version_id);
      const required = data.courses.filter(course => course.version_id===enrolment.version_id && course.required);
      const percentages = required.map(course => coursePercent(course.course_id,userProgress));
      const progress = percentages.length ? (percentages.every(percent => percent>=100) ? 100 : Math.min(99,Math.floor(percentages.reduce((sum,percent) => sum+percent,0)/percentages.length))) : 0;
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
