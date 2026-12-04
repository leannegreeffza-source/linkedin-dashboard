'use client';
import { use, useEffect, useState } from 'react';
import AuthFrame from '@/components/AuthFrame';
import { Button, Field, Input, ErrorBox } from '@/components/ui';

export default function InvitePage({ params }) {
  const { token } = use(params);
  const [info, setInfo] = useState(null);
  const [bad, setBad] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch(`/api/auth/invite?token=${encodeURIComponent(token)}`).then(async (r) => {
      const d = await r.json().catch(() => ({}));
      if (r.ok) setInfo(d); else setBad(d.error || 'Invalid invite link.');
    });
  }, [token]);

  async function submit(e) {
    e.preventDefault();
    setError('');
    if (pw !== pw2) return setError("Passwords don't match.");
    setLoading(true);
    const r = await fetch('/api/auth/invite', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token, password: pw }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { setError(d.error || 'Something went wrong'); setLoading(false); return; }
    window.location.href = '/';
  }

  if (bad) return <AuthFrame title="Link not valid" subtitle={bad}><a href="/login" className="text-sm font-medium text-brand-600 hover:underline">Go to sign in →</a></AuthFrame>;
  if (!info) return <AuthFrame title="Checking your invite…" />;
  return (
    <AuthFrame title={`Welcome, ${info.name}`} subtitle={`Create a password for ${info.email}. You'll use it to sign in from now on.`}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="New password" hint="At least 8 characters, with letters and numbers."><Input type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} required autoFocus /></Field>
        <Field label="Confirm password"><Input type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} required /></Field>
        <ErrorBox>{error}</ErrorBox>
        <Button type="submit" size="lg" className="w-full" loading={loading}>Set password & continue</Button>
      </form>
    </AuthFrame>
  );
}
