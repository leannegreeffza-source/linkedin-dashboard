'use client';
import { useEffect, useState } from 'react';
import { UserPlus, Link2, KeyRound, Mail, Copy, Check, Shield, User, MoreHorizontal, Trash2, Ban, RotateCcw, Unlock, Pencil } from 'lucide-react';
import { useApp } from './Shell';
import { Button, Card, Modal, Field, Input, Select, ErrorBox, cx, apiFetch } from './ui';
import { inviteMessage } from '@/lib/mail';
import { timeAgo } from './JobsBoard';

export default function UsersAdmin() {
  const { user: me, notify } = useApp();
  const [users, setUsers] = useState(null);
  const [emailOn, setEmailOn] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [creds, setCreds] = useState(null); // {user, link?, password?}
  const [confirm, setConfirm] = useState(null);
  const [revoke, setRevoke] = useState(null);
  const [edit, setEdit] = useState(null);

  async function load() {
    try { const d = await apiFetch('/api/users'); setUsers(d.users); setEmailOn(d.emailConfigured); }
    catch (e) { notify(e.message, 'error'); }
  }
  useEffect(() => { load(); }, []);

  async function patch(u, body, msg) {
    try { await apiFetch(`/api/users/${u.id}`, { method: 'PATCH', body }); notify(msg); load(); }
    catch (e) { notify(e.message, 'error'); }
  }
  async function issue(u, action) {
    try {
      const d = await apiFetch(`/api/users/${u.id}/invite`, { method: 'POST', body: { action } });
      setCreds({ user: u, ...d });
      load();
    } catch (e) { notify(e.message, 'error'); }
  }
  async function remove(u) {
    try { await apiFetch(`/api/users/${u.id}`, { method: 'DELETE' }); notify(`${u.name} deleted`); setConfirm(null); load(); }
    catch (e) { notify(e.message, 'error'); }
  }

  const status = (u) => {
    if (!u.active) return ['Access revoked', 'bg-rose-50 text-rose-700 ring-rose-200'];
    if (u.lockedUntil && u.lockedUntil > Date.now()) return ['Locked', 'bg-rose-50 text-rose-700 ring-rose-200'];
    if (!u.hasPassword) return ['Invite pending', 'bg-amber-50 text-amber-700 ring-amber-200'];
    return ['Active', 'bg-emerald-50 text-emerald-700 ring-emerald-200'];
  };

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Users & Access</h1>
          <p className="mt-1 text-sm text-slate-500">Only people on this list can sign in. Send each person their own invite link or temporary password.</p>
        </div>
        <Button onClick={() => setAddOpen(true)}><UserPlus className="h-4 w-4" />Add user</Button>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <RoleCard icon={Shield} title="Admin" text="Full control: create, edit and delete jobs and tasks, load jobs from Excel, and manage users and access." />
        <RoleCard icon={User} title="User" text="Can create jobs, edit jobs and tasks, change priority and export. Cannot delete jobs or tasks, or manage users." />
      </div>

      <Card className="mt-6 overflow-x-auto">
        <table className="w-full min-w-[760px] text-sm">
          <thead><tr className="border-b border-slate-100 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <th className="px-5 py-2.5">Person</th><th className="px-3 py-2.5">Role</th><th className="px-3 py-2.5">Access</th><th className="px-3 py-2.5">Last sign-in</th><th className="px-5 py-2.5 text-right">Actions</th>
          </tr></thead>
          <tbody>
            {!users && <tr><td colSpan={5} className="p-6"><div className="h-10 animate-pulse rounded bg-slate-100" /></td></tr>}
            {users?.map((u) => {
              const [label, cls] = status(u);
              const self = u.id === me.id;
              return (
                <tr key={u.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-5 py-3">
                    <div className="font-medium text-slate-900">{u.name}{self && <span className="ml-2 text-xs font-normal text-slate-400">(you)</span>}</div>
                    <div className="text-xs text-slate-500">{u.email}</div>
                    {!u.active && u.revokedAt && <div className="text-[11px] text-rose-500">Revoked {timeAgo(u.revokedAt)}{u.revokedBy ? ` by ${u.revokedBy}` : ''}</div>}
                  </td>
                  <td className="px-3 py-3">
                    <select value={u.role} disabled={self} onChange={(e) => patch(u, { role: e.target.value }, `${u.name} is now ${e.target.value === 'admin' ? 'an admin' : 'a user'}`)} className="h-8 rounded-lg border border-slate-200 bg-white pl-2 pr-7 text-sm disabled:bg-slate-50 disabled:text-slate-500">
                      <option value="admin">Admin</option><option value="user">User</option>
                    </select>
                  </td>
                  <td className="px-3 py-3"><span className={cx('inline-flex rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset', cls)}>{label}</span></td>
                  <td className="px-3 py-3 text-slate-500">{u.lastLogin ? timeAgo(u.lastLogin) : 'Never'}</td>
                  <td className="px-5 py-3">
                    <div className="flex items-center justify-end gap-1">
                      {u.active
                        ? <Button variant="secondary" size="sm" onClick={() => issue(u, 'link')}><Link2 className="h-3.5 w-3.5" />{u.hasPassword ? 'Reset link' : 'Invite link'}</Button>
                        : <Button variant="secondary" size="sm" onClick={() => patch(u, { active: true }, `Access restored for ${u.name}`)}><RotateCcw className="h-3.5 w-3.5" />Restore access</Button>}
                      {u.active && !self && <Button variant="danger" size="sm" onClick={() => setRevoke(u)}><Ban className="h-3.5 w-3.5" />Revoke</Button>}
                      {!self && <button onClick={() => setConfirm(u)} title={`Delete ${u.name}`} className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"><Trash2 className="h-4 w-4" /></button>}
                      <UserMenu u={u} self={self}
                        onPassword={() => issue(u, 'password')}
                        onEdit={() => setEdit(u)}
                        onUnlock={() => patch(u, { unlock: true }, `${u.name} unlocked`)}
                        onDelete={() => setConfirm(u)} />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>

      <AddUser open={addOpen} onClose={() => setAddOpen(false)} onCreated={(d) => { setAddOpen(false); setCreds(d); load(); }} />
      <Credentials creds={creds} emailOn={emailOn} inviter={me.name} onClose={() => setCreds(null)} notify={notify}
        onDelete={(u) => { setCreds(null); setConfirm(u); }} />
      <EditUser user={edit} self={edit?.id === me.id} onClose={() => setEdit(null)} onSaved={(msg) => { setEdit(null); notify(msg); load(); }} />
      <Modal open={Boolean(revoke)} onClose={() => setRevoke(null)} title={`Revoke access for ${revoke?.name}?`}
        footer={<><Button variant="secondary" onClick={() => setRevoke(null)}>Cancel</Button><Button variant="danger" onClick={() => { patch(revoke, { active: false }, `Access revoked for ${revoke.name}`); setRevoke(null); }}><Ban className="h-4 w-4" />Revoke access</Button></>}>
        <ul className="space-y-1.5 text-sm text-slate-600">
          <li>• They are signed out straight away and can't sign in again.</li>
          <li>• Any invite or reset links sent to them stop working.</li>
          <li>• Their account and history stay, so you can <b>Restore access</b> later.</li>
        </ul>
      </Modal>
      <Modal open={Boolean(confirm)} onClose={() => setConfirm(null)} title={`Delete ${confirm?.name}?`}
        footer={<><Button variant="secondary" onClick={() => setConfirm(null)}>Cancel</Button><Button variant="danger" onClick={() => remove(confirm)}>Delete user</Button></>}>
        <p className="text-sm text-slate-600">{confirm?.email} is removed completely and can no longer sign in. Any invite link sent to them stops working. Jobs they created or updated are kept. To block someone but keep their account, use Revoke instead.</p>
      </Modal>
    </div>
  );
}

function RoleCard({ icon: Icon, title, text }) {
  return (
    <Card className="flex gap-3 p-4">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-600"><Icon className="h-4 w-4" /></span>
      <div><div className="text-sm font-semibold text-slate-900">{title}</div><div className="text-sm text-slate-500">{text}</div></div>
    </Card>
  );
}

function UserMenu({ u, self, onPassword, onEdit, onUnlock, onDelete }) {
  const [open, setOpen] = useState(false);
  const item = 'flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-slate-50';
  return (
    <div className="relative" onMouseLeave={() => setOpen(false)}>
      <button onClick={() => setOpen((o) => !o)} className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"><MoreHorizontal className="h-4 w-4" /></button>
      {open && (
        <div className="absolute right-0 z-20 w-56 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-xl" onClick={() => setOpen(false)}>
          <button className={item} onClick={onEdit}><Pencil className="h-3.5 w-3.5" />Edit name / email</button>
          {u.active && <button className={item} onClick={onPassword}><KeyRound className="h-3.5 w-3.5" />Set temporary password</button>}
          {u.lockedUntil > Date.now() && <button className={item} onClick={onUnlock}><Unlock className="h-3.5 w-3.5" />Unlock account</button>}
          {!self && <button className={cx(item, 'text-rose-600 hover:bg-rose-50')} onClick={onDelete}><Trash2 className="h-3.5 w-3.5" />Delete user</button>}
        </div>
      )}
    </div>
  );
}

function AddUser({ open, onClose, onCreated }) {
  const [f, setF] = useState({ name: '', email: '', role: 'user' });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (open) { setF({ name: '', email: '', role: 'user' }); setError(''); } }, [open]);
  async function save() {
    setSaving(true); setError('');
    try { const d = await apiFetch('/api/users', { method: 'POST', body: f }); onCreated(d); }
    catch (e) { setError(e.message); } finally { setSaving(false); }
  }
  return (
    <Modal open={open} onClose={onClose} title="Add user" subtitle="You'll get a one-time invite link to send them. They choose their own password."
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={save} loading={saving}>Create & get invite</Button></>}>
      <div className="space-y-4">
        <Field label="Full name"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoFocus /></Field>
        <Field label="Email"><Input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
        <Field label="Role"><Select value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })} options={[{ value: 'user', label: 'User — can add and edit, cannot delete' }, { value: 'admin', label: 'Admin — full control' }]} /></Field>
        <ErrorBox>{error}</ErrorBox>
      </div>
    </Modal>
  );
}

function Credentials({ creds, emailOn, inviter, onClose, notify, onDelete }) {
  const [copied, setCopied] = useState('');
  const [sending, setSending] = useState(false);
  if (!creds) return null;
  const { user, link, password } = creds;
  const msg = inviteMessage({ name: user.name, link, password, email: user.email, inviter });
  const mailto = `mailto:${encodeURIComponent(user.email)}?subject=${encodeURIComponent(msg.subject)}&body=${encodeURIComponent(msg.text)}`;

  async function copy(text, key) {
    await navigator.clipboard.writeText(text);
    setCopied(key); setTimeout(() => setCopied(''), 1500);
  }
  async function send() {
    setSending(true);
    try { await apiFetch(`/api/users/${user.id}/invite`, { method: 'POST', body: { action: 'email', link, password } }); notify(`Email sent to ${user.email}`); onClose(); }
    catch (e) { notify(e.message, 'error'); } finally { setSending(false); }
  }

  return (
    <Modal open onClose={onClose} title={link ? `Invite link for ${user.name}` : `Temporary password for ${user.name}`}
      subtitle={link ? 'Valid for 7 days and works once. Any older link for this person no longer works.' : "Shown only once. They can change it from their account menu after signing in."}
      footer={<>
        {!user.hasPassword && <button onClick={() => onDelete(user)} className="mr-auto text-sm text-rose-600 hover:underline">Created by mistake? Delete this user</button>}
        <Button variant="secondary" onClick={onClose}>Done</Button>
      </>}>
      <div className="space-y-3">
        {link && <SecretRow label="Invite link" value={link} copied={copied === 'link'} onCopy={() => copy(link, 'link')} />}
        {password && <>
          <SecretRow label="Email" value={user.email} copied={copied === 'email'} onCopy={() => copy(user.email, 'email')} />
          <SecretRow label="Temporary password" value={password} mono copied={copied === 'pw'} onCopy={() => copy(password, 'pw')} />
        </>}
        <div className="flex flex-wrap gap-2 pt-2">
          <a href={mailto} className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50"><Mail className="h-4 w-4" />Open in my email</a>
          <Button variant="secondary" onClick={() => copy(msg.text, 'msg')}>{copied === 'msg' ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}Copy full message</Button>
          {emailOn && <Button onClick={send} loading={sending}><Mail className="h-4 w-4" />Send email now</Button>}
        </div>
      </div>
    </Modal>
  );
}

function SecretRow({ label, value, mono, copied, onCopy }) {
  return (
    <div>
      <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</div>
      <div className="flex gap-2">
        <input readOnly value={value} onFocus={(e) => e.target.select()} className={cx('min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800', mono && 'font-mono')} />
        <Button variant="secondary" onClick={onCopy}>{copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}{copied ? 'Copied' : 'Copy'}</Button>
      </div>
    </div>
  );
}


function EditUser({ user, self, onClose, onSaved }) {
  const [f, setF] = useState({ name: '', email: '' });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (user) { setF({ name: user.name, email: user.email }); setError(''); } }, [user]);
  if (!user) return null;
  const emailChanged = f.email.trim().toLowerCase() !== user.email;
  async function save() {
    setSaving(true); setError('');
    try {
      await apiFetch(`/api/users/${user.id}`, { method: 'PATCH', body: f });
      onSaved(emailChanged ? `Email changed to ${f.email.trim().toLowerCase()}` : 'User updated');
    } catch (e) { setError(e.message); } finally { setSaving(false); }
  }
  return (
    <Modal open onClose={onClose} title={`Edit ${user.name}`}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={save} loading={saving}>Save</Button></>}>
      <div className="space-y-4">
        <Field label="Full name"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Email (used to sign in)"><Input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
        {emailChanged && (
          <div className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
            {self ? 'You will sign in with the new email from now on. Your password stays the same.'
              : `${user.name} will be signed out and must sign in with the new email. Their password stays the same. Send them a reset link if they need a new one.`}
          </div>
        )}
        <ErrorBox>{error}</ErrorBox>
      </div>
    </Modal>
  );
}
