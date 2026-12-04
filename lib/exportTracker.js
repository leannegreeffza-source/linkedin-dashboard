// Builds a styled Excel workbook in the same shape as the Weekly Agency Tracker.
import ExcelJS from 'exceljs';
import { SECTIONS } from './constants';
import { fmtDate, jobStats, sortByPriority } from './jobs';

const NAVY = 'FF0F172A';
const ACCENT = 'FF4F46E5';
const LIGHT = 'FFF1F5F9';
const PRIORITY_FILL = { High: 'FFFEE2E2', Medium: 'FFFEF3C7', Low: 'FFE0F2FE', None: 'FFFFFFFF' };
const STATUS_FILL = { Completed: 'FFDCFCE7', 'In Progress': 'FFDBEAFE', 'On Hold': 'FFFEF3C7', 'Not started': 'FFF1F5F9' };

const fill = (argb) => ({ type: 'pattern', pattern: 'solid', fgColor: { argb } });
const thin = { style: 'thin', color: { argb: 'FFE2E8F0' } };
const border = { top: thin, left: thin, bottom: thin, right: thin };

function safeSheetName(name, used) {
  let base = String(name).replace(/[\\/?*[\]:]/g, ' ').slice(0, 31).trim() || 'Job';
  let n = base, i = 2;
  while (used.has(n.toLowerCase())) n = base.slice(0, 28) + ' ' + i++;
  used.add(n.toLowerCase());
  return n;
}

function styleHeader(row, color = NAVY) {
  row.eachCell((c) => {
    c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = fill(color);
    c.alignment = { vertical: 'middle', wrapText: true };
    c.border = border;
  });
  row.height = 22;
}

export async function buildWorkbook(jobs, { title = 'Turn Left Job Tracker' } = {}) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Turn Left Job Tracker';
  wb.created = new Date();
  const sorted = [...jobs].sort(sortByPriority);

  // ---- Summary sheet
  const ws = wb.addWorksheet('All Projects', { views: [{ state: 'frozen', ySplit: 4 }] });
  ws.columns = [
    { key: 'jobNumber', width: 12 }, { key: 'client', width: 26 }, { key: 'agency', width: 14 },
    { key: 'campaignName', width: 48 }, { key: 'lead', width: 24 }, { key: 'startDate', width: 13 },
    { key: 'endDate', width: 13 }, { key: 'status', width: 12 }, { key: 'priority', width: 11 },
    { key: 'open', width: 11 }, { key: 'blockers', width: 10 }, { key: 'updated', width: 18 },
  ];
  ws.mergeCells('A1:L1');
  ws.getCell('A1').value = title;
  ws.getCell('A1').font = { bold: true, size: 16, color: { argb: NAVY } };
  ws.getCell('A2').value = `Exported ${new Date().toLocaleString('en-GB', { timeZone: 'Africa/Johannesburg' })} · ${sorted.length} jobs`;
  ws.getCell('A2').font = { italic: true, color: { argb: 'FF64748B' } };
  const header = ws.getRow(4);
  header.values = ['Job Number', 'Client', 'Agency', 'Campaign Name', 'Project Lead', 'Start Date', 'End Date', 'Status', 'Priority', 'Open tasks', 'Blockers', 'Last updated'];
  styleHeader(header);
  ws.autoFilter = 'A4:L4';
  sorted.forEach((j) => {
    const s = jobStats(j);
    const row = ws.addRow({
      jobNumber: j.jobNumber, client: j.client, agency: j.agency, campaignName: j.campaignName,
      lead: [j.projectLead, j.coLead && `Co-Lead: ${j.coLead}`].filter(Boolean).join(' | '),
      startDate: fmtDate(j.startDate), endDate: fmtDate(j.endDate), status: j.status, priority: j.priority,
      open: s.open, blockers: s.blockers,
      updated: j.updatedAt ? new Date(j.updatedAt).toLocaleDateString('en-GB') + (j.updatedBy ? ` · ${j.updatedBy}` : '') : '',
    });
    row.eachCell({ includeEmpty: true }, (c) => { c.border = border; c.alignment = { vertical: 'top', wrapText: true }; });
    row.getCell('priority').fill = fill(PRIORITY_FILL[j.priority] || PRIORITY_FILL.None);
    if (s.blockers) row.getCell('blockers').font = { bold: true, color: { argb: 'FFB91C1C' } };
  });

  // ---- One sheet per job (template layout)
  const used = new Set(['all projects']);
  for (const j of sorted) {
    const name = safeSheetName(`${String(j.jobNumber).replace(/^Job\s*/i, '')}_${j.client}`, used);
    const s = wb.addWorksheet(name);
    s.columns = [{ width: 44 }, { width: 13 }, { width: 16 }, { width: 11 }, { width: 60 }, { width: 14 }];
    const info = [
      ['Job Number', j.jobNumber], ['Client', j.client], ['Agency', j.agency], ['Campaign', j.campaignName],
      ['Project Lead', [j.projectLead, j.coLead && `Co-Lead: ${j.coLead}`].filter(Boolean).join(' | ')],
      ['Start Date', fmtDate(j.startDate)], ['End Date', fmtDate(j.endDate)],
      ['Status', j.status], ['Priority', j.priority],
    ];
    info.forEach(([k, v]) => {
      const r = s.addRow([k, v]);
      r.getCell(1).font = { bold: true, color: { argb: 'FF475569' } };
      r.getCell(1).fill = fill(LIGHT);
      s.mergeCells(r.number, 2, r.number, 5);
    });
    if (j.notes) { const r = s.addRow(['Notes', j.notes]); r.getCell(1).font = { bold: true }; s.mergeCells(r.number, 2, r.number, 6); r.getCell(2).alignment = { wrapText: true }; }

    for (const sec of SECTIONS) {
      s.addRow([]);
      const t = s.addRow([`${sec.icon} ${sec.label}`]);
      t.getCell(1).font = { bold: true, size: 13, color: { argb: NAVY } };
      const h = s.addRow(['Task', sec.dateLabel === 'Completed' ? 'Date' : 'Started', 'Owner', 'Priority', 'Notes', 'Status']);
      styleHeader(h, ACCENT);
      const items = (j.tasks || []).filter((x) => x.section === sec.key);
      if (!items.length) {
        const r = s.addRow(['—']);
        r.getCell(1).font = { color: { argb: 'FF94A3B8' } };
      }
      items.forEach((x) => {
        const r = s.addRow([x.title, fmtDate(x.date) === '—' ? '' : fmtDate(x.date), x.owner, x.priority === 'None' ? '' : x.priority, x.notes, x.status]);
        r.eachCell({ includeEmpty: true }, (c) => { c.border = border; c.alignment = { vertical: 'top', wrapText: true }; });
        if (x.priority && x.priority !== 'None') r.getCell(4).fill = fill(PRIORITY_FILL[x.priority]);
        if (STATUS_FILL[x.status]) r.getCell(6).fill = fill(STATUS_FILL[x.status]);
      });
    }
  }
  return wb.xlsx.writeBuffer();
}
