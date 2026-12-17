import { useMemo } from 'react';
import { BookOpen,CheckCircle2,Clock,PlayCircle } from 'lucide-react';
import { dashboardLearningStats } from '../../services/dashboardLearningStats';
import { isCourseAssigned } from '../../services/courseAccess';
import type { KorunaAcademyDashboardProps } from './KorunaAcademyDashboard';
import { AssignedLearningPaths } from '../courses/AssignedLearningPaths';
import { RecommendedCourses } from './RecommendedCourses';
import { AiNewsPreview } from './AiNews';
import { TrainingAnnouncements } from './TrainingAnnouncements';
import './kcTrainingDashboard.css';

export function KcTrainingDashboard({userSession,courses,users,userProgress,onStartStudy,onTabChange,searchQuery = '',setSearchQuery}: KorunaAcademyDashboardProps) {
  const email=userSession.email.trim().toLowerCase();
  const account=users.find(user => user.email.trim().toLowerCase()===email);
  const identities=[email,userSession.id || '',account?.id || '',String(account?.userId || '')];
  const {userProgress:progress,overallProgress}=dashboardLearningStats(courses,userProgress,email,identities);
  const assigned=useMemo(() => courses.filter(course => isCourseAssigned(course,identities,progress)).map(course => {
    const records=progress.filter(row => row.courseId===course.id).sort((a,b) => b.progressPercent-a.progressPercent);
    return {course,record:records[0],percent:Math.min(100,Math.max(0,records[0]?.progressPercent || 0))};
  }),[courses,progress,email,userSession.id,account?.id,account?.userId]);
  const counts={inProgress:assigned.filter(item => item.percent>0 && item.percent<100).length,completed:assigned.filter(item => item.percent>=100).length,notStarted:assigned.filter(item => item.percent===0).length};
  const visible=assigned.filter(item => item.percent<100 && `${item.course.title} ${item.course.code}`.toLowerCase().includes(searchQuery.toLowerCase())).slice(0,5);
  return <div className="kc-training-dashboard">
    <div className="kc-mobile-greeting kc-dashboard-greeting"><strong>{new Date().getHours() < 12 ? 'Good morning' : new Date().getHours() < 18 ? 'Good afternoon' : 'Good evening'}, {userSession.name?.split(' ')[0] || 'Learner'}</strong><span>Welcome to your AI learning hub at Koruna &amp; Co Academy</span></div>
    <div className="kc-overview-grid"><section className="kc-dash-card kc-progress-card" aria-labelledby="kc-progress-title"><div className="kc-section-heading"><h2 id="kc-progress-title">My Progress</h2><button type="button" className="kc-text-action" onClick={() => onTabChange('progress')}>View progress</button></div><div className="kc-progress-content"><div className="kc-progress-ring" style={{background:`conic-gradient(var(--koruna-primary) ${overallProgress}%, var(--koruna-border-color) 0)`}}><div><strong>{overallProgress}%</strong><span>Overall progress</span></div></div><div className="kc-progress-stats">{[[Clock,counts.inProgress,'In Progress'],[CheckCircle2,counts.completed,'Completed'],[PlayCircle,counts.notStarted,'Not Started']].map(([Icon,count,label]) => {const StatIcon=Icon as typeof Clock;return <div key={label as string}><StatIcon size={19}/><strong>{count as number}</strong><span>{label as string}</span></div>;})}</div></div></section>
    <TrainingAnnouncements onCourse={title => { setSearchQuery?.(title); onTabChange('catalog_courses'); }} onPath={version => { sessionStorage.setItem('kc-my-learning-tab','paths'); sessionStorage.setItem('kc-learning-path-version',version); onTabChange('my_courses'); }}/></div>
    <div className="kc-content-grid"><section className="kc-dash-card" aria-labelledby="kc-assigned-title"><div className="kc-section-heading"><h2 id="kc-assigned-title"><BookOpen size={19}/> Courses Assigned to Me</h2><button type="button" className="kc-text-action" onClick={() => onTabChange('my_courses')}>View all courses</button></div><div className="kc-course-list">{visible.map(({course,record,percent}) => <article className="kc-course-row" key={course.id}><div className="kc-course-title"><strong>{course.title}</strong><span className="kc-course-status">{percent>0 ? 'In progress' : 'Not started'}</span></div><div className="kc-course-progress"><progress max={100} value={percent} aria-label={`${course.title} progress`}/><span>{percent}%</span></div><button type="button" className="btn-koruna-outline" onClick={() => onStartStudy(course,record?.applicationId)}>{percent>0 ? 'Continue' : 'Start'}</button></article>)}{!visible.length && <p className="kc-muted">{searchQuery ? 'No assigned courses match your search.' : 'You have no incomplete assigned courses.'}</p>}</div></section>
    <AiNewsPreview onViewAll={() => onTabChange('ai_news')}/></div>
    <AssignedLearningPaths layout="rows" userSession={userSession} userProgress={progress} onOpen={() => { sessionStorage.setItem('kc-my-learning-tab', 'paths'); sessionStorage.setItem('kc-learning-path-collection', 'assigned'); onTabChange('my_courses'); }}/>
    <RecommendedCourses layout="rows" userSession={userSession} courses={courses} users={users} progress={userProgress} onStartStudy={onStartStudy} onBrowse={() => onTabChange('catalog_courses')}/>
  </div>;
}
