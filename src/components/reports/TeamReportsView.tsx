import { useEffect,useState } from 'react';
import { BarChart3,RefreshCw,Send } from 'lucide-react';
import type { UserSessionData } from '../../services/auth';
import { teamReportsService,emptyTeamReport,type TeamReport,type ReportLearner } from '../../services/teamReports';
import { teamReportMetrics,learnerLearningStatus,groupTeamOverview } from '../../services/teamReportMetrics';
import { TeamOverviewGroups } from './TeamOverviewGroups';
import { TrainerTeamManager } from './TrainerTeamManager';
import { AdminTrainerTeams } from './AdminTrainerTeams';
import '../courses/learningPaths.css';
import './teamReports.css';

type Tab = 'overview' | 'assignments' | 'practicals' | 'teams' | 'trainer_teams';
export function TeamReportsView({ userSession,onChanged,initialTab = 'overview' }: { userSession: UserSessionData; onChanged?: () => Promise<void>; initialTab?: Tab }) {
  const canManageTeams = userSession.role==='admin' || userSession.role==='trainer' || userSession.role==='team_leader';
  const [data,setData] = useState<TeamReport>(emptyTeamReport);
  const [loading,setLoading] = useState(true);
  const [refreshing,setRefreshing] = useState(false);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [message,setMessage] = useState('');
  const [tab,setTab] = useState<Tab>(() => initialTab==='teams' && !canManageTeams ? 'overview' : initialTab);
  const [query,setQuery] = useState('');
  const [department,setDepartment] = useState('');
  const [manager,setManager] = useState('');
  const [roadmap,setRoadmap] = useState('');
  const [status,setStatus] = useState('');
  const [assignment,setAssignment] = useState({ userIds: [] as string[],kind: 'course' as 'course' | 'path',itemId: '',deadline: '' });
  const [selectingEmployees,setSelectingEmployees] = useState(false);
  const [employeeSearch,setEmployeeSearch] = useState('');
  const [assignmentDepartmentFilter,setAssignmentDepartmentFilter] = useState('all');
  const [team,setTeam] = useState({ managerId: '',memberIds: [] as string[] });
  const [selectingTeamEmployees,setSelectingTeamEmployees] = useState(false);
  const [teamEmployeeSearch,setTeamEmployeeSearch] = useState('');
  const [expandedTeamManagers,setExpandedTeamManagers] = useState<string[]>([]);
  const [teamMembershipSearch,setTeamMembershipSearch] = useState('');
  const [teamMembershipDepartment,setTeamMembershipDepartment] = useState('all');
  const [teamMembershipFilterModal,setTeamMembershipFilterModal] = useState(false);
  const [draftTeamMembershipDepartment,setDraftTeamMembershipDepartment] = useState('all');
  const [feedback,setFeedback] = useState<Record<string,string>>({});
  const [reviewStatus,setReviewStatus] = useState('pending');
  useEffect(() => {
    let active = true;
    teamReportsService.load(userSession.role==='admin' || userSession.role==='trainer').then(result => { if (active) setData(result); })
      .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'Unable to load the report.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  },[userSession.id]);
  const refresh = async () => {
    setRefreshing(true); setError('');
    try { setData(await teamReportsService.load(userSession.role==='admin' || userSession.role==='trainer')); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to refresh the report.'); }
    finally { setRefreshing(false); }
  };
  const run = async (work: () => Promise<void>,success: string) => {
    setBusy(true); setError(''); setMessage('');
    try {
      await work(); setMessage(success);
      setData(await teamReportsService.load(userSession.role==='admin' || userSession.role==='trainer'));
      if (onChanged) await onChanged();
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to complete the action.'); }
    finally { setBusy(false); }
  };
  const isAdminOverview = (userSession.role==='admin' || userSession.role==='trainer') && tab==='overview';
  const employeeIds = new Set(data.team_candidates.map(person => person.id));
  const eligibleEmployees = data.learners.filter(learner => employeeIds.has(learner.id));
  const leaderIds = new Set(data.managers.map(person => person.id));
  const teamMemberIds = new Set(data.team_members.filter(member => leaderIds.has(member.manager_id)).map(member => member.member_id));
  const scopedLearners = isAdminOverview ? eligibleEmployees.filter(learner => teamMemberIds.has(learner.id)) : data.learners;
  const filterPeople = isAdminOverview ? [...scopedLearners,...data.leader_progress] : scopedLearners;
  const departments = [...new Set(filterPeople.map(l => l.department).filter(Boolean))].sort();
  const paths = [...new Map(filterPeople.flatMap(l => l.paths.map(p => [p.path_id,p.name] as const))).entries()];
  const visible = scopedLearners.filter(l => `${l.name} ${l.email}`.toLowerCase().includes(query.toLowerCase())
    && (!department || l.department===department)
    && (!manager || data.team_members.some(t => t.manager_id===manager && t.member_id===l.id))
    && (!roadmap || l.paths.some(p => p.path_id===roadmap))
    && (!status || (status==='overdue' ? l.courses.some(c => c.overdue) || l.paths.some(p => p.overdue)
      : learnerLearningStatus(l)===status)));
  const visibleLeaders = data.leader_progress.filter(l => `${l.name} ${l.email}`.toLowerCase().includes(query.toLowerCase())
    && (!department || l.department===department) && (!manager || l.id===manager)
    && (!roadmap || l.paths.some(p => p.path_id===roadmap))
    && (!status || (status==='overdue' ? l.courses.some(c => c.overdue) || l.paths.some(p => p.overdue) : learnerLearningStatus(l)===status)));
  const metrics = teamReportMetrics(visible,data.practicals);
  const assignmentDepartments = [...new Set(data.assignment_learners.map(person => person.department).filter(Boolean))].sort((a,b) => a.localeCompare(b));
  const matchingEmployees = data.assignment_learners.filter(person =>
    `${person.name} ${person.email}`.toLowerCase().includes(employeeSearch.trim().toLowerCase())
    && (userSession.role==='admin' || userSession.role==='trainer' ? assignmentDepartmentFilter==='all' || person.department===assignmentDepartmentFilter : true)
  );
  const allMatchingSelected = matchingEmployees.length > 0 && matchingEmployees.every(person => assignment.userIds.includes(person.id));
  const selectedAssignmentPeople = data.assignment_learners.filter(person => assignment.userIds.includes(person.id));
  const selectedAssignmentDepartments = [...new Set(selectedAssignmentPeople.map(person => person.department?.trim()).filter(Boolean))];
  const assignmentHasMissingDepartment = selectedAssignmentPeople.some(person => !person.department?.trim());
  const trainingVisibleToSelectedEmployees = (options: typeof data.assignable_courses) => !selectedAssignmentPeople.length ? options : options.filter(option => {
    if (option.all_departments) return true;
    const visibleDepartments = new Set((option.departments || []).map(name => name.trim().toLocaleLowerCase()));
    return !assignmentHasMissingDepartment && selectedAssignmentDepartments.length > 0
      && selectedAssignmentDepartments.every(name => visibleDepartments.has(name.toLocaleLowerCase()));
  });
  const assignableCoursesForSelection = trainingVisibleToSelectedEmployees(data.assignable_courses);
  const assignablePathsForSelection = trainingVisibleToSelectedEmployees(data.assignable_paths);
  const activeTeamManagerId = userSession.role === 'team_leader' ? userSession.id : team.managerId;
  const activeTeamManager = data.managers.find(person => person.id === activeTeamManagerId);
  const managerDepartment = activeTeamManager?.department?.trim().toLocaleLowerCase() || '';
  const assignedTeamMemberIds = new Set(data.team_members.map(member => member.member_id));
  const teamCandidates = data.team_candidates.filter(person => {
    const department = person.department?.trim().toLocaleLowerCase() || '';
    const sameDepartment = !!managerDepartment && !!department && department === managerDepartment;
    return sameDepartment && !assignedTeamMemberIds.has(person.id);
  });
  const matchingTeamEmployees = teamCandidates.filter(person => `${person.name} ${person.email}`.toLowerCase().includes(teamEmployeeSearch.trim().toLowerCase()));
  const allTeamEmployeesSelected = matchingTeamEmployees.length > 0 && matchingTeamEmployees.every(person => team.memberIds.includes(person.id));
  const teamMembershipCards = data.managers.map(person => ({
    manager: person,
    members: data.team_members.filter(member => member.manager_id === person.id)
      .map(member => ({ ...member, person: data.team_candidates.find(candidate => candidate.id === member.member_id) }))
  })).filter(group => userSession.role === 'team_leader' ? group.manager.id === userSession.id : true);
  const membershipDepartments = [...new Set(teamMembershipCards.map(group => group.manager.department || 'No department'))].sort((a,b) => a.localeCompare(b));
  const visibleTeamMembershipCards = teamMembershipCards.filter(group => {
    const search = teamMembershipSearch.trim().toLocaleLowerCase();
    const matchesDepartment = teamMembershipDepartment === 'all' || (group.manager.department || 'No department') === teamMembershipDepartment;
    const matchesSearch = !search || `${group.manager.name} ${group.manager.department} ${group.members.map(member => `${member.person?.name || ''} ${member.person?.email || ''}`).join(' ')}`.toLocaleLowerCase().includes(search);
    return matchesDepartment && matchesSearch;
  });
  const selectedTeamLeaderName = data.managers.find(person => person.id === activeTeamManagerId)?.name || 'the team';
  const selectedEmployeeNames = team.memberIds.map(id => data.team_candidates.find(person => person.id === id)?.name).filter((name): name is string => !!name);
  const teamAddedMessage = selectedEmployeeNames.length === 1
    ? `${selectedEmployeeNames[0]} joined ${selectedTeamLeaderName}'s team.`
    : `${selectedEmployeeNames.slice(0,-1).join(', ')} and ${selectedEmployeeNames.at(-1)} joined ${selectedTeamLeaderName}'s team.`;
  const groupedTeams = groupTeamOverview(data.managers,data.team_members,eligibleEmployees,visible,manager);
  const date = (value: string | null) => value ? new Date(value).toLocaleDateString('en-SG',{ timeZone: 'Asia/Singapore' }) : 'No deadline';
  const reminder = (learner: ReportLearner,kind: 'course' | 'path',id: string,last: string | null) => <span className="tr-reminder">
    <button className="lp-button" disabled={busy || refreshing || !!last && Date.now()-new Date(last).getTime()<60000} onClick={() => run(() => teamReportsService.remind(learner.id,kind,id),'Reminder saved in the employee’s notifications.')}><Send size={13}/> Remind</button>
    {last && <small>Last sent {new Date(last).toLocaleString('en-SG',{ timeZone: 'Asia/Singapore' })}</small>}
  </span>;
  const renderLearner = (learner: ReportLearner, readOnly = false) => <article className="lp-panel lp-stack" key={learner.id}>
          <div className="lp-toolbar"><div><h2>{learner.name}</h2><p className="lp-muted">{learner.email} · {learner.department || 'No department'}</p></div>{!readOnly && <button className="lp-button" onClick={() => { setAssignment({ userIds: [learner.id],kind: 'course',itemId: '',deadline: '' }); setTab('assignments'); }}>Assign Training</button>}</div>
          <details open><summary>Courses ({learner.courses.length})</summary><div className="tr-table-wrap"><table className="tr-table"><thead><tr><th>Course</th><th>Progress</th><th>Quiz</th><th>Deadline</th><th>Actions</th></tr></thead><tbody>
            {learner.courses.map(course => <tr key={course.course_id}><td><strong>{course.title}</strong><small>{course.code} · {course.assigned ? 'Assigned' : 'Self-started / roadmap'}</small></td><td><progress max={100} value={course.percent} aria-label={`${course.title} progress`}/>{course.percent}%</td><td>{course.quiz_score===null ? '—' : `${course.quiz_score}%`}</td><td><span className={course.overdue ? 'tr-overdue' : ''}>{date(course.due_at)}{course.overdue ? ' · Overdue' : ''}</span></td><td><div className="lp-actions">{!readOnly && reminder(learner,'course',course.course_id,course.last_reminder_at)}{!readOnly && course.assigned && course.can_assign && <button className="lp-button" disabled={busy} onClick={() => run(() => teamReportsService.assign(learner.id,'course',course.course_id,undefined,true),'Course assignment removed; learning progress is retained.')}>Unassign</button>}</div></td></tr>)}
          </tbody></table>{!learner.courses.length && <p className="lp-muted">No course activity yet.</p>}</div></details>
          <details><summary>Learning paths ({learner.paths.length})</summary><div className="lp-stack">{learner.paths.map(path => <div className="tr-training-row" key={path.path_id}><div><strong>{path.name}</strong><small>Version {path.version_number} · {path.source} · {path.completed}/{path.required} required courses</small><span className={path.overdue ? 'tr-overdue' : 'lp-muted'}>{date(path.due_at)}{path.overdue ? ' · Overdue' : ''}</span></div><strong>{path.percent}%</strong><div className="lp-actions">{!readOnly && reminder(learner,'path',path.path_id,path.last_reminder_at)}{!readOnly && path.source==='assigned' && path.can_assign && <button className="lp-button" disabled={busy} onClick={() => run(() => teamReportsService.assign(learner.id,'path',path.path_id,undefined,true),'Roadmap assignment removed; enrolment and learning progress are retained.')}>Unassign</button>}</div></div>)}{!learner.paths.length && <p className="lp-muted">No roadmap enrolments yet.</p>}</div></details>
          <details><summary>Skill learning progress ({learner.skills.length})</summary><p className="lp-muted">Skill percentages measure required training completed, not trainer verification.</p><div className="tr-skill-grid">{learner.skills.map(skill => <div className="tr-skill" key={skill.skill_id}><strong>{skill.name}</strong><progress max={100} value={skill.percent} aria-label={`${skill.name} learning progress`}/><span>{skill.percent}% · {skill.completed}/{skill.required} required lessons</span></div>)}{!learner.skills.length && <p className="lp-muted">No linked skills in this reporting scope.</p>}</div></details>
        </article>;
  return <section className="lp-workspace lp-learner tr-page" aria-labelledby="team-report-title">
    <header className="lp-heading"><div><span className="lp-eyebrow">LEARNING OPERATIONS</span><h1 id="team-report-title">Team Reports</h1><p>{userSession.role==='admin' ? 'Learning progress across all employees.' : userSession.role==='team_leader' ? 'Learning progress for employees assigned to your team.' : 'Progress in the courses and roadmaps you manage.'}</p></div><BarChart3 size={42}/></header>
    <div className="lp-toolbar"><p className="lp-muted">{data.generated_at ? `Updated ${new Date(data.generated_at).toLocaleString('en-SG',{ timeZone: 'Asia/Singapore' })}` : 'Loading authorised report data.'}</p><button className="lp-button" disabled={busy || refreshing} onClick={() => void refresh()}><RefreshCw size={15}/>{refreshing ? 'Refreshing…' : 'Refresh Report'}</button></div>
    {loading && <p role="status">Loading team reports…</p>}
    {error && <p className="lp-alert" role="alert">{error}</p>}{message && <p className="lp-notice" role="status">{message}</p>}
    {!loading && <>
      <nav className="tr-tabs" aria-label="Report sections">{(['overview','assignments','practicals',...(canManageTeams ? ['teams'] : []),...(userSession.role==='admin' ? ['trainer_teams'] : [])] as Tab[]).map(item => <button className={`lp-button ${tab===item ? 'primary' : ''}`} key={item} aria-current={tab===item ? 'page' : undefined} onClick={() => setTab(item)}>{({overview:'Team Overview',assignments:'Assign Training',practicals:'Practical Reviews',teams:userSession.role==='admin' ? 'Manage Teams' : 'Manage My Team',trainer_teams:'Manage Trainer Teams'})[item]}</button>)}</nav>
      {(tab==='overview' || tab==='practicals') && <div className="tr-filters">
        <label className="lp-field">Employee<input type="search" placeholder="Search name or email" value={query} onChange={e => setQuery(e.target.value)}/></label>
        <label className="lp-field">Department<select value={department} onChange={e => setDepartment(e.target.value)}><option value="">All departments</option>{departments.map(d => <option key={d}>{d}</option>)}</select></label>
        {(userSession.role==='admin' || userSession.role==='trainer') && !!data.managers.length && <label className="lp-field">Team leader<select value={manager} onChange={e => setManager(e.target.value)}><option value="">All teams</option>{data.managers.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</select></label>}
        <label className="lp-field">Roadmap<select value={roadmap} onChange={e => setRoadmap(e.target.value)}><option value="">All roadmaps</option>{paths.map(([id,name]) => <option key={id} value={id}>{name}</option>)}</select></label>
        <label className="lp-field">Learning status<select value={status} onChange={e => setStatus(e.target.value)}><option value="">All statuses</option><option value="not_started">Not started</option><option value="in_progress">In progress</option><option value="completed">Completed</option><option value="overdue">Overdue</option></select></label>
      </div>}
      {tab==='overview' && <>
        <div className="tr-stats">{[['Employees',metrics.learners],['Average course progress',`${metrics.average}%`],['Overdue assignments',metrics.overdue],['Pending practical reviews',metrics.pending]].map(([label,value]) => <article className="lp-panel" key={label}><span className="lp-muted">{label}</span><strong>{value}</strong></article>)}</div>
        <p className="lp-muted">Average is across the displayed employees’ course records, including assigned, self-started, and roadmap courses. Repeated application records count as one course.</p>
        {!isAdminOverview && !visible.length && <div className="lp-empty">{data.learners.length ? 'No employees match these filters.' : userSession.role==='team_leader' ? 'No employees are assigned to your team yet. Open Manage My Team to select your members.' : 'No employee learning activity is available in your reporting scope yet.'}</div>}
        {isAdminOverview ? <TeamOverviewGroups groups={groupedTeams} leaders={visibleLeaders} renderLeader={leader => renderLearner(leader,true)} renderMember={learner => renderLearner(learner)} /> : visible.map(learner => renderLearner(learner))}
        {userSession.role==='admin' && <AdminTrainerTeams/>}
      </>}
      {tab==='assignments' && <form className="lp-panel lp-stack" onSubmit={e => { e.preventDefault(); void (async () => {
        const visibleTraining = assignment.kind==='course' ? assignableCoursesForSelection : assignablePathsForSelection;
        if (!assignment.userIds.length || !assignment.itemId) { setError('Choose at least one employee and training.'); return; }
        if (!visibleTraining.some(option => option.id===assignment.itemId)) { setError('That training is not available to every selected employee’s department. Choose another training or adjust the employee selection.'); return; }
        setBusy(true); setError(''); setMessage('');
        try {
          const results = await Promise.allSettled(assignment.userIds.map(id => teamReportsService.assign(id,assignment.kind,assignment.itemId,assignment.deadline ? new Date(`${assignment.deadline}T23:59:59+08:00`).toISOString() : undefined)));
          const failures = assignment.userIds.flatMap((id,index) => {
            const result = results[index];
            if (result.status !== 'rejected') return [];
            const person = data.assignment_learners.find(candidate => candidate.id === id);
            const reason = result.reason instanceof Error
              ? result.reason.message
              : typeof result.reason === 'object' && result.reason && 'message' in result.reason
                ? String(result.reason.message)
                : String(result.reason);
            return [`${person?.name || id}: ${reason}`];
          });
          const failed = assignment.userIds.filter((_,index) => results[index].status === 'rejected');
          setAssignment(previous => ({ ...previous,userIds: failed,...(!failed.length ? { itemId:'',deadline:'' } : {}) }));
          if (failed.length) setError(`${results.length-failed.length} assignments saved; ${failed.length} failed. ${failures.join(' ')}`);
          else setMessage(`Training assigned to ${results.length} employee${results.length === 1 ? '' : 's'}.`);
          setData(await teamReportsService.load(userSession.role==='admin' || userSession.role==='trainer'));
          if (onChanged) await onChanged();
        } catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to refresh the report.'); }
        finally { setBusy(false); }
      })(); }}>
        <h2>Assign Training</h2>{userSession.role==='team_leader' && <p className="lp-muted">You can assign only courses and learning paths shared with your department, and only to your team members.</p>}<div><button type="button" className="lp-button" disabled={busy} onClick={() => setSelectingEmployees(true)}>Select employees · {assignment.userIds.length} selected</button></div>
        {!!assignment.userIds.length && <p className="lp-muted">Training is filtered by the selected employees’ departments{selectedAssignmentDepartments.length ? `: ${selectedAssignmentDepartments.join(', ')}` : ''}. Only training available to all selected departments can be assigned.</p>}
        {selectingEmployees && <div className="lp-overlay" onClick={() => setSelectingEmployees(false)}><section className="lp-dialog lp-stack tr-employee-dialog" role="dialog" aria-modal="true" aria-labelledby="tr-employee-title" onClick={event => event.stopPropagation()} onKeyDown={event => { if (event.key === 'Escape') setSelectingEmployees(false); }}><div className="lp-toolbar"><h2 id="tr-employee-title">Select employees</h2><button type="button" className="lp-icon" aria-label="Close employee selection" onClick={() => setSelectingEmployees(false)}>×</button></div><label className="lp-field">Search employees<input type="search" placeholder="Search name or email" value={employeeSearch} onChange={event => setEmployeeSearch(event.target.value)}/></label>{(userSession.role==='admin' || userSession.role==='trainer') && <div className="lp-stack"><strong>Department</strong><div className="tr-filter-chips" role="group" aria-label="Filter employees by department"><button type="button" className={assignmentDepartmentFilter==='all' ? 'selected' : ''} aria-pressed={assignmentDepartmentFilter==='all'} onClick={() => setAssignmentDepartmentFilter('all')}>All departments</button>{assignmentDepartments.map(department => <button type="button" key={department} className={assignmentDepartmentFilter===department ? 'selected' : ''} aria-pressed={assignmentDepartmentFilter===department} onClick={() => setAssignmentDepartmentFilter(assignmentDepartmentFilter===department ? 'all' : department)}>{department}</button>)}</div></div>}<div className="lp-toolbar"><span>{assignment.userIds.length} selected · {matchingEmployees.length} shown</span><button type="button" className="lp-button" disabled={!matchingEmployees.length} onClick={() => setAssignment(previous => ({ ...previous,itemId:'',userIds:allMatchingSelected ? previous.userIds.filter(id => !matchingEmployees.some(person => person.id === id)) : Array.from(new Set([...previous.userIds,...matchingEmployees.map(person => person.id)])) }))}>{allMatchingSelected ? 'Deselect All Shown' : 'Select All Shown'}</button></div><div className="tr-assign-list">{matchingEmployees.map(person => <label className="lp-check" key={person.id}><input type="checkbox" checked={assignment.userIds.includes(person.id)} onChange={event => setAssignment(previous => ({ ...previous,itemId:'',userIds:event.target.checked ? [...previous.userIds,person.id] : previous.userIds.filter(id => id !== person.id) }))}/><span>{person.name}<small>{person.email}{person.department ? ` · ${person.department}` : ''}</small></span></label>)}{!matchingEmployees.length && <p className="lp-muted">No employees match your search and department filter.</p>}</div><div className="lp-actions"><button type="button" className="lp-button primary" onClick={() => setSelectingEmployees(false)}>Done</button></div></section></div>}
        <div className="tr-filters">
          <label className="lp-field">Training type<select disabled={busy} value={assignment.kind} onChange={e => setAssignment({ ...assignment,kind: e.target.value as 'course' | 'path',itemId: '' })}><option value="course">Course</option><option value="path">Learning path</option></select></label>
          <label className="lp-field">Training<select required disabled={busy} value={assignment.itemId} onChange={e => setAssignment({ ...assignment,itemId: e.target.value })}><option value="">Choose training</option>{(assignment.kind==='course' ? assignableCoursesForSelection : assignablePathsForSelection).map(option => <option key={option.id} value={option.id}>{option.name}</option>)}</select>{!!assignment.userIds.length && !(assignment.kind==='course' ? assignableCoursesForSelection : assignablePathsForSelection).length && <small>No training is available to all selected employees’ departments.</small>}</label>
          <label className="lp-field">Deadline (optional)<input type="date" disabled={busy} value={assignment.deadline} onChange={e => setAssignment({ ...assignment,deadline: e.target.value })}/></label></div>
        <p className="lp-muted">Courses default to seven days if no deadline is selected. Roadmap deadlines are optional. Existing progress and pinned roadmap versions are preserved.</p><div><button className="lp-button primary" disabled={busy || !data.assignment_learners.length}>{busy ? 'Assigning…' : 'Assign Training'}</button></div>
      </form>}
      {tab==='practicals' && <section className="lp-stack"><label className="lp-field lp-search">Review status<select value={reviewStatus} onChange={e => setReviewStatus(e.target.value)}><option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Needs revision</option><option value="">All reviews</option></select></label>
        {data.practicals.filter(p => visible.some(l => l.id===p.user_id) && (!reviewStatus || p.status===reviewStatus)).map(practical => <article className="lp-panel lp-stack" key={practical.id}><div className="lp-toolbar"><div><h2>{practical.course_title}</h2><p className="lp-muted">{practical.user_name} · {practical.date_submitted}</p></div><span className="lp-badge">{practical.status}</span></div><p className="tr-submission">{practical.submission_text}</p>
          {practical.status==='pending' ? <><label className="lp-field">Feedback (required when requesting changes)<textarea rows={3} disabled={busy} value={feedback[practical.id] || ''} onChange={e => setFeedback({ ...feedback,[practical.id]: e.target.value })}/></label><div className="lp-actions"><button className="lp-button primary" disabled={busy} onClick={() => run(() => teamReportsService.review(practical.id,'approved',feedback[practical.id] || ''),'Practical approved. The learner’s practical status has been updated.')}>Approve</button><button className="lp-button" disabled={busy} onClick={() => run(() => teamReportsService.review(practical.id,'rejected',feedback[practical.id] || ''),'Submission returned for revision.')}>Request Changes</button></div></> : <div>{practical.review_feedback && <p className="lp-muted">Feedback: {practical.review_feedback}</p>}{practical.reviewer_name && <small>Reviewed by {practical.reviewer_name}{practical.reviewed_at ? ` · ${date(practical.reviewed_at)}` : ''}</small>}</div>}
        </article>)}
        {!data.practicals.some(p => visible.some(l => l.id===p.user_id) && (!reviewStatus || p.status===reviewStatus)) && <p className="lp-empty">No practical submissions match these filters.</p>}
      </section>}
      {tab==='teams' && userSession.role==='trainer' && <TrainerTeamManager/>}
      {tab==='trainer_teams' && userSession.role==='admin' && <AdminTrainerTeams manage/>}
      {tab==='teams' && canManageTeams && userSession.role!=='trainer' && <section className="lp-stack">
        <form className="lp-panel lp-stack" onSubmit={e => { e.preventDefault(); void run(async () => {
          if (!activeTeamManagerId || !team.memberIds.length) throw new Error('Select a team leader and at least one employee.');
          const results = await Promise.allSettled(team.memberIds.map(memberId => teamReportsService.setTeam(activeTeamManagerId,memberId)));
          const failedIds = team.memberIds.filter((_,index) => results[index].status === 'rejected');
          const failureDetails = team.memberIds.flatMap((memberId,index) => {
            const result = results[index];
            if (result.status !== 'rejected') return [];
            const person = data.team_candidates.find(candidate => candidate.id === memberId);
            const reason = result.reason instanceof Error ? result.reason.message : String(result.reason);
            return [`${person?.name || memberId}: ${reason}`];
          });
          setTeam(previous => ({ ...previous,memberIds: failedIds }));
          setData(await teamReportsService.load(userSession.role==='admin' || userSession.role==='trainer'));
          if (onChanged) await onChanged();
          if (failedIds.length) throw new Error(`${results.length-failedIds.length} employees added; ${failedIds.length} failed. ${failureDetails.join(' ')}`);
        },teamAddedMessage); }}>
          <h2>{userSession.role==='team_leader' ? 'Select your team members' : 'Assign a team member'}</h2>
          <p className="lp-muted">{userSession.role==='team_leader' ? 'Add employees from your own department to your team to view their progress and assign department-shared training. You can also remove your own memberships.' : 'Choose a team leader and employees from that leader’s department to add.'} Adding an employee does not remove them from any other team.</p>
          <div className="tr-filters">
            {userSession.role!=='team_leader' ? <label className="lp-field">Team leader<select required disabled={busy} value={team.managerId} onChange={e => { setTeam({ managerId: e.target.value,memberIds: [] }); setTeamEmployeeSearch(''); }}><option value="">Choose team leader</option>{data.managers.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</select></label> : <p>Team leader: <strong>{userSession.name}</strong></p>}
            <div className="lp-field"><span>Employees{userSession.role!=='team_leader' && activeTeamManager ? ` · ${activeTeamManager.department || 'No department assigned'}` : ''}</span><button type="button" className="lp-button" disabled={busy || !activeTeamManagerId || !teamCandidates.length} onClick={() => setSelectingTeamEmployees(true)}>Select employees · {team.memberIds.length} selected</button></div>
          </div>
          <div><button className="lp-button primary" disabled={busy || !activeTeamManagerId || !team.memberIds.length}>Add Team Members</button></div>
          {activeTeamManagerId && !managerDepartment && userSession.role!=='team_leader' && <p className="lp-alert">Assign a department to this team leader before adding employees.</p>}
          {!data.managers.length && <p className="lp-muted">Create or promote a team leader in User Directory first.</p>}
          {selectingTeamEmployees && <div className="lp-overlay" onClick={() => setSelectingTeamEmployees(false)}><section className="lp-dialog lp-stack tr-employee-dialog" role="dialog" aria-modal="true" aria-labelledby="tr-team-employee-title" onClick={event => event.stopPropagation()} onKeyDown={event => { if (event.key === 'Escape') setSelectingTeamEmployees(false); }}><div className="lp-toolbar"><h2 id="tr-team-employee-title">Select employees</h2><button type="button" className="lp-icon" aria-label="Close employee selection" onClick={() => setSelectingTeamEmployees(false)}>×</button></div><label className="lp-field">Search employees<input type="search" placeholder="Search name or email" value={teamEmployeeSearch} onChange={event => setTeamEmployeeSearch(event.target.value)}/></label><div className="lp-toolbar"><span>{team.memberIds.length} selected · {matchingTeamEmployees.length} shown</span><button type="button" className="lp-button" disabled={!matchingTeamEmployees.length} onClick={() => setTeam(previous => ({ ...previous,memberIds:allTeamEmployeesSelected ? previous.memberIds.filter(id => !matchingTeamEmployees.some(person => person.id === id)) : Array.from(new Set([...previous.memberIds,...matchingTeamEmployees.map(person => person.id)])) }))}>{allTeamEmployeesSelected ? 'Deselect All Shown' : 'Select All Shown'}</button></div><div className="tr-assign-list">{matchingTeamEmployees.map(person => <label className="lp-check" key={person.id}><input type="checkbox" checked={team.memberIds.includes(person.id)} onChange={event => setTeam(previous => ({ ...previous,memberIds:event.target.checked ? [...previous.memberIds,person.id] : previous.memberIds.filter(id => id !== person.id) }))}/><span>{person.name}<small>{person.email}</small></span></label>)}{!matchingTeamEmployees.length && <p className="lp-muted">No employees match your search or are available for this team.</p>}</div><div className="lp-actions"><button type="button" className="lp-button primary" onClick={() => setSelectingTeamEmployees(false)}>Done</button></div></section></div>}
        </form>
        <section className="lp-panel lp-stack"><h2>{userSession.role==='team_leader' ? 'My team members' : 'Current team memberships'}</h2><label className="lp-field">Search teams or members<input type="search" placeholder="Search team leader or employee" value={teamMembershipSearch} onChange={event => setTeamMembershipSearch(event.target.value)}/></label><div className="lp-toolbar"><span>{teamMembershipDepartment==='all' ? 'All departments' : teamMembershipDepartment}</span><button type="button" className="lp-button" onClick={() => {setDraftTeamMembershipDepartment(teamMembershipDepartment);setTeamMembershipFilterModal(true);}}>Filters{teamMembershipDepartment!=='all' ? ' · Active' : ''}</button></div>{visibleTeamMembershipCards.map(({manager: teamLeader,members}) => {const expanded = expandedTeamManagers.includes(teamLeader.id);return <article className="lp-panel lp-stack" key={teamLeader.id}><div className="lp-toolbar"><div><h3>{teamLeader.name}</h3><p className="lp-muted">{teamLeader.department || 'No department'} · {members.length} member{members.length===1 ? '' : 's'}</p></div><div className="lp-actions"><button type="button" className="lp-button" disabled={busy} onClick={() => {setTeam({managerId: teamLeader.id,memberIds: []});setTeamEmployeeSearch('');setSelectingTeamEmployees(true);}}>Add members</button><button type="button" className="lp-button" aria-expanded={expanded} onClick={() => setExpandedTeamManagers(current => expanded ? current.filter(id => id!==teamLeader.id) : [...current,teamLeader.id])}>{expanded ? 'Hide members' : 'Show members'}</button></div></div>{expanded && (members.length ? <div className="lp-stack">{members.map(member => <div className="lp-toolbar" key={`${member.manager_id}-${member.member_id}`}><span><strong>{member.person?.name || 'Employee'}</strong><small className="lp-muted">{member.person?.email || ''}{member.person?.department ? ` · ${member.person.department}` : ''}</small></span><button className="lp-button" disabled={busy} onClick={() => run(async () => { await teamReportsService.setTeam(member.manager_id,member.member_id,true); },`${member.person?.name || 'Employee'} removed from ${teamLeader.name}'s team.`)}>Remove</button></div>)}</div> : <p className="lp-muted">No members on this team yet.</p>)}</article>;})}{!visibleTeamMembershipCards.length && <p className="lp-muted">{teamMembershipCards.length ? 'No teams match your search or department filter.' : 'No team leaders found.'}</p>}{teamMembershipFilterModal && <div className="lp-overlay" onClick={() => setTeamMembershipFilterModal(false)}><section className="lp-dialog lp-stack tr-team-filter-dialog" role="dialog" aria-modal="true" aria-labelledby="team-membership-filter-title" onClick={event => event.stopPropagation()} onKeyDown={event => {if(event.key==='Escape') setTeamMembershipFilterModal(false);}}><div className="lp-toolbar"><h2 id="team-membership-filter-title">Filter by department</h2><button type="button" className="lp-icon" aria-label="Close filters" onClick={() => setTeamMembershipFilterModal(false)}>×</button></div><div className="tr-filter-chips" role="group" aria-label="Departments"><button type="button" className={draftTeamMembershipDepartment==='all' ? 'selected' : ''} aria-pressed={draftTeamMembershipDepartment==='all'} onClick={() => setDraftTeamMembershipDepartment('all')}>{draftTeamMembershipDepartment==='all' && '✓ '}All departments</button>{membershipDepartments.map(department => <button type="button" key={department} className={draftTeamMembershipDepartment===department ? 'selected' : ''} aria-pressed={draftTeamMembershipDepartment===department} onClick={() => setDraftTeamMembershipDepartment(draftTeamMembershipDepartment===department ? 'all' : department)}>{draftTeamMembershipDepartment===department && '✓ '}{department}</button>)}</div><div className="lp-actions"><button type="button" className="lp-button" onClick={() => setDraftTeamMembershipDepartment('all')}>Clear filter</button><button type="button" className="lp-button" onClick={() => setTeamMembershipFilterModal(false)}>Cancel</button><button type="button" className="lp-button primary" onClick={() => {setTeamMembershipDepartment(draftTeamMembershipDepartment);setTeamMembershipFilterModal(false);}}>Apply filter</button></div></section></div>}</section>
      </section>}
    </>}
  </section>;
}
