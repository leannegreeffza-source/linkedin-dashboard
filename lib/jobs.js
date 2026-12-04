import { SECTION_KEYS, TASK_STATUSES, PRIORITIES, JOB_STATUSES, PRIORITY_RANK } from './constants';

const str = (v, max = 2000) => (v == null ? '' : String(v)).trim().slice(0, max);
const pick = (v, list, dflt) => (list.includes(v) ? v : dflt);

// Dates are stored as 'YYYY-MM-DD', 'TBC' or ''.
export function cleanDate(v) {
  const s = str(v, 20);
  if (!s) return '';
  if (/^tbc$/i.test(s)) return 'TBC';
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); // dd/mm/yyyy
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return '';
}

export function cleanTask(t = {}) {
  const section = pick(t.section, SECTION_KEYS, 'todo');
  let status = pick(t.status, TASK_STATUSES, section === 'archive' ? 'Completed' : 'Not started');
  return {
    id: str(t.id, 40) || 't_' + crypto.randomUUID().replace(/-/g, '').slice(0, 12),
    section,
    title: str(t.title, 300),
    date: cleanDate(t.date),
    owner: str(t.owner, 120),
    priority: pick(t.priority, PRIORITIES, 'None'),
    notes: str(t.notes, 4000),
    status,
  };
}

export function cleanJobInput(input = {}) {
  return {
    jobNumber: str(input.jobNumber, 40),
    client: str(input.client, 160),
    agency: str(input.agency, 120) || 'Direct',
    campaignName: str(input.campaignName, 300),
    projectLead: str(input.projectLead, 120),
    coLead: str(input.coLead, 120),
    startDate: cleanDate(input.startDate),
    endDate: cleanDate(input.endDate),
    status: pick(input.status, JOB_STATUSES, 'Active'),
    priority: pick(input.priority, PRIORITIES, 'None'),
    notes: str(input.notes, 4000),
    tasks: Array.isArray(input.tasks) ? input.tasks.slice(0, 500).map(cleanTask).filter((t) => t.title) : [],
  };
}

export function jobKey(jobNumber) {
  const s = String(jobNumber || '').toUpperCase();
  const n = (s.match(/(\d+)\s*$/) || [])[1];
  if (!n) return s.trim();
  return (s.includes('JM') ? 'JM' : 'JOB') + '-' + parseInt(n, 10);
}

export function todayISO() {
  // South Africa time (UTC+2) to avoid off-by-one around midnight.
  const d = new Date(Date.now() + 2 * 3600 * 1000);
  return d.toISOString().slice(0, 10);
}

export function jobStats(job) {
  const tasks = job.tasks || [];
  const live = tasks.filter((t) => t.section !== 'archive');
  const done = tasks.filter((t) => t.section === 'archive' || t.status === 'Completed').length;
  const blockers = tasks.filter((t) => t.section === 'blockers' && t.status !== 'Completed').length;
  const open = live.filter((t) => t.status !== 'Completed').length;
  const today = todayISO();
  const overdue = job.status !== 'Completed' && /^\d{4}/.test(job.endDate || '') && job.endDate < today;
  return { total: tasks.length, done, open, blockers, overdue };
}

export function sortByPriority(a, b) {
  const p = (PRIORITY_RANK[b.priority] || 0) - (PRIORITY_RANK[a.priority] || 0);
  if (p) return p;
  const ra = a.rank ?? 9999, rb = b.rank ?? 9999;
  if (ra !== rb) return ra - rb;
  return jobNum(a) - jobNum(b);
}

export function jobNum(j) {
  const n = String(j.jobNumber || '').match(/(\d+)\s*$/);
  return n ? parseInt(n[1], 10) : 99999;
}

export function nextJobNumber(jobs) {
  const max = jobs.filter((j) => !/JM/i.test(j.jobNumber)).reduce((m, j) => Math.max(m, jobNum(j) === 99999 ? 0 : jobNum(j)), 0);
  return `Job ${max + 1}`;
}

export function fmtDate(d) {
  if (!d) return '—';
  if (d === 'TBC') return 'TBC';
  const [y, m, day] = d.split('-');
  return `${day}/${m}/${y}`;
}
