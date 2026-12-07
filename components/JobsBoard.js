'use client';
import { useMemo, useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Search, Download, Upload, AlertTriangle, Flame, Briefcase, ListTodo, CalendarClock, ChevronDown, X } from 'lucide-react';
import { useApp } from './Shell';
import { useJobs } from './useJobs';
import JobFormModal from './JobFormModal';
import ImportModal from './ImportModal';
import { Button, Card, StatusPill, cx, apiFetch, downloadExport } from './ui';
import { BarList, StackBar, Panel } from './Charts';
import { PRIORITIES, PRIORITY_RANK } from '@/lib/constants';
import { jobStats, sortByPriority, fmtDate } from '@/lib/jobs';
import { splitPeople, isPersonName } from '@/lib/directory';

const PRIORITY_GROUP = {
  High: { label: 'High priority', bar: 'bg-rose-500', text: 'text-rose-700' },
  Medium: { label: 'Medium priority', bar: 'bg-amber-500', text: 'text-amber-700' },
  Low: { label: 'Low priority', bar: 'bg-sky-500', text: 'text-sky-700' },
  None: { label: 'Not prioritised', bar: 'bg-slate-300', text: 'text-slate-500' },
};
const PRIORITY_SELECT = {
  High: 'bg-rose-50 text-rose-700 ring-rose-200',
  Medium: 'bg-amber-50 text-amber-700 ring-amber-200',
  Low: 'bg-sky-50 text-sky-700 ring-sky-200',
  None: 'bg-slate-50 text-slate-500 ring-slate-200',
};

export default function JobsBoard() {
  const router = useRouter();
  const { user, isAdmin, notify } = useApp();
  const { jobs, error, upsert, reload, suggestions } = useJobs();
  const [q, setQ] = useState('');
  const [statusF, setStatusF] = useState('current');
  const [priorityF, setPriorityF] = useState('');
  const [leadF, setLeadF] = useState('');
  const [quick, setQuick] = useState(''); // '', 'blockers', 'overdue'
  const [ownerF, setOwnerF] = useState('');
  const [mine, setMineState] = useState(false);
  const [aliases, setAliases] = useState(() => myAliases(user, null));
  useEffect(() => { try { setMineState(localStorage.getItem('jt_mine') === '1'); } catch {} }, []);
  useEffect(() => {
    apiFetch('/api/directory/staff').then((d) => setAliases(myAliases(user, d.items.find((x) => x.email && x.email === user.email)))).catch(() => {});
  }, [user]);
  const setMine = (v) => { setMineState(v); try { localStorage.setItem('jt_mine', v ? '1' : '0'); } catch {} };
  const isMine = (j) => isAssociated(j, aliases);
  const [createOpen, setCreateOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  const current = useMemo(() => (jobs || []).filter((j) => j.status !== 'Completed' && (!mine || isMine(j))), [jobs, mine, aliases]); // eslint-disable-line react-hooks/exhaustive-deps

  const kpis = useMemo(() => {
    const s = current.map((j) => ({ j, s: jobStats(j) }));
    return {
      jobs: current.length,
      high: current.filter((j) => j.priority === 'High').length,
      blockers: s.reduce((n, x) => n + x.s.blockers, 0),
      blockedJobs: s.filter((x) => x.s.blockers).length,
      overdue: s.filter((x) => x.s.overdue).length,
      open: s.reduce((n, x) => n + x.s.open, 0),
    };
  }, [current]);

  const charts = useMemo(() => {
    const pColor = { High: '#ec4647', Medium: '#f2a600', Low: '#257de0', None: '#cbd5e1' };
    const byPriority = PRIORITIES.map((p) => ({ key: p, label: p === 'None' ? 'Not set' : p, value: current.filter((j) => j.priority === p).length, color: pColor[p] }));
    const owners = {};
    const status = { 'Not started': 0, 'In Progress': 0, 'On Hold': 0, Completed: 0 };
    const clients = {};
    for (const j of current) {
      for (const t of j.tasks || []) {
        if (t.section === 'archive') continue;
        if (status[t.status] != null) status[t.status]++;
        if (t.status !== 'Completed' && t.owner) for (const o of splitPeople(t.owner).filter(isPersonName)) owners[o] = (owners[o] || 0) + 1;
      }
      clients[j.client] = (clients[j.client] || 0) + 1;
    }
    const top = (o, n) => Object.entries(o).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, n).map(([label, value]) => ({ label, value }));
    return {
      byPriority,
      owners: top(owners, 999),
      clients: top(clients, 7),
      status: [
        { label: 'Not started', value: status['Not started'], color: '#94a3b8' },
        { label: 'In progress', value: status['In Progress'], color: '#257de0' },
        { label: 'On hold', value: status['On Hold'], color: '#f2a600' },
        { label: 'Completed', value: status.Completed, color: '#00b894' },
      ],
    };
  }, [current]);

  const leads = useMemo(() => [...new Set((jobs || []).map((j) => j.projectLead).filter(Boolean))].sort(), [jobs]);

  const filtered = useMemo(() => {
    let l = jobs || [];
    if (mine) l = l.filter(isMine);
    if (ownerF) l = l.filter((j) => (j.tasks || []).some((t) => t.section !== 'archive' && t.status !== 'Completed' && splitPeople(t.owner).some((o) => o.toLowerCase() === ownerF.toLowerCase())));
    if (statusF === 'current') l = l.filter((j) => j.status !== 'Completed');
    else if (statusF !== 'all') l = l.filter((j) => j.status === statusF);
    if (priorityF) l = l.filter((j) => j.priority === priorityF);
    if (leadF) l = l.filter((j) => j.projectLead === leadF || j.coLead === leadF);
    if (quick === 'blockers') l = l.filter((j) => jobStats(j).blockers > 0);
    if (quick === 'overdue') l = l.filter((j) => jobStats(j).overdue);
    if (quick === 'high') l = l.filter((j) => j.priority === 'High');
    const s = q.trim().toLowerCase();
    if (s) l = l.filter((j) => [j.jobNumber, j.client, j.campaignName, j.projectLead, j.coLead, j.agency].join(' ').toLowerCase().includes(s));
    return [...l].sort(sortByPriority);
  }, [jobs, q, statusF, priorityF, leadF, quick, mine, ownerF, aliases]); // eslint-disable-line react-hooks/exhaustive-deps

  const groups = useMemo(() => {
    const g = {};
    for (const j of filtered) (g[j.priority] ||= []).push(j);
    return PRIORITIES.filter((p) => g[p]).map((p) => ({ p, items: g[p] }));
  }, [filtered]);

  async function changePriority(job, priority) {
    try {
      const d = await apiFetch(`/api/jobs/${job.id}`, { method: 'PUT', body: { priority, updatedAt: job.updatedAt } });
      upsert(d.job);
      notify(`${job.jobNumber} set to ${priority === 'None' ? 'no priority' : priority + ' priority'}`);
    } catch (e) { notify(e.message, 'error'); reload(); }
  }

  async function exportJobs(kind) {
    try {
      if (kind === 'view') await downloadExport(`ids=${filtered.map((j) => j.id).join(',')}`);
      else await downloadExport(`scope=${kind}`);
    } catch (e) { notify(e.message, 'error'); }
  }

  const filtersOn = q || priorityF || leadF || quick || ownerF || statusF !== 'current';

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">{mine ? 'My Jobs Overview' : 'Current Jobs Overview'}</h1>
          <p className="mt-1 text-sm text-slate-500">{mine ? `Jobs where ${aliases[0]} is lead, co-lead or owns an open task.` : 'Live jobs ranked by priority. Click a job to update its weekly tracker.'}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border border-slate-200 bg-white p-0.5 shadow-sm">
            {[[false, 'All jobs'], [true, 'My jobs']].map(([v, l]) => (
              <button key={l} onClick={() => setMine(v)} className={cx('h-8 rounded-md px-3 text-sm font-medium transition', mine === v ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900')}>{l}</button>
            ))}
          </div>
          {isAdmin && <Button variant="secondary" onClick={() => setImportOpen(true)}><Upload className="h-4 w-4" />Load jobs</Button>}
          <ExportMenu onPick={exportJobs} />
          <Button onClick={() => setCreateOpen(true)}><Plus className="h-4 w-4" />Create job</Button>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Kpi label="Current jobs" value={kpis.jobs} sub="Not completed" accent="#257de0" onClick={() => { setQuick(''); setStatusF('current'); }} active={!quick} />
        <Kpi label="High priority" value={kpis.high} sub={`${kpis.jobs ? Math.round((kpis.high / kpis.jobs) * 100) : 0}% of current jobs`} accent="#ec4647" onClick={() => setQuick(quick === 'high' ? '' : 'high')} active={quick === 'high'} />
        <Kpi label="Open blockers" value={kpis.blockers} sub={`${kpis.blockedJobs} job${kpis.blockedJobs === 1 ? '' : 's'} affected`} accent="#f47230" onClick={() => setQuick(quick === 'blockers' ? '' : 'blockers')} active={quick === 'blockers'} />
        <Kpi label="Past end date" value={kpis.overdue} sub="End date has passed" accent="#6a4ce2" onClick={() => setQuick(quick === 'overdue' ? '' : 'overdue')} active={quick === 'overdue'} />
        <Kpi label="Open tasks" value={kpis.open} sub="Across current jobs" accent="#00b894" />
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-3">
        <Panel title="Jobs by priority" sub="Click a bar to filter the list">
          <BarList rows={charts.byPriority} active={priorityF} onPick={(k) => setPriorityF(priorityF === k ? '' : k)} unit=" jobs" />
        </Panel>
        <Panel title="Open tasks by owner" sub={ownerF ? `Showing jobs with open tasks for ${ownerF}` : 'Top 5 · click a name to filter the jobs'}
          action={charts.owners.length > 5 && (
            <select value={charts.owners.slice(0, 5).some((o) => o.label === ownerF) ? '' : ownerF} onChange={(e) => setOwnerF(e.target.value)}
              className="h-7 max-w-[150px] rounded-md border border-slate-200 bg-white pl-2 pr-6 text-xs text-slate-600 focus:outline-none focus:ring-2 focus:ring-brand-100">
              <option value="">More owners ({charts.owners.length - 5})</option>
              {charts.owners.slice(5).map((o) => <option key={o.label} value={o.label}>{o.label} · {o.value}</option>)}
            </select>
          )}>
          <BarList rows={(() => {
            const top5 = charts.owners.slice(0, 5);
            const sel = ownerF && !top5.some((o) => o.label === ownerF) ? charts.owners.find((o) => o.label === ownerF) : null;
            return sel ? [...top5, sel] : top5;
          })()} unit=" open tasks" active={ownerF} onPick={(n) => setOwnerF(ownerF === n ? '' : n)} />
        </Panel>
        <Panel title="Task status" sub="All live tasks (archive excluded)">
          <StackBar parts={charts.status} />
          <div className="mt-4 border-t border-slate-100 pt-3">
            <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Most active clients</div>
            <div className="flex flex-wrap gap-1.5">
              {charts.clients.map((c) => (
                <button key={c.label} onClick={() => setQ(q === c.label ? '' : c.label)} className={cx('rounded border px-2 py-0.5 text-xs', q === c.label ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-slate-200 text-slate-600 hover:border-slate-300')}>
                  {c.label} <span className="font-semibold tabular">{c.value}</span>
                </button>
              ))}
            </div>
          </div>
        </Panel>
      </div>

      <Card className="mt-3">
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 p-3">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search job number, client, campaign, lead…" className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50/60 pl-9 pr-3 text-sm focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-100" />
          </div>
          <FilterSelect value={statusF} onChange={setStatusF} options={[['current', 'All current'], ['Active', 'Active'], ['On Hold', 'On Hold'], ['Pipeline', 'Pipeline'], ['Completed', 'Completed'], ['all', 'Everything']]} />
          <FilterSelect value={priorityF} onChange={setPriorityF} options={[['', 'Any priority'], ...PRIORITIES.map((p) => [p, p === 'None' ? 'No priority' : p])]} />
          <FilterSelect value={leadF} onChange={setLeadF} options={[['', 'Any lead'], ...leads.map((l) => [l, l])]} />
          {filtersOn && <Button variant="ghost" size="sm" onClick={() => { setQ(''); setPriorityF(''); setLeadF(''); setQuick(''); setOwnerF(''); setStatusF('current'); }}><X className="h-3.5 w-3.5" />Clear</Button>}
          <span className="ml-auto text-xs text-slate-400 tabular">{filtered.length} job{filtered.length === 1 ? '' : 's'}</span>
        </div>

        {error && <div className="p-4 text-sm text-rose-600">{error}</div>}
        {!jobs ? <SkeletonRows /> : filtered.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-slate-100"><Briefcase className="h-5 w-5 text-slate-400" /></div>
            <p className="mt-3 font-medium text-slate-700">{jobs.length ? 'No jobs match these filters' : 'No jobs yet'}</p>
            <p className="mt-1 text-sm text-slate-500">{jobs.length ? 'Try clearing the filters.' : isAdmin ? 'Create a job, or load jobs from your weekly tracker spreadsheet.' : 'Create the first job to get started.'}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <th className="w-[130px] px-4 py-2.5">Priority</th>
                  <th className="px-3 py-2.5">Job</th>
                  <th className="px-3 py-2.5">Project lead</th>
                  <th className="px-3 py-2.5">Timeline</th>
                  <th className="w-[150px] px-3 py-2.5">Progress</th>
                  <th className="px-3 py-2.5 text-center">Blockers</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-4 py-2.5 text-right">Updated</th>
                </tr>
              </thead>
              {groups.map(({ p, items }) => (
                <tbody key={p}>
                  <tr className="bg-slate-50/70">
                    <td colSpan={8} className="px-4 py-1.5">
                      <span className={cx('flex items-center gap-2 text-xs font-semibold', PRIORITY_GROUP[p].text)}>
                        <span className={cx('h-2 w-2 rounded-full', PRIORITY_GROUP[p].bar)} />{PRIORITY_GROUP[p].label}<span className="font-normal text-slate-400">· {items.length}</span>
                      </span>
                    </td>
                  </tr>
                  {items.map((j) => <JobRow key={j.id} job={j} onOpen={() => router.push(`/jobs/${j.id}`)} onPriority={(v) => changePriority(j, v)} />)}
                </tbody>
              ))}
            </table>
          </div>
        )}
      </Card>

      <JobFormModal open={createOpen} onClose={() => setCreateOpen(false)} suggestions={suggestions}
        onSaved={(job) => { upsert(job); setCreateOpen(false); notify(`${job.jobNumber} created`); router.push(`/jobs/${job.id}`); }} />
      {isAdmin && <ImportModal open={importOpen} onClose={() => setImportOpen(false)} onDone={(msg) => { setImportOpen(false); notify(msg); reload(); }} />}
    </div>
  );
}

function JobRow({ job, onOpen, onPriority }) {
  const s = jobStats(job);
  const pct = s.total ? Math.round((s.done / s.total) * 100) : 0;
  const bar = PRIORITY_GROUP[job.priority]?.bar || 'bg-slate-300';
  return (
    <tr onClick={onOpen} className="group cursor-pointer border-b border-slate-100 last:border-0 hover:bg-brand-50/40">
      <td className="relative px-4 py-3" onClick={(e) => e.stopPropagation()}>
        <span className={cx('absolute inset-y-2 left-0 w-1 rounded-r', bar)} />
        <select value={job.priority} onChange={(e) => onPriority(e.target.value)} title="Change priority"
          className={cx('h-7 cursor-pointer rounded-full border-0 py-0 pl-2.5 pr-7 text-xs font-medium ring-1 ring-inset focus:outline-none focus:ring-2 focus:ring-brand-500', PRIORITY_SELECT[job.priority])}>
          {PRIORITIES.map((p) => <option key={p} value={p}>{p === 'None' ? 'No priority' : p}</option>)}
        </select>
      </td>
      <td className="px-3 py-3">
        <div className="flex items-baseline gap-2">
          <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-medium text-slate-600">{job.jobNumber}</span>
          <span className="font-semibold text-slate-900 group-hover:text-brand-700">{job.client}</span>
          {job.agency && job.agency !== 'Direct' && <span className="text-[11px] text-slate-400">via {job.agency}</span>}
        </div>
        <div className="mt-0.5 line-clamp-1 max-w-[420px] text-slate-500">{job.campaignName}</div>
      </td>
      <td className="px-3 py-3">
        <div className="text-slate-800">{job.projectLead || <span className="text-slate-400">TBC</span>}</div>
        {job.coLead && <div className="text-xs text-slate-400">Co-lead: {job.coLead}</div>}
      </td>
      <td className="whitespace-nowrap px-3 py-3 tabular">
        <div className="text-slate-700">{fmtDate(job.startDate)} <span className="text-slate-300">→</span> <span className={s.overdue ? 'font-medium text-rose-600' : ''}>{fmtDate(job.endDate)}</span></div>
        {s.overdue && <div className="text-[11px] font-medium text-rose-500">Past end date</div>}
      </td>
      <td className="px-3 py-3">
        <div className="flex items-center gap-2">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-emerald-500" style={{ width: `${pct}%` }} /></div>
          <span className="w-12 text-right text-xs text-slate-500 tabular">{s.done}/{s.total}</span>
        </div>
        <div className="mt-0.5 text-[11px] text-slate-400">{s.open} open task{s.open === 1 ? '' : 's'}</div>
      </td>
      <td className="px-3 py-3 text-center">
        {s.blockers ? <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-xs font-semibold text-rose-700 ring-1 ring-inset ring-rose-200"><AlertTriangle className="h-3 w-3" />{s.blockers}</span> : <span className="text-slate-300">—</span>}
      </td>
      <td className="px-3 py-3"><StatusPill value={job.status} /></td>
      <td className="whitespace-nowrap px-4 py-3 text-right text-xs text-slate-400">
        {job.updatedAt ? timeAgo(job.updatedAt) : '—'}
        {job.updatedBy && <div className="text-[11px]">{job.updatedBy.replace(' (import)', '')}</div>}
      </td>
    </tr>
  );
}

function Kpi({ label, value, sub, accent, onClick, active }) {
  const El = onClick ? 'button' : 'div';
  return (
    <El onClick={onClick} className={cx('relative overflow-hidden rounded-lg border bg-white px-4 pb-3 pt-4 text-left shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition', onClick && 'hover:border-slate-300', active && onClick ? 'border-slate-900 ring-1 ring-slate-900' : 'border-slate-200')}>
      <span className="absolute inset-x-0 top-0 h-[3px]" style={{ background: accent }} />
      <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{label}</div>
      <div className="mt-1.5 text-3xl font-bold tracking-tight text-slate-900 tabular">{value}</div>
      {sub && <div className="mt-0.5 text-[11px] text-slate-400">{sub}</div>}
    </El>
  );
}

function FilterSelect({ value, onChange, options }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} className="h-9 rounded-lg border border-slate-200 bg-white pl-3 pr-8 text-sm text-slate-700 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100">
      {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  );
}

export function ExportMenu({ onPick, items }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    const h = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);
  const list = items || [['current', 'Current jobs', 'Everything not completed'], ['view', 'This view', 'Only the jobs shown with your filters'], ['all', 'All jobs', 'Including completed jobs']];
  return (
    <div className="relative" ref={ref}>
      <Button variant="secondary" onClick={() => setOpen((o) => !o)}><Download className="h-4 w-4" />Export<ChevronDown className="h-3.5 w-3.5" /></Button>
      {open && (
        <div className="absolute right-0 z-30 mt-2 w-64 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
          <div className="border-b border-slate-100 px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Excel (.xlsx)</div>
          {list.map(([k, l, d]) => (
            <button key={k} onClick={() => { setOpen(false); onPick(k); }} className="block w-full px-4 py-2.5 text-left hover:bg-slate-50">
              <div className="text-sm font-medium text-slate-800">{l}</div>
              <div className="text-xs text-slate-400">{d}</div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function SkeletonRows() {
  return <div className="space-y-2 p-4">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-12 animate-pulse rounded-lg bg-slate-100" />)}</div>;
}

export function timeAgo(iso) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)}d ago`;
  return new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
}

// Names this user may appear under in the tracker: full name, first name, and their Staff directory name.
function myAliases(user, staff) {
  const set = new Set([user.name, user.name.split(' ')[0], staff?.name, staff?.fullName].filter(Boolean).map((x) => x.trim()));
  return [...set];
}

function isAssociated(job, aliases) {
  const a = new Set(aliases.map((x) => x.toLowerCase()));
  const hit = (s) => splitPeople(s).some((n) => a.has(n.toLowerCase()));
  if (hit(job.projectLead) || hit(job.coLead)) return true;
  return (job.tasks || []).some((t) => t.section !== 'archive' && t.status !== 'Completed' && hit(t.owner));
}
