import { NextResponse } from 'next/server';
import { api, jsonError } from '@/lib/auth';
import { hGetAll, hSet, newId } from '@/lib/store';
import { DIRECTORY, cleanRecord, validateRecord } from '@/lib/directory';
import { logActivity } from '@/lib/audit';

export const GET = api(async (_req, { params }) => {
  const { type } = await params;
  if (!DIRECTORY[type]) return jsonError('Unknown list.', 404);
  const items = (await hGetAll('dir_' + type)).sort((a, b) => a.name.localeCompare(b.name));
  return NextResponse.json({ items });
});

// Any signed-in user can add records.
export const POST = api(async (req, { params }, user) => {
  const { type } = await params;
  const cfg = DIRECTORY[type];
  if (!cfg) return jsonError('Unknown list.', 404);
  const rec = cleanRecord(type, await req.json());
  const problem = validateRecord(type, rec);
  if (problem) return jsonError(problem);
  const all = await hGetAll('dir_' + type);
  const u = cfg.unique;
  if (rec[u] && all.some((x) => (x[u] || '').toLowerCase() === rec[u].toLowerCase())) {
    return jsonError(`A ${cfg.singular.toLowerCase()} with that ${u} already exists.`, 409);
  }
  const now = new Date().toISOString();
  const item = { id: newId({ companies: 'co_', contacts: 'ct_', staff: 'st_', suppliers: 'su_' }[type]), ...rec, createdAt: now, createdBy: user.name, updatedAt: now, updatedBy: user.name };
  await hSet('dir_' + type, item.id, item);
  await logActivity({ user, job: null, action: 'directory', summary: `Added ${cfg.singular.toLowerCase()} "${item.name}"`, lines: [{ kind: 'dir', text: `${cfg.label}: added ${item.name}` }] });
  return NextResponse.json({ item }, { status: 201 });
});
