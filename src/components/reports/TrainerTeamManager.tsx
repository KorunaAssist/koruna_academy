import { useEffect, useState } from 'react';
import { teamReportsService, type ReportPerson } from '../../services/teamReports';

export function TrainerTeamManager() {
  const [data,setData] = useState<{candidates: ReportPerson[]; members: ReportPerson[]}>({candidates:[],members:[]});
  const [loading,setLoading] = useState(true);
  const [busy,setBusy] = useState(false);
  const [open,setOpen] = useState(false);
  const [search,setSearch] = useState('');
  const [selected,setSelected] = useState<string[]>([]);
  const [error,setError] = useState('');
  const [message,setMessage] = useState('');
  useEffect(() => {
    let active=true;
    teamReportsService.trainerTeam().then(result => {if(active) setData(result);})
      .catch(reason => {if(active) setError(reason instanceof Error ? reason.message : 'Unable to load your team.');})
      .finally(() => {if(active) setLoading(false);});
    return () => {active=false;};
  },[]);
  const candidates = data.candidates.filter(person => `${person.name} ${person.email}`.toLowerCase().includes(search.trim().toLowerCase()));
  const allSelected = candidates.length > 0 && candidates.every(person => selected.includes(person.id));
  const add = async () => {
    setBusy(true);setError('');setMessage('');
    try {
      const results = await Promise.allSettled(selected.map(id => teamReportsService.setTrainerMember(id)));
      const failures = results.flatMap((result,index) => result.status === 'rejected' ? [selected[index]] : []);
      setData(await teamReportsService.trainerTeam());setSelected(failures);
      if (failures.length) setError(`${results.length-failures.length} team leaders added; ${failures.length} could not be added. Refresh and try again.`);
      else {setOpen(false);setMessage(`${results.length} team leader${results.length===1 ? '' : 's'} added to your team.`);}
    } catch (reason) {setError(reason instanceof Error ? reason.message : 'Unable to update your team.');}
    finally {setBusy(false);}
  };
  const remove = async (person: ReportPerson) => {
    setBusy(true);setError('');setMessage('');
    try {await teamReportsService.setTrainerMember(person.id,true);setData(await teamReportsService.trainerTeam());setMessage(`${person.name} removed from your team.`);}
    catch (reason) {setError(reason instanceof Error ? reason.message : 'Unable to remove this team leader.');}
    finally {setBusy(false);}
  };
  return <section className="lp-stack"><div className="lp-panel lp-stack"><h2>Manage My Team</h2><p className="lp-muted">Add team leaders from your department to your team.</p>
    {error && <p className="lp-alert" role="alert">{error}</p>}{message && <p className="lp-notice" role="status">{message}</p>}
    {loading ? <p role="status">Loading your team…</p> : <><div><button type="button" className="lp-button primary" disabled={busy} onClick={() => {setSearch('');setSelected([]);setOpen(true);}}>Select team leaders</button></div>
      <h3>My team leaders ({data.members.length})</h3>{data.members.length ? data.members.map(person => <div className="tr-training-row" key={person.id}><div><strong>{person.name}</strong><small>{person.email} · {person.department || 'No department'}</small></div><button type="button" className="lp-button" disabled={busy} onClick={() => void remove(person)}>Remove</button></div>) : <p className="lp-muted">No team leaders have been added yet.</p>}</>}
  </div>{open && <div className="lp-overlay" onClick={() => {if(!busy) setOpen(false);}}><section className="lp-dialog lp-stack tr-employee-dialog" role="dialog" aria-modal="true" aria-labelledby="trainer-team-select-title" onClick={event => event.stopPropagation()} onKeyDown={event => {if(event.key==='Escape' && !busy) setOpen(false);}}>
    <div className="lp-toolbar"><h2 id="trainer-team-select-title">Select team leaders</h2><button type="button" className="lp-icon" aria-label="Close" disabled={busy} onClick={() => setOpen(false)}>×</button></div>
    <label className="lp-field">Search team leaders<input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search name or email"/></label>
    <div className="lp-toolbar"><span>{selected.length} selected · {candidates.length} shown</span><button type="button" className="lp-button" disabled={!candidates.length || busy} onClick={() => setSelected(current => allSelected ? current.filter(id => !candidates.some(person => person.id===id)) : Array.from(new Set([...current,...candidates.map(person => person.id)])))}>{allSelected ? 'Deselect all shown' : 'Select all shown'}</button></div>
    <div className="tr-assign-list">{candidates.map(person => <label className="lp-check" key={person.id}><input type="checkbox" checked={selected.includes(person.id)} disabled={busy} onChange={event => setSelected(current => event.target.checked ? [...current,person.id] : current.filter(id => id!==person.id))}/><span>{person.name}<small>{person.email} · {person.department}</small></span></label>)}{!candidates.length && <p className="lp-muted">No available team leaders in your department match your search.</p>}</div>
    {error && <p className="lp-alert" role="alert">{error}</p>}<div className="lp-actions"><button type="button" className="lp-button" disabled={busy} onClick={() => setOpen(false)}>Cancel</button><button type="button" className="lp-button primary" disabled={busy || !selected.length} onClick={() => void add()}>{busy ? 'Adding…' : `Add selected (${selected.length})`}</button></div>
  </section></div>}</section>;
}
