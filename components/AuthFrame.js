import { ShieldCheck } from 'lucide-react';

export default function AuthFrame({ title, subtitle, children }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <div className="relative hidden overflow-hidden bg-slate-950 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-brand-600/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 -left-20 h-96 w-96 rounded-full bg-sky-500/20 blur-3xl" />
        <div className="relative flex items-center gap-3">
          <Logo />
          <div>
            <div className="text-sm font-semibold tracking-wide">TURN LEFT</div>
            <div className="text-xs text-slate-400">Job Tracker</div>
          </div>
        </div>
        <div className="relative max-w-md">
          <h1 className="text-4xl font-semibold leading-tight tracking-tight">Every job, every task, one place.</h1>
          <p className="mt-4 text-slate-400">Track live jobs by priority, keep the weekly status current, and export the tracker whenever you need it.</p>
        </div>
        <div className="relative flex items-center gap-2 text-xs text-slate-500"><ShieldCheck className="h-4 w-4" /> Invite-only access · encrypted sessions</div>
      </div>
      <div className="flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-3 lg:hidden"><Logo /><span className="font-semibold">Turn Left · Job Tracker</span></div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900">{title}</h2>
          {subtitle && <p className="mt-1.5 text-sm text-slate-500">{subtitle}</p>}
          <div className="mt-8">{children}</div>
        </div>
      </div>
    </div>
  );
}

export function Logo({ small }) {
  return (
    <div className={small ? 'grid h-8 w-8 place-items-center rounded-lg bg-brand-600' : 'grid h-10 w-10 place-items-center rounded-xl bg-brand-600'}>
      <svg viewBox="0 0 24 24" className={small ? 'h-4 w-4' : 'h-5 w-5'} fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 4 6 12l8 8" /><path d="M6 12h12" />
      </svg>
    </div>
  );
}
