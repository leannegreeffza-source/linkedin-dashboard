import { NextResponse } from 'next/server';
import { api, checkPassword, hashPassword, passwordProblem, setSessionCookie, jsonError } from '@/lib/auth';
import { hSet } from '@/lib/store';

export const POST = api(async (req, _ctx, user) => {
  const { current, next } = await req.json();
  if (!(await checkPassword(current || '', user.passwordHash))) return jsonError('Your current password is incorrect.');
  const problem = passwordProblem(next);
  if (problem) return jsonError(problem);
  const updated = { ...user, passwordHash: await hashPassword(next), sessionVersion: (user.sessionVersion || 1) + 1 };
  await hSet('users', user.id, updated);
  return setSessionCookie(NextResponse.json({ ok: true }), updated);
});
