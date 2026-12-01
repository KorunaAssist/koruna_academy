import { supabase } from '../lib/supabase';

export interface CourseVisibility {
  allDepartments: boolean;
  departmentIds: string[];
  draftCourseId: string;
}

export async function saveCourseVisibility(courseId: string, visibility: CourseVisibility) {
  const { error } = await supabase.rpc('set_department_visibility', {
    p_kind: 'course', p_id: courseId, p_all: visibility.allDepartments,
    p_department_ids: visibility.allDepartments ? [] : visibility.departmentIds
  });
  if (error) throw new Error(`Course saved, but department visibility could not be saved: ${error.message}. Please retry.`);
}
