import { NextResponse } from 'next/server';
import { api, jsonError } from '@/lib/auth';
import { hGetAll, hSetMany, newId } from '@/lib/store';
import { parseTrackerWorkbook } from '@/lib/importTracker';
import { jobKey } from '@/lib/jobs';
import { logActivity } from '@/lib/audit';

// POST multipart: file=<xlsx>, mode=preview|merge|skip
// merge = update existing jobs with the same job number (tasks replaced) and add new ones
// skip  = only add jobs whose job number doesn't exist yet
export const POST = api(async (req, _ctx, user) => {
  const form = await req.formData();
  const file = form.get('file');
  const mode = form.get('mode') || 'preview';
  if (!file || typeof file === 'string') return jsonError('Choose an Excel file to import.');
  if (file.size > 10 * 1024 * 1024) return jsonError('File is too large (max 10 MB).');
  let parsed;
  try {
    parsed = await parseTrackerWorkbook(Buffer.from(await file.arrayBuffer()));
  } catch (e) {
    return jsonError('Could not read that file. Make sure it is an .xlsx workbook in the tracker format.');
  }
  const existing = await hGetAll('jobs');
  const byKey = new Map(existing.map((j) => [jobKey(j.jobNumber), j]));
  const rows = parsed.jobs.map((j) => ({ job: j, match: byKey.get(jobKey(j.jobNumber)) || null }));

  if (mode === 'preview') {
    return NextResponse.json({
      warnings: parsed.warnings,
      jobs: rows.map(({ job, match }) => ({
        jobNumber: job.jobNumber, client: job.client, campaignName: job.campaignName,
        projectLead: job.projectLead, tasks: job.tasks.length, exists: Boolean(match),
      })),
    });
  }

  const now = new Date().toISOString();
  const writes = [];
  let added = 0, updated = 0, skipped = 0;
  for (const { job, match } of rows) {
    if (match && mode === 'skip') { skipped++; continue; }
    if (match) {
      writes.push([match.id, { ...match, ...job, id: match.id, priority: match.priority !== 'None' ? match.priority : job.priority, updatedAt: now, updatedBy: `${user.name} (import)` }]);
      updated++;
    } else {
      const id = newId('j_');
      writes.push([id, { id, ...job, createdAt: now, createdBy: `${user.name} (import)`, updatedAt: now, updatedBy: `${user.name} (import)` }]);
      added++;
    }
  }
  await hSetMany('jobs', writes);
  await logActivity({ user, job: null, action: 'import', summary: `Loaded jobs from Excel: ${added} added, ${updated} updated${skipped ? `, ${skipped} skipped` : ''}`,
    lines: writes.map(([, j]) => ({ kind: 'job', text: `${j.jobNumber} · ${j.client} · ${j.campaignName}` })) });
  return NextResponse.json({ added, updated, skipped });
}, { admin: true });
