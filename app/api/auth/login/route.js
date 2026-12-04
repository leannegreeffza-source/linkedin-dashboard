import { NextResponse } from 'next/server';
import { attemptLogin, setSessionCookie, jsonError } from '@/lib/auth';

export async function POST(req) {
  try {
    const { email, password } = await req.json();
    if (!email || !password) return jsonError('Enter your email and password.');
    const { user, error } = await attemptLogin(email, password);
    if (error) return jsonError(error, 401);
    const res = NextResponse.json({ ok: true });
    return setSessionCookie(res, user);
  } catch (e) {
    console.error(e);
    return jsonError(e.message || 'Sign-in failed', 500);
  }
}
