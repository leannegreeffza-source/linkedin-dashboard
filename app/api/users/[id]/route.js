import { NextResponse } from 'next/server';
import { api, jsonError, publicUser } from '@/lib/auth';
import { hGet, hGetAll, hSet, hDel } from '@/lib/store';

async function otherActiveAdmins(id) {
  return (await hGetAll('users')).filter((u) => u.id !== id && u.role === 'admin' && u.active).length;
}

export const PATCH = api(async (req, { params }, admin) => {
  const { id } = await params;
  const user = await hGet('users', id);
  if (!user) return jsonError('User not found.', 404);
  const body = await req.json();
  const next = { ...user };
  if (body.name !== undefined) next.name = String(body.name).trim().slice(0, 80) || user.name;
  if (body.role !== undefined) next.role = body.role === 'admin' ? 'admin' : 'user';
  if (body.active !== undefined) next.active = Boolean(body.active);
  const losingAdmin = user.role === 'admin' && user.active && (next.role !== 'admin' || !next.active);
  if (losingAdmin && !(await otherActiveAdmins(id))) return jsonError('There must always be at least one active admin.');
  if (id === admin.id && !next.active) return jsonError("You can't deactivate your own account.");
  if (!next.active && user.active) next.sessionVersion = (user.sessionVersion || 1) + 1; // sign them out
  if (body.unlock) { next.lockedUntil = null; next.failedLogins = 0; }
  await hSet('users', id, next);
  return NextResponse.json({ user: publicUser(next) });
}, { admin: true });

export const DELETE = api(async (_req, { params }, admin) => {
  const { id } = await params;
  const user = await hGet('users', id);
  if (!user) return jsonError('User not found.', 404);
  if (id === admin.id) return jsonError("You can't delete your own account.");
  if (user.role === 'admin' && !(await otherActiveAdmins(id))) return jsonError('There must always be at least one active admin.');
  await hDel('users', id);
  return NextResponse.json({ ok: true });
}, { admin: true });
