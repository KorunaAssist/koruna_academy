import { useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { CourseStudyView } from '../courses/CourseStudyView';
import { dbService, type Course, type UserProgress } from '../../services/db';
import type { UserSessionData } from '../../services/auth';
import { isQuizAnswerCorrect } from '../../services/quizAnswers';

export function CourseCreatorPreview({course,userSession,onClose}: {course: Course; userSession?: UserSessionData; onClose: () => void}) {
  const [activeLessonIdx,setActiveLessonIdx] = useState(-1);
  const [quizAnswers,setQuizAnswers] = useState<Record<number,number>>({});
  const [quizTextAnswers,setQuizTextAnswers] = useState<Record<number,string>>({});
  const [quizSubmitted,setQuizSubmitted] = useState(false);
  const [quizScore,setQuizScore] = useState(0);
  const [practicalText,setPracticalText] = useState('');
  const [notice,setNotice] = useState('');
  const [completedLessons,setCompletedLessons] = useState<string[]>([]);
  const [finished,setFinished] = useState(false);
  const settings = dbService.getSettings();
  const quizPassed = quizScore >= settings.quizPassingThreshold;
  const progress: UserProgress = { userEmail:userSession?.email || '',courseId:course.id,progressPercent:finished ? 100 : course.lessons.length ? Math.min(99,Math.round(completedLessons.length/course.lessons.length*100)) : 0,completedLessons,quizAttempts:quizSubmitted ? 1 : 0,practicalStatus:'none',overdue:false };
  const previewSession: UserSessionData = userSession || {name:'Preview learner',email:'',role:'employee',organizationCode:'KA'};
  const handleSubmit = () => {
    const questions = course.quiz || [];
    const score = questions.length ? Math.round(questions.filter((question,index) => isQuizAnswerCorrect(question,quizAnswers[index],quizTextAnswers[index])).length/questions.length*100) : 0;
    setQuizScore(score);setQuizSubmitted(true);
  };
  return createPortal(<div role="dialog" aria-modal="true" aria-labelledby="course-preview-title" style={{position:'fixed',inset:0,zIndex:9990,background:'#f5f6f8',overflowY:'auto'}}>
    <div style={{position:'sticky',top:0,zIndex:2,display:'flex',alignItems:'center',justifyContent:'space-between',gap:16,background:'#fff',borderBottom:'1px solid #e2e8f0',padding:'14px 24px'}}><div><strong id="course-preview-title">Course preview</strong><div style={{fontSize:12,color:'#64748b'}}>Preview only · Progress and quiz results are not saved</div></div><button type="button" className="cc-btn" onClick={onClose}><X size={16}/> Close preview</button></div>
    {notice && <p role="status" style={{padding:'0 24px'}}>{notice}</p>}
    <div style={{padding:'24px',maxWidth:1500,margin:'0 auto'}}><CourseStudyView previewMode studyingCourse={course} activeLessonIdx={activeLessonIdx} setActiveLessonIdx={setActiveLessonIdx}
      quizAnswers={quizAnswers} quizTextAnswers={quizTextAnswers} handleQuizAnswer={(index,option) => setQuizAnswers(current => ({...current,[index]:option}))}
      handleQuizTextAnswer={(index,text) => setQuizTextAnswers(current => ({...current,[index]:text}))} quizSubmitted={quizSubmitted} handleQuizSubmit={handleSubmit} quizPassed={quizPassed} quizScore={quizScore}
      setQuizAnswers={setQuizAnswers} setQuizTextAnswers={setQuizTextAnswers} setQuizSubmitted={setQuizSubmitted}
      practicalText={practicalText} setPracticalText={setPracticalText} handlePracticalSubmit={event => event.preventDefault()}
      userProgress={[progress]} handleMarkLessonComplete={async id => setCompletedLessons(current => current.includes(id) ? current : [...current,id])}
      handleMarkCourseComplete={async () => setFinished(true)} setStudyingCourse={value => {if(!value) onClose();}} onReturnToCatalogue={onClose} returnLabel="Course editor"
      settings={settings} users={[]} teamProgress={{}} userSession={previewSession} loadPlatformData={async () => {}} showToast={setNotice}/></div>
  </div>,document.body);
}
