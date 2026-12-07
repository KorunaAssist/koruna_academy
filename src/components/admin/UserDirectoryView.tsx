import React, { useRef, useState } from 'react';
import { Search, Trash2, SlidersHorizontal, X, Check } from 'lucide-react';
import type { DatabaseUser, Department } from '../../services/db';
import type { UserRole } from '../../services/auth';
import { getTrainerSignature, readSignatureFile, saveTrainerSignature } from '../../services/trainerSignatures';
import './userDirectoryFilters.css';

function SignatureEditor({ user }: { user: DatabaseUser }) {
  const [image, setImage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  React.useEffect(() => {
    let cancelled = false;
    getTrainerSignature(user.id).then(value => { if (!cancelled) setImage(value); })
      .catch(error => { if (!cancelled) setMessage(error.message); });
    return () => { cancelled = true; };
  }, [user.id]);
  const save = async (file: File | null) => {
    setBusy(true);
    setMessage('');
    try {
      const next = file ? await readSignatureFile(file) : null;
      await saveTrainerSignature(user.id, next);
      setImage(next);
      setMessage(next ? 'Signature saved. Linked to certificates for courses created by this trainer.' : 'Signature removed.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Unable to save signature.');
    } finally { setBusy(false); }
  };
  return <div style={{ maxWidth: 260 }}>
    {image && <img src={image} alt={`Signature for ${user.name}`} style={{ display: 'block', width: 140, height: 50, objectFit: 'contain', background: 'white', marginBottom: 8 }} />}
    <input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy}
      aria-label={`${image ? 'Replace' : 'Upload'} signature for ${user.name}`}
      onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file) void save(file); }} />
    <div className="as-cell-sub">PNG, JPEG or WebP, up to 500 KB. Near-white backgrounds are removed from PNG and JPEG signatures.</div>
    {image && <button type="button" className="as-btn" disabled={busy} onClick={() => void save(null)}>Remove signature</button>}
    <div role="status" className="as-cell-sub">{busy ? 'Saving signature…' : message}</div>
  </div>;
}

interface UserDirectoryViewProps {
  users: DatabaseUser[];
  departments: Department[];
  canGrantSuperAdmin?: boolean;
  handleUpdateUserRole: (email: string, role: UserRole) => Promise<void>;
  handleUpdateUserDept: (email: string, department: string) => Promise<void>;
  handleDeleteUser: (email: string) => Promise<void>;
}

export const UserDirectoryView: React.FC<UserDirectoryViewProps> = ({
  users,
  departments,
  canGrantSuperAdmin = false,
  handleUpdateUserRole,
  handleUpdateUserDept,
  handleDeleteUser,
}) => {
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [roleFilters, setRoleFilters] = useState<UserRole[]>([]);
  const [departmentFilters, setDepartmentFilters] = useState<string[]>([]);
  const noDepartmentFilter = '__no_department__';
  const filterDialog = useRef<HTMLDialogElement>(null);
  const roles: {value: UserRole; label: string}[] = [{value:'employee',label:'Employee'},{value:'trainer',label:'Trainer'},{value:'team_leader',label:'Team Leader'},{value:'admin',label:'Admin'},...(canGrantSuperAdmin ? [{value:'super_admin' as const,label:'Super Admin'}] : [])];
  const filterDepartments = Array.from(new Set([...departments.map(department => department.name), ...users.map(user => user.department).filter(Boolean)])).sort((a,b) => a.localeCompare(b));
  const toggle = <T,>(values: T[], value: T) => values.includes(value) ? values.filter(item => item !== value) : [...values,value];

  const q = (s: string) => s.toLowerCase();
  const filteredUsers = users.filter(u => {
    const term = q(userSearchQuery);
    const matchesSearch = q(u.name).includes(term) || q(u.email).includes(term) || q(u.department || '').includes(term) || q(u.role).includes(term);
    const department = u.department?.trim() || '';
    return matchesSearch && (!roleFilters.length || roleFilters.includes(u.role)) && (!departmentFilters.length || departmentFilters.includes(department) || (!department && departmentFilters.includes(noDepartmentFilter)));
  });

  return (
    <div className="as-card">
      <div className="as-card-head">
        <h3 className="as-card-title">All users ({filteredUsers.length}{filteredUsers.length !== users.length ? ` of ${users.length}` : ''})</h3>
        <div className="ud-toolbar">
        <div className="as-search">
          <Search size={15} />
          <input
            type="text"
            className="as-input"
            placeholder="Search by name, email, department, or role"
            aria-label="Search by name, email, department, or role"
            value={userSearchQuery}
            onChange={(e) => setUserSearchQuery(e.target.value)}
          />
        </div>
        <button type="button" className="as-btn ud-filter-button" onClick={() => filterDialog.current?.showModal()}><SlidersHorizontal size={15}/> Filter users{roleFilters.length + departmentFilters.length > 0 && <span>{roleFilters.length + departmentFilters.length}</span>}</button>
        </div>
      </div>
      <dialog ref={filterDialog} className="ud-filter-dialog" aria-labelledby="ud-filter-title" aria-describedby="ud-filter-description">
        <div className="ud-filter-header"><div><h3 id="ud-filter-title">Filter users</h3><p id="ud-filter-description">Choose one or more roles and departments.</p></div><button type="button" className="ud-filter-close" aria-label="Close filters" onClick={() => filterDialog.current?.close()}><X size={18}/></button></div>
        <div className="ud-filter-content"><section><strong>Role</strong><div className="ud-filter-chips"><button type="button" className={!roleFilters.length ? 'selected' : ''} aria-pressed={!roleFilters.length} onClick={() => setRoleFilters([])}>All roles</button>{roles.map(role => <button type="button" key={role.value} className={roleFilters.includes(role.value) ? 'selected' : ''} aria-pressed={roleFilters.includes(role.value)} onClick={() => setRoleFilters(current => toggle(current,role.value))}>{roleFilters.includes(role.value) && <Check size={13}/>} {role.label}</button>)}</div></section>
        <section><strong>Department</strong><div className="ud-filter-chips"><button type="button" className={!departmentFilters.length ? 'selected' : ''} aria-pressed={!departmentFilters.length} onClick={() => setDepartmentFilters([])}>All departments</button><button type="button" className={departmentFilters.includes(noDepartmentFilter) ? 'selected' : ''} aria-pressed={departmentFilters.includes(noDepartmentFilter)} onClick={() => setDepartmentFilters(current => toggle(current,noDepartmentFilter))}>{departmentFilters.includes(noDepartmentFilter) && <Check size={13}/>} No department yet</button>{filterDepartments.map(department => <button type="button" key={department} className={departmentFilters.includes(department) ? 'selected' : ''} aria-pressed={departmentFilters.includes(department)} onClick={() => setDepartmentFilters(current => toggle(current,department))}>{departmentFilters.includes(department) && <Check size={13}/>} {department}</button>)}</div></section></div>
        <div className="ud-filter-actions"><button type="button" className="as-btn" onClick={() => {setRoleFilters([]);setDepartmentFilters([]);}}>Clear filters</button><button type="button" className="as-btn ud-filter-done" onClick={() => filterDialog.current?.close()}>Show users</button></div>
      </dialog>
      <div className="as-table-wrap">
        <table className="as-table">
          <thead>
            <tr>
              <th>User</th>
              <th>Role</th>
              <th>Organisation</th>
              <th>Department</th>
              <th>Trainer signature</th>
              <th className="as-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredUsers.map(u => (
              <tr key={u.email}>
                <td>
                  <div className="as-cell-name">{u.name}</div>
                  <div className="as-cell-sub">{u.email}</div>
                </td>
                <td>
                  <select
                    className="as-select as-select--inline"
                    aria-label={`Role for ${u.name}`}
                    value={u.role}
                    onChange={(e) => handleUpdateUserRole(u.email, e.target.value as UserRole)}
                  >
                    <option value="employee">Employee</option>
                    <option value="team_leader">Team Leader</option>
                    <option value="trainer">Trainer</option>
                    <option value="admin">Administrator</option>
                    {canGrantSuperAdmin && <option value="super_admin">Super Admin</option>}
                  </select>
                </td>
                <td>{u.organizationCode === 'KC' ? 'KC Training' : 'Koruna Academy'}</td>
                <td>
                  <select
                    className="as-select as-select--inline"
                    aria-label={`Department for ${u.name}`}
                    value={u.department || ''}
                    onChange={(e) => handleUpdateUserDept(u.email, e.target.value)}
                  >
                    <option value="">No department yet</option>
                    {departments.map(d => (
                      <option key={d.id} value={d.name}>{d.name}</option>
                    ))}
                  </select>
                </td>
                <td>{u.role === 'trainer' || u.role === 'admin' || u.role === 'super_admin' ? <SignatureEditor user={u} /> : <span className="as-cell-sub">Trainers only</span>}</td>
                <td className="as-right">
                  <button
                    type="button"
                    className="as-icon-btn as-icon-btn--danger"
                    onClick={() => handleDeleteUser(u.email)}
                    title="Delete user"
                    aria-label={`Delete ${u.name}`}
                  >
                    <Trash2 size={16} />
                  </button>
                </td>
              </tr>
            ))}
            {filteredUsers.length === 0 && (
              <tr><td colSpan={6} className="as-center as-cell-sub" style={{ padding: '2rem' }}>No users match your search and filters.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
