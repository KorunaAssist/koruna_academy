// Pure rules shared by the catalogue start guard and the roadmap display.
export function coursePercent(courseId: string, progress: { courseId: string; progressPercent: number }[]) {
  return Math.max(0,...progress.filter(p => p.courseId === courseId).map(p => Math.min(100,p.progressPercent)));
}
export function learningPathPercent(versionId: string, courses: {version_id: string; course_id: string; required: boolean}[], progress: {courseId: string; progressPercent: number}[]) {
  const values = courses.filter(course => course.version_id===versionId && course.required).map(course => coursePercent(course.course_id,progress));
  if (!values.length) return 0;
  return values.every(value => value>=100) ? 100 : Math.min(99,Math.floor(values.reduce((sum,value) => sum+value,0)/values.length));
}
export function courseCoversPathAudience(courseAudience: 'KA' | 'KC' | 'shared' | undefined, pathAudience: 'KA' | 'KC' | 'shared') {
  return courseAudience === 'shared' || courseAudience === pathAudience;
}
export function missingPrerequisites(courseId: string,
  prerequisites: { course_id: string; prerequisite_course_id: string }[],
  progress: { courseId: string; progressPercent: number; practicalStatus: string }[]) {
  if (coursePercent(courseId,progress) >= 100) return [];
  return prerequisites.filter(p => p.course_id === courseId).map(p => p.prerequisite_course_id)
    .filter(id => !progress.some(p => p.courseId === id && p.progressPercent >= 100 && !['pending','rejected'].includes(p.practicalStatus)));
}
