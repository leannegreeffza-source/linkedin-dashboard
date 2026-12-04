import ExcelJS from 'exceljs';
import { api, jsonError } from '@/lib/auth';
import { listWeeks, weekEntries, weekLabel } from '@/lib/audit';

const NAVY = 'FF0B1220', BLUE = 'FF257DE0';
const fill = (argb) => ({ type: 'pattern', pattern: 'solid', fgColor: { argb } });
const thin = { style: 'thin', color: { argb: 'FFE2E8F0' } };
const border = { top: thin, left: thin, bottom: thin, right: thin };
const head = (row, color) => { row.eachCell((c) => { c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = fill(color); c.border = border; c.alignment = { vertical: 'middle' }; }); row.height = 20; };
const sast = (iso) => new Date(new Date(iso).getTime() + 2 * 3600 * 1000);

// GET /api/activity/export?week=YYYY-MM-DD | ?weeks=all  (admin only)
export const GET = api(async (req) => {
  const p = new URL(req.url).searchParams;
  let weeks = await listWeeks();
  if (p.get('week')) weeks = weeks.filter((w) => w === p.get('week'));
  if (p.get('role') && !['admin', 'user'].includes(p.get('role'))) return jsonError('Bad role filter');
  if (!weeks.length) return jsonError('No activity recorded yet.', 404);
  weeks.sort();

  const data = [];
  for (const w of weeks) {
    let e = await weekEntries(w);
    if (p.get('role')) e = e.filter((x) => x.role === p.get('role'));
    data.push({ week: w, entries: e });
  }

  const wb = new ExcelJS.Workbook();
  const sum = wb.addWorksheet('Weekly summary');
  sum.columns = [{ width: 26 }, { width: 12 }, { width: 12 }, { width: 12 }, { width: 12 }, { width: 14 }, { width: 12 }, { width: 12 }, { width: 40 }];
  sum.mergeCells('A1:I1');
  sum.getCell('A1').value = 'Job Tracker — Activity report by week';
  sum.getCell('A1').font = { bold: true, size: 16, color: { argb: NAVY } };
  sum.getCell('A2').value = `${p.get('role') === 'user' ? 'Users only' : p.get('role') === 'admin' ? 'Admins only' : 'Everyone'} · exported ${new Date().toLocaleString('en-GB', { timeZone: 'Africa/Johannesburg' })}`;
  sum.getCell('A2').font = { italic: true, color: { argb: 'FF64748B' } };
  head(sum.getRow(4), NAVY);
  sum.getRow(4).values = ['Week', 'Updates', 'Changes', 'Jobs touched', 'Tasks added', 'Tasks completed', 'Tasks moved', 'Deletions', 'Who'];
  head(sum.getRow(4), NAVY);

  const people = {};
  for (const { week, entries } of [...data].reverse()) {
    const s = { changes: 0, added: 0, completed: 0, moved: 0, deleted: 0 };
    const jobs = new Set(), who = {};
    for (const e of entries) {
      s.changes += e.lines.length || 1;
      for (const k of ['added', 'completed', 'moved', 'deleted']) s[k] += e.stats?.[k] || 0;
      if (e.jobId) jobs.add(e.jobId);
      who[e.userName] = (who[e.userName] || 0) + 1;
      people[e.userName] ||= {};
      people[e.userName][week] = (people[e.userName][week] || 0) + (e.lines.length || 1);
    }
    const r = sum.addRow([weekLabel(week), entries.length, s.changes, jobs.size, s.added, s.completed, s.moved, s.deleted,
      Object.entries(who).sort((a, b) => b[1] - a[1]).map(([n, c]) => `${n} (${c})`).join(', ')]);
    r.eachCell({ includeEmpty: true }, (c) => { c.border = border; c.alignment = { vertical: 'top', wrapText: true }; });
  }

  // changes per person per week
  sum.addRow([]);
  const t = sum.addRow(['Changes per person']);
  t.getCell(1).font = { bold: true, size: 13, color: { argb: NAVY } };
  const ordered = [...weeks].reverse();
  const hr = sum.addRow(['Person', ...ordered.map((w) => weekLabel(w).split(' – ')[0]), 'Total']);
  head(hr, BLUE);
  for (const [name, byWeek] of Object.entries(people).sort((a, b) => a[0].localeCompare(b[0]))) {
    const vals = ordered.map((w) => byWeek[w] || 0);
    const r = sum.addRow([name, ...vals, vals.reduce((a, b) => a + b, 0)]);
    r.eachCell({ includeEmpty: true }, (c) => { c.border = border; });
  }

  // one sheet per week, newest first, one row per change
  for (const { week, entries } of [...data].reverse()) {
    const ws = wb.addWorksheet(`Week ${week}`, { views: [{ state: 'frozen', ySplit: 2 }] });
    ws.columns = [{ width: 12 }, { width: 8 }, { width: 18 }, { width: 8 }, { width: 10 }, { width: 22 }, { width: 22 }, { width: 80 }];
    ws.getCell('A1').value = `Week of ${weekLabel(week)}`;
    ws.getCell('A1').font = { bold: true, size: 13, color: { argb: NAVY } };
    ws.getRow(2).values = ['Date', 'Time', 'Person', 'Role', 'Job', 'Client', 'Action', 'Change'];
    head(ws.getRow(2), NAVY);
    ws.autoFilter = 'A2:H2';
    for (const e of [...entries].reverse()) {
      const d = sast(e.at);
      const lines = e.lines.length ? e.lines : [{ text: e.summary }];
      for (const l of lines) {
        const r = ws.addRow([d.toISOString().slice(0, 10).split('-').reverse().join('/'), d.toISOString().slice(11, 16), e.userName, e.role, e.jobNumber, e.client, e.summary, l.text]);
        r.eachCell({ includeEmpty: true }, (c) => { c.border = border; c.alignment = { vertical: 'top', wrapText: true }; });
        if (e.action === 'deleted' || /^Deleted/.test(l.text)) r.getCell(8).font = { color: { argb: 'FFB91C1C' } };
      }
    }
    if (!entries.length) ws.addRow(['No changes this week']);
  }

  const buf = await wb.xlsx.writeBuffer();
  const name = `Activity report ${p.get('week') || 'all weeks'}.xlsx`;
  return new Response(buf, { headers: {
    'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'Content-Disposition': `attachment; filename="${name}"`,
  } });
}, { admin: true });
