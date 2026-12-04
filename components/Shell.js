'use client';
import { createContext, useContext, useState, useCallback } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutList, Database, Users, LogOut, KeyRound, ChevronDown, CheckCircle2, AlertCircle } from 'lucide-react';
import { Logo } from './AuthFrame';
import { cx, Modal, Button, Field, Input, ErrorBox, apiFetch } from './ui';

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

export default function Shell({ user, children }) {
  const pathname = usePathname();
  const [toast, setToast] = useState(null);
  const [menu, setMenu] = useState(false);
  const [pwOpen, setPwOpen] = useState(false);

  const notify = useCallback((msg, kind = 'ok') => {
    setToast({ msg, kind, id: Date.now() });
    setTimeout(() => setToast((t) => (t && Date.now() - t.id > 3500 ? null : t)), 3800);
  }, []);

  const nav = [
    { href: '/', label: 'Current Jobs', icon: LayoutList, active: pathname === '/' || pathname.startsWith('/jobs') },
    { href: '/database', label: 'Database', icon: Database, active: pathname.startsWith('/database') },
    ...(user.role === 'admin' ? [{ href: '/admin/users', label: 'Users & Access', icon: Users, active: pathname.startsWith('/admin') }] : []),
  ];

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    window.location.href = '/login';
  }

  return (
    <Ctx.Provider value={{ user, isAdmin: user.role === 'admin', notify }}>
      <header className="sticky top-0 z-40 border-b border-slate-800 bg-slate-950 text-white">
        <div className="mx-auto flex h-14 max-w-[1400px] items-center gap-6 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <Logo small />
            <span className="hidden text-sm font-semibold tracking-wide sm:block">TURN LEFT <span className="font-normal text-slate-400">· Job Tracker</span></span>
          </Link>
          <nav className="flex items-center gap-1">
            {nav.map((n) => (
              <Link key={n.href} href={n.href} className={cx('flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm transition', n.active ? 'bg-white/10 text-white' : 'text-slate-400 hover:bg-white/5 hover:text-white')}>
                <n.icon className="h-4 w-4" /><span className="hidden md:inline">{n.label}</span>
              </Link>
            ))}
          </nav>
          <div className="relative ml-auto">
            <button onClick={() => setMenu((m) => !m)} className="flex items-center gap-2.5 rounded-lg px-2 py-1 hover:bg-white/5">
              <span className="grid h-7 w-7 place-items-center rounded-full bg-brand-600 text-xs font-semibold">{initials(user.name)}</span>
              <span className="hidden text-left leading-tight sm:block">
                <span className="block text-sm">{user.name}</span>
                <span className="block text-[11px] uppercase tracking-wide text-slate-400">{user.role}</span>
              </span>
              <ChevronDown className="h-4 w-4 text-slate-400" />
            </button>
            {menu && (
              <div className="absolute right-0 mt-2 w-56 overflow-hidden rounded-xl border border-slate-200 bg-white text-slate-700 shadow-xl" onMouseLeave={() => setMenu(false)}>
                <div className="border-b border-slate-100 px-4 py-3 text-xs text-slate-500">{user.email}</div>
                <button onClick={() => { setPwOpen(true); setMenu(false); }} className="flex w-full items-center gap-2 px-4 py-2.5 text-sm hover:bg-slate-50"><KeyRound className="h-4 w-4" />Change password</button>
                <button onClick={logout} className="flex w-full items-center gap-2 px-4 py-2.5 text-sm text-rose-600 hover:bg-rose-50"><LogOut className="h-4 w-4" />Sign out</button>
              </div>
            )}
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6 sm:py-8">{children}</main>
      <ChangePassword open={pwOpen} onClose={() => setPwOpen(false)} notify={notify} />
      {toast && (
        <div className="fixed bottom-6 right-6 z-[60] flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm text-white shadow-2xl">
          {toast.kind === 'error' ? <AlertCircle className="h-4 w-4 text-rose-400" /> : <CheckCircle2 className="h-4 w-4 text-emerald-400" />}
          {toast.msg}
        </div>
      )}
    </Ctx.Provider>
  );
}

function initials(n = '') {
  return n.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('') || '?';
}

function ChangePassword({ open, onClose, notify }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  async function save() {
    setError(''); setLoading(true);
    try {
      await apiFetch('/api/me/password', { method: 'POST', body: { current, next } });
      notify('Password updated');
      setCurrent(''); setNext(''); onClose();
    } catch (e) { setError(e.message); } finally { setLoading(false); }
  }
  return (
    <Modal open={open} onClose={onClose} title="Change password" footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={save} loading={loading}>Update password</Button></>}>
      <div className="space-y-4">
        <Field label="Current password"><Input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} /></Field>
        <Field label="New password" hint="At least 8 characters, with letters and numbers."><Input type="password" value={next} onChange={(e) => setNext(e.target.value)} /></Field>
        <ErrorBox>{error}</ErrorBox>
      </div>
    </Modal>
  );
}
