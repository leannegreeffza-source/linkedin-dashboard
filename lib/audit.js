// Activity log: every change to a job is recorded, grouped by week (Monday–Sunday, South Africa time).
import { hGetAll, hSet, newId } from './store';
import { SECTIONS } from './constants';
import { fmtDate } from './jobs';

const SAST = 2 * 3600 * 1000;
const secLabel = (k) => SECTIONS.find((s) => s.key === k)?.label || k;

// Monday of the week (YYYY-MM-DD) for a timestamp, in SA time.
export function weekKeyOf(iso) {
  const d = new Date(new Date(iso).getTime() + SAST);
  const dow = (d.getUTCDay() + 6) % 7; // Monday = 0
  d.setUTCDate(d.getUTCDate() - dow);
  return d.toISOString().slice(0, 10);
}

export function weekLabel(key) {
  const start = new Date(key + 'T00:00:00Z');
  const end = new Date(start.getTime() + 6 * 86400000);
  const f = (d, y) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(y ? { year: 'numeric' } : {}), timeZone: 'UTC' });
  return `${f(start)} – ${f(end, true)}`;
}

const JOB_FIELDS = [
  ['jobNumber', 'Job number'], ['client', 'Client'], ['agency', 'Agency'], ['campaignName', 'Campaign name'],
  ['projectLead', 'Project lead'], ['coLead', 'Co-lead'], ['startDate', 'Start date', true], ['endDate', 'End date', true],
  ['status', 'Job status'], ['priority', 'Job priority'], ['notes', 'Job notes'],
];
const TASK_FIELDS = [['title', 'name'], ['owner', 'owner'], ['date', 'date', true], ['priority', 'priority'], ['notes', 'notes']];

const show = (v, isDate) => {
  if (v == null || v === '') return '(blank)';
  if (isDate) return fmtDate(v);
  const s = String(v).replace(/\s+/g, ' ');
  return s.length > 80 ? s.slice(0, 77) + '…' : s;
};

// Compares two versions of a job; returns readable detail lines plus a few counters.
export function diffJob(before, after) {
  const lines = [];
  const stats = { completed: 0, added: 0, moved: 0, deleted: 0 };
  for (const [k, label, isDate] of JOB_FIELDS) {
    if ((before[k] || '') !== (after[k] || '')) lines.push({ kind: 'job', text: `${label}: ${show(before[k], isDate)} → ${show(after[k], isDate)}` });
  }
  const old = new Map((before.tasks || []).map((t) => [t.id, t]));
  const now = new Map((after.tasks || []).map((t) => [t.id, t]));
  for (const t of after.tasks || []) {
    const o = old.get(t.id);
    if (!o) {
      stats.added++;
      lines.push({ kind: 'task', text: `Added task "${t.title}" to ${secLabel(t.section)}${t.owner ? ` (owner: ${t.owner})` : ''}` });
      continue;
    }
    if (o.section !== t.section) {
      stats.moved++;
      if (t.section === 'archive') stats.completed++;
      lines.push({ kind: 'task', text: `Moved "${t.title}": ${secLabel(o.section)} → ${secLabel(t.section)}` });
    }
    if (o.status !== t.status && !(t.section === 'archive' && o.section !== 'archive')) {
      if (t.status === 'Completed') stats.completed++;
      lines.push({ kind: 'task', text: `"${t.title}" status: ${o.status} → ${t.status}` });
    }
    for (const [k, label, isDate] of TASK_FIELDS) {
      if ((o[k] || '') !== (t[k] || '')) lines.push({ kind: 'task', text: `"${t.title}" ${label}: ${show(o[k], isDate)} → ${show(t[k], isDate)}` });
    }
  }
  for (const o of before.tasks || []) {
    if (!now.has(o.id)) { stats.deleted++; lines.push({ kind: 'task', text: `Deleted task "${o.title}" from ${secLabel(o.section)}` }); }
  }
  return { lines, stats };
}

export async function logActivity({ user, job, action, summary, lines = [], stats = {} }) {
  try {
    const at = new Date().toISOString();
    const week = weekKeyOf(at);
    const entry = {
      id: newId('a_'), at, week,
      userId: user.id, userName: user.name, role: user.role,
      jobId: job?.id || null, jobNumber: job?.jobNumber || '', client: job?.client || '', campaignName: job?.campaignName || '',
      action, summary, lines: lines.slice(0, 200), stats,
    };
    await hSet('activity:' + week, entry.id, entry);
    await hSet('activity_weeks', week, { week });
  } catch (e) {
    console.error('activity log failed', e); // never block the actual change
  }
}

export async function listWeeks() {
  return (await hGetAll('activity_weeks')).map((w) => w.week).sort().reverse();
}

export async function weekEntries(week) {
  return (await hGetAll('activity:' + week)).sort((a, b) => a.at.localeCompare(b.at));
}
