import { NextResponse } from 'next/server';
import { api } from '@/lib/auth';
import { hGetAll, hSetMany, newId } from '@/lib/store';
import { splitPeople, isPersonName } from '@/lib/directory';
import { logActivity } from '@/lib/audit';

// Admin: fill Companies and Staff from what's already in the jobs (skips names that exist).
export const POST = api(async (_req, _ctx, user) => {
  const jobs = await hGetAll('jobs');
  const now = new Date().toISOString();
  const stamp = { createdAt: now, createdBy: `${user.name} (from jobs)`, updatedAt: now, updatedBy: `${user.name} (from jobs)` };

  const companies = await hGetAll('dir_companies');
  const haveCo = new Set(companies.map((c) => c.name.toLowerCase()));
  const newCo = new Map();
  for (const j of jobs) {
    const n = (j.client || '').trim();
    if (n && !haveCo.has(n.toLowerCase()) && !newCo.has(n.toLowerCase())) newCo.set(n.toLowerCase(), n);
  }
  const coWrites = [...newCo.values()].map((name) => { const id = newId('co_'); return [id, { id, name, industry: '', accountManagerId: '', status: 'Active', phone: '', email: '', website: '', vatNumber: '', address: '', notes: '', ...stamp }]; });

  const staff = await hGetAll('dir_staff');
  const haveSt = new Set(staff.map((s) => s.name.toLowerCase()));
  const names = new Map();
  for (const j of jobs) {
    for (const n of [...splitPeople(j.projectLead), ...splitPeople(j.coLead), ...(j.tasks || []).flatMap((t) => splitPeople(t.owner))]) {
      if (isPersonName(n) && !haveSt.has(n.toLowerCase()) && !names.has(n.toLowerCase())) names.set(n.toLowerCase(), n);
    }
  }
  const users = await hGetAll('users');
  const stWrites = [...names.values()].map((name) => {
    const u = users.find((x) => x.name.toLowerCase() === name.toLowerCase() || x.name.toLowerCase().split(' ')[0] === name.toLowerCase());
    const id = newId('st_');
    return [id, { id, name, fullName: u?.name || '', title: '', department: '', email: u?.email || '', phone: '', status: 'Active', notes: '', ...stamp }];
  });

  await hSetMany('dir_companies', coWrites);
  await hSetMany('dir_staff', stWrites);
  if (coWrites.length || stWrites.length) {
    await logActivity({ user, job: null, action: 'directory', summary: `Filled directory from jobs: ${coWrites.length} companies, ${stWrites.length} staff`,
      lines: [...coWrites.map(([, c]) => ({ kind: 'dir', text: `Company: ${c.name}` })), ...stWrites.map(([, s]) => ({ kind: 'dir', text: `Staff: ${s.name}` }))] });
  }
  return NextResponse.json({ companies: coWrites.length, staff: stWrites.length });
}, { admin: true });
