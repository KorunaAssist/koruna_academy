import { isSupabaseConfigured,supabase } from '../lib/supabase';
import { emptyPathData,learningPathService,type PathData } from './learningPaths';
import { skillsService,type Skill,type SkillProgress,type SkillRequirement } from './skills';

export interface CareerStage {
  id: string; title: string; description: string;
  course_ids: string[]; roadmap_version_ids: string[];
  skills: { skill_id: string; target_percent: number }[];
}
export interface CareerPath {
  id: string; name: string; description: string; stages: CareerStage[];
  status: 'draft' | 'published' | 'archived'; created_by: string | null; created_at: string;
  all_departments: boolean;
  organization_code: 'KA' | 'KC'; organization_audience: 'KA' | 'KC' | 'shared';
}
export interface CareerGoal { user_id: string; path_id: string; selected_at: string }
export interface CareerWorkspace {
  paths: CareerPath[]; goals: CareerGoal[]; roadmaps: PathData;
  skills: Skill[]; requirements: SkillRequirement[]; progress: SkillProgress[];
  departments: {id:string; name:string}[]; visibility: {career_path_id:string; department_id:string}[];
}

function configured() {
  if (!isSupabaseConfigured()) throw new Error('Connect Supabase to create and track career paths.');
}
function check(error: { message: string; code?: string } | null) {
  if (!error) return;
  if (['42P01','42883','PGRST202','PGRST205'].includes(error.code || '')) {
    throw new Error('Career Paths are not set up yet. Apply 202611030001_career_paths.sql, then retry.');
  }
  throw new Error(error.message);
}
export const careerPathService = {
  async load() {
    configured();
    const results = await Promise.allSettled([
      supabase.from('career_paths').select('*').order('created_at',{ascending:false}),
      supabase.from('career_goals').select('*'),
      supabase.from('departments').select('id,name').order('name'),
      supabase.from('career_path_departments').select('career_path_id,department_id'),
    ]);
    const data = results.map(result => {
      if (result.status === 'rejected') throw result.reason;
      check(result.value.error); return result.value.data || [];
    });
    return { paths: data[0] as CareerPath[],goals: data[1] as CareerGoal[],departments: data[2] as CareerWorkspace['departments'],visibility: data[3] as CareerWorkspace['visibility'] };
  },
  async loadForManager(user: { id?: string; role: string; organizationCode: 'KA' | 'KC' }): Promise<CareerPath[]> {
    configured();
    let query = supabase.from('career_paths').select('*').order('created_at',{ascending:false});
    if (user.role !== 'super_admin') query = query.eq('organization_code',user.organizationCode);
    if (user.role === 'trainer') {
      if (!user.id) return [];
      query = query.eq('created_by',user.id);
    }
    const { data,error } = await query;
    check(error);
    return (data || []) as CareerPath[];
  },
  async loadManagerDepartments(user: { role: string; organizationCode: 'KA' | 'KC' }) {
    let query = supabase.from('departments').select('id,name').order('name');
    if (user.role !== 'super_admin') query = query.eq('organization_code',user.organizationCode);
    const { data,error } = await query;
    check(error);
    return (data || []) as CareerWorkspace['departments'];
  },
  async setVisibility(id: string, all: boolean, departmentIds: string[]) {
    configured();
    const {error} = await supabase.rpc('set_department_visibility',{p_kind:'career_path',p_id:id,p_all:all,p_department_ids:all ? [] : departmentIds});
    check(error);
  },
  async setOrganizationAudience(id: string, audience: 'KA' | 'KC' | 'shared') {
    configured();
    const {error} = await supabase.rpc('set_career_path_organization_audience',{p_path_id:id,p_audience:audience});
    check(error);
  },
  async save(input: { name: string; description: string; stages: CareerStage[]; id?: string; publish: boolean }) {
    configured();
    const {data,error} = await supabase.rpc('save_career_path',{
      p_name:input.name,p_description:input.description,p_stages:input.stages,p_path_id:input.id || null,p_publish:input.publish,
    });
    check(error); if (!data) throw new Error('The career path save was not confirmed.');
    return data as string;
  },
  async archive(id: string) {
    configured(); const {error} = await supabase.rpc('archive_career_path',{p_path_id:id}); check(error);
  },
  async deleteArchived(id: string) { configured(); const {error} = await supabase.rpc('delete_archived_career_path',{p_id:id}); check(error); },
  async setGoal(id: string | null) {
    configured(); const {error} = await supabase.rpc('set_career_goal',{p_path_id:id}); check(error);
  },
};

export async function loadCareerManagerSupportingData(
  user: { id?: string; role: string; organizationCode: 'KA' | 'KC' },
  paths: CareerPath[],
): Promise<Pick<CareerWorkspace,'roadmaps'|'skills'|'requirements'|'progress'|'departments'|'visibility'>> {
  configured();
  const pathIds = paths.map(path => path.id);
  const results = await Promise.all([
    learningPathService.loadForManager(user),
    skillsService.catalogue(),
    supabase.from('skill_lesson_requirements').select('*'),
    careerPathService.loadManagerDepartments(user),
    pathIds.length
      ? supabase.from('career_path_departments').select('career_path_id,department_id').in('career_path_id',pathIds)
      : Promise.resolve({ data: [],error: null }),
  ]);
  const requirements = results[2];
  const visibility = results[4];
  check(requirements.error);
  check(visibility.error);
  return {
    roadmaps: results[0],
    skills: results[1],
    requirements: (requirements.data || []) as SkillRequirement[],
    progress: [],
    departments: results[3],
    visibility: (visibility.data || []) as CareerWorkspace['visibility'],
  };
}

export async function loadCareerWorkspace(): Promise<CareerWorkspace> {
  const career = await careerPathService.load();
  return {...career,roadmaps:emptyPathData,skills:[],requirements:[],progress:[]};
}

export async function loadCareerSupportingData(): Promise<Pick<CareerWorkspace,'roadmaps'|'skills'|'requirements'|'progress'>> {
  const [roadmaps,skills] = await Promise.allSettled([learningPathService.load(),skillsService.dashboard()] as const);
  return {
    roadmaps:roadmaps.status==='fulfilled' ? roadmaps.value : emptyPathData,
    ...(skills.status==='fulfilled' ? skills.value : { skills:[],requirements:[],progress:[] }),
  };
}
