import { NextResponse } from 'next/server';
import { api } from '@/lib/auth';
import { hGetAll, hSetMany, hDel, newId } from '@/lib/store';
import { planSeed } from '@/lib/seedDirectory';
import { logActivity } from '@/lib/audit';

// Admin: fill Clients, Client contacts and Staff from the jobs (adds only what's missing).
export const POST = api(async (_req, _ctx, user) => {
  const [jobs, companies, contacts, staff, users] = await Promise.all(['jobs', 'dir_companies', 'dir_contacts', 'dir_staff', 'users'].map((k) => hGetAll(k)));
  const plan = planSeed({ jobs, companies, contacts, staff, users });
  const now = new Date().toISOString();
  const stamp = { createdAt: now, createdBy: `${user.name} (from jobs)`, updatedAt: now, updatedBy: `${user.name} (from jobs)` };

  const coWrites = plan.companies.map((c) => { const id = newId('co_'); return [id, { id, ...c, ...stamp }]; });
  const removed = new Set(plan.removeCompanies.map((c) => c.id));
  const coId = new Map([...companies.filter((c) => !removed.has(c.id)).map((c) => [c.name.toLowerCase(), c.id]), ...coWrites.map(([id, c]) => [c.name.toLowerCase(), id])]);
  const ctWrites = plan.contacts.map(({ companyName, ...c }) => { const id = newId('ct_'); return [id, { id, ...c, companyId: coId.get(companyName.toLowerCase()) || '', ...stamp }]; });
  const stWrites = plan.staff.map((s) => { const id = newId('st_'); return [id, { id, ...s, ...stamp }]; });

  await hSetMany('dir_companies', coWrites);
  await hSetMany('dir_contacts', ctWrites);
  await hSetMany('dir_staff', stWrites);
  for (const c of plan.removeCompanies) await hDel('dir_companies', c.id);

  const result = { companies: coWrites.length, contacts: ctWrites.length, staff: stWrites.length, tidied: plan.removeCompanies.length };
  if (Object.values(result).some(Boolean)) {
    await logActivity({ user, job: null, action: 'directory',
      summary: `Filled database from jobs: ${result.companies} clients, ${result.contacts} contacts, ${result.staff} staff${result.tidied ? `, ${result.tidied} tidied` : ''}`,
      lines: [
        ...coWrites.map(([, c]) => ({ kind: 'dir', text: `Client: ${c.name}${c.status !== 'Active' ? ` (${c.status})` : ''}` })),
        ...ctWrites.map(([, c]) => ({ kind: 'dir', text: `Contact: ${c.name}` })),
        ...stWrites.map(([, s]) => ({ kind: 'dir', text: `Staff: ${s.name}` })),
        ...plan.removeCompanies.map((c) => ({ kind: 'dir', text: `Removed duplicate/internal client entry "${c.name}"` })),
      ] });
  }
  return NextResponse.json(result);
}, { admin: true });
