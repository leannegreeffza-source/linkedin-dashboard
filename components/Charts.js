'use client';
import { useState } from 'react';
import { cx } from './ui';

// Horizontal bar list: label · bar · value. One series, so no legend; values are direct-labelled.
export function BarList({ rows, color = '#257de0', onPick, active, unit = '', labelW = 96 }) {
  const [hover, setHover] = useState(null);
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (!rows.length) return <div className="py-6 text-center text-xs text-slate-400">No data yet</div>;
  return (
    <div className="space-y-1.5">
      {rows.map((r) => {
        const w = (r.value / max) * 100;
        const El = onPick ? 'button' : 'div';
        return (
          <El key={r.label} onClick={onPick ? () => onPick(r.key ?? r.label) : undefined}
            onMouseEnter={() => setHover(r.label)} onMouseLeave={() => setHover(null)}
            style={{ gridTemplateColumns: `${labelW}px 1fr 32px` }} className={cx('group relative grid w-full items-center gap-2 rounded px-1 py-0.5 text-left', onPick && 'hover:bg-slate-50', active === (r.key ?? r.label) && 'bg-brand-50')}>
            <span className="truncate text-xs text-slate-600" title={r.label}>{r.label}</span>
            <span className="relative h-3.5">
              <span className="absolute inset-y-0 left-0 rounded-r-[4px] transition-[width,opacity]" style={{ width: `${Math.max(w, 2)}%`, background: r.color || color, opacity: hover && hover !== r.label ? 0.45 : 1 }} />
            </span>
            <span className="text-right text-xs font-semibold text-slate-800 tabular">{r.value}</span>
            {hover === r.label && (
              <span className="pointer-events-none absolute -top-8 left-6 z-10 whitespace-nowrap rounded-md bg-slate-900 px-2 py-1 text-[11px] text-white shadow-lg">
                {r.label}: <b>{r.value}</b>{unit}{r.note ? ` · ${r.note}` : ''}
              </span>
            )}
          </El>
        );
      })}
    </div>
  );
}

// 100% stacked bar with a legend (≥2 series → legend always shown).
export function StackBar({ parts }) {
  const [hover, setHover] = useState(null);
  const total = parts.reduce((n, p) => n + p.value, 0);
  return (
    <div>
      <div className="relative flex h-4 w-full gap-[2px] overflow-hidden rounded-[4px] bg-slate-100">
        {total > 0 && parts.filter((p) => p.value).map((p) => (
          <span key={p.label} onMouseEnter={() => setHover(p.label)} onMouseLeave={() => setHover(null)}
            className="h-full transition-opacity" style={{ width: `${(p.value / total) * 100}%`, background: p.color, opacity: hover && hover !== p.label ? 0.45 : 1 }} />
        ))}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5">
        {parts.map((p) => (
          <div key={p.label} onMouseEnter={() => setHover(p.label)} onMouseLeave={() => setHover(null)} className="flex items-center gap-2 text-xs">
            <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: p.color }} />
            <span className="text-slate-600">{p.label}</span>
            <span className="ml-auto font-semibold text-slate-800 tabular">{p.value}</span>
            <span className="w-9 text-right text-slate-400 tabular">{total ? Math.round((p.value / total) * 100) : 0}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function Panel({ title, sub, children, className, action }) {
  return (
    <div className={cx('rounded-lg border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]', className)}>
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <h3 className="text-[13px] font-semibold text-slate-900">{title}</h3>
          {sub && <p className="text-[11px] text-slate-400">{sub}</p>}
        </div>
        {action}
      </div>
      {children}
    </div>
  );
}
