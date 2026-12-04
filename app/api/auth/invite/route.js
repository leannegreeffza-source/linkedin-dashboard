import { NextResponse } from 'next/server';
import { hGet, hSet, hDel } from '@/lib/store';
import { hashPassword, passwordProblem, setSessionCookie, jsonError } from '@/lib/auth';

async function load(token) {
  if (!token || token.length < 20) return null;
  const inv = await hGet('invites', token);
  if (!inv || inv.expires < Date.now()) return null;
  const user = await hGet('users', inv.userId);
  if (!user || !user.active) return null;
  return { inv, user };
}

export async function GET(req) {
  const token = new URL(req.url).searchParams.get('token');
  const found = await load(token);
  if (!found) return jsonError('This invite link is invalid or has expired. Ask your admin for a new one.', 404);
  return NextResponse.json({ name: found.user.name, email: found.user.email });
}

export async function POST(req) {
  try {
    const { token, password } = await req.json();
    const found = await load(token);
    if (!found) return jsonError('This invite link is invalid or has expired. Ask your admin for a new one.', 404);
    const problem = passwordProblem(password);
    if (problem) return jsonError(problem);
    const user = {
      ...found.user,
      passwordHash: await hashPassword(password),
      sessionVersion: (found.user.sessionVersion || 1) + 1,
      failedLogins: 0, lockedUntil: null,
      lastLogin: new Date().toISOString(),
      activatedAt: found.user.activatedAt || new Date().toISOString(),
    };
    await hSet('users', user.id, user);
    await hDel('invites', token); // one-time use
    return setSessionCookie(NextResponse.json({ ok: true }), user);
  } catch (e) {
    console.error(e);
    return jsonError(e.message || 'Could not set password', 500);
  }
}
