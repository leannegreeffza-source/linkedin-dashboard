'use client';
import { useState } from 'react';
import { FileSpreadsheet } from 'lucide-react';
import { Modal, Button, ErrorBox, apiFetch, cx } from './ui';

export default function ImportModal({ open, onClose, onDone }) {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [mode, setMode] = useState('merge');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  function reset() { setFile(null); setPreview(null); setError(''); setBusy(false); }
  function close() { reset(); onClose(); }

  async function pick(f) {
    reset(); setFile(f); setBusy(true);
    try {
      const fd = new FormData(); fd.append('file', f); fd.append('mode', 'preview');
      setPreview(await apiFetch('/api/import', { method: 'POST', body: fd }));
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  }

  async function run() {
    setBusy(true); setError('');
    try {
      const fd = new FormData(); fd.append('file', file); fd.append('mode', mode);
      const r = await apiFetch('/api/import', { method: 'POST', body: fd });
      reset();
      onDone(`Import done: ${r.added} added, ${r.updated} updated${r.skipped ? `, ${r.skipped} skipped` : ''}`);
    } catch (e) { setError(e.message); setBusy(false); }
  }

  const existing = preview?.jobs.filter((j) => j.exists).length || 0;

  return (
    <Modal open={open} onClose={close} wide title="Load jobs from the weekly tracker"
      subtitle="Upload the Weekly Agency Tracker (.xlsx). Jobs come from the All Projects sheet and each job's own sheet, including its tasks."
      footer={<><Button variant="secondary" onClick={close}>Cancel</Button><Button onClick={run} disabled={!preview?.jobs.length} loading={busy && !!preview}>Import {preview?.jobs.length || ''} jobs</Button></>}>
      <label className={cx('flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-8 text-center transition', file ? 'border-brand-300 bg-brand-50/40' : 'border-slate-200 hover:border-brand-300 hover:bg-slate-50')}>
        <FileSpreadsheet className="h-8 w-8 text-brand-500" />
        <span className="mt-2 text-sm font-medium text-slate-700">{file ? file.name : 'Choose the tracker workbook'}</span>
        <span className="text-xs text-slate-400">{busy && !preview ? 'Reading…' : '.xlsx, up to 10 MB'}</span>
        <input type="file" accept=".xlsx" className="hidden" onChange={(e) => e.target.files[0] && pick(e.target.files[0])} />
      </label>

      <div className="mt-4"><ErrorBox>{error}</ErrorBox></div>

      {preview && (
        <div className="mt-4 space-y-4">
          {preview.warnings?.length > 0 && (
            <div className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">{preview.warnings.map((w) => <div key={w}>• {w}</div>)}</div>
          )}
          {existing > 0 && (
            <div className="rounded-lg border border-slate-200 p-3 text-sm">
              <div className="font-medium text-slate-800">{existing} of these job numbers already exist.</div>
              <div className="mt-2 flex flex-col gap-1.5 text-slate-600">
                <label className="flex items-center gap-2"><input type="radio" checked={mode === 'merge'} onChange={() => setMode('merge')} className="accent-brand-600" />Update them from the file (details and tasks replaced; priority kept)</label>
                <label className="flex items-center gap-2"><input type="radio" checked={mode === 'skip'} onChange={() => setMode('skip')} className="accent-brand-600" />Leave them as they are — only add new jobs</label>
              </div>
            </div>
          )}
          <div className="max-h-72 overflow-y-auto rounded-lg border border-slate-200">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-slate-50 text-left text-[11px] uppercase tracking-wider text-slate-400">
                <tr><th className="px-3 py-2">Job</th><th className="px-3 py-2">Client / campaign</th><th className="px-3 py-2">Lead</th><th className="px-3 py-2 text-right">Tasks</th><th className="px-3 py-2"></th></tr>
              </thead>
              <tbody>
                {preview.jobs.map((j) => (
                  <tr key={j.jobNumber} className="border-t border-slate-100">
                    <td className="px-3 py-1.5 font-mono text-xs">{j.jobNumber}</td>
                    <td className="px-3 py-1.5"><div className="font-medium text-slate-800">{j.client}</div><div className="line-clamp-1 text-xs text-slate-500">{j.campaignName}</div></td>
                    <td className="px-3 py-1.5 text-slate-600">{j.projectLead || '—'}</td>
                    <td className="px-3 py-1.5 text-right tabular">{j.tasks}</td>
                    <td className="px-3 py-1.5 text-right">{j.exists ? <span className="text-xs text-amber-600">exists</span> : <span className="text-xs text-emerald-600">new</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </Modal>
  );
}
