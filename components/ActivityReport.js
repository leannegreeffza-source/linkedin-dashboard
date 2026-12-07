'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Download, ChevronDown, ChevronLeft, ChevronRight, History } from 'lucide-react';
import { useApp } from './Shell';
import { Card, cx, apiFetch } from './ui';
import { BarList, Panel } from './Charts';
import { ExportMenu } from './JobsBoard';

const ACTION_STYLE = {
  created: ['Created', 'bg-emerald-50 text-emerald-700 ring-emerald-200'],
  updated: ['Updated', 'bg-blue-50 text-blue-700 ring-blue-200'],
  rollover: ['Rolled week', 'bg-violet-50 text-violet-700 ring-violet-200'],
  deleted: ['Deleted', 'bg-rose-50 text-rose-700 ring-rose-200'],
  import: ['Import', 'bg-slate-100 text-slate-700 ring-slate-200'],
  directory: ['Directory', 'bg-amber-50 text-amber-700 ring-amber-200'],
};

const sast = (iso) => new Date(new Date(iso).getTime() + 2 * 3600 * 1000);
const dayKey = (iso) => sast(iso).toISOString().slice(0, 10);
const dayLabel = (k) => new Date(k + 'T00:00:00Z').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const timeOf = (iso) => sast(iso).toISOString().slice(11, 16);

export default function ActivityReport() {
  const { notify } = useApp();
  const [data, setData] = useState(null);
  const [week, setWeek] = useState('');
  const [who, setWho] = useState('user'); // 'all' | 'user' | 'admin' | person name
  const [jobF, setJobF] = useState('');

  useEffect(() => {
    setData(null);
    apiFetch(`/api/activity${week ? `?week=${week}` : ''}`).then(setData).catch((e) => notify(e.message, 'error'));
  }, [week, notify]);

  const people = useMemo(() => [...new Set((data?.entries || []).map((e) => e.userName))].sort(), [data]);

  const entries = useMemo(() => {
    let l = data?.entries || [];
    if (who === 'user' || who === 'admin') l = l.filter((e) => e.role === who);
    else if (who !== 'all') l = l.filter((e) => e.userName === who);
    if (jobF) l = l.filter((e) => e.jobId === jobF);
    return l;
  }, [data, who, jobF]);

  const stats = useMemo(() => {
    const byPerson = {}, byJob = {};
    let changes = 0, completed = 0, added = 0;
    for (const e of entries) {
      const n = e.lines.length || 1;
      changes += n; completed += e.stats?.completed || 0; added += e.stats?.added || 0;
      byPerson[e.userName] = (byPerson[e.userName] || 0) + n;
      if (e.jobId) {
        const k = e.jobId;
        byJob[k] ||= { key: k, label: `${e.jobNumber} · ${e.client}`, value: 0 };
        byJob[k].value += n;
      }
    }
    return {
      changes, completed, added, updates: entries.length,
      jobs: Object.keys(byJob).length, people: Object.keys(byPerson).length,
      byPerson: Object.entries(byPerson).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([label, value]) => ({ label, value })),
      byJob: Object.values(byJob).sort((a, b) => b.value - a.value).slice(0, 8),
    };
  }, [entries]);

  const days = useMemo(() => {
    const g = {};
    for (const e of [...entries].reverse()) (g[dayKey(e.at)] ||= []).push(e);
    return Object.entries(g).sort((a, b) => b[0].localeCompare(a[0]));
  }, [entries]);

  const weeks = data?.weeks || [];
  const idx = weeks.findIndex((w) => w.week === data?.week);
  const roleParam = who === 'user' || who === 'admin' ? `&role=${who}` : '';

  async function download(kind) {
    const q = kind === 'week' ? `week=${data.week}` : 'weeks=all';
    try {
      const res = await fetch(`/api/activity/export?${q}${roleParam}`);
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Export failed');
      const blob = await res.blob();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = kind === 'week' ? `Activity report week of ${data.week}.xlsx` : 'Activity report all weeks.xlsx';
      a.click();
    } catch (e) { notify(e.message, 'error'); }
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Activity Report</h1>
          <p className="mt-1 text-sm text-slate-500">Every change made to jobs and tasks, week by week (Monday to Sunday).</p>
        </div>
        {data && <ExportMenu onPick={download} items={[['week', 'This week', `Week of ${data.label}`], ['all', 'All weeks', 'Summary sheet plus one sheet per week']]} />}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <div className="flex items-center rounded-lg border border-slate-200 bg-white shadow-sm">
          <button disabled={idx >= weeks.length - 1 || idx < 0} onClick={() => setWeek(weeks[idx + 1].week)} className="p-2 text-slate-500 hover:text-slate-900 disabled:opacity-30" title="Previous week"><ChevronLeft className="h-4 w-4" /></button>
          <select value={data?.week || ''} onChange={(e) => setWeek(e.target.value)} className="h-9 border-x border-slate-200 bg-transparent px-3 text-sm font-medium text-slate-800 focus:outline-none">
            {weeks.map((w) => <option key={w.week} value={w.week}>{w.current ? 'This week · ' : ''}{w.label}</option>)}
          </select>
          <button disabled={idx <= 0} onClick={() => setWeek(weeks[idx - 1].week)} className="p-2 text-slate-500 hover:text-slate-900 disabled:opacity-30" title="Next week"><ChevronRight className="h-4 w-4" /></button>
        </div>
        <select value={who} onChange={(e) => setWho(e.target.value)} className="h-9 rounded-lg border border-slate-200 bg-white pl-3 pr-8 text-sm shadow-sm">
          <option value="user">Users only</option>
          <option value="admin">Admins only</option>
          <option value="all">Everyone</option>
          {people.length > 0 && <optgroup label="Person">{people.map((p) => <option key={p} value={p}>{p}</option>)}</optgroup>}
        </select>
        {jobF && <button onClick={() => setJobF('')} className="h-9 rounded-lg border border-brand-300 bg-brand-50 px-3 text-sm text-brand-700">Job filter on · clear</button>}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Tile label="Updates" value={stats.updates} sub="Times a job was saved" accent="#257de0" />
        <Tile label="Changes" value={stats.changes} sub="Individual edits" accent="#6a4ce2" />
        <Tile label="Jobs touched" value={stats.jobs} sub="Distinct jobs" accent="#f47230" />
        <Tile label="Tasks completed" value={stats.completed} sub={`${stats.added} task${stats.added === 1 ? '' : 's'} added`} accent="#00b894" />
        <Tile label="People active" value={stats.people} sub={who === 'user' ? 'Users only' : who === 'admin' ? 'Admins only' : 'Selected'} accent="#ec4647" />
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <Panel title="Changes by person" sub="Individual edits this week"><BarList rows={stats.byPerson} unit=" changes" onPick={(n) => setWho(who === n ? 'user' : n)} active={who} /></Panel>
        <Panel title="Most updated jobs" sub="Click a job to see only its changes"><BarList rows={stats.byJob} color="#6a4ce2" labelW={180} unit=" changes" onPick={(k) => setJobF(jobF === k ? '' : k)} active={jobF} /></Panel>
      </div>

      <div className="mt-6">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-500">Change log</h2>
        {!data ? <div className="h-40 animate-pulse rounded-lg bg-slate-200/60" /> : days.length === 0 ? (
          <Card className="px-6 py-12 text-center">
            <History className="mx-auto h-6 w-6 text-slate-300" />
            <p className="mt-2 text-sm font-medium text-slate-700">No changes recorded{who === 'user' ? ' by users' : ''} this week</p>
            <p className="text-xs text-slate-400">Try "Everyone" or another week.</p>
          </Card>
        ) : (
          <div className="space-y-5">
            {days.map(([day, list]) => (
              <div key={day}>
                <div className="mb-2 flex items-center gap-3 text-xs font-semibold text-slate-500">{dayLabel(day)}<span className="h-px flex-1 bg-slate-200" /><span className="font-normal">{list.length} update{list.length === 1 ? '' : 's'}</span></div>
                <Card className="divide-y divide-slate-100">
                  {list.map((e) => <Entry key={e.id} e={e} />)}
                </Card>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function Entry({ e }) {
  const [open, setOpen] = useState(false);
  const [label, cls] = ACTION_STYLE[e.action] || ACTION_STYLE.updated;
  const lines = e.lines || [];
  const shown = open ? lines : lines.slice(0, 3);
  return (
    <div className="grid grid-cols-[52px_1fr] gap-3 px-4 py-3">
      <div className="pt-0.5 text-xs font-medium text-slate-400 tabular">{timeOf(e.at)}</div>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold text-slate-900">{e.userName}</span>
          <span className={cx('rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider', e.role === 'admin' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600')}>{e.role}</span>
          <span className={cx('rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset', cls)}>{label}</span>
          {e.jobId && (
            e.action === 'deleted'
              ? <span className="text-sm text-slate-500"><span className="font-mono text-xs">{e.jobNumber}</span> {e.client}</span>
              : <Link href={`/jobs/${e.jobId}`} className="text-sm text-brand-700 hover:underline"><span className="font-mono text-xs">{e.jobNumber}</span> {e.client}</Link>
          )}
        </div>
        <div className="mt-0.5 text-xs text-slate-500">{e.summary}</div>
        {lines.length > 0 && (
          <ul className="mt-2 space-y-1 border-l-2 border-slate-100 pl-3">
            {shown.map((l, i) => <li key={i} className={cx('text-[13px]', /^Deleted/.test(l.text) ? 'text-rose-700' : 'text-slate-700')}>{l.text}</li>)}
          </ul>
        )}
        {lines.length > 3 && (
          <button onClick={() => setOpen((o) => !o)} className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-brand-700">
            <ChevronDown className={cx('h-3 w-3 transition', open && 'rotate-180')} />{open ? 'Show less' : `Show all ${lines.length} changes`}
          </button>
        )}
      </div>
    </div>
  );
}

function Tile({ label, value, sub, accent }) {
  return (
    <div className="relative overflow-hidden rounded-lg border border-slate-200 bg-white px-4 pb-3 pt-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
      <span className="absolute inset-x-0 top-0 h-[3px]" style={{ background: accent }} />
      <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{label}</div>
      <div className="mt-1.5 text-3xl font-bold tracking-tight text-slate-900 tabular">{value}</div>
      {sub && <div className="mt-0.5 text-[11px] text-slate-400">{sub}</div>}
    </div>
  );
}
