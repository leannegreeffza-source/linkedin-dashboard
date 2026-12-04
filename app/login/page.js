'use client';
import { useState } from 'react';
import AuthFrame from '@/components/AuthFrame';
import { Button, Field, Input, ErrorBox } from '@/components/ui';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError(''); setLoading(true);
    try {
      const res = await fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Sign-in failed');
      window.location.href = '/';
    } catch (err) { setError(err.message); setLoading(false); }
  }

  return (
    <AuthFrame title="Sign in" subtitle="Use the email and password from your invite.">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Email"><Input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus /></Field>
        <Field label="Password"><Input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></Field>
        <ErrorBox>{error}</ErrorBox>
        <Button type="submit" size="lg" className="w-full" loading={loading}>Sign in</Button>
        <p className="text-center text-xs text-slate-400">No account? Access is by invitation — ask your admin.</p>
      </form>
    </AuthFrame>
  );
}
