import { supabase, isSupabaseConfigured } from '../lib/supabase';

export interface LearningPath { id: string; name: string; description: string; created_by: string | null }
export interface PathVersion {
  id: string; path_id: string; version_number: number; name: string; description: string;
  status: 'draft' | 'published' | 'archived';
  all_departments: boolean;
  organization_code: 'KA' | 'KC'; organization_audience: 'KA' | 'KC' | 'shared';
}
export interface PathCourse { version_id: string; course_id: string; position: number; required: boolean }
export interface Prerequisite { course_id: string; prerequisite_course_id: string }
export interface SharedManagerPath { version_id: string; name: string; description: string; version_number: number; organization_code: 'KA' | 'KC' }
export interface PathEnrolment {
  id: string; path_id: string; version_id: string; user_id: string;
  source: 'self' | 'automatic' | 'assigned'; due_at: string | null;
}
export interface PathProgress {
  enrolment_id: string; path_id: string; version_id: string; user_id: string;
  progress_percent: number; completed_courses: number; required_courses: number;
}
export interface PathData {
  paths: LearningPath[]; versions: PathVersion[]; courses: PathCourse[];
  prerequisites: Prerequisite[]; enrolments: PathEnrolment[]; progress: PathProgress[];
  departments: { id: string; name: string }[]; visibility: { version_id: string; department_id: string }[];
}
export const emptyPathData: PathData = { paths: [], versions: [], courses: [], prerequisites: [], enrolments: [], progress: [], departments: [], visibility: [] };

function configured() {
  if (!isSupabaseConfigured()) throw new Error('Connect Supabase to create and join learning roadmaps.');
}
function check(error: { message: string } | null) {
  if (error) throw new Error(error.message);
}
export const learningPathService = {
  async sharedForManager(): Promise<SharedManagerPath[]> {
    configured();
    const {data,error} = await supabase.rpc('get_shared_learning_paths_for_managers');
    check(error);
    return (data || []) as SharedManagerPath[];
  },
  async loadAssignedForUser(userId: string): Promise<{enrolments: PathEnrolment[]; versions: PathVersion[]; courses: PathCourse[]}> {
    configured();
    const enrolmentsResult = await supabase.from('learning_path_enrolments')
      .select('id,path_id,version_id,user_id,source,due_at').eq('user_id',userId).eq('source','assigned');
    check(enrolmentsResult.error);
    const enrolments = (enrolmentsResult.data || []) as PathEnrolment[];
    const versionIds = Array.from(new Set(enrolments.map(item => item.version_id)));
    if (!versionIds.length) return {enrolments,versions:[],courses:[]};
    const [versionsResult,coursesResult] = await Promise.all([
      supabase.from('learning_path_versions').select('id,path_id,version_number,name,description,status,all_departments,organization_code,organization_audience').in('id',versionIds),
      supabase.from('learning_path_courses').select('version_id,course_id,position,required').in('version_id',versionIds),
    ]);
    check(versionsResult.error);check(coursesResult.error);
    return {enrolments,versions:(versionsResult.data || []) as PathVersion[],courses:(coursesResult.data || []) as PathCourse[]};
  },
  async enrolledCourseIds(userId: string): Promise<string[]> {
    configured();
    const { data: enrolments, error } = await supabase.from('learning_path_enrolments').select('version_id').eq('user_id', userId);
    check(error);
    const versions = (enrolments || []).map(row => row.version_id);
    if (!versions.length) return [];
    const { data, error: coursesError } = await supabase.from('learning_path_courses').select('course_id').in('version_id', versions);
    check(coursesError);
    return Array.from(new Set((data || []).map(row => String(row.course_id))));
  },
  async prerequisites(): Promise<Prerequisite[]> {
    if (!isSupabaseConfigured()) return [];
    const { data,error } = await supabase.from('course_prerequisites').select('*');
    check(error);
    return (data || []) as Prerequisite[];
  },
  async loadForLearner(userId?: string): Promise<PathData> {
    configured();
    if (!userId) throw new Error('Unable to identify your account. Please sign in again.');
    // Fetch only this learner's enrolments and readable published versions.
    // In particular, never aggregate the progress view across all learners.
    const [enrolmentsResult,publishedResult,departmentsResult] = await Promise.all([
      supabase.from('learning_path_enrolments').select('id,path_id,version_id,user_id,source,due_at').eq('user_id',userId),
      supabase.from('learning_path_versions').select('id,path_id,version_number,name,description,status,all_departments,organization_code,organization_audience').eq('status','published'),
      supabase.from('departments').select('id,name'),
    ]);
    check(enrolmentsResult.error);check(publishedResult.error);check(departmentsResult.error);
    const enrolments = (enrolmentsResult.data || []) as PathEnrolment[];
    const published = (publishedResult.data || []) as PathVersion[];
    const publishedIds = new Set(published.map(version => version.id));
    const missingIds = Array.from(new Set(enrolments.map(item => item.version_id))).filter(id => !publishedIds.has(id));
    let pinned: PathVersion[] = [];
    if (missingIds.length) {
      const result = await supabase.from('learning_path_versions').select('id,path_id,version_number,name,description,status,all_departments,organization_code,organization_audience').in('id',missingIds);
      check(result.error);pinned = (result.data || []) as PathVersion[];
    }
    const versions = [...published,...pinned];
    const versionIds = versions.map(version => version.id);
    if (!versionIds.length) return {...emptyPathData,enrolments,departments:departmentsResult.data || []};
    const [coursesResult,visibilityResult] = await Promise.all([
      supabase.from('learning_path_courses').select('version_id,course_id,position,required').in('version_id',versionIds),
      supabase.from('learning_path_version_departments').select('version_id,department_id').in('version_id',versionIds),
    ]);
    check(coursesResult.error);check(visibilityResult.error);
    const courses = (coursesResult.data || []) as PathCourse[];
    const courseIds = Array.from(new Set(courses.map(course => course.course_id)));
    let prerequisites: Prerequisite[] = [];
    if (courseIds.length) {
      const result = await supabase.from('course_prerequisites').select('course_id,prerequisite_course_id').in('course_id',courseIds);
      check(result.error);prerequisites = (result.data || []) as Prerequisite[];
    }
    return {...emptyPathData,versions,enrolments,courses,prerequisites,departments:departmentsResult.data || [],visibility:visibilityResult.data || []};
  },
  async load(): Promise<PathData> {
    configured();
    const tables = ['learning_paths','learning_path_versions','learning_path_courses','course_prerequisites','learning_path_enrolments','learning_path_progress','departments','learning_path_version_departments'];
    const results = await Promise.allSettled(tables.map(table => supabase.from(table).select('*')));
    const data = results.map(result => {
      if (result.status === 'rejected') throw new Error('Unable to load learning paths. Please retry.');
      check(result.value.error);
      return result.value.data || [];
    });
    return { paths: data[0], versions: data[1], courses: data[2], prerequisites: data[3], enrolments: data[4], progress: data[5], departments: data[6], visibility: data[7] } as PathData;
  },
  async loadForManager(user: { id?: string; role: string; organizationCode: 'KA' | 'KC' }): Promise<PathData> {
    configured();
    // Resolve the manager's paths first, then fetch related rows only for those
    // paths. In particular, avoid aggregating learning_path_progress for every
    // enrolment in the organisation when opening the management screen.
    let pathsQuery = supabase.from('learning_paths').select('id,name,description,created_by');
    if (user.role !== 'super_admin') pathsQuery = pathsQuery.eq('organization_code', user.organizationCode);
    if (user.role === 'trainer') {
      if (!user.id) return { ...emptyPathData, departments: await this.loadManagerDepartments(user) };
      pathsQuery = pathsQuery.eq('created_by', user.id);
    }
    const [pathsResult,departments] = await Promise.all([pathsQuery,this.loadManagerDepartments(user)]);
    const { data: paths, error: pathsError } = pathsResult;
    check(pathsError);
    const visiblePaths = (paths || []) as LearningPath[];
    const pathIds = visiblePaths.map(path => path.id);
    if (!pathIds.length) return { ...emptyPathData, departments };

    const { data: versions, error: versionsError } = await supabase.from('learning_path_versions')
      .select('id,path_id,version_number,name,description,status,all_departments,organization_code,organization_audience')
      .in('path_id', pathIds);
    check(versionsError);
    const visibleVersions = (versions || []) as PathVersion[];
    const versionIds = visibleVersions.map(version => version.id);
    if (!versionIds.length) return { ...emptyPathData, paths: visiblePaths, departments };

    const coursesResult = await supabase.from('learning_path_courses')
      .select('version_id,course_id,position,required').in('version_id', versionIds);
    check(coursesResult.error);
    const visibleCourses = (coursesResult.data || []) as PathCourse[];
    return {
      paths: visiblePaths,
      versions: visibleVersions,
      courses: visibleCourses,
      prerequisites: [],
      enrolments: [],
      // Enrolments, prerequisites, visibility and aggregate progress are
      // loaded only when the manager opens the relevant path action.
      progress: [],
      departments,
      visibility: [],
    };
  },
  async loadManagerVersionDetails(versionId: string): Promise<Pick<PathData,'courses'|'prerequisites'|'visibility'>> {
    configured();
    const [coursesResult,visibilityResult] = await Promise.all([
      supabase.from('learning_path_courses').select('version_id,course_id,position,required').eq('version_id',versionId),
      supabase.from('learning_path_version_departments').select('version_id,department_id').eq('version_id',versionId),
    ]);
    check(coursesResult.error);
    check(visibilityResult.error);
    const courses = (coursesResult.data || []) as PathCourse[];
    const courseIds = Array.from(new Set(courses.map(course => course.course_id)));
    let prerequisites: Prerequisite[] = [];
    if (courseIds.length) {
      const { data,error } = await supabase.from('course_prerequisites')
        .select('course_id,prerequisite_course_id').in('course_id',courseIds);
      check(error);
      prerequisites = (data || []) as Prerequisite[];
    }
    return { courses,prerequisites,visibility: (visibilityResult.data || []) as PathData['visibility'] };
  },
  async loadManagerEnrolments(pathId: string,versionId?: string): Promise<PathEnrolment[]> {
    configured();
    let query = supabase.from('learning_path_enrolments')
      .select('id,path_id,version_id,user_id,source,due_at').eq('path_id',pathId);
    if (versionId) query = query.eq('version_id',versionId);
    const { data,error } = await query;
    check(error);
    return (data || []) as PathEnrolment[];
  },
  async loadManagerProgress(versionId: string): Promise<PathProgress[]> {
    configured();
    const { data, error } = await supabase.from('learning_path_progress')
      .select('enrolment_id,path_id,version_id,user_id,progress_percent,completed_courses,required_courses')
      .eq('version_id', versionId);
    check(error);
    return (data || []) as PathProgress[];
  },
  async loadManagerDepartments(user: { role: string; organizationCode: 'KA' | 'KC' }) {
    let query = supabase.from('departments').select('id,name');
    if (user.role !== 'super_admin') query = query.eq('organization_code', user.organizationCode);
    const { data, error } = await query;
    check(error);
    return (data || []) as PathData['departments'];
  },
  async setVisibility(versionId: string, all: boolean, departmentIds: string[]) {
    configured();
    const { error } = await supabase.rpc('set_department_visibility', { p_kind:'learning_path', p_id:versionId, p_all:all, p_department_ids:all ? [] : departmentIds });
    check(error);
  },
  async setOrganizationAudience(versionId: string,audience: 'KA' | 'KC' | 'shared') {
    configured();
    const { error } = await supabase.rpc('set_learning_path_organization_audience',{p_version_id:versionId,p_audience:audience});
    check(error);
  },
  async saveDraft(input: { name: string; description: string; versionId: string | null;
    courses: { course_id: string; required: boolean }[];
    prerequisites: { course_id: string; prerequisite_course_ids: string[] }[] }): Promise<string> {
    configured();
    const { data, error } = await supabase.rpc('save_learning_path_draft', {
      p_name: input.name, p_description: input.description, p_courses: input.courses,
      p_version_id: input.versionId, p_prerequisites: input.prerequisites,
    });
    check(error);
    if (!data) throw new Error('The roadmap save was not confirmed.');
    return data as string;
  },
  async setStatus(versionId: string, status: 'published' | 'archived') {
    configured();
    const { data, error } = await supabase.from('learning_path_versions').update({ status }).eq('id',versionId).select('id').single();
    check(error);
    if (!data) throw new Error('The roadmap status could not be changed.');
  },
  async clone(versionId: string): Promise<string> {
    configured();
    const { data, error } = await supabase.rpc('clone_learning_path_version', { p_version_id: versionId });
    check(error);
    if (!data) throw new Error('The new draft could not be created.');
    return data as string;
  },
  async enrol(pathId: string, userId?: string, dueAt?: string) {
    configured();
    const { error } = await supabase.rpc('enrol_learning_path', {
      p_path_id: pathId, ...(userId ? { p_user_id: userId } : {}), ...(dueAt ? { p_due_at: dueAt } : {}),
    });
    check(error);
  },
  async setAssignment(pathId: string,userId: string,dueAt?: string,remove = false) {
    configured();
    const { error } = await supabase.rpc('set_learning_path_assignment', {
      p_path_id:pathId,p_user_id:userId,p_due_at:dueAt || null,p_remove:remove,
    });
    check(error);
  },
  async moveLearnerToLatestVersion(pathId: string,userId: string) {
    configured();
    const { error } = await supabase.rpc('move_learning_path_learner_to_latest_version', { p_path_id:pathId,p_user_id:userId });
    check(error);
  },
  async restoreVersion(versionId: string) {
    configured();
    const { error } = await supabase.rpc('restore_learning_path_version', { p_version_id:versionId });
    check(error);
  },
  async deleteArchivedVersion(versionId: string) {
    configured();
    const { error } = await supabase.rpc('delete_archived_learning_path_version', { p_version_id:versionId });
    check(error);
  },
};
