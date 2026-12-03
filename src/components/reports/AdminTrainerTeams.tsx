import { useEffect,useState } from 'react';
import { teamReportsService,type TrainerTeamGroup } from '../../services/teamReports';

export function AdminTrainerTeams({manage = false}: {manage?: boolean}) {
  const [teams,setTeams] = useState<TrainerTeamGroup[]>([]);
  const [loading,setLoading] = useState(true);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [activeTrainer,setActiveTrainer] = useState('');
  const [search,setSearch] = useState('');
  const [selected,setSelected] = useState<string[]>([]);
  const refresh = async () => setTeams(await teamReportsService.adminTrainerTeams());
  useEffect(() => {let active=true;teamReportsService.adminTrainerTeams().then(data => {if(active) setTeams(data);}).catch(reason => {if(active) setError(reason instanceof Error ? reason.message : 'Unable to load trainer teams.');}).finally(() => {if(active) setLoading(false);});return () => {active=false;};},[]);
  const activeTeam = teams.find(team => team.trainer.id===activeTrainer);
  const candidates = (activeTeam?.candidates || []).filter(person => `${person.name} ${person.email}`.toLowerCase().includes(search.trim().toLowerCase()));
  const allSelected = candidates.length>0 && candidates.every(person => selected.includes(person.id));
  const add = async () => {
    setBusy(true);setError('');
    const results = await Promise.allSettled(selected.map(id => teamReportsService.adminSetTrainerMember(activeTrainer,id)));
    const failures = selected.filter((_,index) => results[index].status==='rejected');
    try {await refresh();setSelected(failures);if(failures.length) setError(`${results.length-failures.length} added; ${failures.length} could not be added. Check their departments and try again.`);else setActiveTrainer('');}
    catch (reason) {setError(reason instanceof Error ? reason.message : 'Unable to refresh trainer teams.');}
    finally {setBusy(false);}
  };
  const remove = async (trainerId: string,memberId: string) => {
    setBusy(true);setError('');try {await teamReportsService.adminSetTrainerMember(trainerId,memberId,true);await refresh();}
    catch (reason) {setError(reason instanceof Error ? reason.message : 'Unable to remove team leader.');}finally {setBusy(false);}
  };
  return <section className="lp-stack" aria-label={manage ? 'Manage trainer teams' : 'Trainer teams'}>
    <div><h2>{manage ? 'Manage Trainer Teams' : 'Trainer Teams'}</h2><p className="lp-muted">{manage ? 'Add or remove team leaders in the same department as their trainer.' : 'Trainers and the team leaders assigned to them.'}</p></div>
    {loading && <p role="status">Loading trainer teams…</p>}{error && <p className="lp-alert" role="alert">{error}</p>}
    {!loading && !teams.length && !error && <p className="lp-muted">No trainers found.</p>}
    {teams.map(team => <article className="lp-panel lp-stack" key={team.trainer.id}><div className="lp-toolbar"><div><h3>Trainer — {team.trainer.name}</h3><p className="lp-muted">Department: {team.trainer.department || 'No department'}</p></div>{manage && <button type="button" className="lp-button" disabled={busy} onClick={() => {setActiveTrainer(team.trainer.id);setSearch('');setSelected([]);}}>Add team leaders</button>}</div>
      {team.members.length ? <ul className="tr-team-members">{team.members.map(member => <li key={member.id}><div className="lp-toolbar"><span><strong>Team leader — {member.name}</strong><small className="lp-muted"> {member.department || 'No department'}</small></span>{manage && <button type="button" className="lp-button" disabled={busy} onClick={() => void remove(team.trainer.id,member.id)}>Remove</button>}</div></li>)}</ul> : <p className="lp-muted">No team leaders assigned yet.</p>}
    </article>)}
    {manage && activeTeam && <div className="lp-overlay" onClick={() => {if(!busy) setActiveTrainer('');}}><section className="lp-dialog lp-stack tr-employee-dialog" role="dialog" aria-modal="true" aria-labelledby="admin-trainer-team-title" onClick={event => event.stopPropagation()} onKeyDown={event => {if(event.key==='Escape' && !busy) setActiveTrainer('');}}><div className="lp-toolbar"><h2 id="admin-trainer-team-title">Select team leaders for {activeTeam.trainer.name}</h2><button type="button" className="lp-icon" aria-label="Close" disabled={busy} onClick={() => setActiveTrainer('')}>×</button></div><p className="lp-muted">Department: {activeTeam.trainer.department || 'No department'}</p><label className="lp-field">Search team leaders<input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search name or email"/></label><div className="lp-toolbar"><span>{selected.length} selected · {candidates.length} shown</span><button type="button" className="lp-button" disabled={busy || !candidates.length} onClick={() => setSelected(current => allSelected ? current.filter(id => !candidates.some(person => person.id===id)) : Array.from(new Set([...current,...candidates.map(person => person.id)])))}>{allSelected ? 'Deselect all shown' : 'Select all shown'}</button></div><div className="tr-assign-list">{candidates.map(person => <label className="lp-check" key={person.id}><input type="checkbox" checked={selected.includes(person.id)} disabled={busy} onChange={event => setSelected(current => event.target.checked ? [...current,person.id] : current.filter(id => id!==person.id))}/><span>{person.name}<small>{person.email}</small></span></label>)}{!candidates.length && <p className="lp-muted">No available team leaders in this trainer’s department.</p>}</div>{error && <p role="alert" className="lp-alert">{error}</p>}<div className="lp-actions"><button type="button" className="lp-button" disabled={busy} onClick={() => setActiveTrainer('')}>Cancel</button><button type="button" className="lp-button primary" disabled={busy || !selected.length} onClick={() => void add()}>{busy ? 'Adding…' : `Add selected (${selected.length})`}</button></div></section></div>}
  </section>;
}
