import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Award, AlertTriangle, RotateCcw, BookOpen, AlarmClock, CheckCircle2 } from 'lucide-react';
import type { Course, SystemSettings, UserProgress } from '../../../services/db';
import { formatCertificateIssueDate } from '../../../services/certificateDate';
import type { UserSessionData } from '../../../services/auth';
import { CertificateView } from '../CertificateView';
import { CompletionCelebration } from '../CompletionCelebration';
import { countAnsweredQuizQuestions, getQuizQuestionType } from '../../../services/quizAnswers';

interface QuizViewerProps {
  previewMode?: boolean;
  studyingCourse: Course;
  userProgress: UserProgress[];
  quizAnswers: Record<number, number>;
  quizTextAnswers?: Record<number, string>;
  handleQuizAnswer: (questionIdx: number, optionIdx: number) => void;
  handleQuizTextAnswer?: (questionIdx: number, text: string) => void;
  quizSubmitted: boolean;
  handleQuizSubmit: () => void;
  quizPassed: boolean;
  quizScore: number;
  setQuizAnswers: React.Dispatch<React.SetStateAction<Record<number, number>>>;
  setQuizTextAnswers?: React.Dispatch<React.SetStateAction<Record<number, string>>>;
  setQuizSubmitted: React.Dispatch<React.SetStateAction<boolean>>;
  settings: SystemSettings;
  setActiveLessonIdx: React.Dispatch<React.SetStateAction<number>>;
  setStudyingCourse?: (course: Course | null) => void;
  onDone?: () => void;
  userSession?: UserSessionData;
  showToast?: (msg: string) => void;
}

const OPTION_LABELS = ['A', 'B', 'C', 'D', 'E', 'F'];

/** Total quiz duration in seconds — 30 s per question, minimum 5 minutes */
function getTimerSeconds(questionCount: number): number {
  return Math.max(questionCount * 30, 300);
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const QuizViewer: React.FC<QuizViewerProps> = ({
  studyingCourse,
  userProgress,
  quizAnswers,
  quizTextAnswers = {},
  handleQuizAnswer,
  handleQuizTextAnswer,
  quizSubmitted,
  handleQuizSubmit,
  quizPassed,
  quizScore,
  setQuizAnswers,
  setQuizTextAnswers,
  setQuizSubmitted,
  settings,
  setActiveLessonIdx,
  setStudyingCourse,
  onDone,
  userSession,
  showToast,
  previewMode = false,
}) => {
  const quiz = studyingCourse.quiz;
  const passingThreshold = settings.quizPassingThreshold;

  const [currentQ, setCurrentQ] = useState(0);
  const [celebrationDismissed, setCelebrationDismissed] = useState(false);
  const [showAnswers, setShowAnswers] = useState(false);
  const totalSeconds = getTimerSeconds(quiz?.length ?? 0);
  const [timeLeft, setTimeLeft] = useState(totalSeconds);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const startTimer = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          clearInterval(timerRef.current!);
          handleQuizSubmit();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }, [handleQuizSubmit]);

  useEffect(() => {
    if (!quizSubmitted) {
      setTimeLeft(totalSeconds);
      startTimer();
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quizSubmitted]);

  const timerUrgent = timeLeft < 60;

  const handleRetake = () => {
    setQuizAnswers({});
    if (setQuizTextAnswers) setQuizTextAnswers({});
    setQuizSubmitted(false);
    setCelebrationDismissed(false);
    setShowAnswers(false);
    setCurrentQ(0);
    setTimeLeft(totalSeconds);
    startTimer();
  };

  if (!quiz || quiz.length === 0) {
    return (
      <div style={{
        background: '#ffffff',
        border: '1px solid var(--koruna-border-color)',
        borderRadius: '16px',
        padding: '3rem',
        textAlign: 'center',
        color: 'var(--koruna-text-muted)',
        boxShadow: 'var(--koruna-card-shadow)'
      }}>
        <p>No assessment quiz is currently configured for this course.</p>
      </div>
    );
  }

  const totalQuestions = quiz.length;
  const answeredCount = countAnsweredQuizQuestions(quiz, quizAnswers, quizTextAnswers);
  const progressPct = Math.round((answeredCount / totalQuestions) * 100);
  const q = quiz[currentQ];
  const selectedOpt = quizAnswers[currentQ] ?? -1;
  const moduleLabel = studyingCourse.title?.toUpperCase() ?? 'MODULE';

  /* ─── RESULTS VIEW ─── */
  if (quizSubmitted) {
    if (quizPassed && showAnswers) return <section style={{ background:'#fff',border:'1px solid #e2e8f0',borderRadius:16,padding:'1.5rem',display:'grid',gap:'1rem' }} aria-labelledby="quiz-review-title">
      <div><h2 id="quiz-review-title">Quiz answer review</h2><p>{studyingCourse.title} · Score: {quizScore}%</p></div>
      {quiz.map((question,index) => {
        const short = question.type === 'short_answer' || (!question.options?.length && !!question.answerText);
        const answer = short ? question.answerText : question.options?.[question.correctAnswer];
        const yours = short ? quizTextAnswers[index] : question.options?.[quizAnswers[index]];
        return <article key={index} style={{border:'1px solid #e2e8f0',borderRadius:10,padding:'1rem',display:'grid',gap:8}}><strong>{index+1}. {question.question}</strong><span>Your answer: {yours || 'Not answered'}</span><span style={{color:'#166534'}}>Correct answer: {answer || 'Not available'}</span>{question.explanation?.trim() && <p style={{margin:0,color:'#475569'}}><strong>Explanation:</strong> {question.explanation}</p>}</article>;
      })}
      <div><button type="button" className="btn-koruna-solid" onClick={() => setShowAnswers(false)}>Back to results</button></div>
    </section>;
    if (quizPassed && previewMode) return <section style={{background:'#fff',border:'1px solid #e2e8f0',borderRadius:16,padding:'1.5rem',display:'grid',gap:'1rem'}}><h2>Quiz passed · {quizScore}%</h2><p>This is a preview. No progress or certificate was saved.</p><div className="lp-actions"><button type="button" className="btn-koruna-outline" onClick={() => setShowAnswers(true)}>Show answers</button><button type="button" className="btn-koruna-solid" onClick={onDone}>Return to editor</button></div></section>;
    if (quizPassed && studyingCourse.requiresCertification !== false && !celebrationDismissed) {
      return (
        <div className="koruna-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="quiz-celebration-title">
          <div style={{ width: 'min(460px, calc(100vw - 2rem))', padding: '2rem', borderRadius: '20px', background: '#fff', textAlign: 'center', boxShadow: '0 24px 60px #0f172a3d' }}>
            <CompletionCelebration />
            <h2 id="quiz-celebration-title" style={{ color: 'var(--kc-training-accent-dark, #831843)' }}>Congratulations!</h2>
            <p style={{ color: '#475569', lineHeight: 1.6 }}>You passed the quiz for <strong>{studyingCourse.title}</strong> with a score of <strong>{quizScore}%</strong>. Great work!</p>
            <button type="button" className="btn-koruna-outline" onClick={() => setShowAnswers(true)} style={{ marginRight: '0.75rem' }}>Show answers</button>
            <button type="button" autoFocus onClick={() => setCelebrationDismissed(true)} style={{ background: 'var(--kc-training-accent, #be185d)', color: '#fff', padding: '0.85rem 1.5rem', border: 0, borderRadius: '10px', fontWeight: 700, cursor: 'pointer' }}>View certificate</button>
          </div>
        </div>
      );
    }
    if (quizPassed && studyingCourse.requiresCertification !== false) {
      return (
        <CertificateView
          course={studyingCourse}
          issueDate={formatCertificateIssueDate(userProgress
            .filter(p => p.courseId === studyingCourse.id && p.progressPercent >= 100)
            .sort((a, b) => (b.completedAt || '').localeCompare(a.completedAt || ''))[0])}
          userSession={userSession || { name: 'Valued Learner', email: '', role: 'employee', organizationCode: 'KA' }}
          trainerName={studyingCourse.trainer}
          onBack={onDone || (() => setStudyingCourse?.(null))}
          onDone={onDone || (() => { if (setStudyingCourse) setStudyingCourse(null); else setActiveLessonIdx(0); })}
          showToast={showToast}
        />
      );
    }

    if (quizPassed && studyingCourse.requiresCertification === false) {
      return (
        <div className="koruna-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="quiz-complete-title">
          <div style={{
            width: 'min(560px, calc(100vw - 2rem))',
            background: '#ffffff',
            border: '1px solid var(--koruna-border-color)',
            borderRadius: '16px',
            boxShadow: '0 24px 60px rgba(15, 23, 42, 0.24)',
            padding: '2rem',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            textAlign: 'center',
            gap: '1.15rem'
          }}>
            <CompletionCelebration />

            <div>
              <h3 id="quiz-complete-title" style={{ fontSize: '1.5rem', fontWeight: 800, color: '#14532d', margin: '0 0 0.35rem 0' }}>
                Congratulations!
              </h3>
              <p style={{ color: '#166534', fontSize: '0.9rem', maxWidth: '520px', margin: '0 auto', lineHeight: 1.5 }}>
                You scored <strong>{quizScore}%</strong> on the assessment quiz and completed <strong>{studyingCourse.title}</strong>.
              </p>
            </div>

            <div style={{
              width: '100%',
              maxWidth: '560px',
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: '12px',
              padding: '1.25rem',
              textAlign: 'left',
              marginTop: '0.5rem'
            }}>
              <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <BookOpen size={15} style={{ color: '#16a34a' }} />
                Completion Acknowledgment Record
              </div>
              <p style={{ fontSize: '0.85rem', color: '#334155', lineHeight: 1.5, margin: 0, fontStyle: 'italic' }}>
                "{studyingCourse.acknowledgmentText || `I confirm that I have completed all lessons and submitted my quiz responses for ${studyingCourse.title}. I understand that this course does not issue a formal diploma certificate.`}"
              </p>
              <div style={{ marginTop: '0.85rem', paddingTop: '0.75rem', borderTop: '1px solid #cbd5e1', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.78rem', color: '#64748b' }}>
                <span>Learner: <strong>{userSession?.name || 'Valued Learner'}</strong></span>
                <span>Date: <strong>{new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</strong></span>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '1rem', marginTop: '1rem', flexWrap: 'wrap', justifyContent: 'center' }}>
              <button type="button" className="btn-koruna-outline" onClick={() => setShowAnswers(true)}>Show answers</button>
              <button
                onClick={onDone || (() => { if (setStudyingCourse) setStudyingCourse(null); else setActiveLessonIdx(0); })}
                style={{
                  background: '#16a34a',
                  color: '#ffffff',
                  border: 'none',
                  padding: '0.65rem 1.75rem',
                  borderRadius: '10px',
                  fontWeight: 700,
                  fontSize: '0.875rem',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  boxShadow: '0 4px 12px rgba(22, 163, 74, 0.25)'
                }}
              >
                <CheckCircle2 size={16} /> Return to Dashboard
              </button>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div style={{
        background: '#ffffff',
        border: '1px solid var(--koruna-border-color)',
        borderRadius: '16px',
        overflow: 'hidden',
        boxShadow: 'var(--koruna-card-shadow)'
      }}>
        <div style={{
          background: quizPassed
            ? 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)'
            : 'linear-gradient(135deg, #dc2626 0%, #b91c1c 100%)',
          padding: '1.25rem 2rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}>
          <span style={{ color: '#ffffff', fontWeight: 700, fontSize: '0.95rem' }}>
            {studyingCourse.title} — Quiz Results
          </span>
        </div>

        <div style={{
          textAlign: 'center',
          padding: '3rem 2rem',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '1.5rem'
        }}>
          <div style={{
            background: quizPassed ? '#16a34a' : '#ef4444',
            color: '#ffffff',
            padding: '1.25rem',
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 8px 24px rgba(0,0,0,0.15)'
          }}>
            {quizPassed ? <Award size={48} /> : <AlertTriangle size={48} />}
          </div>

          <div>
            <h4 style={{
              fontSize: '1.6rem',
              fontWeight: 800,
              color: quizPassed ? '#14532d' : '#9f1239',
              margin: 0
            }}>
              {quizPassed ? 'Compliance Standard Passed!' : 'Threshold Score Unmet'}
            </h4>
            <p style={{
              color: quizPassed ? '#15803d' : '#b91c1c',
              fontSize: '0.9rem',
              marginTop: '0.5rem',
              maxWidth: '440px',
              lineHeight: 1.5
            }}>
              {quizPassed
                ? `Well done! You successfully verified your understanding and passed with a score of ${quizScore}%.`
                : `Your evaluation score of ${quizScore}% did not meet the required threshold of ${passingThreshold}%.`}
            </p>
          </div>

          <div style={{
            fontSize: '3.5rem',
            fontWeight: 900,
            color: quizPassed ? '#15803d' : '#b91c1c',
            fontFamily: 'monospace'
          }}>
            {quizScore}%
          </div>

          <div style={{ display: 'flex', gap: '1rem', marginTop: '1rem', flexWrap: 'wrap', justifyContent: 'center' }}>
            <button
              className="btn-koruna-outline"
              onClick={handleRetake}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: '0.5rem',
                borderColor: quizPassed ? '#15803d' : '#b91c1c',
                color: quizPassed ? '#15803d' : '#b91c1c',
                height: '42px', padding: '0 1.25rem',
                background: '#ffffff', borderRadius: '8px'
              }}
            >
              <RotateCcw size={16} />
              <span>Re-Take Quiz</span>
            </button>
            <button
              className="btn-koruna-solid"
              onClick={() => setActiveLessonIdx(0)}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: '0.5rem',
                background: quizPassed ? '#16a34a' : '#ef4444',
                borderColor: quizPassed ? '#16a34a' : '#ef4444',
                height: '42px', padding: '0 1.25rem', borderRadius: '8px'
              }}
            >
              <BookOpen size={16} />
              <span>Review Lessons</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* ─── ACTIVE QUIZ VIEW ─── */
  return (
    <div style={{
      background: '#f4f5f7',
      borderRadius: '20px',
      overflow: 'hidden',
      border: '1px solid #e5e7eb',
      boxShadow: '0 4px 20px rgba(0,0,0,0.05)',
      fontFamily: 'Inter, system-ui, -apple-system, sans-serif'
    }}>
      {/* ── Top Header Navigation ── */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: '1.25rem 2.5rem',
        background: '#ffffff',
        borderBottom: '1px solid #e5e7eb'
      }}>
        {/* Exit Quiz Button */}
        <button
          onClick={() => setActiveLessonIdx(0)}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.6rem',
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            color: '#4b5563',
            fontSize: '0.95rem',
            fontWeight: 600,
            padding: '0.4rem 0.25rem',
            borderRadius: '6px',
            transition: 'color 0.15s ease'
          }}
          onMouseEnter={e => { e.currentTarget.style.color = '#111827'; }}
          onMouseLeave={e => { e.currentTarget.style.color = '#4b5563'; }}
        >
          <svg 
            width="20" 
            height="20" 
            viewBox="0 0 24 24" 
            fill="none" 
            stroke="currentColor" 
            strokeWidth="2.2" 
            strokeLinecap="round" 
            strokeLinejoin="round"
          >
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
            <polyline points="11 17 6 12 11 7" />
            <line x1="18" x2="6" y1="12" y2="12" />
          </svg>
          <span>Exit Quiz</span>
        </button>

        {/* Countdown Timer Badge */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
          fontSize: '0.9rem',
          fontWeight: 600,
          color: timerUrgent ? '#dc2626' : 'var(--kc-training-accent, #9d174d)',
          background: timerUrgent ? '#fef2f2' : 'var(--kc-training-tint, #fce7f3)',
          padding: '0.45rem 1.25rem',
          borderRadius: '9999px',
          transition: 'all 0.3s ease',
          animation: timerUrgent ? 'quiz-pulse 1s infinite' : 'none'
        }}>
          <AlarmClock size={18} style={{ strokeWidth: 2 }} />
          <span>{formatTime(timeLeft)} remaining</span>
        </div>
      </div>

      {/* ── Main Quiz Card Body ── */}
      <div style={{
        maxWidth: '920px',
        margin: '0 auto',
        padding: '2.5rem 2.5rem 3rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '1.75rem'
      }}>
        {/* Progress bar section */}
        <div>
          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '0.6rem'
          }}>
            <span style={{ fontSize: '0.875rem', fontWeight: 600, color: '#374151' }}>
              Question {currentQ + 1} of {totalQuestions}
            </span>
            <span style={{ fontSize: '0.85rem', color: '#6b7280', fontWeight: 500 }}>
              {progressPct}% complete
            </span>
          </div>

          {/* Progress Bar Track */}
          <div style={{
            width: '100%',
            height: '6px',
            background: '#e5e7eb',
            borderRadius: '9999px',
            overflow: 'hidden'
          }}>
            <div style={{
              width: `${progressPct}%`,
              height: '100%',
              background: '#b8235a',
              borderRadius: '9999px',
              transition: 'width 0.4s ease'
            }} />
          </div>
        </div>

        {/* Module Subtitle & Question */}
        <div>
          <p style={{
            fontSize: '0.75rem',
            fontWeight: 800,
            letterSpacing: '0.06em',
            color: '#b8235a',
            margin: '0 0 0.75rem 0',
            textTransform: 'uppercase'
          }}>
            {q.moduleTitle ? `MODULE ${currentQ + 1} - ${q.moduleTitle.toUpperCase()}` : moduleLabel}
          </p>

          <h2 style={{
            fontSize: '1.2rem',
            fontWeight: 700,
            color: '#111827',
            lineHeight: 1.5,
            margin: 0
          }}>
            {q.question}
          </h2>
        </div>

        {/* Answer Options Rendering Based on Question Type */}
        {(() => {
          const qType = getQuizQuestionType(q);

          if (qType === 'short_answer') {
            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                <label style={{ fontSize: '0.85rem', fontWeight: 600, color: '#475569' }}>
                  Your Answer (Text Response):
                </label>
                <textarea
                  style={{
                    width: '100%',
                    minHeight: '110px',
                    padding: '1rem 1.2rem',
                    borderRadius: '16px',
                    border: '1.5px solid #cbd5e1',
                    fontSize: '0.95rem',
                    fontFamily: 'inherit',
                    outline: 'none',
                    boxShadow: 'inset 0 1px 3px rgba(0,0,0,0.03)'
                  }}
                  placeholder="Type your answer text response here..."
                  value={quizTextAnswers[currentQ] || ''}
                  onChange={(e) => handleQuizTextAnswer && handleQuizTextAnswer(currentQ, e.target.value)}
                />
              </div>
            );
          }

          if (qType === 'true_false') {
            return (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <button
                  type="button"
                  onClick={() => handleQuizAnswer(currentQ, 0)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.75rem',
                    padding: '1.25rem',
                    borderRadius: '16px',
                    border: selectedOpt === 0 ? '2px solid #16a34a' : '1px solid #e5e7eb',
                    background: selectedOpt === 0 ? '#f0fdf4' : '#ffffff',
                    color: selectedOpt === 0 ? '#15803d' : '#1e293b',
                    fontSize: '1.1rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    boxShadow: selectedOpt === 0 ? '0 4px 14px rgba(22, 163, 74, 0.12)' : '0 1px 3px rgba(0,0,0,0.02)',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <CheckCircle2 size={24} style={{ color: selectedOpt === 0 ? '#16a34a' : '#94a3b8' }} />
                  <span>True</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleQuizAnswer(currentQ, 1)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.75rem',
                    padding: '1.25rem',
                    borderRadius: '16px',
                    border: selectedOpt === 1 ? '2px solid #dc2626' : '1px solid #e5e7eb',
                    background: selectedOpt === 1 ? '#fef2f2' : '#ffffff',
                    color: selectedOpt === 1 ? '#b91c1c' : '#1e293b',
                    fontSize: '1.1rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    boxShadow: selectedOpt === 1 ? '0 4px 14px rgba(220, 38, 38, 0.12)' : '0 1px 3px rgba(0,0,0,0.02)',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <AlertTriangle size={24} style={{ color: selectedOpt === 1 ? '#dc2626' : '#94a3b8' }} />
                  <span>False</span>
                </button>
              </div>
            );
          }

          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              {q.options.map((opt, optIdx) => {
                const isSelected = selectedOpt === optIdx;
                const label = OPTION_LABELS[optIdx] ?? String(optIdx + 1);

                return (
                  <button
                    key={optIdx}
                    id={`quiz-q${currentQ}-opt${optIdx}`}
                    onClick={() => handleQuizAnswer(currentQ, optIdx)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '1.25rem',
                      padding: '1.15rem 1.5rem',
                      borderRadius: '16px',
                      width: '100%',
                      border: isSelected ? '2px solid #b8235a' : '1px solid #e5e7eb',
                      background: '#ffffff',
                      cursor: 'pointer',
                      textAlign: 'left',
                      transition: 'all 0.15s ease',
                      boxShadow: isSelected ? '0 4px 14px rgba(184,35,90,0.08)' : '0 1px 3px rgba(0,0,0,0.02)'
                    }}
                    onMouseEnter={e => {
                      if (!isSelected) {
                        e.currentTarget.style.borderColor = '#cbd5e1';
                        e.currentTarget.style.transform = 'translateY(-1px)';
                      }
                    }}
                    onMouseLeave={e => {
                      if (!isSelected) {
                        e.currentTarget.style.borderColor = '#e5e7eb';
                        e.currentTarget.style.transform = 'none';
                      }
                    }}
                  >
                    {/* Option Letter Circle Badge */}
                    <div style={{
                      width: '38px',
                      height: '38px',
                      borderRadius: '50%',
                      flexShrink: 0,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontWeight: 700,
                      fontSize: '0.875rem',
                      background: isSelected ? '#b8235a' : '#ffffff',
                      color: isSelected ? '#ffffff' : '#6b7280',
                      border: isSelected ? 'none' : '1px solid #e5e7eb',
                      transition: 'all 0.15s ease'
                    }}>
                      {label}
                    </div>

                    <span style={{
                      fontSize: '0.95rem',
                      fontWeight: 700,
                      color: '#111827'
                    }}>
                      {opt}
                    </span>
                  </button>
                );
              })}
            </div>
          );
        })()}

        {/* ── Footer Navigation Buttons ── */}
        <div style={{
          display: 'flex',
          justifyContent: 'flex-end',
          alignItems: 'center',
          gap: '0.75rem',
          marginTop: '1.5rem'
        }}>
          <button
            id="quiz-prev-btn"
            disabled={currentQ === 0}
            onClick={() => setCurrentQ(q => Math.max(0, q - 1))}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              padding: '0.6rem 1.4rem',
              borderRadius: '10px',
              border: '1px solid #d1d5db',
              background: '#ffffff',
              color: currentQ === 0 ? '#9ca3af' : '#374151',
              fontWeight: 600,
              fontSize: '0.875rem',
              cursor: currentQ === 0 ? 'not-allowed' : 'pointer',
              transition: 'all 0.15s ease',
              opacity: currentQ === 0 ? 0.6 : 1
            }}
            onMouseEnter={e => { if (currentQ !== 0) { e.currentTarget.style.background = '#f9fafb'; e.currentTarget.style.borderColor = '#9ca3af'; } }}
            onMouseLeave={e => { if (currentQ !== 0) { e.currentTarget.style.background = '#ffffff'; e.currentTarget.style.borderColor = '#d1d5db'; } }}
          >
            ← Previous
          </button>

          {currentQ < totalQuestions - 1 ? (
            <button
              id="quiz-next-btn"
              onClick={() => setCurrentQ(q => Math.min(totalQuestions - 1, q + 1))}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.6rem 1.4rem',
                borderRadius: '10px',
                border: '1px solid #d1d5db',
                background: '#ffffff',
                color: '#374151',
                fontWeight: 600,
                fontSize: '0.875rem',
                cursor: 'pointer',
                transition: 'all 0.15s ease'
              }}
              onMouseEnter={e => { e.currentTarget.style.background = '#f9fafb'; e.currentTarget.style.borderColor = '#9ca3af'; }}
              onMouseLeave={e => { e.currentTarget.style.background = '#ffffff'; e.currentTarget.style.borderColor = '#d1d5db'; }}
            >
              Next →
            </button>
          ) : (
            <button
              id="quiz-submit-btn"
              onClick={handleQuizSubmit}
              disabled={answeredCount < totalQuestions}
              title={answeredCount < totalQuestions ? `Please answer all ${totalQuestions} questions first` : undefined}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.6rem 1.6rem',
                borderRadius: '10px',
                border: 'none',
                background: '#b8235a',
                color: '#ffffff',
                fontWeight: 700,
                fontSize: '0.875rem',
                opacity: answeredCount < totalQuestions ? 0.5 : 1,
                cursor: answeredCount < totalQuestions ? 'not-allowed' : 'pointer',
                boxShadow: '0 4px 12px rgba(184,35,90,0.25)',
                transition: 'all 0.15s ease'
              }}
            >
              Submit Quiz
            </button>
          )}
        </div>
      </div>

      <style>{`
        @keyframes quiz-pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.6; }
        }
      `}</style>
    </div>
  );
};
