import { NextResponse } from 'next/server';
import { api, jsonError } from '@/lib/auth';
import { hGet, hGetAll, hSet, hDel } from '@/lib/store';
import { cleanJobInput, jobKey } from '@/lib/jobs';
import { logActivity, diffJob } from '@/lib/audit';

export const GET = api(async (_req, { params }) => {
  const { id } = await params;
  const job = await hGet('jobs', id);
  if (!job) return jsonError('Job not found.', 404);
  return NextResponse.json({ job });
});

export const PUT = api(async (req, { params }, user) => {
  const { id } = await params;
  const existing = await hGet('jobs', id);
  if (!existing) return jsonError('Job not found.', 404);
  const body = await req.json();
  if (body.updatedAt && existing.updatedAt && body.updatedAt !== existing.updatedAt) {
    return jsonError(`This job was changed by ${existing.updatedBy || 'someone else'} while you were editing. Reload to see the latest version.`, 409);
  }
  const input = cleanJobInput({ ...existing, ...body });
  if (!input.jobNumber || !input.client || !input.campaignName) return jsonError('Job number, client and campaign name are required.');

  if (jobKey(input.jobNumber) !== jobKey(existing.jobNumber)) {
    const jobs = await hGetAll('jobs');
    if (jobs.some((j) => j.id !== id && jobKey(j.jobNumber) === jobKey(input.jobNumber))) return jsonError(`${input.jobNumber} already exists.`, 409);
  }

  // Users may not remove anything: every existing task must still be there.
  if (user.role !== 'admin') {
    const keep = new Set(input.tasks.map((t) => t.id));
    const removed = (existing.tasks || []).filter((t) => !keep.has(t.id));
    if (removed.length) return jsonError('Only admins can delete tasks. Move it to the Archive instead.', 403);
  }

  const job = { ...existing, ...input, id, rank: body.rank ?? existing.rank, updatedAt: new Date().toISOString(), updatedBy: user.name };
  await hSet('jobs', id, job);
  const { lines, stats } = diffJob(existing, job);
  if (lines.length) {
    const rollover = body._action === 'rollover';
    await logActivity({
      user, job, lines, stats,
      action: rollover ? 'rollover' : 'updated',
      summary: rollover ? 'Rolled job to next week' : `Updated job (${lines.length} change${lines.length === 1 ? '' : 's'})`,
    });
  }
  return NextResponse.json({ job });
});

// Admin only.
export const DELETE = api(async (_req, { params }, user) => {
  const { id } = await params;
  const existing = await hGet('jobs', id);
  if (!existing) return jsonError('Job not found.', 404);
  await hDel('jobs', id);
  await logActivity({ user, job: existing, action: 'deleted', summary: 'Deleted job', stats: { deleted: (existing.tasks || []).length },
    lines: [{ kind: 'job', text: `${existing.jobNumber} · ${existing.client} · ${existing.campaignName} (${(existing.tasks || []).length} tasks removed)` }] });
  return NextResponse.json({ ok: true });
}, { admin: true });
