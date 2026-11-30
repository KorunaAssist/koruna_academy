import { useEffect,useState } from 'react';
import { supabase } from '../../lib/supabase';
import type { DatabaseUser,Department } from '../../services/db';
import '../courses/learningPaths.css';

export function DepartmentsManager({users,onChanged}:{users:DatabaseUser[];onChanged:()=>Promise<void>}) {
  const [departments,setDepartments] = useState<Department[]>([]);
  const [name,setName] = useState('');
  const [editing,setEditing] = useState<Department | null>(null);
  const [selected,setSelected] = useState<string[]>([]);
  const [query,setQuery] = useState('');
  const [deleting,setDeleting] = useState<Department | null>(null);
  const [renaming,setRenaming] = useState<Department | null>(null);
  const [renameValue,setRenameValue] = useState('');
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [notice,setNotice] = useState('');
  const load = async () => { const {data,error} = await supabase.from('departments').select('id,name').order('name'); if (error) throw error; setDepartments(data || []); };
  useEffect(() => { void load().catch(() => setError('Unable to load departments. Apply the Manage Departments migration.')); },[]);
  const run = async (action:string,args:Record<string,unknown>,success:string) => {
    setBusy(true);setError('');setNotice('');
    try { const {error} = await supabase.rpc('manage_department',{p_action:action,...args}); if (error) throw error; await load(); await onChanged(); setNotice(success);return true; }
    catch (reason) { setError(reason && typeof reason === 'object' && 'message' in reason ? String(reason.message) : 'Unable to update departments.');return false; }
    finally {setBusy(false);}
  };
  const employees = users.filter(user => ['employee','trainer','team_leader'].includes(user.role));
  const visible = employees.filter(user => `${user.name} ${user.email}`.toLowerCase().includes(query.trim().toLowerCase()));
  const all = visible.length > 0 && visible.every(user => selected.includes(user.id));
  return <section className="lp-workspace lp-stack" aria-label="Manage departments">
    <form className="lp-panel lp-stack" onSubmit={event => {event.preventDefault();void run('create',{p_name:name},'Department created.').then(ok => {if(ok)setName('');});}}><h2>Add department</h2><label className="lp-field">Department name<input required maxLength={120} value={name} onChange={event => setName(event.target.value)}/></label><div><button className="lp-button primary" disabled={busy}>Add department</button></div></form>
    {error && <p className="lp-alert" role="alert">{error}</p>}{notice && <p className="lp-notice" role="status">{notice}</p>}
    <div className="lp-card-grid">{departments.map(dept => <article className="lp-panel lp-stack" key={dept.id}><h2>{dept.name}</h2><p>{users.filter(user => user.department===dept.name).length} members</p><div className="lp-actions"><button type="button" className="lp-button" disabled={busy} onClick={() => {setEditing(dept);setSelected(employees.filter(user => user.department===dept.name).map(user => user.id));setQuery('');setError('');}}>Manage members</button><button type="button" className="lp-button" disabled={busy} onClick={() => {setError('');setRenameValue(dept.name);setRenaming(dept);}}>Rename</button><button type="button" className="lp-button" disabled={busy} onClick={() => {setError('');setDeleting(dept);}}>Delete</button></div></article>)}</div>
    {renaming && <div className="lp-overlay"><form className="lp-dialog lp-stack" role="dialog" aria-modal="true" aria-labelledby="department-rename-title" onSubmit={event => {event.preventDefault();void (async () => {setBusy(true);setError('');try {const {error} = await supabase.rpc('rename_department',{p_id:renaming.id,p_name:renameValue.trim()});if(error) throw error;await load();await onChanged();setRenaming(null);setNotice('Department renamed.');} catch(reason) {setError(reason && typeof reason === 'object' && 'message' in reason ? String(reason.message) : 'Unable to rename department.');} finally {setBusy(false);}})();}}><h2 id="department-rename-title">Rename department</h2><label className="lp-field">Department name<input required maxLength={120} autoFocus value={renameValue} disabled={busy} onChange={event => setRenameValue(event.target.value)}/></label><p>Assigned members will stay in this department.</p>{error && <p className="lp-alert" role="alert">{error}</p>}<div className="lp-actions"><button type="button" className="lp-button" disabled={busy} onClick={() => setRenaming(null)}>Cancel</button><button className="lp-button primary" disabled={busy || !renameValue.trim()}>Save name</button></div></form></div>}
    {editing && <div className="lp-overlay"><section className="lp-dialog lp-stack" role="dialog" aria-modal="true" aria-labelledby="department-members-title"><h2 id="department-members-title">Members of {editing.name}</h2><p>Each person belongs to one department. Selecting someone in another department moves them here.</p><label className="lp-field">Search members<input type="search" value={query} onChange={event => setQuery(event.target.value)}/></label><div className="lp-toolbar"><span>{selected.length} selected</span><button type="button" className="lp-button" disabled={!visible.length || busy} onClick={() => setSelected(current => all ? current.filter(id => !visible.some(user => user.id===id)) : Array.from(new Set([...current,...visible.map(user => user.id)])))}>{all ? 'Deselect all shown' : 'Select all shown'}</button></div><div className="lp-picker">{visible.map(user => <label className="lp-check" key={user.id}><input type="checkbox" checked={selected.includes(user.id)} disabled={busy} onChange={event => setSelected(current => event.target.checked ? [...current,user.id] : current.filter(id => id!==user.id))}/><span>{user.name}<small>{user.email} · {user.department || 'No department'}</small></span></label>)}{!visible.length && <p>No members match your search.</p>}</div>{error && <p className="lp-alert" role="alert">{error}</p>}<div className="lp-actions"><button className="lp-button" disabled={busy} onClick={() => setEditing(null)}>Cancel</button><button className="lp-button primary" disabled={busy} onClick={() => void run('members',{p_id:editing.id,p_members:selected},'Department members updated.').then(ok => {if(ok)setEditing(null);})}>Save members</button></div></section></div>}
    {deleting && <div className="lp-overlay"><section className="lp-dialog lp-stack" role="dialog" aria-modal="true" aria-labelledby="department-delete-title"><h2 id="department-delete-title">Delete {deleting.name}?</h2><p>Move or remove all members before deleting this department.</p>{error && <p className="lp-alert" role="alert">{error}</p>}<div className="lp-actions"><button className="lp-button" disabled={busy} onClick={() => setDeleting(null)}>Cancel</button><button className="lp-button primary" disabled={busy} onClick={() => void run('delete',{p_id:deleting.id},'Department deleted.').then(ok => {if(ok)setDeleting(null);})}>Delete department</button></div></section></div>}
  </section>;
}
