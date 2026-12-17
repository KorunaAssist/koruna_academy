export const USER_ROLES = ['employee', 'team_leader', 'trainer', 'admin', 'super_admin'] as const;
export type UserRole = typeof USER_ROLES[number];
export type Capability = 'viewDashboard' | 'studyCourses' | 'viewTeamReports' | 'assignCourses' | 'approveAssessments' | 'editCourses' | 'manageUsers' | 'systemSettings';

const LEARNING_TABS = new Set(['dashboard', 'home', 'learn', 'catalog', 'catalog_courses', 'my_courses', 'ai_toolkit', 'ai_tools', 'ai_news', 'knowledge_base', 'feed', 'rewards', 'engage', 'career', 'career_path', 'my_koruna', 'learning_path', 'progress', 'certificates', 'skills', 'notifications', 'settings', 'profile']);
const ADMIN_TABS = new Set(['team_reports', 'quiz_scores', 'feedback_reports', 'overview', 'creator', 'inventory', 'document_inventory', 'certificate_templates', 'assignments', 'learning_paths', 'career_paths', 'role_skills', 'skill_catalogue', 'teams', 'users', 'departments', 'permissions', 'settings', 'ai_news_sources']);
const TRAINER_TABS = new Set(['team_reports', 'feedback_reports', 'creator', 'inventory', 'certificate_templates', 'assignments', 'learning_paths', 'career_paths']);

export function isUserRole(value: unknown): value is UserRole {
  return typeof value === 'string' && (USER_ROLES as readonly string[]).includes(value);
}

export function profileRole(value: unknown): UserRole {
  // Only pass the database profile role here. User metadata is never authority.
  return isUserRole(value) ? value : 'employee';
}

export function can(role: unknown, capability: Capability): boolean {
  if (!isUserRole(role)) return false;
  if (role === 'admin' || role === 'super_admin') return true;
  if (capability === 'viewDashboard' || capability === 'studyCourses') return true;
  if (capability === 'viewTeamReports' || capability === 'assignCourses' || capability === 'approveAssessments') return role === 'trainer' || role === 'team_leader';
  if (capability === 'editCourses') return role === 'trainer';
  return false;
}

export function rolePermissions(role: UserRole): Record<Capability, boolean> {
  return Object.fromEntries((['viewDashboard', 'studyCourses', 'viewTeamReports', 'assignCourses', 'approveAssessments', 'editCourses', 'manageUsers', 'systemSettings'] as Capability[]).map(key => [key, can(role, key)])) as Record<Capability, boolean>;
}

export function canAccessTab(role: unknown, tab: string): boolean {
  if (!isUserRole(role)) return false;
  if (tab === 'admin_suite') return role === 'admin' || role === 'super_admin' || role === 'trainer';
  if (tab === 'team_reports') return can(role, 'viewTeamReports');
  return LEARNING_TABS.has(tab);
}

export function safeTab(role: UserRole, tab: string | null): string {
  if (tab && canAccessTab(role, tab)) return tab;
  return role === 'admin' || role === 'super_admin' || role === 'trainer' ? 'admin_suite' : 'dashboard';
}

export function defaultTab(role: UserRole,savedTab: string | null): string {
  const workspace = role==='team_leader' ? 'team_reports' : role==='admin' || role==='super_admin' || role==='trainer' ? 'admin_suite' : 'dashboard';
  return savedTab && savedTab!=='dashboard' && canAccessTab(role,savedTab) ? savedTab : workspace;
}

export function canAccessAdminTab(role: unknown, tab: string): boolean {
  return role === 'admin' || role === 'super_admin' ? ADMIN_TABS.has(tab) : role === 'trainer' && TRAINER_TABS.has(tab);
}

export function canManageCourse(role: unknown, userId: string | undefined, ownerId: string | null | undefined): boolean {
  return role === 'admin' || role === 'super_admin' || (role === 'trainer' && Boolean(userId) && userId === ownerId);
}
