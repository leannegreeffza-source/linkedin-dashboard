import { NextResponse } from 'next/server';
import { api } from '@/lib/auth';
import { hGet, hGetAll, hSet } from '@/lib/store';
import { runSeed } from '@/lib/seedRun';

// Runs once, automatically, the first time anyone opens the Database while the client,
// contact and staff lists are all still empty. After that only the admin button fills.
export const POST = api(async (_req, _ctx, user) => {
  if (await hGet('meta', 'dirSeeded')) return NextResponse.json({ ran: false });
  const [jobs, co, ct, st] = await Promise.all(['jobs', 'dir_companies', 'dir_contacts', 'dir_staff'].map((k) => hGetAll(k)));
  if (!jobs.length) return NextResponse.json({ ran: false });
  await hSet('meta', 'dirSeeded', { at: new Date().toISOString(), by: `${user.name} (automatic)` });
  if (co.length || ct.length || st.length) return NextResponse.json({ ran: false });
  const result = await runSeed({ ...user, name: `${user.name} (automatic)` });
  return NextResponse.json({ ran: true, ...result });
});
