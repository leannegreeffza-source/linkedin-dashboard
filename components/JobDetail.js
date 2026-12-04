'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Pencil, Plus, Download, Trash2, CalendarRange, Archive, CheckCircle2, MoreHorizontal, AlertTriangle, FileText } from 'lucide-react';
import { useApp } from './Shell';
import { useJobs } from './useJobs';
import JobFormModal from './JobFormModal';
import { Button, Card, Modal, Field, Input, Select, Textarea, ErrorBox, PriorityPill, StatusPill, cx, apiFetch, downloadExport } from './ui';
import { SECTIONS, TASK_STATUSES, PRIORITIES, JOB_STATUSES } from '@/lib/constants';
import { fmtDate, jobStats } from '@/lib/jobs';
import { timeAgo } from './JobsBoard';
import ClientReport from './ClientReport';

const TONE = {
  emerald: 'border-t-emerald-500', sky: 'border-t-sky-500', rose: 'border-t-rose-500', amber: 'border-t-amber-500', slate: 'border-t-slate-400',
};
const STATUS_SELECT = {
  Completed: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  'In Progress': 'bg-blue-50 text-blue-700 ring-blue-200',
  'On Hold': 'bg-amber-50 text-amber-700 ring-amber-200',
  'Not started': 'bg-slate-50 text-slate-600 ring-slate-200',
};

export default function JobDetail({ id }) {
  const router = useRouter();
  const { user, isAdmin, notify } = useApp();
  const { suggestions } = useJobs();
  const [job, setJob] = useState(null);
  const [error, setError] = useState('');
  const [editOpen, setEditOpen] = useState(false);
  const [taskEdit, setTaskEdit] = useState(null); // {task} or {section}
  const [confirmDel, setConfirmDel] = useState(false);
  const [weekOpen, setWeekOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);

  useEffect(() => {
    apiFetch(`/api/jobs/${id}`).then((d) => setJob(d.job)).catch((e) => setError(e.message));
  }, [id]);

  async function save(patch, msg) {
    try {
      const d = await apiFetch(`/api/jobs/${id}`, { method: 'PUT', body: { ...patch, updatedAt: job.updatedAt } });
      setJob(d.job);
      if (msg) notify(msg);
      return true;
    } catch (e) {
      notify(e.message, 'error');
      if (/changed by/.test(e.message)) apiFetch(`/api/jobs/${id}`).then((d) => setJob(d.job));
      return false;
    }
  }

  const setTasks = (tasks, msg, extra = {}) => save({ tasks, ...extra }, msg);
  const updateTask = (t, patch, msg) => setTasks(job.tasks.map((x) => (x.id === t.id ? { ...x, ...patch } : x)), msg);

  async function deleteJob() {
    try { await apiFetch(`/api/jobs/${id}`, { method: 'DELETE' }); notify(`${job.jobNumber} deleted`); router.push('/'); }
    catch (e) { notify(e.message, 'error'); }
  }

  async function newWeek() {
    const tasks = job.tasks.map((t) => {
      if (t.section === 'done') return t.status === 'Completed' ? { ...t, section: 'archive' } : { ...t, section: 'todo' };
      if (t.section === 'next') return { ...t, section: 'done' };
      return t;
    });
    if (await setTasks(tasks, 'Rolled over to the new week', { _action: 'rollover' })) setWeekOpen(false);
  }

  const stats = useMemo(() => (job ? jobStats(job) : null), [job]);

  if (error) return <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-rose-700">{error} <Link href="/" className="ml-2 underline">Back to jobs</Link></div>;
  if (!job) return <div className="space-y-4"><div className="h-40 animate-pulse rounded-xl bg-slate-200/60" /><div className="h-64 animate-pulse rounded-xl bg-slate-200/60" /></div>;

  return (
    <div>
      <Link href="/" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800"><ArrowLeft className="h-4 w-4" />Current Jobs</Link>

      <Card className="mt-3 overflow-hidden">
        <div className="flex flex-wrap items-start justify-between gap-4 p-6">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-slate-900 px-2 py-0.5 font-mono text-xs font-medium text-white">{job.jobNumber}</span>
              <StatusPill value={job.status} />
              <PriorityPill value={job.priority} />
              {stats.overdue && <span className="text-xs font-medium text-rose-600">Past end date</span>}
            </div>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">{job.client}</h1>
            <p className="mt-0.5 text-slate-600">{job.campaignName}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => setReportOpen(true)}><FileText className="h-4 w-4" />Client report</Button>
            <Button variant="secondary" onClick={() => setWeekOpen(true)}><CalendarRange className="h-4 w-4" />Roll to next week</Button>
            <Button variant="secondary" onClick={() => downloadExport(`ids=${job.id}`).catch((e) => notify(e.message, 'error'))}><Download className="h-4 w-4" />Export</Button>
            <Button variant="secondary" onClick={() => setEditOpen(true)}><Pencil className="h-4 w-4" />Edit details</Button>
            {isAdmin && <Button variant="danger" onClick={() => setConfirmDel(true)}><Trash2 className="h-4 w-4" />Delete</Button>}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-px border-t border-slate-100 bg-slate-100 sm:grid-cols-4 lg:grid-cols-8">
          <Meta label="Agency" value={job.agency} />
          <Meta label="Project lead" value={job.projectLead || 'TBC'} />
          <Meta label="Co-lead" value={job.coLead || '—'} />
          <Meta label="Start date" value={fmtDate(job.startDate)} />
          <Meta label="End date" value={fmtDate(job.endDate)} danger={stats.overdue} />
          <Meta label="Job priority">
            <select value={job.priority} onChange={(e) => save({ priority: e.target.value }, 'Priority updated')} className="-ml-1 w-full bg-transparent text-sm font-medium text-slate-900 focus:outline-none">
              {PRIORITIES.map((p) => <option key={p} value={p}>{p === 'None' ? 'No priority' : p}</option>)}
            </select>
          </Meta>
          <Meta label="Job status">
            <select value={job.status} onChange={(e) => save({ status: e.target.value }, 'Status updated')} className="-ml-1 w-full bg-transparent text-sm font-medium text-slate-900 focus:outline-none">
              {JOB_STATUSES.map((p) => <option key={p}>{p}</option>)}
            </select>
          </Meta>
          <Meta label="Progress" value={`${stats.done}/${stats.total} tasks done`} />
        </div>
        {job.notes && <div className="whitespace-pre-wrap border-t border-slate-100 px-6 py-3 text-sm text-slate-600">{job.notes}</div>}
        <div className="border-t border-slate-100 px-6 py-2 text-xs text-slate-400">
          Last updated {job.updatedAt ? timeAgo(job.updatedAt) : '—'}{job.updatedBy ? ` by ${job.updatedBy}` : ''} · Created by {job.createdBy || '—'}
        </div>
      </Card>

      <div className="mt-6 space-y-5">
        {SECTIONS.map((sec) => (
          <Section key={sec.key} sec={sec} tasks={job.tasks.filter((t) => t.section === sec.key)} isAdmin={isAdmin}
            onAdd={() => setTaskEdit({ section: sec.key })}
            onEdit={(t) => setTaskEdit({ task: t })}
            onStatus={(t, status) => updateTask(t, { status }, 'Task updated')}
            onMove={(t, section) => updateTask(t, { section, ...(section === 'archive' ? { status: 'Completed' } : {}) }, `Moved to ${SECTIONS.find((s) => s.key === section).label}`)}
            onDelete={(t) => setTasks(job.tasks.filter((x) => x.id !== t.id), 'Task deleted')} />
        ))}
      </div>

      <TaskModal state={taskEdit} people={suggestions.people} isAdmin={isAdmin} onClose={() => setTaskEdit(null)}
        onSave={async (task) => {
          const exists = job.tasks.some((t) => t.id === task.id);
          const tasks = exists ? job.tasks.map((t) => (t.id === task.id ? task : t)) : [...job.tasks, task];
          if (await setTasks(tasks, exists ? 'Task updated' : 'Task added')) setTaskEdit(null);
        }}
        onDelete={async (task) => { if (await setTasks(job.tasks.filter((t) => t.id !== task.id), 'Task deleted')) setTaskEdit(null); }} />

      <ClientReport open={reportOpen} onClose={() => setReportOpen(false)} job={job} user={user} notify={notify} />

      <JobFormModal open={editOpen} onClose={() => setEditOpen(false)} job={job} suggestions={suggestions}
        onSaved={(j) => { setJob(j); setEditOpen(false); notify('Job details saved'); }} />

      <Modal open={weekOpen} onClose={() => setWeekOpen(false)} title="Roll this job to next week?"
        footer={<><Button variant="secondary" onClick={() => setWeekOpen(false)}>Cancel</Button><Button onClick={newWeek}>Roll over</Button></>}>
        <ul className="space-y-2 text-sm text-slate-600">
          <li>• Completed tasks in <b>Done this week</b> move to the <b>Archive</b>.</li>
          <li>• Unfinished tasks in <b>Done this week</b> move to <b>Still to be done</b>.</li>
          <li>• <b>Next week</b> tasks move up to <b>Done this week</b>.</li>
          <li>• Blockers and Still to be done stay where they are.</li>
        </ul>
      </Modal>

      <Modal open={confirmDel} onClose={() => setConfirmDel(false)} title={`Delete ${job.jobNumber}?`}
        footer={<><Button variant="secondary" onClick={() => setConfirmDel(false)}>Cancel</Button><Button variant="danger" onClick={deleteJob}><Trash2 className="h-4 w-4" />Delete permanently</Button></>}>
        <p className="text-sm text-slate-600">This removes <b>{job.client} — {job.campaignName}</b> and all {job.tasks.length} of its tasks. This can't be undone. To keep the history, set the job status to <b>Completed</b> instead.</p>
      </Modal>
    </div>
  );
}

function Meta({ label, value, children, danger }) {
  return (
    <div className="bg-white px-4 py-3">
      <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">{label}</div>
      {children || <div className={cx('mt-0.5 truncate text-sm font-medium', danger ? 'text-rose-600' : 'text-slate-900')} title={value}>{value}</div>}
    </div>
  );
}

function Section({ sec, tasks, isAdmin, onAdd, onEdit, onStatus, onMove, onDelete }) {
  const archive = sec.key === 'archive';
  return (
    <Card className={cx('overflow-hidden border-t-4', TONE[sec.tone])}>
      <div className="flex items-center justify-between gap-3 px-5 py-3">
        <h2 className="flex items-center gap-2 font-semibold text-slate-900">
          <span>{sec.icon}</span>{sec.label}
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-500">{tasks.length}</span>
          {sec.key === 'blockers' && tasks.some((t) => t.status !== 'Completed') && <AlertTriangle className="h-4 w-4 text-rose-500" />}
        </h2>
        <Button variant="ghost" size="sm" onClick={onAdd}><Plus className="h-3.5 w-3.5" />Add task</Button>
      </div>
      {tasks.length === 0 ? (
        <button onClick={onAdd} className="block w-full border-t border-slate-100 px-5 py-4 text-left text-sm text-slate-400 hover:bg-slate-50">Nothing here yet — add a task</button>
      ) : (
        <div className="overflow-x-auto border-t border-slate-100">
          <table className="w-full min-w-[860px] text-sm">
            <thead>
              <tr className="text-left text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <th className="px-5 py-2">Task</th>
                <th className="px-3 py-2">{archive ? 'Date' : 'Started'}</th>
                <th className="px-3 py-2">Owner</th>
                <th className="px-3 py-2">Priority</th>
                <th className="w-[36%] px-3 py-2">Notes</th>
                <th className="px-3 py-2">{archive ? 'Completed' : 'Status'}</th>
                <th className="w-10 px-3 py-2"></th>
              </tr>
            </thead>
            <tbody>
              {tasks.map((t) => (
                <tr key={t.id} className="border-t border-slate-100 align-top hover:bg-slate-50/60">
                  <td className="px-5 py-2.5"><button onClick={() => onEdit(t)} className={cx('text-left font-medium hover:text-brand-700', t.status === 'Completed' && !archive ? 'text-slate-500' : 'text-slate-900')}>{t.title}</button></td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-slate-600 tabular">{t.date ? fmtDate(t.date) : <span className="text-slate-300">—</span>}</td>
                  <td className="px-3 py-2.5 text-slate-700">{t.owner || <span className="text-slate-300">—</span>}</td>
                  <td className="px-3 py-2.5">{t.priority !== 'None' ? <PriorityPill value={t.priority} /> : <span className="text-slate-300">—</span>}</td>
                  <td className="px-3 py-2.5 whitespace-pre-wrap text-slate-600">{t.notes}</td>
                  <td className="px-3 py-2.5">
                    {archive ? <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600"><CheckCircle2 className="h-3.5 w-3.5" />Done</span> : (
                      <select value={t.status} onChange={(e) => onStatus(t, e.target.value)} className={cx('h-7 cursor-pointer rounded-full border-0 py-0 pl-2.5 pr-7 text-xs font-medium ring-1 ring-inset focus:outline-none focus:ring-2 focus:ring-brand-500', STATUS_SELECT[t.status])}>
                        {TASK_STATUSES.map((s) => <option key={s}>{s}</option>)}
                      </select>
                    )}
                  </td>
                  <td className="px-3 py-2.5"><RowMenu task={t} isAdmin={isAdmin} onEdit={onEdit} onMove={onMove} onDelete={onDelete} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

// Week-to-week moves offered first in the "..." menu.
const WEEK_MOVES = {
  done: [['next', '📅', 'Push to next week'], ['todo', '♣', 'Move to still to be done']],
  next: [['done', '✅', 'Bring into this week'], ['todo', '♣', 'Move to still to be done']],
  todo: [['done', '✅', 'Do this week'], ['next', '📅', 'Schedule for next week']],
  blockers: [['done', '✅', 'Unblocked — do this week'], ['next', '📅', 'Unblocked — next week']],
  archive: [['done', '✅', 'Reopen in this week'], ['next', '📅', 'Reopen for next week']],
};

function RowMenu({ task, isAdmin, onEdit, onMove, onDelete }) {
  const [pos, setPos] = useState(null);
  const btn = useRef(null);
  const menu = useRef(null);

  useEffect(() => {
    if (!pos) return;
    const close = (e) => { if (!menu.current?.contains(e.target) && !btn.current?.contains(e.target)) setPos(null); };
    const shut = () => setPos(null);
    document.addEventListener('mousedown', close);
    window.addEventListener('scroll', shut, true);
    window.addEventListener('resize', shut);
    return () => { document.removeEventListener('mousedown', close); window.removeEventListener('scroll', shut, true); window.removeEventListener('resize', shut); };
  }, [pos]);

  function toggle() {
    if (pos) return setPos(null);
    const r = btn.current.getBoundingClientRect();
    const h = 380; // approx menu height
    const top = r.bottom + h > window.innerHeight ? Math.max(8, r.top - h) : r.bottom + 4;
    setPos({ top, left: Math.max(8, r.right - 240) });
  }
  const run = (fn) => { setPos(null); fn(); };
  const quick = WEEK_MOVES[task.section] || [];
  const quickKeys = new Set(quick.map((q) => q[0]));

  return (
    <>
      <button ref={btn} onClick={toggle} className={cx('rounded-md p-1 hover:bg-slate-100 hover:text-slate-700', pos ? 'bg-slate-100 text-slate-700' : 'text-slate-400')} aria-label="Task actions"><MoreHorizontal className="h-4 w-4" /></button>
      {pos && createPortal(
        <div ref={menu} style={{ top: pos.top, left: pos.left }} className="fixed z-[70] w-60 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 text-left shadow-xl">
          <div className="px-3 pb-1 pt-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Week</div>
          {quick.map(([key, icon, label]) => (
            <MenuItem key={key} onClick={() => run(() => onMove(task, key))}><span className="w-3.5 text-center text-xs">{icon}</span>{label}</MenuItem>
          ))}
          {task.section !== 'archive' && <MenuItem onClick={() => run(() => onMove(task, 'archive'))}><Archive className="h-3.5 w-3.5" />Complete & archive</MenuItem>}
          <div className="my-1 border-t border-slate-100" />
          <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Move to</div>
          {SECTIONS.filter((x) => x.key !== task.section && !quickKeys.has(x.key) && x.key !== 'archive').map((x) => (
            <MenuItem key={x.key} onClick={() => run(() => onMove(task, x.key))}><span className="w-3.5 text-center text-xs">{x.icon}</span>{x.label}</MenuItem>
          ))}
          <MenuItem onClick={() => run(() => onEdit(task))}><Pencil className="h-3.5 w-3.5" />Edit task</MenuItem>
          {isAdmin && <><div className="my-1 border-t border-slate-100" /><MenuItem danger onClick={() => run(() => onDelete(task))}><Trash2 className="h-3.5 w-3.5" />Delete task</MenuItem></>}
        </div>,
        document.body,
      )}
    </>
  );
}

const MenuItem = ({ children, danger, ...p }) => (
  <button {...p} className={cx('flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm', danger ? 'text-rose-600 hover:bg-rose-50' : 'text-slate-700 hover:bg-slate-50')}>{children}</button>
);

const EMPTY_TASK = { title: '', date: '', owner: '', priority: 'None', notes: '', status: 'Not started' };

function TaskModal({ state, onClose, onSave, onDelete, people = [], isAdmin }) {
  const [t, setT] = useState(EMPTY_TASK);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const editing = Boolean(state?.task);

  useEffect(() => {
    if (!state) return;
    setError('');
    setT(state.task ? { ...state.task, date: state.task.date === 'TBC' ? '' : state.task.date } : { ...EMPTY_TASK, section: state.section, id: 't_' + crypto.randomUUID().replace(/-/g, '').slice(0, 12), status: state.section === 'archive' ? 'Completed' : 'Not started' });
  }, [state]);

  const set = (k) => (e) => setT((x) => ({ ...x, [k]: e.target.value }));
  async function save() {
    if (!t.title.trim()) return setError('Give the task a name.');
    setSaving(true);
    await onSave({ ...t, status: t.section === 'archive' ? 'Completed' : t.status });
    setSaving(false);
  }

  return (
    <Modal open={Boolean(state)} onClose={onClose} wide title={editing ? 'Edit task' : 'Add task'}
      footer={<>
        {editing && isAdmin && <Button variant="danger" className="mr-auto" onClick={() => onDelete(t)}><Trash2 className="h-4 w-4" />Delete</Button>}
        <Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={save} loading={saving}>{editing ? 'Save task' : 'Add task'}</Button>
      </>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Task *" className="sm:col-span-2"><Input value={t.title} onChange={set('title')} autoFocus /></Field>
        <Field label="Section"><Select value={t.section} onChange={set('section')} options={SECTIONS.map((s) => ({ value: s.key, label: `${s.icon} ${s.label}` }))} /></Field>
        <Field label={t.section === 'archive' ? 'Date' : 'Started / due'}><Input type="date" value={t.date} onChange={set('date')} /></Field>
        <Field label="Owner">
          <Input list="task-people" value={t.owner} onChange={set('owner')} />
          <datalist id="task-people">{people.map((p) => <option key={p} value={p} />)}</datalist>
        </Field>
        <Field label="Priority"><Select value={t.priority} onChange={set('priority')} options={PRIORITIES} /></Field>
        {t.section !== 'archive' && <Field label="Status"><Select value={t.status} onChange={set('status')} options={TASK_STATUSES} /></Field>}
        <Field label="Notes" className="sm:col-span-2"><Textarea rows={4} value={t.notes} onChange={set('notes')} /></Field>
      </div>
      <div className="mt-4"><ErrorBox>{error}</ErrorBox></div>
    </Modal>
  );
}
