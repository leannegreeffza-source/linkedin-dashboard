import { NextResponse } from 'next/server';
import { api, jsonError, publicUser, normEmail, findUserByEmail } from '@/lib/auth';
import { hGet, hGetAll, hSet, hDel } from '@/lib/store';
import { logActivity } from '@/lib/audit';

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
  if (body.email !== undefined) {
    const e = normEmail(body.email);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return jsonError('Enter a valid email address.');
    if (e !== user.email) {
      const clash = await findUserByEmail(e);
      if (clash && clash.id !== id) return jsonError('Another user already has that email address.', 409);
      next.email = e;
      next.emailChangedAt = new Date().toISOString();
      next.emailChangedBy = admin.name;
      if (id !== admin.id) next.sessionVersion = (user.sessionVersion || 1) + 1; // they sign in again with the new address
    }
  }
  if (body.role !== undefined) next.role = body.role === 'admin' ? 'admin' : 'user';
  if (body.active !== undefined) next.active = Boolean(body.active);
  const losingAdmin = user.role === 'admin' && user.active && (next.role !== 'admin' || !next.active);
  if (losingAdmin && !(await otherActiveAdmins(id))) return jsonError('There must always be at least one active admin.');
  if (id === admin.id && !next.active) return jsonError("You can't deactivate your own account.");
  if (!next.active && user.active) {
    next.sessionVersion = (user.sessionVersion || 1) + 1; // signs them out immediately
    next.revokedAt = new Date().toISOString();
    next.revokedBy = admin.name;
    for (const inv of await hGetAll('invites')) if (inv.userId === id) await hDel('invites', inv.token); // kill pending links
  }
  if (next.active && !user.active) { next.revokedAt = null; next.revokedBy = null; }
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
  for (const inv of await hGetAll('invites')) if (inv.userId === id) await hDel('invites', inv.token);
  await logActivity({ user: admin, job: null, action: 'deleted', summary: `Deleted user ${user.name}`, lines: [{ kind: 'user', text: `${user.name} (${user.email}, ${user.role}) deleted` }] });
  return NextResponse.json({ ok: true });
}, { admin: true });
