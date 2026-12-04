'use client';
import { createContext, useContext, useState, useCallback } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutList, Database, Users, History, LogOut, KeyRound, ChevronDown, CheckCircle2, AlertCircle } from 'lucide-react';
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
    ...(user.role === 'admin' ? [
      { href: '/admin/activity', label: 'Activity Report', icon: History, active: pathname.startsWith('/admin/activity') },
      { href: '/admin/users', label: 'Users & Access', icon: Users, active: pathname.startsWith('/admin/users') },
    ] : []),
  ];

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    window.location.href = '/login';
  }

  const today = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Johannesburg' });

  return (
    <Ctx.Provider value={{ user, isAdmin: user.role === 'admin', notify }}>
      <div className="min-h-screen lg:pl-60">
        {/* Sidebar */}
        <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col bg-[#0b1220] text-slate-300 lg:flex">
          <Link href="/" className="flex h-16 items-center gap-2.5 border-b border-white/5 px-5">
            <Logo small />
            <span className="leading-tight">
              <span className="block text-sm font-bold tracking-wider text-white">TURN LEFT</span>
              <span className="block text-[11px] uppercase tracking-widest text-slate-500">Job Tracker</span>
            </span>
          </Link>
          <div className="px-5 pb-2 pt-6 text-[10px] font-semibold uppercase tracking-[0.15em] text-slate-500">Workspace</div>
          <nav className="flex flex-col gap-0.5 px-3">
            {nav.map((n) => (
              <Link key={n.href} href={n.href} className={cx('relative flex items-center gap-3 rounded-md px-3 py-2 text-sm transition', n.active ? 'bg-white/[0.07] font-medium text-white' : 'text-slate-400 hover:bg-white/[0.04] hover:text-white')}>
                {n.active && <span className="absolute -left-3 top-1.5 bottom-1.5 w-[3px] rounded-r bg-brand-500" />}
                <n.icon className={cx('h-4 w-4', n.active ? 'text-brand-400' : '')} />{n.label}
              </Link>
            ))}
          </nav>
          <div className="mt-auto border-t border-white/5 p-3">
            <div className="flex items-center gap-3 rounded-md px-2 py-2">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-brand-600 text-xs font-semibold text-white">{initials(user.name)}</span>
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block truncate text-sm text-white">{user.name}</span>
                <span className="block text-[10px] uppercase tracking-wider text-slate-500">{user.role}</span>
              </span>
            </div>
            <button onClick={() => setPwOpen(true)} className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm text-slate-400 hover:bg-white/[0.04] hover:text-white"><KeyRound className="h-4 w-4" />Change password</button>
            <button onClick={logout} className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm text-slate-400 hover:bg-white/[0.04] hover:text-rose-300"><LogOut className="h-4 w-4" />Sign out</button>
          </div>
        </aside>

        {/* Top bar */}
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
          <div className="flex h-16 items-center gap-4 px-4 sm:px-6">
            <div className="flex items-center gap-2 lg:hidden"><Logo small /><span className="text-sm font-bold tracking-wider">TURN LEFT</span></div>
            <nav className="flex items-center gap-1 lg:hidden">
              {nav.map((n) => (
                <Link key={n.href} href={n.href} className={cx('rounded-md p-2', n.active ? 'bg-slate-100 text-slate-900' : 'text-slate-500')} title={n.label}><n.icon className="h-4 w-4" /></Link>
              ))}
            </nav>
            <div className="hidden text-sm text-slate-500 lg:block">
              <span className="font-medium text-slate-900">{nav.find((n) => n.active)?.label || 'Job'}</span>
              <span className="mx-2 text-slate-300">/</span>{today}
            </div>
            <div className="relative ml-auto lg:hidden">
              <button onClick={() => setMenu((m) => !m)} className="flex items-center gap-1 rounded-md p-1 hover:bg-slate-100">
                <span className="grid h-7 w-7 place-items-center rounded-md bg-brand-600 text-xs font-semibold text-white">{initials(user.name)}</span>
                <ChevronDown className="h-4 w-4 text-slate-400" />
              </button>
              {menu && (
                <div className="absolute right-0 mt-2 w-56 overflow-hidden rounded-lg border border-slate-200 bg-white text-slate-700 shadow-xl" onMouseLeave={() => setMenu(false)}>
                  <div className="border-b border-slate-100 px-4 py-3 text-xs text-slate-500">{user.email}</div>
                  <button onClick={() => { setPwOpen(true); setMenu(false); }} className="flex w-full items-center gap-2 px-4 py-2.5 text-sm hover:bg-slate-50"><KeyRound className="h-4 w-4" />Change password</button>
                  <button onClick={logout} className="flex w-full items-center gap-2 px-4 py-2.5 text-sm text-rose-600 hover:bg-rose-50"><LogOut className="h-4 w-4" />Sign out</button>
                </div>
              )}
            </div>
            <div className="ml-auto hidden items-center gap-2 text-xs text-slate-500 lg:flex">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />Live · {user.email}
            </div>
          </div>
        </header>
        <main className="px-4 py-6 sm:px-6 lg:px-8">{children}</main>
      </div>
      <ChangePassword open={pwOpen} onClose={() => setPwOpen(false)} notify={notify} />
      {toast && (
        <div className="fixed bottom-6 right-6 z-[60] flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-3 text-sm text-white shadow-2xl">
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
