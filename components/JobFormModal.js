'use client';
import { useEffect, useState } from 'react';
import { Modal, Button, Field, Input, Select, Textarea, ErrorBox, apiFetch } from './ui';
import { PRIORITIES, JOB_STATUSES, AGENCIES } from '@/lib/constants';

const EMPTY = { jobNumber: '', client: '', agency: 'Direct', campaignName: '', projectLead: '', coLead: '', startDate: '', endDate: '', status: 'Active', priority: 'Medium', notes: '' };

// Create (job = null) or edit the job details block from the tracker template.
export default function JobFormModal({ open, onClose, job, suggestions = {}, onSaved }) {
  const [form, setForm] = useState(EMPTY);
  const [endTbc, setEndTbc] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    const base = job ? { ...EMPTY, ...job } : { ...EMPTY, jobNumber: suggestions.nextNumber || '' };
    setEndTbc(base.endDate === 'TBC');
    setForm({ ...base, endDate: base.endDate === 'TBC' ? '' : base.endDate, startDate: base.startDate === 'TBC' ? '' : base.startDate });
    setError('');
  }, [open, job, suggestions.nextNumber]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function save() {
    setError(''); setSaving(true);
    try {
      const body = { ...form, endDate: endTbc ? 'TBC' : form.endDate };
      const data = job
        ? await apiFetch(`/api/jobs/${job.id}`, { method: 'PUT', body: { ...body, tasks: job.tasks, updatedAt: job.updatedAt } })
        : await apiFetch('/api/jobs', { method: 'POST', body });
      onSaved?.(data.job);
    } catch (e) { setError(e.message); } finally { setSaving(false); }
  }

  return (
    <Modal open={open} onClose={onClose} wide
      title={job ? `Edit ${job.jobNumber}` : 'Create job'}
      subtitle={job ? 'Update the job details.' : 'Job details follow the weekly tracker template. Tasks are added on the job page.'}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={save} loading={saving}>{job ? 'Save changes' : 'Create job'}</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Job number *"><Input value={form.jobNumber} onChange={set('jobNumber')} placeholder="e.g. Job 73 or JM03" /></Field>
        <Field label="Agency">
          <Input list="agency-list" value={form.agency} onChange={set('agency')} />
          <datalist id="agency-list">{[...new Set([...AGENCIES, ...(suggestions.agencies || [])])].map((a) => <option key={a} value={a} />)}</datalist>
        </Field>
        <Field label="Client *">
          <Input list="client-list" value={form.client} onChange={set('client')} placeholder="Start typing to pick an existing client" />
          <datalist id="client-list">{(suggestions.clients || []).map((c) => <option key={c} value={c} />)}</datalist>
        </Field>
        <Field label="Campaign name *"><Input value={form.campaignName} onChange={set('campaignName')} /></Field>
        <Field label="Project lead">
          <Input list="people-list" value={form.projectLead} onChange={set('projectLead')} />
        </Field>
        <Field label="Co-lead">
          <Input list="people-list" value={form.coLead} onChange={set('coLead')} />
          <datalist id="people-list">{(suggestions.people || []).map((c) => <option key={c} value={c} />)}</datalist>
        </Field>
        <Field label="Start date"><Input type="date" value={form.startDate} onChange={set('startDate')} /></Field>
        <Field label="End date">
          <div className="flex items-center gap-3">
            <Input type="date" value={endTbc ? '' : form.endDate} onChange={set('endDate')} disabled={endTbc} />
            <label className="flex shrink-0 items-center gap-1.5 text-sm text-slate-600"><input type="checkbox" checked={endTbc} onChange={(e) => setEndTbc(e.target.checked)} className="h-4 w-4 rounded border-slate-300 accent-brand-600" />TBC</label>
          </div>
        </Field>
        <Field label="Job priority"><Select options={PRIORITIES} value={form.priority} onChange={set('priority')} /></Field>
        <Field label="Job status"><Select options={JOB_STATUSES} value={form.status} onChange={set('status')} /></Field>
        <Field label="Notes" className="sm:col-span-2"><Textarea value={form.notes} onChange={set('notes')} placeholder="Scope, PO / CE details, anything the team should know" /></Field>
      </div>
      <div className="mt-4"><ErrorBox>{error}</ErrorBox></div>
    </Modal>
  );
}
