'use client';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search, ChevronRight, Download, AlertTriangle, Plus, Wand2 } from 'lucide-react';
import { useApp } from './Shell';
import { ExportMenu } from './JobsBoard';
import { Button, Card, StatusPill, PriorityPill, cx, downloadExport } from './ui';
import { fmtDate, jobStats, jobNum } from '@/lib/jobs';

export default function DatabaseView({ jobsState, companies = [], onAddClient, onOpenClient, onSeed }) {
  const router = useRouter();
  const { notify } = useApp();
  const { jobs, error } = jobsState;
  const [q, setQ] = useState('');
  const [statusF, setStatusF] = useState('all');
  const [open, setOpen] = useState({});

  const clients = useMemo(() => {
    const s = q.trim().toLowerCase();
    const map = new Map();
    for (const j of jobs || []) {
      if (statusF !== 'all' && j.status !== statusF) continue;
      if (s && ![j.jobNumber, j.client, j.campaignName, j.projectLead, j.coLead, j.agency].join(' ').toLowerCase().includes(s)) continue;
      const key = (j.client || 'No client').trim();
      const k = key.toLowerCase();
      if (!map.has(k)) map.set(k, { name: key, jobs: [] });
      map.get(k).jobs.push(j);
    }
    // Clients added in the directory that don't have jobs yet still appear here.
    if (statusF === 'all') {
      for (const c of companies) {
        const k = c.name.trim().toLowerCase();
        if (map.has(k)) continue;
        if (s && ![c.name, c.industry].join(' ').toLowerCase().includes(s)) continue;
        map.set(k, { name: c.name.trim(), jobs: [], company: c });
      }
    }
    for (const c of companies) { const g = map.get(c.name.trim().toLowerCase()); if (g) g.company = c; }
    return [...map.values()]
      .map((c) => ({
        ...c,
        jobs: c.jobs.sort((a, b) => (a.status === 'Completed') - (b.status === 'Completed') || jobNum(b) - jobNum(a)),
        active: c.jobs.filter((j) => j.status !== 'Completed').length,
        blockers: c.jobs.reduce((n, j) => n + jobStats(j).blockers, 0),
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [jobs, q, statusF, companies]);

  const allOpen = clients.length > 0 && clients.every((c) => open[c.name] ?? Boolean(q));
  const isOpen = (c) => open[c.name] ?? Boolean(q);
  const toggleAll = () => setOpen(Object.fromEntries(clients.map((c) => [c.name, !allOpen])));

  const ex = (query) => downloadExport(query).catch((e) => notify(e.message, 'error'));

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search clients, jobs, campaigns, people…" className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100" />
        </div>
        <select value={statusF} onChange={(e) => setStatusF(e.target.value)} className="h-9 rounded-lg border border-slate-200 bg-white pl-3 pr-8 text-sm shadow-sm">
          {['all', 'Active', 'On Hold', 'Pipeline', 'Completed'].map((s) => <option key={s} value={s}>{s === 'all' ? 'All statuses' : s}</option>)}
        </select>
        <button onClick={toggleAll} className="h-9 rounded-lg px-3 text-sm text-slate-600 hover:bg-slate-100">{allOpen ? 'Collapse all' : 'Expand all'}</button>
        <span className="ml-auto text-xs text-slate-400 tabular">{clients.length} clients · {clients.reduce((n, c) => n + c.jobs.length, 0)} jobs</span>
        {onSeed && <Button variant="secondary" onClick={onSeed}><Wand2 className="h-4 w-4" />Fill from jobs</Button>}
        {onAddClient && <Button onClick={onAddClient}><Plus className="h-4 w-4" />Add client</Button>}
        <ExportMenu onPick={(k) => ex(k === 'view' ? `ids=${clients.flatMap((c) => c.jobs.map((j) => j.id)).join(',')}` : `scope=${k}`)}
          items={[['all', 'All jobs', 'Full database'], ['view', 'This view', 'Only the clients and jobs shown'], ['current', 'Current jobs', 'Everything not completed']]} />
      </div>

      {error && <div className="mt-4 text-sm text-rose-600">{error}</div>}
      {!jobs ? <div className="mt-4 space-y-2">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-14 animate-pulse rounded-xl bg-slate-200/60" />)}</div> : (
        <div className="mt-4 space-y-2.5">
          {clients.length === 0 && <Card className="p-10 text-center text-sm text-slate-500">No clients or jobs found.</Card>}
          {clients.map((c) => (
            <Card key={c.name} className="overflow-hidden">
              <div className="flex items-center gap-3 px-4 py-3">
                <button onClick={() => setOpen((o) => ({ ...o, [c.name]: !isOpen(c) }))} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                  <ChevronRight className={cx('h-4 w-4 shrink-0 text-slate-400 transition', isOpen(c) && 'rotate-90')} />
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-slate-100 text-sm font-semibold text-slate-600">{c.name.slice(0, 2).toUpperCase()}</span>
                  <span className="min-w-0">
                    <span className="block truncate font-semibold text-slate-900">{c.name}</span>
                    <span className="block text-xs text-slate-500">{c.jobs.length ? `${c.jobs.length} job${c.jobs.length === 1 ? '' : 's'} · ${c.active} current` : 'No jobs yet'}{c.company?.status && c.company.status !== 'Active' ? ` · ${c.company.status}` : ''}</span>
                  </span>
                </button>
                {c.blockers > 0 && <span className="hidden items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-xs font-medium text-rose-700 sm:inline-flex"><AlertTriangle className="h-3 w-3" />{c.blockers} blocker{c.blockers === 1 ? '' : 's'}</span>}
                {c.company && onOpenClient && <button onClick={() => onOpenClient(c.company)} className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800">Client details</button>}
                {c.jobs.length > 0 && <button onClick={() => ex(`scope=client&client=${encodeURIComponent(c.name)}`)} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700" title={`Export ${c.name}`}><Download className="h-4 w-4" /></button>}
              </div>
              {isOpen(c) && c.jobs.length === 0 && (
                <div className="border-t border-slate-100 px-4 py-4 text-sm text-slate-500">No jobs for this client yet. Use <b>Create job</b> on Current Jobs and pick <b>{c.name}</b> as the client.</div>
              )}
              {isOpen(c) && c.jobs.length > 0 && (
                <div className="overflow-x-auto border-t border-slate-100">
                  <table className="w-full min-w-[820px] text-sm">
                    <thead><tr className="bg-slate-50/70 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      <th className="px-4 py-2">Job</th><th className="px-3 py-2">Campaign</th><th className="px-3 py-2">Lead</th><th className="px-3 py-2">Agency</th><th className="px-3 py-2">Dates</th><th className="px-3 py-2">Priority</th><th className="px-3 py-2">Tasks</th><th className="px-4 py-2">Status</th>
                    </tr></thead>
                    <tbody>
                      {c.jobs.map((j) => {
                        const s = jobStats(j);
                        return (
                          <tr key={j.id} onClick={() => router.push(`/jobs/${j.id}`)} className={cx('cursor-pointer border-t border-slate-100 hover:bg-brand-50/40', j.status === 'Completed' && 'opacity-70')}>
                            <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs font-medium text-slate-700">{j.jobNumber}</td>
                            <td className="px-3 py-2.5 text-slate-800">{j.campaignName}</td>
                            <td className="px-3 py-2.5 text-slate-600">{j.projectLead || '—'}</td>
                            <td className="px-3 py-2.5 text-slate-600">{j.agency}</td>
                            <td className="whitespace-nowrap px-3 py-2.5 text-slate-600 tabular">{fmtDate(j.startDate)} → {fmtDate(j.endDate)}</td>
                            <td className="px-3 py-2.5"><PriorityPill value={j.priority} /></td>
                            <td className="px-3 py-2.5 text-slate-600 tabular">{s.done}/{s.total}</td>
                            <td className="px-4 py-2.5"><StatusPill value={j.status} /></td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
