import { NextResponse } from 'next/server';
import { api, jsonError, generatePassword, hashPassword } from '@/lib/auth';
import { hGet, hSet } from '@/lib/store';
import { createInvite } from '@/lib/invites';
import { sendEmail, inviteMessage } from '@/lib/mail';

// POST { action: 'link' | 'password' | 'email', link? }
//  link     -> new one-time invite link (user sets their own password)
//  password -> admin generates a temporary password
//  email    -> sends the given invite link by email (Resend)
export const POST = api(async (req, { params }, admin) => {
  const { id } = await params;
  const user = await hGet('users', id);
  if (!user) return jsonError('User not found.', 404);
  const body = await req.json();

  if (body.action === 'password') {
    const password = generatePassword();
    await hSet('users', id, { ...user, passwordHash: await hashPassword(password), sessionVersion: (user.sessionVersion || 1) + 1, failedLogins: 0, lockedUntil: null });
    return NextResponse.json({ password });
  }
  if (body.action === 'email') {
    const msg = inviteMessage({ name: user.name, link: body.link, password: body.password, email: user.email, inviter: admin.name });
    await sendEmail({ to: user.email, ...msg });
    return NextResponse.json({ ok: true });
  }
  const link = await createInvite(user, req);
  return NextResponse.json({ link });
}, { admin: true });
