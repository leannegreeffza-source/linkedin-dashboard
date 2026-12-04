import { api, jsonError } from '@/lib/auth';
import { hGetAll } from '@/lib/store';
import { buildWorkbook } from '@/lib/exportTracker';

// GET /api/export?scope=current|all|client&client=...&ids=a,b,c
export const GET = api(async (req) => {
  const p = new URL(req.url).searchParams;
  const scope = p.get('scope') || 'current';
  let jobs = await hGetAll('jobs');
  let title = 'Turn Left Job Tracker — ';
  if (p.get('ids')) {
    const ids = new Set(p.get('ids').split(','));
    jobs = jobs.filter((j) => ids.has(j.id));
    title += jobs.length === 1 ? `${jobs[0].jobNumber} ${jobs[0].client}` : 'Selected jobs';
  } else if (scope === 'client') {
    const c = (p.get('client') || '').toLowerCase();
    jobs = jobs.filter((j) => j.client.toLowerCase() === c);
    title += p.get('client');
  } else if (scope === 'all') {
    title += 'All jobs';
  } else {
    jobs = jobs.filter((j) => j.status !== 'Completed');
    title += 'Current jobs';
  }
  if (!jobs.length) return jsonError('No jobs to export.', 404);
  const buf = await buildWorkbook(jobs, { title });
  const stamp = new Date().toISOString().slice(0, 10);
  const name = `Job Tracker ${stamp}.xlsx`;
  return new Response(buf, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${name}"`,
    },
  });
});
