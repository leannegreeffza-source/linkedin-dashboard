'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { apiFetch } from './ui';
import { nextJobNumber } from '@/lib/jobs';

export function useJobs() {
  const [jobs, setJobs] = useState(null);
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    try { const d = await apiFetch('/api/jobs'); setJobs(d.jobs); setError(''); }
    catch (e) { setError(e.message); setJobs((j) => j || []); }
  }, []);

  useEffect(() => { reload(); }, [reload]);

  const upsert = useCallback((job) => setJobs((list) => {
    const l = list || [];
    return l.some((j) => j.id === job.id) ? l.map((j) => (j.id === job.id ? job : j)) : [...l, job];
  }), []);

  const suggestions = useMemo(() => {
    const l = jobs || [];
    const uniq = (a) => [...new Set(a.filter(Boolean).map((s) => s.trim()))].sort((x, y) => x.localeCompare(y));
    return {
      clients: uniq(l.map((j) => j.client)),
      agencies: uniq(l.map((j) => j.agency)),
      people: uniq(l.flatMap((j) => [j.projectLead, j.coLead, ...(j.tasks || []).map((t) => t.owner)])),
      nextNumber: nextJobNumber(l),
    };
  }, [jobs]);

  return { jobs, error, reload, upsert, suggestions, setJobs };
}
