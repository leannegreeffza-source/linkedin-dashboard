'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Search, Download, Trash2, Mail, Phone, Globe, Wand2 } from 'lucide-react';
import { useApp } from './Shell';
import { Button, Card, Modal, Field, Input, Select, Textarea, ErrorBox, cx, apiFetch } from './ui';
import { DIRECTORY } from '@/lib/directory';
import { timeAgo } from './JobsBoard';

// Loads all four directory lists once so references (company, account manager) can be shown by name.
export function useDirectory() {
  const [data, setData] = useState(null);
  const reload = useCallback(async () => {
    const entries = await Promise.all(Object.keys(DIRECTORY).map(async (t) => [t, (await apiFetch(`/api/directory/${t}`)).items]));
    setData(Object.fromEntries(entries));
  }, []);
  useEffect(() => { reload().catch(() => setData({ companies: [], contacts: [], staff: [], suppliers: [] })); }, [reload]);
  return { data, reload };
}

const STATUS = {
  Active: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  Prospect: 'bg-violet-50 text-violet-700 ring-violet-200',
  Inactive: 'bg-slate-100 text-slate-500 ring-slate-200',
};

export default function DirectoryView({ type, dir, reload, jobs, onSeed }) {
  const { isAdmin, notify } = useApp();
  const cfg = DIRECTORY[type];
  const [q, setQ] = useState('');
  const [edit, setEdit] = useState(null); // {} for new, record for edit
  const items = dir?.[type] || [];
  const nameOf = (ref, id) => dir?.[ref]?.find((r) => r.id === id)?.name || '';

  const extra = useMemo(() => {
    // counts shown alongside records
    const m = {};
    if (type === 'companies') {
      for (const c of items) {
        m[c.id] = {
          contacts: (dir.contacts || []).filter((x) => x.companyId === c.id).length,
          jobs: (jobs || []).filter((j) => (j.client || '').toLowerCase() === c.name.toLowerCase()).length,
        };
      }
    }
    return m;
  }, [type, items, dir, jobs]);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return items;
    return items.filter((it) => cfg.fields.map((f) => (f.type === 'ref' ? nameOf(f.ref, it[f.key]) : it[f.key])).join(' ').toLowerCase().includes(s));
  }, [items, q]); // eslint-disable-line react-hooks/exhaustive-deps

  const cols = cfg.fields.filter((f) => f.table);

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${cfg.short.toLowerCase()}…`} className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100" />
        </div>
        <span className="text-xs text-slate-400 tabular">{filtered.length} of {items.length}</span>
        {isAdmin && onSeed && (type === 'companies' || type === 'staff') && <Button variant="secondary" onClick={onSeed}><Wand2 className="h-4 w-4" />Fill from jobs</Button>}
        <Button variant="secondary" onClick={() => fetchExport(type, notify)}><Download className="h-4 w-4" />Export</Button>
        <Button onClick={() => setEdit({})}><Plus className="h-4 w-4" />Add {cfg.singular.toLowerCase()}</Button>
      </div>

      <Card className="mt-3 overflow-x-auto">
        {!dir ? <div className="space-y-2 p-4">{[0, 1, 2, 3].map((i) => <div key={i} className="h-10 animate-pulse rounded bg-slate-100" />)}</div> : filtered.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="font-medium text-slate-700">{items.length ? 'Nothing matches your search' : `No ${cfg.short.toLowerCase()} yet`}</p>
            <p className="mt-1 text-sm text-slate-500">{items.length ? 'Try another search.' : (type === 'companies' || type === 'staff') && isAdmin ? 'Add one, or use "Fill from jobs" to start from the names already in your jobs.' : `Click "Add ${cfg.singular.toLowerCase()}" to start the list.`}</p>
          </div>
        ) : (
          <table className="w-full min-w-[860px] text-sm">
            <thead><tr className="border-b border-slate-100 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {cols.map((f) => <th key={f.key} className="px-4 py-2.5">{f.label.replace(' (as used in the tracker)', '')}</th>)}
              {type === 'companies' && <><th className="px-3 py-2.5 text-right">Contacts</th><th className="px-3 py-2.5 text-right">Jobs</th></>}
              <th className="px-4 py-2.5 text-right">Updated</th>
            </tr></thead>
            <tbody>
              {filtered.map((it) => (
                <tr key={it.id} onClick={() => setEdit(it)} className="cursor-pointer border-b border-slate-100 last:border-0 hover:bg-brand-50/40">
                  {cols.map((f, i) => (
                    <td key={f.key} className={cx('px-4 py-2.5', i === 0 ? 'font-semibold text-slate-900' : 'text-slate-600')}>
                      {f.type === 'ref' ? (nameOf(f.ref, it[f.key]) || <span className="text-slate-300">—</span>)
                        : f.type === 'select' && STATUS[it[f.key]] ? <span className={cx('rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset', STATUS[it[f.key]])}>{it[f.key]}</span>
                        : f.type === 'email' && it[f.key] ? <a href={`mailto:${it[f.key]}`} onClick={(e) => e.stopPropagation()} className="text-brand-700 hover:underline">{it[f.key]}</a>
                        : it[f.key] || <span className="text-slate-300">—</span>}
                      {i === 0 && type === 'contacts' && it.primary === 'Yes' && <span className="ml-2 rounded bg-brand-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-brand-700">Main</span>}
                    </td>
                  ))}
                  {type === 'companies' && <><td className="px-3 py-2.5 text-right tabular text-slate-600">{extra[it.id]?.contacts || 0}</td><td className="px-3 py-2.5 text-right tabular text-slate-600">{extra[it.id]?.jobs || 0}</td></>}
                  <td className="whitespace-nowrap px-4 py-2.5 text-right text-xs text-slate-400">{it.updatedAt ? timeAgo(it.updatedAt) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      <RecordModal type={type} record={edit} dir={dir} isAdmin={isAdmin} jobs={jobs} onClose={() => setEdit(null)}
        onSaved={(msg) => { setEdit(null); notify(msg); reload(); }} notify={notify} />
    </div>
  );
}

async function fetchExport(type, notify) {
  try {
    const res = await fetch(`/api/directory/${type}/export`);
    if (!res.ok) throw new Error('Export failed');
    const blob = await res.blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${DIRECTORY[type].short} ${new Date().toISOString().slice(0, 10)}.xlsx`;
    a.click();
  } catch (e) { notify(e.message, 'error'); }
}

export function RecordModal({ type, record, dir, isAdmin, jobs, onClose, onSaved, notify }) {
  const cfg = DIRECTORY[type];
  const [f, setF] = useState({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const isNew = record && !record.id;

  useEffect(() => {
    if (!record) return;
    setError(''); setConfirmDel(false);
    setF(Object.fromEntries(cfg.fields.map((x) => [x.key, record[x.key] ?? x.default ?? ''])));
  }, [record, cfg]);

  if (!record) return null;
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));

  async function save() {
    setSaving(true); setError('');
    try {
      if (isNew) await apiFetch(`/api/directory/${type}`, { method: 'POST', body: f });
      else await apiFetch(`/api/directory/${type}/${record.id}`, { method: 'PUT', body: f });
      onSaved(`${f.name} ${isNew ? 'added' : 'saved'}`);
    } catch (e) { setError(e.message); } finally { setSaving(false); }
  }
  async function del() {
    try { await apiFetch(`/api/directory/${type}/${record.id}`, { method: 'DELETE' }); onSaved(`${record.name} deleted`); }
    catch (e) { notify(e.message, 'error'); }
  }

  const contactsHere = type === 'companies' && !isNew ? (dir?.contacts || []).filter((c) => c.companyId === record.id) : [];
  const jobsHere = type === 'companies' && !isNew ? (jobs || []).filter((j) => (j.client || '').toLowerCase() === (record.name || '').toLowerCase()) : [];

  return (
    <Modal open onClose={onClose} wide title={isNew ? `Add ${cfg.singular.toLowerCase()}` : record.name}
      subtitle={isNew ? cfg.label : `Last updated ${record.updatedAt ? timeAgo(record.updatedAt) : '—'}${record.updatedBy ? ` by ${record.updatedBy}` : ''}`}
      footer={<>
        {!isNew && isAdmin && (confirmDel
          ? <span className="mr-auto flex items-center gap-2 text-sm text-rose-700">Delete permanently? <Button size="sm" variant="danger" onClick={del}>Yes, delete</Button><Button size="sm" variant="ghost" onClick={() => setConfirmDel(false)}>No</Button></span>
          : <Button variant="danger" className="mr-auto" onClick={() => setConfirmDel(true)}><Trash2 className="h-4 w-4" />Delete</Button>)}
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button onClick={save} loading={saving}>{isNew ? 'Add' : 'Save changes'}</Button>
      </>}>
      <div className="grid gap-4 sm:grid-cols-2">
        {cfg.fields.map((x) => (
          <Field key={x.key} label={x.label + (x.required ? ' *' : '')} className={x.wide ? 'sm:col-span-2' : ''}>
            {x.type === 'textarea' ? <Textarea value={f[x.key] || ''} onChange={set(x.key)} />
              : x.type === 'select' ? <Select value={f[x.key] || x.default} onChange={set(x.key)} options={x.options} />
              : x.type === 'ref' ? <Select value={f[x.key] || ''} onChange={set(x.key)} options={[{ value: '', label: '— None —' }, ...(dir?.[x.ref] || []).map((r) => ({ value: r.id, label: r.name }))]} />
              : <Input type={x.type === 'email' ? 'email' : x.type === 'tel' ? 'tel' : 'text'} value={f[x.key] || ''} onChange={set(x.key)} autoFocus={x.key === 'name' && isNew} />}
          </Field>
        ))}
      </div>
      <div className="mt-4"><ErrorBox>{error}</ErrorBox></div>

      {!isNew && (f.email || f.phone || f.website) && (
        <div className="mt-4 flex flex-wrap gap-2">
          {f.email && <a href={`mailto:${f.email}`} className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-50"><Mail className="h-3.5 w-3.5" />Email</a>}
          {f.phone && <a href={`tel:${f.phone}`} className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-50"><Phone className="h-3.5 w-3.5" />Call</a>}
          {f.website && <a href={f.website} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-50"><Globe className="h-3.5 w-3.5" />Website</a>}
        </div>
      )}

      {type === 'companies' && !isNew && (
        <div className="mt-5 grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
          <div>
            <div className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">Contacts ({contactsHere.length})</div>
            {contactsHere.length ? contactsHere.map((c) => (
              <div key={c.id} className="py-1 text-sm"><span className="font-medium text-slate-800">{c.name}</span>{c.title && <span className="text-slate-500"> · {c.title}</span>}{c.email && <div className="text-xs text-slate-500">{c.email}</div>}</div>
            )) : <p className="text-sm text-slate-400">None yet — add them on the Contacts tab.</p>}
          </div>
          <div>
            <div className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">Jobs ({jobsHere.length})</div>
            {jobsHere.length ? jobsHere.map((j) => (
              <a key={j.id} href={`/jobs/${j.id}`} className="block py-1 text-sm text-brand-700 hover:underline"><span className="font-mono text-xs">{j.jobNumber}</span> {j.campaignName}</a>
            )) : <p className="text-sm text-slate-400">No jobs with this exact client name.</p>}
          </div>
        </div>
      )}
    </Modal>
  );
}
