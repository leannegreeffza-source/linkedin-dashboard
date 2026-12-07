import ExcelJS from 'exceljs';
import { api, jsonError } from '@/lib/auth';
import { hGetAll } from '@/lib/store';
import { DIRECTORY } from '@/lib/directory';

export const GET = api(async (_req, { params }) => {
  const { type } = await params;
  const cfg = DIRECTORY[type];
  if (!cfg) return jsonError('Unknown list.', 404);
  const items = (await hGetAll('dir_' + type)).sort((a, b) => a.name.localeCompare(b.name));
  const refs = {};
  for (const f of cfg.fields.filter((x) => x.type === 'ref')) {
    refs[f.ref] ||= Object.fromEntries((await hGetAll('dir_' + f.ref)).map((r) => [r.id, r.name]));
  }
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(cfg.short, { views: [{ state: 'frozen', ySplit: 1 }] });
  ws.columns = [...cfg.fields.map((f) => ({ header: f.label, key: f.key, width: f.type === 'textarea' ? 50 : 24 })), { header: 'Last updated', key: 'updated', width: 22 }];
  ws.getRow(1).eachCell((c) => { c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0B1220' } }; });
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: cfg.fields.length + 1 } };
  for (const it of items) {
    const row = {};
    for (const f of cfg.fields) row[f.key] = f.type === 'ref' ? refs[f.ref][it[f.key]] || '' : it[f.key] || '';
    row.updated = it.updatedAt ? `${new Date(it.updatedAt).toLocaleDateString('en-GB')} · ${it.updatedBy || ''}` : '';
    ws.addRow(row).alignment = { vertical: 'top', wrapText: true };
  }
  const buf = await wb.xlsx.writeBuffer();
  return new Response(buf, { headers: {
    'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'Content-Disposition': `attachment; filename="${cfg.short} ${new Date().toISOString().slice(0, 10)}.xlsx"`,
  } });
});
