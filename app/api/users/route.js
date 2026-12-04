import { NextResponse } from 'next/server';
import { api, jsonError, normEmail, publicUser, findUserByEmail } from '@/lib/auth';
import { hGetAll, hSet, newId } from '@/lib/store';
import { createInvite } from '@/lib/invites';
import { emailConfigured } from '@/lib/mail';

export const GET = api(async () => {
  const users = (await hGetAll('users')).map(publicUser).sort((a, b) => a.name.localeCompare(b.name));
  return NextResponse.json({ users, emailConfigured: emailConfigured() });
}, { admin: true });

export const POST = api(async (req, _ctx, admin) => {
  const { name, email, role } = await req.json();
  const e = normEmail(email);
  if (!name?.trim()) return jsonError('Name is required.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return jsonError('Enter a valid email address.');
  if (await findUserByEmail(e)) return jsonError('A user with that email already exists.', 409);
  const user = {
    id: newId('u_'), name: name.trim().slice(0, 80), email: e,
    role: role === 'admin' ? 'admin' : 'user', active: true, passwordHash: null, sessionVersion: 1,
    createdAt: new Date().toISOString(), createdBy: admin.name,
  };
  await hSet('users', user.id, user);
  const link = await createInvite(user, req);
  return NextResponse.json({ user: publicUser(user), link }, { status: 201 });
}, { admin: true });
