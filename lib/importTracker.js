// Reads a Weekly Agency Tracker workbook (All Projects sheet + one sheet per job) into job objects.
import ExcelJS from 'exceljs';
import { cleanJobInput, jobKey } from './jobs';

const SKIP_SHEETS = new Set(['all projects', 'template', 'other']);

function cellText(v) {
  if (v == null) return '';
  if (v instanceof Date) return isoFromDate(v);
  if (typeof v === 'object') {
    if (v.richText) return v.richText.map((r) => r.text).join('');
    if ('result' in v) return cellText(v.result);
    if (v.text) return String(v.text);
    return '';
  }
  return String(v).replace(/ /g, ' ').trim();
}

function isoFromDate(d) {
  // ExcelJS returns dates at UTC midnight; add 12h to dodge rounding drift.
  const x = new Date(d.getTime() + 12 * 3600 * 1000);
  return x.toISOString().slice(0, 10);
}

function dateValue(v) {
  if (v instanceof Date) return isoFromDate(v);
  if (typeof v === 'number' && v > 20000 && v < 80000) {
    return isoFromDate(new Date(Math.round((v - 25569) * 86400 * 1000)));
  }
  return cellText(v);
}

function rowValues(ws, r, maxCol = 10) {
  const row = ws.getRow(r);
  const out = [];
  for (let c = 1; c <= maxCol; c++) out.push(row.getCell(c).value);
  return out;
}

function sectionFor(label) {
  const s = label.toLowerCase();
  if (s.includes('done this week')) return 'done';
  if (s.includes('next week')) return 'next';
  if (s.includes('blocker')) return 'blockers';
  if (s.includes('still to be done')) return 'todo';
  if (s.includes('archive')) return 'archive';
  return null;
}

function splitLead(v) {
  const s = cellText(v);
  if (!s) return { projectLead: '', coLead: '' };
  const [a, b = ''] = s.split('|').map((x) => x.trim());
  const tbc = (x) => (/^tbc$/i.test(x) ? '' : x);
  return { projectLead: tbc(a), coLead: tbc(b.replace(/^co-?lead:\s*/i, '').trim()) };
}

function parseJobSheet(ws) {
  const head = {};
  for (let r = 1; r <= 8; r++) {
    const [a, b] = rowValues(ws, r, 2);
    const label = cellText(a).toLowerCase();
    if (r === 1 && b != null) head.jobNumber = cellText(b);
    if (label === 'client') head.client = cellText(b);
    else if (label === 'agency') head.agency = cellText(b);
    else if (label === 'project lead') Object.assign(head, splitLead(b));
    else if (label === 'start date') head.startDate = dateValue(b);
    else if (label === 'end date') head.endDate = dateValue(b);
  }

  const tasks = [];
  let section = null;
  let cols = null;
  const last = ws.actualRowCount ? Math.max(ws.rowCount, ws.actualRowCount) : ws.rowCount;
  for (let r = 7; r <= last; r++) {
    const vals = rowValues(ws, r, 10);
    const first = cellText(vals[0]);
    const sec = sectionFor(first);
    if (sec && vals.slice(1).every((v) => { const t = cellText(v); return t === '' || t === first; })) { section = sec; cols = null; continue; }
    if (section && first.toLowerCase() === 'task') {
      cols = {};
      vals.forEach((v, i) => {
        const h = cellText(v).toLowerCase();
        if (h === 'started' || h === 'due') cols.date = i;
        else if (h === 'owner') cols.owner = i;
        else if (h === 'priority') cols.priority = i;
        else if (h === 'notes') cols.notes = i;
        else if (h === 'status') cols.status = i;
        else if (h === 'completed') cols.completed = i;
      });
      // Template quirk: lower sections leave the Priority header blank but still use column D.
      if (cols.priority == null && cols.owner === 2 && cols.notes === 4) cols.priority = 3;
      continue;
    }
    if (!section || !cols || !first) continue;
    const get = (k) => (cols[k] == null ? null : vals[cols[k]]);
    let status = cellText(get('status'));
    const completed = get('completed');
    if (section === 'archive' || completed === true || String(completed).toLowerCase() === 'true') status = 'Completed';
    tasks.push({
      section,
      title: first,
      date: dateValue(get('date')),
      owner: cellText(get('owner')),
      priority: cellText(get('priority')),
      notes: cellText(get('notes')),
      status,
    });
  }
  return { ...head, tasks };
}

export async function parseTrackerWorkbook(buffer) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer);
  const warnings = [];
  const byKey = new Map();

  // 1. Summary rows from "All Projects"
  const summary = wb.worksheets.find((w) => w.name.trim().toLowerCase() === 'all projects');
  if (summary) {
    let headerRow = null, cols = {};
    for (let r = 1; r <= summary.rowCount; r++) {
      const vals = rowValues(summary, r, 15);
      const texts = vals.map((v) => cellText(v).toLowerCase());
      if (!headerRow && texts.includes('job number')) {
        headerRow = r;
        texts.forEach((t, i) => { if (t) cols[t] = i; });
        continue;
      }
      if (!headerRow) continue;
      const jn = cellText(vals[cols['job number']]);
      if (!jn) continue;
      const g = (name) => (cols[name] == null ? null : vals[cols[name]]);
      byKey.set(jobKey(jn), {
        jobNumber: jn.replace(/^JM_Job\s*/i, 'JM0').replace(/^JM0(\d\d)/, 'JM$1'),
        client: cellText(g('client')),
        agency: cellText(g('agency')),
        campaignName: cellText(g('campaign name')),
        startDate: dateValue(g('start date')),
        endDate: dateValue(g('end date')),
        status: cellText(g('status')),
        tasks: [],
      });
    }
  } else {
    warnings.push('No "All Projects" sheet found — jobs were read from the individual job sheets only.');
  }

  // 2. Detail from each job sheet
  for (const ws of wb.worksheets) {
    if (SKIP_SHEETS.has(ws.name.trim().toLowerCase())) continue;
    const a1 = cellText(ws.getRow(1).getCell(1).value).toLowerCase();
    const b1 = cellText(ws.getRow(1).getCell(2).value);
    if (!b1 || (a1 !== 'job number' && !/^(job|jm)/i.test(b1))) {
      warnings.push(`Sheet "${ws.name}" skipped — it doesn't follow the job template.`);
      continue;
    }
    const d = parseJobSheet(ws);
    const key = jobKey(d.jobNumber);
    const base = byKey.get(key);
    if (base) {
      byKey.set(key, {
        ...base,
        // summary sheet wins for client/campaign naming; sheet fills gaps
        client: base.client || d.client,
        agency: d.agency || base.agency,
        jobNumber: d.jobNumber || base.jobNumber,
        projectLead: d.projectLead,
        coLead: d.coLead,
        startDate: base.startDate || d.startDate,
        endDate: base.endDate || d.endDate,
        tasks: d.tasks,
      });
    } else {
      byKey.set(key, { ...d, campaignName: d.campaignName || ws.name.replace(/^\w+_/, '') });
    }
  }

  const jobs = [...byKey.values()].map((j) => {
    const status = /complete/i.test(j.status || '') ? 'Completed' : /hold/i.test(j.status || '') ? 'On Hold' : 'Active';
    return cleanJobInput({ ...j, status });
  });
  return { jobs, warnings };
}
