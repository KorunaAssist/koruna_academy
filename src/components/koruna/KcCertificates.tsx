import { useState } from 'react';
import { Award, BookOpen, CalendarDays, CheckCircle2, Clock, Download, MoreHorizontal, Route } from 'lucide-react';
import type { Course, UserProgress } from '../../services/db';
import type { UserSessionData } from '../../services/auth';
import { learningPathPercent } from '../../services/learningPathRules';
import { useLearningPaths } from '../courses/useLearningPaths';
import { CertificateDocument } from '../courses/CertificateDocument';
import './kcTrainingDashboard.css';
import './kcMyLearning.css';
import './kcCertificates.css';

interface Props {
  userSession: UserSessionData;
  courses: Course[];
  progress: UserProgress[];
  searchQuery: string;
  onView: (course: Course) => void;
  onStudy: (course: Course, applicationId?: number) => void;
  onBrowse: () => void;
  onPaths: () => void;
}

export function KcCertificates({ userSession, courses, progress, searchQuery, onView, onStudy, onBrowse, onPaths }: Props) {
  const [tab, setTab] = useState<'certificates' | 'completed'>('certificates');
  const [category, setCategory] = useState('all');
  const [sort, setSort] = useState('az');
  const { data, loading, error, reload } = useLearningPaths(userSession.id, undefined, true);
  const personalProgress = progress.filter(item => item.userEmail.trim().toLowerCase() === userSession.email.trim().toLowerCase());
  const courseRows = courses.map(course => {
    const records = personalProgress.filter(item => item.courseId === course.id).sort((a, b) => b.progressPercent - a.progressPercent || (b.completedAt || '').localeCompare(a.completedAt || ''));
    return { course, record: records[0], percent: records[0]?.progressPercent || 0 };
  });
  const completed = courseRows.filter(row => row.percent >= 100);
  const earned = completed.filter(row => row.course.requiresCertification !== false);
  const inProgress = courseRows.filter(row => row.percent > 0 && row.percent < 100).length;
  const completedPaths = data.enrolments.filter(item => item.user_id === userSession.id && learningPathPercent(item.version_id, data.courses, personalProgress) >= 100)
    .map(item => data.versions.find(version => version.id === item.version_id)).filter((version): version is NonNullable<typeof version> => Boolean(version));
  const categories = [...new Set((tab === 'certificates' ? earned : completed).map(row => row.course.category).filter(Boolean))];
  const search = searchQuery.trim().toLowerCase();
  const visible = (tab === 'certificates' ? earned : completed).filter(({ course }) => (category === 'all' || course.category === category) && `${course.title} ${course.category}`.toLowerCase().includes(search))
    .sort((a, b) => sort === 'az' ? a.course.title.localeCompare(b.course.title) : b.course.title.localeCompare(a.course.title));
  const visiblePaths = tab === 'completed' && category === 'all' ? completedPaths.filter(path => `${path.name} ${path.description}`.toLowerCase().includes(search)).sort((a, b) => sort === 'az' ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name)) : [];
  const changeTab = (next: 'certificates' | 'completed') => { setTab(next); setCategory('all'); };
  return <div className="kc-training-dashboard kc-certificates">
    <div className="kc-mobile-greeting kc-dashboard-greeting"><h1>Certificates</h1><span>Your learning achievements and completed training certificates.</span></div>
    <section className="kc-dash-card kc-achievement-summary" aria-label="Your achievements">
      <div className="kc-achievement-intro"><span className="kc-achievement-icon"><Award size={28}/></span><div><h2>Your Achievements</h2><p>Track your completed courses and download your certificates.</p></div></div>
      <div className="kc-achievement-stats">{[[Award, earned.length, 'Certificates Earned'], [Clock, inProgress, 'In Progress'], [CheckCircle2, completed.length, 'Total Completed']].map(([Icon, count, label]) => { const StatIcon = Icon as typeof Award; return <div key={label as string}><StatIcon size={20}/><strong>{count as number}</strong><span>{label as string}</span></div>; })}</div>
    </section>
    <div className="kc-learning-tabs" role="tablist" aria-label="Certificate sections"><button type="button" role="tab" aria-selected={tab === 'certificates'} className={tab === 'certificates' ? 'active' : ''} onClick={() => changeTab('certificates')}>My Certificates ({earned.length})</button><button type="button" role="tab" aria-selected={tab === 'completed'} className={tab === 'completed' ? 'active' : ''} onClick={() => changeTab('completed')}>All Completed Learning ({completed.length})</button></div>
    <div role="tabpanel"><div className="kc-cert-toolbar"><label>Category <select value={category} onChange={event => setCategory(event.target.value)}><option value="all">All categories</option>{categories.map(item => <option key={item} value={item}>{item}</option>)}</select></label><label>Sort by <select value={sort} onChange={event => setSort(event.target.value)}><option value="az">Title: A–Z</option><option value="za">Title: Z–A</option></select></label></div>
      {tab === 'completed' && loading && <p className="kc-muted" role="status">Loading completed learning paths...</p>}
      {tab === 'completed' && error && <p className="kc-muted" role="alert">Unable to load completed learning paths. <button type="button" className="kc-text-action" onClick={() => { void reload().catch(() => {}); }}>Retry</button></p>}
      <div className="kc-cert-list">{visible.map(({ course, record }) => <article className="kc-dash-card kc-cert-row" key={course.id}><div className={course.requiresCertification !== false ? "kc-cert-thumb kc-cert-preview" : "kc-cert-thumb"}>{course.requiresCertification !== false ? <><div className="kc-cert-preview-image" aria-hidden="true"><CertificateDocument organizationCode="KC" trainerProfileId={course.createdBy} recipientName={userSession.name} displayCourseTitle={course.title} displayTrainerName={course.trainer || "Koruna Academy Trainer"} displayIssueDate={record?.completedAt ? new Date(record.completedAt).toLocaleDateString() : "Date unavailable"} certificateId={`CERT-${course.id.toUpperCase()}-${record?.applicationId || 0}`} /></div><button type="button" className="kc-cert-preview-view" onClick={() => onView(course)} aria-label={`View certificate for ${course.title}`}>View</button></> : <BookOpen size={28}/>}</div><div className="kc-cert-info"><h2>{course.title}</h2><div><span><BookOpen size={15}/> Course{course.category ? ` · ${course.category}` : ''}</span><span><CalendarDays size={15}/> {record?.completedAt ? new Date(record.completedAt).toLocaleDateString() : 'Completion date unavailable'}</span></div></div><div className="kc-cert-actions">{course.requiresCertification !== false ? <button type="button" className="btn-koruna-outline" onClick={() => onView(course)} title="Open the certificate to download or print"><Download size={16}/> Download Certificate</button> : <button type="button" className="btn-koruna-outline" onClick={() => onStudy(course, record?.applicationId)}>Review course</button>}<details className="kc-cert-menu"><summary aria-label={`More actions for ${course.title}`}><MoreHorizontal size={20}/></summary><div>{course.requiresCertification !== false && <button type="button" onClick={() => onView(course)}>View certificate</button>}<button type="button" onClick={() => onStudy(course, record?.applicationId)}>Review course</button></div></details></div></article>)}
      {visiblePaths.map(path => <article className="kc-dash-card kc-cert-row" key={path.id}><span className="kc-cert-thumb"><Route size={28}/></span><div className="kc-cert-info"><h2>{path.name}</h2><div><span><Route size={15}/> Learning Path</span><span><CheckCircle2 size={15}/> Completed</span></div></div><div className="kc-cert-actions"><button type="button" className="btn-koruna-outline" onClick={onPaths}>View learning paths</button></div></article>)}</div>
      {!visible.length && !visiblePaths.length && !(tab === 'completed' && loading) && <div className="kc-dash-card kc-cert-empty"><Award size={30}/><h2>{search || category !== 'all' ? 'No matching learning found' : tab === 'certificates' ? 'No certificates earned yet' : 'No completed learning yet'}</h2><p>Complete training to see your achievements here.</p><button type="button" className="kc-text-action" onClick={onBrowse}>Explore courses</button></div>}
    </div>
  </div>;
}
