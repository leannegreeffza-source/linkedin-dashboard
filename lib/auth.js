import { SignJWT, jwtVerify } from 'jose';
import bcrypt from 'bcryptjs';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { hGet, hGetAll, hSet, newId, StorageNotConfigured } from './store';

export const COOKIE = 'jt_session';
const SESSION_DAYS = 7;
const MAX_FAILS = 5;
const LOCK_MINUTES = 15;

function secretKey() {
  const s = process.env.AUTH_SECRET;
  if (!s) {
    if (process.env.VERCEL) throw new Error('AUTH_SECRET is not set in Vercel environment variables.');
    return new TextEncoder().encode('local-dev-secret-change-me-local-dev-secret');
  }
  return new TextEncoder().encode(s);
}

export const normEmail = (e) => String(e || '').trim().toLowerCase();

export async function hashPassword(pw) { return bcrypt.hash(pw, 10); }
export async function checkPassword(pw, hash) { return hash ? bcrypt.compare(pw, hash) : false; }

export function publicUser(u) {
  if (!u) return null;
  const { passwordHash, failedLogins, lockedUntil, ...rest } = u;
  return { ...rest, hasPassword: Boolean(passwordHash) };
}

export async function findUserByEmail(email) {
  const e = normEmail(email);
  const users = await hGetAll('users');
  return users.find((u) => u.email === e) || null;
}

export async function setSessionCookie(res, user) {
  const jwt = await new SignJWT({ uid: user.id, v: user.sessionVersion || 1 })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(secretKey());
  res.cookies.set(COOKIE, jwt, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_DAYS * 86400,
  });
  return res;
}

// Returns the logged-in user (fresh from the database) or null.
export async function getCurrentUser() {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey());
    const user = await hGet('users', payload.uid);
    if (!user || !user.active) return null;
    if ((user.sessionVersion || 1) !== payload.v) return null; // revoked (password reset / deactivated)
    return user;
  } catch (e) {
    if (e instanceof StorageNotConfigured) throw e;
    return null;
  }
}

export function jsonError(message, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

// Wrap an API handler: enforces login (and admin when required), converts errors to JSON.
export function api(handler, { admin = false } = {}) {
  return async (req, ctx) => {
    try {
      const user = await getCurrentUser();
      if (!user) return jsonError('Please sign in.', 401);
      if (admin && user.role !== 'admin') return jsonError('Only admins can do this.', 403);
      return await handler(req, ctx, user);
    } catch (e) {
      console.error(e);
      return jsonError(e.message || 'Something went wrong', e instanceof StorageNotConfigured ? 503 : 500);
    }
  };
}

// Login with lockout after repeated failures. Also bootstraps the first admin from env vars.
export async function attemptLogin(email, password) {
  const e = normEmail(email);
  let user = await findUserByEmail(e);

  if (!user) {
    const users = await hGetAll('users');
    const adminEmail = normEmail(process.env.ADMIN_EMAIL);
    const adminPw = process.env.ADMIN_PASSWORD;
    if (users.length === 0 && adminEmail && adminPw && e === adminEmail && password === adminPw) {
      user = {
        id: newId('u_'),
        email: e,
        name: process.env.ADMIN_NAME || 'Admin',
        role: 'admin',
        active: true,
        passwordHash: await hashPassword(password),
        sessionVersion: 1,
        createdAt: new Date().toISOString(),
        createdBy: 'system',
      };
      await hSet('users', user.id, user);
      return { user };
    }
    return { error: 'Incorrect email or password.' };
  }

  if (!user.active) return { error: 'This account has been deactivated. Contact your admin.' };
  if (user.lockedUntil && Date.now() < user.lockedUntil) {
    const mins = Math.ceil((user.lockedUntil - Date.now()) / 60000);
    return { error: `Too many failed attempts. Try again in ${mins} minute${mins === 1 ? '' : 's'}.` };
  }
  if (!user.passwordHash) return { error: 'Your account is not set up yet. Use the invite link your admin sent you.' };

  const ok = await checkPassword(password, user.passwordHash);
  if (!ok) {
    const fails = (user.failedLogins || 0) + 1;
    const patch = { ...user, failedLogins: fails };
    if (fails >= MAX_FAILS) { patch.lockedUntil = Date.now() + LOCK_MINUTES * 60000; patch.failedLogins = 0; }
    await hSet('users', user.id, patch);
    return { error: 'Incorrect email or password.' };
  }
  const updated = { ...user, failedLogins: 0, lockedUntil: null, lastLogin: new Date().toISOString() };
  await hSet('users', user.id, updated);
  return { user: updated };
}

export function generatePassword(len = 12) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%';
  const bytes = crypto.getRandomValues(new Uint8Array(len));
  return Array.from(bytes, (b) => chars[b % chars.length]).join('');
}

export function passwordProblem(pw) {
  if (!pw || pw.length < 8) return 'Password must be at least 8 characters.';
  if (!/[A-Za-z]/.test(pw) || !/[0-9]/.test(pw)) return 'Password must include letters and numbers.';
  return null;
}
