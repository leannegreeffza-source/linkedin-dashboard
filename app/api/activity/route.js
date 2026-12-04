import { NextResponse } from 'next/server';
import { api } from '@/lib/auth';
import { listWeeks, weekEntries, weekLabel, weekKeyOf } from '@/lib/audit';

// GET /api/activity?week=YYYY-MM-DD  (admin only)
export const GET = api(async (req) => {
  const weeks = await listWeeks();
  const current = weekKeyOf(new Date().toISOString());
  if (!weeks.includes(current)) weeks.unshift(current);
  const week = new URL(req.url).searchParams.get('week') || weeks[0];
  const entries = await weekEntries(week);
  return NextResponse.json({
    weeks: weeks.map((w) => ({ week: w, label: weekLabel(w), current: w === current })),
    week, label: weekLabel(week), entries,
  });
}, { admin: true });
