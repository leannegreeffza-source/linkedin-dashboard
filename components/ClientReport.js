'use client';
import { useEffect, useMemo, useState } from 'react';
import { Copy, Mail, Printer, Check } from 'lucide-react';
import { Modal, Button, Field, Input, Textarea, cx } from './ui';
import { fmtDate } from '@/lib/jobs';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const nl = (s) => esc(s).replace(/\n/g, '<br>');

// Client-facing names for the internal tracker sections.
const CLIENT_SECTIONS = [
  { key: 'done', title: 'Completed & progressed this week', on: true },
  { key: 'next', title: 'Planned for next week', on: true },
  { key: 'blockers', title: 'Awaiting input / needs attention', on: true },
  { key: 'todo', title: 'Upcoming work', on: true },
  { key: 'archive', title: 'Previously completed', on: false },
];

const STATUS_COLOR = { Completed: '#15803d', 'In Progress': '#1d4ed8', 'On Hold': '#b45309', 'Not started': '#64748b' };

export function buildReportHtml(job, o, origin) {
  const today = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Johannesburg' });
  const tasks = job.tasks || [];
  const done = tasks.filter((t) => t.section === 'archive' || t.status === 'Completed').length;
  const pct = tasks.length ? Math.round((done / tasks.length) * 100) : 0;
  const lead = [job.projectLead, job.coLead].filter(Boolean).join(' & ');

  const section = (s) => {
    const items = tasks.filter((t) => t.section === s.key);
    if (!items.length) return '';
    const rows = items.map((t) => `
      <tr>
        <td style="padding:10px 12px;border-bottom:1px solid #e5e7eb;vertical-align:top">
          <div style="font-weight:600;color:#0f172a">${esc(t.title)}</div>
          ${o.notes && t.notes ? `<div style="color:#475569;font-size:13px;margin-top:3px;line-height:1.45">${nl(t.notes)}</div>` : ''}
        </td>
        ${o.owners ? `<td style="padding:10px 12px;border-bottom:1px solid #e5e7eb;vertical-align:top;color:#334155;white-space:nowrap;font-size:13px">${esc(t.owner || '—')}</td>` : ''}
        ${o.dates ? `<td style="padding:10px 12px;border-bottom:1px solid #e5e7eb;vertical-align:top;color:#334155;white-space:nowrap;font-size:13px">${t.date ? fmtDate(t.date) : '—'}</td>` : ''}
        <td style="padding:10px 12px;border-bottom:1px solid #e5e7eb;vertical-align:top;white-space:nowrap;font-size:12px;font-weight:600;color:${STATUS_COLOR[t.status] || '#64748b'}">${esc(s.key === 'archive' ? 'Completed' : t.status)}</td>
      </tr>`).join('');
    return `
      <h2 style="font-size:15px;margin:26px 0 8px;color:#0f172a;border-left:3px solid #1f6fd1;padding-left:10px">${esc(s.title)}</h2>
      <table cellspacing="0" cellpadding="0" style="width:100%;border-collapse:collapse;font-size:14px">
        <tr style="background:#f8fafc;color:#64748b;font-size:11px;text-transform:uppercase;letter-spacing:.05em">
          <th align="left" style="padding:7px 12px">Item</th>
          ${o.owners ? '<th align="left" style="padding:7px 12px">Owner</th>' : ''}
          ${o.dates ? '<th align="left" style="padding:7px 12px">Date</th>' : ''}
          <th align="left" style="padding:7px 12px">Status</th>
        </tr>${rows}
      </table>`;
  };

  const body = CLIENT_SECTIONS.filter((s) => o.sections[s.key]).map(section).join('');
  return `<div style="font-family:Inter,'Segoe UI',Arial,sans-serif;max-width:760px;margin:0 auto;color:#0f172a;background:#ffffff">
  <table cellspacing="0" cellpadding="0" style="width:100%;background:#0b1220;border-radius:8px 8px 0 0"><tr>
    <td style="padding:20px 24px;width:52px"><img src="${origin}/turnleft-logo.jpg" width="44" height="44" alt="Turn Left" style="display:block;border-radius:6px"></td>
    <td style="padding:20px 24px 20px 0;color:#ffffff">
      <div style="font-size:12px;letter-spacing:.12em;font-weight:700;color:#93c5fd">STATUS REPORT</div>
      <div style="font-size:21px;font-weight:700;margin-top:2px">${esc(job.client)}</div>
      <div style="font-size:14px;color:#cbd5e1">${esc(job.campaignName)}</div>
    </td>
    <td style="padding:20px 24px;color:#cbd5e1;font-size:12px;text-align:right;white-space:nowrap">${esc(today)}<br>Ref ${esc(job.jobNumber)}</td>
  </tr></table>
  <div style="border:1px solid #e5e7eb;border-top:0;border-radius:0 0 8px 8px;padding:8px 24px 24px">
    <table cellspacing="0" cellpadding="0" style="width:100%;margin-top:16px;font-size:13px"><tr>
      <td style="background:#f1f5f9;border-radius:6px;padding:10px 12px"><div style="color:#64748b;font-size:11px;text-transform:uppercase;letter-spacing:.05em">Project status</div><div style="font-weight:700;margin-top:2px">${esc(job.status === 'Active' ? 'In progress' : job.status)}</div></td><td width="8"></td>
      <td style="background:#f1f5f9;border-radius:6px;padding:10px 12px"><div style="color:#64748b;font-size:11px;text-transform:uppercase;letter-spacing:.05em">Timeline</div><div style="font-weight:700;margin-top:2px">${fmtDate(job.startDate)} – ${fmtDate(job.endDate)}</div></td><td width="8"></td>
      <td style="background:#f1f5f9;border-radius:6px;padding:10px 12px"><div style="color:#64748b;font-size:11px;text-transform:uppercase;letter-spacing:.05em">Progress</div><div style="font-weight:700;margin-top:2px">${pct}% · ${done} of ${tasks.length} items</div>
        <div style="background:#e2e8f0;height:6px;border-radius:3px;margin-top:6px"><div style="background:#1f6fd1;height:6px;border-radius:3px;width:${pct}%"></div></div></td>
    </tr></table>
    ${o.intro ? `<p style="font-size:14px;line-height:1.6;color:#334155;margin:20px 0 0">${nl(o.intro)}</p>` : ''}
    ${body || '<p style="color:#64748b;margin-top:20px">No items to report yet.</p>'}
    ${o.closing ? `<p style="font-size:14px;line-height:1.6;color:#334155;margin:24px 0 0">${nl(o.closing)}</p>` : ''}
    <div style="margin-top:26px;padding-top:14px;border-top:1px solid #e5e7eb;font-size:13px;color:#475569">
      <b style="color:#0f172a">${esc(o.signOff || 'Turn Left')}</b>${lead ? `<br>Project lead: ${esc(lead)}` : ''}<br>Turn Left Media
    </div>
  </div></div>`;
}

function buildPlainText(job, o) {
  const lines = [`STATUS REPORT · ${job.client} · ${job.campaignName} (Ref ${job.jobNumber})`, ''];
  if (o.intro) lines.push(o.intro, '');
  for (const s of CLIENT_SECTIONS.filter((x) => o.sections[x.key])) {
    const items = (job.tasks || []).filter((t) => t.section === s.key);
    if (!items.length) continue;
    lines.push(s.title.toUpperCase());
    for (const t of items) lines.push(`• ${t.title} — ${s.key === 'archive' ? 'Completed' : t.status}${o.owners && t.owner ? ` (${t.owner})` : ''}${o.notes && t.notes ? `\n   ${t.notes.replace(/\n/g, ' ')}` : ''}`);
    lines.push('');
  }
  if (o.closing) lines.push(o.closing, '');
  lines.push(o.signOff || 'Turn Left', 'Turn Left Media');
  return lines.join('\n');
}

export default function ClientReport({ open, onClose, job, user, notify }) {
  const [o, setO] = useState(null);
  const [copied, setCopied] = useState(false);
  const [to, setTo] = useState('');

  useEffect(() => {
    if (!open) return;
    setO({
      sections: Object.fromEntries(CLIENT_SECTIONS.map((s) => [s.key, s.on])),
      notes: true, owners: false, dates: true,
      intro: `Hi,\n\nPlease find below the latest status update for ${job.campaignName}.`,
      closing: 'Please let us know if you have any questions or feedback.\n\nKind regards,',
      signOff: user.name,
    });
    setCopied(false);
  }, [open, job, user]);

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const html = useMemo(() => (o ? buildReportHtml(job, o, origin) : ''), [job, o, origin]);
  const subject = `Status report: ${job.client} – ${job.campaignName} (${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })})`;

  if (!open || !o) return null;
  const set = (k) => (e) => setO({ ...o, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  async function copyFormatted() {
    try {
      await navigator.clipboard.write([new ClipboardItem({
        'text/html': new Blob([html], { type: 'text/html' }),
        'text/plain': new Blob([buildPlainText(job, o)], { type: 'text/plain' }),
      })]);
    } catch {
      await navigator.clipboard.writeText(buildPlainText(job, o));
    }
    setCopied(true); setTimeout(() => setCopied(false), 2000);
    notify('Report copied — paste it into your email');
  }

  function openEmail() {
    const href = `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(buildPlainText(job, o))}`;
    window.location.href = href;
  }

  function printPdf() {
    const w = window.open('', '_blank');
    if (!w) return notify('Allow pop-ups to print or save as PDF', 'error');
    const end = String.fromCharCode(60) + '/';
    w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(subject)}${end}title><style>@page{margin:14mm}body{margin:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}${end}style>${end}head><body>${html}${end}body>${end}html>`);
    w.document.close();
    w.onload = () => { w.focus(); w.print(); };
  }

  return (
    <Modal open onClose={onClose} wide title="Client status report" subtitle="Choose what the client sees, check the preview, then send it.">
      <div className="grid gap-5 lg:grid-cols-[260px_1fr]">
        <div className="space-y-4">
          <div>
            <div className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">Sections</div>
            {CLIENT_SECTIONS.map((s) => {
              const n = (job.tasks || []).filter((t) => t.section === s.key).length;
              return (
                <label key={s.key} className={cx('flex items-center gap-2 py-1 text-sm', n ? 'text-slate-700' : 'text-slate-400')}>
                  <input type="checkbox" className="h-4 w-4 accent-brand-600" checked={o.sections[s.key]} onChange={(e) => setO({ ...o, sections: { ...o.sections, [s.key]: e.target.checked } })} />
                  {s.title} <span className="ml-auto text-xs tabular">{n}</span>
                </label>
              );
            })}
          </div>
          <div>
            <div className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">Show</div>
            {[['notes', 'Task notes'], ['owners', 'Owners (team names)'], ['dates', 'Dates']].map(([k, l]) => (
              <label key={k} className="flex items-center gap-2 py-1 text-sm text-slate-700"><input type="checkbox" className="h-4 w-4 accent-brand-600" checked={o[k]} onChange={set(k)} />{l}</label>
            ))}
            <p className="mt-1 text-[11px] text-slate-400">Check notes for internal comments before sending.</p>
          </div>
          <Field label="Opening message"><Textarea rows={4} value={o.intro} onChange={set('intro')} /></Field>
          <Field label="Closing message"><Textarea rows={2} value={o.closing} onChange={set('closing')} /></Field>
          <Field label="Signed by"><Input value={o.signOff} onChange={set('signOff')} /></Field>
        </div>
        <div className="min-w-0">
          <iframe title="Report preview" srcDoc={`<body style="margin:12px;background:#fff">${html}</body>`} sandbox="" className="h-[62vh] w-full rounded-lg border border-slate-200 bg-white" />
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-end gap-2 border-t border-slate-100 pt-4">
        <Field label="Client email (optional)" className="min-w-[220px] flex-1"><Input type="email" value={to} onChange={(e) => setTo(e.target.value)} placeholder="client@company.com" /></Field>
        <Button onClick={copyFormatted}>{copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}Copy formatted report</Button>
        <Button variant="secondary" onClick={openEmail}><Mail className="h-4 w-4" />Open email draft</Button>
        <Button variant="secondary" onClick={printPdf}><Printer className="h-4 w-4" />Print / Save PDF</Button>
      </div>
      <p className="mt-2 text-xs text-slate-400">Best result: click <b>Copy formatted report</b>, then <b>Open email draft</b> and paste (Ctrl + V) over the plain text in Outlook. The draft opens with the subject and plain-text version filled in.</p>
    </Modal>
  );
}
