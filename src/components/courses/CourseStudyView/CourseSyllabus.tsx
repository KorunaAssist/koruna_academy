import React, { useState } from 'react';
import { Circle, HelpCircle, FileText, Eye } from 'lucide-react';
import type { Course, UserProgress, Lesson } from '../../../services/db';
import { ResourceViewerModal, type ResourceFile } from './ResourceViewerModal';

interface CourseSyllabusProps {
  studyingCourse: Course;
  activeLessonIdx: number;
  setActiveLessonIdx: (idx: number) => void;
  userProgress: UserProgress[];
}

export const CourseSyllabus: React.FC<CourseSyllabusProps> = ({
  studyingCourse,
  activeLessonIdx,
  setActiveLessonIdx,
  userProgress
}) => {
  const [selectedResource, setSelectedResource] = useState<ResourceFile | null>(null);
  const currentProgress = userProgress.find(p => p.courseId === studyingCourse.id);
  const completedLessonsList = currentProgress?.completedLessons || [];

  // Group lessons into modules
  const modules = React.useMemo(() => {
    const map: Record<string, { title: string; lessons: Lesson[] }> = {};
    const order: string[] = [];

    studyingCourse.lessons.forEach(lesson => {
      const moduleId = lesson.moduleId || 'm1';
      const moduleTitle = lesson.moduleTitle || 'Introduction';

      if (!map[moduleId]) {
        map[moduleId] = { title: moduleTitle, lessons: [] };
        order.push(moduleId);
      }
      map[moduleId].lessons.push(lesson);
    });

    return order.map(id => ({
      id,
      title: map[id].title,
      lessons: map[id].lessons
    }));
  }, [studyingCourse.lessons]);

  // Determine module statuses
  const moduleStatuses = React.useMemo(() => {
    const statuses: Record<string, 'completed' | 'in_progress' | 'locked'> = {};
    let foundInProgress = false;

    modules.forEach((mod) => {
      const allLessonsCompleted = mod.lessons.length > 0 && mod.lessons.every(l => completedLessonsList.includes(l.id));

      if (allLessonsCompleted) {
        statuses[mod.id] = 'completed';
      } else if (!foundInProgress) {
        statuses[mod.id] = 'in_progress';
        foundInProgress = true;
      } else {
        statuses[mod.id] = 'locked';
      }
    });

    return statuses;
  }, [modules, completedLessonsList]);

  // Find absolute lesson index for a lesson ID in the flat lessons list
  const getAbsoluteLessonIndex = (lessonId: string) => {
    return studyingCourse.lessons.findIndex(l => l.id === lessonId);
  };

  const pinkThemeColor = 'var(--kc-training-accent, #a82c5d)';

  return (
    <div style={{
      background: '#ffffff',
      border: '1px solid var(--udemy-border)',
      borderRadius: '20px',
      padding: '2rem 1.5rem',
      boxShadow: 'var(--shadow-sm)',
      display: 'flex',
      flexDirection: 'column',
      gap: '1.5rem',
      maxHeight: 'calc(100vh - 120px)',
      overflowY: 'auto',
      width: '100%'
    }}>
      {/* Title Header */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem', borderBottom: '1px solid var(--udemy-border)', paddingBottom: '1rem' }}>
        <h3 style={{
          fontSize: '1.2rem',
          fontWeight: 800,
          color: 'var(--udemy-text)',
          fontFamily: 'var(--font-heading)',
          margin: 0
        }}>
          All Lessons
        </h3>
        <span style={{ fontSize: '0.85rem', color: 'var(--udemy-text-muted)', fontWeight: 500 }}>
          {modules.length} modules · {studyingCourse.lessons.length} lessons
        </span>
      </div>

      {/* Modules & Lessons List */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>
        {modules.map((mod, modIdx) => {
          const status = moduleStatuses[mod.id];
          const isLocked = status === 'locked';

          return (
            <div key={mod.id} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {/* Module Title */}
              <div style={{
                fontSize: '0.75rem',
                fontWeight: 800,
                color: isLocked ? 'var(--udemy-text-muted)' : 'var(--udemy-text-muted)',
                textTransform: 'uppercase',
                letterSpacing: '0.05em'
              }}>
                MODULE {modIdx + 1} - {mod.title.toUpperCase()}
              </div>

              {/* Module Lessons */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                {mod.lessons.map((lesson) => {
                  const lessonAbsIdx = getAbsoluteLessonIndex(lesson.id);
                  const isActive = activeLessonIdx === lessonAbsIdx;
                  const isLessonDone = completedLessonsList.includes(lesson.id);
                  
                  return (
                    <button
                      key={lesson.id}
                      disabled={isLocked}
                      onClick={() => setActiveLessonIdx(lessonAbsIdx)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '0.7rem 0.85rem',
                        borderRadius: '10px',
                        border: 'none',
                        background: isActive ? '#faf0f4' : 'transparent',
                        cursor: isLocked ? 'not-allowed' : 'pointer',
                        textAlign: 'left',
                        width: '100%',
                        transition: 'all 0.2s ease',
                        opacity: isLocked ? 0.5 : 1
                      }}
                      onMouseEnter={(e) => {
                        if (!isActive && !isLocked) {
                          e.currentTarget.style.background = '#f8fafc';
                        }
                      }}
                      onMouseLeave={(e) => {
                        if (!isActive && !isLocked) {
                          e.currentTarget.style.background = 'transparent';
                        }
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', overflow: 'hidden', flex: 1 }}>
                        {/* Circle Status Indicator */}
                        {isLessonDone ? (
                          <img src="/done.png" alt="Done" style={{ width: '16px', height: '16px', objectFit: 'contain', flexShrink: 0 }} />
                        ) : isActive ? (
                          <div style={{
                            width: '16px',
                            height: '16px',
                            borderRadius: '50%',
                            background: pinkThemeColor,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0
                          }}>
                            <div style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#ffffff' }} />
                          </div>
                        ) : (
                          <Circle size={16} style={{ color: '#cbd5e1', flexShrink: 0 }} />
                        )}
                        
                        <span style={{
                          fontSize: '0.85rem',
                          fontWeight: isActive ? 700 : 500,
                          color: isActive ? pinkThemeColor : 'var(--udemy-text)',
                          textOverflow: 'ellipsis',
                          overflow: 'hidden',
                          whiteSpace: 'nowrap'
                        }}>
                          {lesson.title}
                        </span>
                      </div>

                      <span style={{
                        fontSize: '0.75rem',
                        color: 'var(--udemy-text-muted)',
                        marginLeft: '0.5rem',
                        whiteSpace: 'nowrap'
                      }}>
                        {lesson.duration || '10m'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}

        {/* FINAL EVALUATION / QUIZ ITEM */}
        {studyingCourse.quiz && studyingCourse.quiz.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '0.5rem' }}>
            <div style={{
              fontSize: '0.75rem',
              fontWeight: 800,
              color: 'var(--udemy-text-muted)',
              textTransform: 'uppercase',
              letterSpacing: '0.05em'
            }}>
              FINAL ASSESSMENT
            </div>

            <button
              onClick={() => setActiveLessonIdx(studyingCourse.lessons.length)}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '0.75rem 0.85rem',
                borderRadius: '10px',
                border: activeLessonIdx >= studyingCourse.lessons.length ? '2px solid var(--koruna-primary)' : '1px solid var(--udemy-border)',
                background: activeLessonIdx >= studyingCourse.lessons.length ? '#faf0f4' : '#ffffff',
                cursor: 'pointer',
                textAlign: 'left',
                width: '100%',
                transition: 'all 0.2s ease',
                boxShadow: activeLessonIdx >= studyingCourse.lessons.length ? '0 2px 8px rgba(168,44,93,0.12)' : 'none'
              }}
              onMouseEnter={(e) => {
                if (activeLessonIdx < studyingCourse.lessons.length) {
                  e.currentTarget.style.background = '#f8fafc';
                }
              }}
              onMouseLeave={(e) => {
                if (activeLessonIdx < studyingCourse.lessons.length) {
                  e.currentTarget.style.background = '#ffffff';
                }
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', overflow: 'hidden', flex: 1 }}>
                <HelpCircle size={18} style={{ color: pinkThemeColor, flexShrink: 0 }} />
                <span style={{
                  fontSize: '0.85rem',
                  fontWeight: activeLessonIdx >= studyingCourse.lessons.length ? 800 : 600,
                  color: activeLessonIdx >= studyingCourse.lessons.length ? pinkThemeColor : 'var(--udemy-text)',
                  textOverflow: 'ellipsis',
                  overflow: 'hidden',
                  whiteSpace: 'nowrap'
                }}>
                  Course Evaluation Quiz
                </span>
              </div>
              <span style={{
                fontSize: '0.75rem',
                fontWeight: 700,
                color: pinkThemeColor,
                background: '#faf0f4',
                padding: '0.2rem 0.55rem',
                borderRadius: '6px'
              }}>
                {studyingCourse.quiz.length} Qs
              </span>
            </button>
          </div>
        )}

        {/* QUICK COURSE RESOURCES SIDEBAR ITEM */}
        {studyingCourse.attachments && studyingCourse.attachments.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '0.5rem', borderTop: '1px solid var(--udemy-border)', paddingTop: '1.25rem' }}>
            <div style={{
              fontSize: '0.75rem',
              fontWeight: 800,
              color: 'var(--udemy-text-muted)',
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between'
            }}>
              <span>MODULE RESOURCES</span>
              <span style={{ fontSize: '0.7rem', color: pinkThemeColor }}>{studyingCourse.attachments.length} Files</span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
              {studyingCourse.attachments.map((file, fileIdx) => {
                const displayName = file.name.substring(0, file.name.lastIndexOf('.')) || file.name;

                return (
                  <div
                    key={fileIdx}
                    onClick={() => setSelectedResource(file)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '0.5rem 0.65rem',
                      borderRadius: '8px',
                      background: '#f8fafc',
                      border: '1px solid #f1f5f9',
                      cursor: 'pointer',
                      fontSize: '0.8rem',
                      transition: 'all 0.2s ease'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.background = '#f1f5f9'}
                    onMouseLeave={(e) => e.currentTarget.style.background = '#f8fafc'}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', overflow: 'hidden' }}>
                      <FileText size={14} style={{ color: pinkThemeColor, flexShrink: 0 }} />
                      <span style={{
                        fontWeight: 600,
                        color: 'var(--udemy-text)',
                        textOverflow: 'ellipsis',
                        overflow: 'hidden',
                        whiteSpace: 'nowrap'
                      }}>
                        {displayName}
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', color: pinkThemeColor, fontSize: '0.7rem', fontWeight: 700 }}>
                      <Eye size={12} />
                      <span>View</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Render Document Viewer Modal */}
      {selectedResource && (
        <ResourceViewerModal
          file={selectedResource}
          onClose={() => setSelectedResource(null)}
          courseTitle={studyingCourse.title}
        />
      )}
    </div>
  );
};
