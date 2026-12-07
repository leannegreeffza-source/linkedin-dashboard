import { NextResponse } from 'next/server';
import { api, jsonError } from '@/lib/auth';
import { hGet, hGetAll, hSet, hDel } from '@/lib/store';
import { DIRECTORY, cleanRecord, validateRecord } from '@/lib/directory';
import { logActivity } from '@/lib/audit';

export const PUT = api(async (req, { params }, user) => {
  const { type, id } = await params;
  const cfg = DIRECTORY[type];
  if (!cfg) return jsonError('Unknown list.', 404);
  const existing = await hGet('dir_' + type, id);
  if (!existing) return jsonError('Record not found.', 404);
  const rec = cleanRecord(type, await req.json());
  const problem = validateRecord(type, rec);
  if (problem) return jsonError(problem);
  const u = cfg.unique;
  if (rec[u] && rec[u].toLowerCase() !== (existing[u] || '').toLowerCase()) {
    const all = await hGetAll('dir_' + type);
    if (all.some((x) => x.id !== id && (x[u] || '').toLowerCase() === rec[u].toLowerCase())) return jsonError(`Another ${cfg.singular.toLowerCase()} already has that ${u}.`, 409);
  }
  const changes = cfg.fields.filter((f) => (existing[f.key] || '') !== rec[f.key])
    .map((f) => ({ kind: 'dir', text: `${f.label}: ${existing[f.key] || '(blank)'} → ${rec[f.key] || '(blank)'}`.slice(0, 200) }));
  const item = { ...existing, ...rec, updatedAt: new Date().toISOString(), updatedBy: user.name };
  await hSet('dir_' + type, id, item);
  if (changes.length) await logActivity({ user, job: null, action: 'directory', summary: `Updated ${cfg.singular.toLowerCase()} "${item.name}"`, lines: changes });
  return NextResponse.json({ item });
});

// Admin only.
export const DELETE = api(async (_req, { params }, user) => {
  const { type, id } = await params;
  const cfg = DIRECTORY[type];
  if (!cfg) return jsonError('Unknown list.', 404);
  const existing = await hGet('dir_' + type, id);
  if (!existing) return jsonError('Record not found.', 404);
  await hDel('dir_' + type, id);
  await logActivity({ user, job: null, action: 'directory', summary: `Deleted ${cfg.singular.toLowerCase()} "${existing.name}"`, lines: [{ kind: 'dir', text: `Deleted ${existing.name} from ${cfg.label}` }] });
  return NextResponse.json({ ok: true });
}, { admin: true });
