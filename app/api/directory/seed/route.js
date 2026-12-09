import { NextResponse } from 'next/server';
import { api } from '@/lib/auth';
import { runSeed } from '@/lib/seedRun';
import { hSet } from '@/lib/store';

// Admin: "Fill from jobs" button.
export const POST = api(async (_req, _ctx, user) => {
  const result = await runSeed(user);
  await hSet('meta', 'dirSeeded', { at: new Date().toISOString(), by: user.name });
  return NextResponse.json(result);
}, { admin: true });
