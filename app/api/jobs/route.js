import { NextResponse } from 'next/server';
import { api, jsonError } from '@/lib/auth';
import { hGetAll, hSet, newId } from '@/lib/store';
import { cleanJobInput, jobKey } from '@/lib/jobs';
import { logActivity } from '@/lib/audit';

export const GET = api(async () => {
  const jobs = await hGetAll('jobs');
  return NextResponse.json({ jobs });
});

// Admins and users can both create jobs.
export const POST = api(async (req, _ctx, user) => {
  const input = cleanJobInput(await req.json());
  if (!input.jobNumber) return jsonError('Job number is required.');
  if (!input.client) return jsonError('Client is required.');
  if (!input.campaignName) return jsonError('Campaign name is required.');
  const jobs = await hGetAll('jobs');
  if (jobs.some((j) => jobKey(j.jobNumber) === jobKey(input.jobNumber))) {
    return jsonError(`${input.jobNumber} already exists. Use a different job number.`, 409);
  }
  const now = new Date().toISOString();
  const job = { id: newId('j_'), ...input, createdAt: now, createdBy: user.name, updatedAt: now, updatedBy: user.name };
  await hSet('jobs', job.id, job);
  await logActivity({ user, job, action: 'created', summary: 'Created job', lines: [
    { kind: 'job', text: `${job.jobNumber} · ${job.client} · ${job.campaignName}` },
    { kind: 'job', text: `Priority ${job.priority}, status ${job.status}${job.projectLead ? `, lead ${job.projectLead}` : ''}` },
  ] });
  return NextResponse.json({ job }, { status: 201 });
});
