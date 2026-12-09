'use client';
import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Briefcase, Building2, Contact, Users, Truck } from 'lucide-react';
import { useApp } from './Shell';
import { useJobs } from './useJobs';
import DatabaseView from './DatabaseView';
import DirectoryView, { useDirectory, RecordModal } from './DirectoryView';
import { cx, apiFetch } from './ui';

const TABS = [
  { key: 'jobs', label: 'Jobs by client', icon: Briefcase, sub: 'Every job ever logged, grouped by client — including completed work.' },
  { key: 'companies', label: 'Clients', icon: Building2, sub: 'Client companies: details, account manager, contacts and jobs.' },
  { key: 'contacts', label: 'Client contacts', icon: Contact, sub: 'The people you deal with at each client.' },
  { key: 'staff', label: 'Staff', icon: Users, sub: 'Turn Left team members — used for project leads and task owners.' },
  { key: 'suppliers', label: 'Suppliers', icon: Truck, sub: 'Agencies, freelancers and vendors you work with.' },
];

export default function DatabaseHub() {
  const router = useRouter();
  const params = useSearchParams();
  const tab = TABS.find((t) => t.key === params.get('tab')) || TABS[0];
  const { notify, isAdmin } = useApp();
  const [clientEdit, setClientEdit] = useState(null);
  const jobsState = useJobs();
  const { data: dir, reload } = useDirectory();

  // First visit with empty lists: fill them from the jobs automatically.
  useEffect(() => {
    apiFetch('/api/directory/autofill', { method: 'POST' }).then((r) => {
      if (r.ran) { notify(`Database filled from your jobs: ${r.companies} clients, ${r.contacts} contacts, ${r.staff} staff`); reload(); }
    }).catch(() => {});
  }, [notify, reload]);

  async function seed() {
    try {
      const r = await apiFetch('/api/directory/seed', { method: 'POST' });
      const parts = [`${r.companies} client${r.companies === 1 ? '' : 's'}`, `${r.contacts} contact${r.contacts === 1 ? '' : 's'}`, `${r.staff} staff`];
      notify(r.companies + r.contacts + r.staff + r.tidied === 0 ? 'Database is already up to date with your jobs' : `Added ${parts.join(', ')}${r.tidied ? ` · tidied ${r.tidied} duplicate entr${r.tidied === 1 ? 'y' : 'ies'}` : ''}`);
      reload();
    } catch (e) { notify(e.message, 'error'); }
  }

  const count = (k) => (k === 'jobs' ? jobsState.jobs?.length : dir?.[k]?.length);

  return (
    <div>
      <h1 className="text-xl font-bold tracking-tight text-slate-900">Database</h1>
      <p className="mt-1 text-sm text-slate-500">{tab.sub}</p>

      <div className="mt-5 flex gap-1 overflow-x-auto border-b border-slate-200">
        {TABS.map((t) => (
          <button key={t.key} onClick={() => router.replace(t.key === 'jobs' ? '/database' : `/database?tab=${t.key}`, { scroll: false })}
            className={cx('-mb-px flex items-center gap-2 whitespace-nowrap border-b-2 px-3.5 py-2.5 text-sm transition',
              tab.key === t.key ? 'border-brand-600 font-semibold text-slate-900' : 'border-transparent text-slate-500 hover:text-slate-800')}>
            <t.icon className="h-4 w-4" />{t.label}
            {count(t.key) != null && <span className={cx('rounded-full px-1.5 text-[11px] tabular', tab.key === t.key ? 'bg-brand-50 text-brand-700' : 'bg-slate-100 text-slate-500')}>{count(t.key)}</span>}
          </button>
        ))}
      </div>

      <div className="mt-4">
        {tab.key === 'jobs'
          ? <DatabaseView jobsState={jobsState} companies={dir?.companies || []} onAddClient={() => setClientEdit({})} onOpenClient={(c) => setClientEdit(c)} onSeed={isAdmin ? seed : null} />
          : <DirectoryView key={tab.key} type={tab.key} dir={dir} reload={reload} jobs={jobsState.jobs} onSeed={seed} />}
      </div>

      <RecordModal type="companies" record={clientEdit} dir={dir} isAdmin={isAdmin} jobs={jobsState.jobs} notify={notify}
        onClose={() => setClientEdit(null)} onSaved={(msg) => { setClientEdit(null); notify(msg); reload(); }} />
    </div>
  );
}
