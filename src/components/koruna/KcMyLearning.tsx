import { useEffect, useState } from 'react';
import { Bell, BookOpen, CheckCircle2, Clock, PlayCircle } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';
import { dashboardLearningStats } from '../../services/dashboardLearningStats';
import { isCourseAssigned } from '../../services/courseAccess';
import { LearningPathView } from '../courses/LearningPathView';
import { CareerPathView } from '../career/CareerPathView';
import { SkillsDashboard } from '../courses/SkillsDashboard';
import type { KorunaAcademyDashboardProps } from './KorunaAcademyDashboard';
import './kcTrainingDashboard.css';
import './kcMyLearning.css';

type LearningTab = 'courses' | 'paths' | 'career' | 'skills' | 'completed';
const tabs: { id: LearningTab; label: string }[] = [
  { id: 'courses', label: 'My Courses' }, { id: 'paths', label: 'Learning Paths' },
  { id: 'career', label: 'Career Paths' }, { id: 'skills', label: 'Skills Dashboard' }, { id: 'completed', label: 'Completed' },
];

export function KcMyLearning({ userSession, courses, users, userProgress, onStartStudy, onTabChange, searchQuery = '' }: KorunaAcademyDashboardProps) {
  const [tab, setTab] = useState<LearningTab>(() => {
    const saved = sessionStorage.getItem('kc-my-learning-tab');
    return tabs.some(item => item.id === saved) ? saved as LearningTab : 'courses';
  });
  const [status, setStatus] = useState('all');
  const [sort, setSort] = useState('due');
  const [announcement, setAnnouncement] = useState<{ content: string } | null>(null);
  const [pathCount, setPathCount] = useState<number | null>(null);
  const [careerCount, setCareerCount] = useState<number | null>(null);
  useEffect(() => {
    let active = true;
    if (isSupabaseConfigured()) void supabase.from('posts').select('content,created_at').eq('category', 'Announcements').order('created_at', { ascending: false }).limit(1).then(({ data, error }) => {
      if (active && !error) setAnnouncement(data?.[0] || null);
    });
    return () => { active = false; };
  }, [userSession.id]);
  useEffect(() => {
    let active = true;
    const loadCounts = async () => {
      if (!isSupabaseConfigured() || !userSession.id) return;
      const [enrolments, paths, goals] = await Promise.all([
        supabase.from('learning_path_enrolments').select('version_id').eq('user_id', userSession.id).eq('source', 'assigned'),
        supabase.from('career_paths').select('id,status'),
        supabase.from('career_goals').select('path_id').eq('user_id', userSession.id),
      ]);
      if (!active) return;
      if (!enrolments.error) {
        const ids = [...new Set((enrolments.data || []).map(item => item.version_id))];
        if (!ids.length) setPathCount(0);
        else {
          const versions = await supabase.from('learning_path_versions').select('id').in('id', ids);
          if (active) setPathCount(versions.error ? null : (versions.data || []).length);
        }
      } else setPathCount(null);
      if (!paths.error && !goals.error) {
        const goalId = goals.data?.[0]?.path_id;
        setCareerCount((paths.data || []).filter(path => path.status === 'published' || path.id === goalId).length);
      } else setCareerCount(null);
    };
    void loadCounts();
    window.addEventListener('focus', loadCounts);
    return () => { active = false; window.removeEventListener('focus', loadCounts); };
  }, [userSession.id, tab]);

  const email = userSession.email.trim().toLowerCase();
  const account = users.find(user => user.email.trim().toLowerCase() === email);
  const identities = [email, userSession.id || '', account?.id || '', String(account?.userId || '')];
  const { userProgress: progress, overallProgress } = dashboardLearningStats(courses, userProgress, email, identities);
  const rows = courses.map(course => {
    const records = progress.filter(record => record.courseId === course.id).sort((a, b) => b.progressPercent - a.progressPercent);
    const record = records[0];
    const percent = Math.max(0, Math.min(100, record?.progressPercent || 0));
    const assigned = isCourseAssigned(course, identities, progress);
    const dueDate = records.find(item => item.dueDate)?.dueDate;
    return { course, record, percent, assigned, dueDate };
  });
  const assigned = rows.filter(row => row.assigned);
  const tabCounts: Record<LearningTab, number | null> = { courses: assigned.length, paths: pathCount, career: careerCount, skills: null, completed: rows.filter(row => row.percent >= 100).length };
  const counts = [assigned.filter(row => row.percent > 0 && row.percent < 100).length, assigned.filter(row => row.percent >= 100).length, assigned.filter(row => row.percent === 0).length];
  const visible = rows.filter(row => (tab === 'completed' ? row.percent >= 100 : row.assigned))
    .filter(row => status === 'all' || (status === 'completed' ? row.percent >= 100 : status === 'in_progress' ? row.percent > 0 && row.percent < 100 : row.percent === 0))
    .filter(row => `${row.course.title} ${row.course.category} ${row.course.code}`.toLowerCase().includes(searchQuery.trim().toLowerCase()))
    .sort((a, b) => sort === 'name' ? a.course.title.localeCompare(b.course.title) : sort === 'progress' ? b.percent - a.percent : (a.dueDate || '9999').localeCompare(b.dueDate || '9999'));
  const changeTab = (next: LearningTab) => { setTab(next); setStatus('all'); sessionStorage.setItem('kc-my-learning-tab', next); };

  return <div className="kc-training-dashboard kc-my-learning">
    <div className="kc-mobile-greeting kc-dashboard-greeting"><h1>My Learning</h1><span>Your personalised learning journey, assigned courses and progress.</span></div>
    <div className="kc-overview-grid">
      <section className="kc-dash-card kc-progress-card" aria-label="Your learning progress">
        <div className="kc-section-heading"><h2>Your Learning Progress</h2><button type="button" className="kc-text-action" onClick={() => onTabChange('progress')}>View progress</button></div>
        <div className="kc-progress-content"><div className="kc-progress-ring" style={{ background: `conic-gradient(var(--koruna-primary) ${overallProgress}%, var(--koruna-border-color) 0)` }}><div><strong>{overallProgress}%</strong><span>Overall progress</span></div></div>
          <div className="kc-progress-stats">{[[Clock, counts[0], 'In Progress'], [CheckCircle2, counts[1], 'Completed'], [PlayCircle, counts[2], 'Not Started']].map(([Icon, count, label]) => { const StatIcon = Icon as typeof Clock; return <div key={label as string}><StatIcon size={19}/><strong>{count as number}</strong><span>{label as string}</span></div>; })}</div>
        </div>
      </section>
      <section className="kc-dash-card kc-announcement"><div className="kc-section-heading"><h2><Bell size={19}/> Announcement</h2></div>{announcement ? <><strong>Latest announcement</strong><p>{announcement.content}</p><button type="button" className="kc-text-action" onClick={() => onTabChange('dashboard')}>Read more</button></> : <p className="kc-muted">No announcements available.</p>}</section>
    </div>
    <div className="kc-learning-tabs" role="tablist" aria-label="My learning sections">{tabs.map(item => <button type="button" role="tab" aria-selected={tab === item.id} aria-controls="kc-learning-panel" key={item.id} className={tab === item.id ? 'active' : ''} onClick={() => changeTab(item.id)}>{item.label} {tabCounts[item.id] !== null && <span>({tabCounts[item.id]})</span>}</button>)}</div>
    <div id="kc-learning-panel" role="tabpanel">
      {(tab === 'courses' || tab === 'completed') && <>
        <div className="kc-learning-filters"><label>Status <select value={status} onChange={event => setStatus(event.target.value)}><option value="all">All statuses</option><option value="not_started">Not started</option><option value="in_progress">In progress</option><option value="completed">Completed</option></select></label><div className="kc-learning-filter-actions"><label>Sort by <select value={sort} onChange={event => setSort(event.target.value)}><option value="due">Due date</option><option value="name">Course name</option><option value="progress">Progress</option></select></label><button type="button" className="kc-text-action" onClick={() => onTabChange('catalog_courses')}>View all courses</button></div></div>
        <div className="kc-dash-card kc-learning-list">{visible.map(({ course, record, percent, dueDate }) => <article className="kc-learning-row" key={course.id}>
          <div className="kc-learning-icon">{course.imageUrl ? <img src={course.imageUrl} alt=""/> : <BookOpen size={22}/>}</div><div className="kc-learning-title"><strong>{course.title}</strong><span>{course.category || course.description}</span></div>
          <span className="kc-course-status">{percent >= 100 ? 'Completed' : percent > 0 ? 'In progress' : 'Not started'}</span><div className="kc-course-progress"><progress max={100} value={percent} aria-label={`${course.title} progress`}/><span>{percent}%</span></div>
          <span className="kc-learning-due">{dueDate ? `Due ${new Date(`${dueDate.slice(0, 10)}T00:00:00`).toLocaleDateString()}` : 'No deadline'}</span><button type="button" className="btn-koruna-outline" onClick={() => onStartStudy(course, record?.applicationId)}>{percent >= 100 ? 'Review' : percent > 0 ? 'Continue' : 'Start'}</button>
        </article>)}{!visible.length && <p className="kc-muted">{searchQuery || status !== 'all' ? 'No courses match your filters.' : tab === 'completed' ? 'You have no completed courses yet.' : 'You have no assigned courses yet.'}</p>}</div>
      </>}
      {tab === 'paths' && <LearningPathView userSession={userSession} courses={courses} userProgress={userProgress} onStartStudy={onStartStudy} initialTab={sessionStorage.getItem('kc-learning-path-collection') === 'mine' ? 'mine' : 'assigned'}/>}
      {tab === 'career' && <CareerPathView userSession={userSession} courses={courses} userProgress={userProgress} assignedCourseIds={assigned.map(row => row.course.id)} onStartStudy={onStartStudy} onTabChange={next => next === 'skills' ? changeTab('skills') : onTabChange(next)}/>}
      {tab === 'skills' && <SkillsDashboard userId={userSession.id} courses={courses} userProgress={userProgress} onStartStudy={onStartStudy}/>}
    </div>
  </div>;
}
