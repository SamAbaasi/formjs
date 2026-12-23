import { useEffect, useRef, useState } from 'react';
import type { ComponentProps } from 'react';
import './job-history.css';

type Job = { place: string; role: string; from: string; to: string | null };
type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: Job[];
  onChange: (value: Job[]) => void;
  most?: number;
  gap?: number;
  disabled?: boolean;
};

const COLORS = ['#0b63b0', '#0f766e', '#a1480b', '#7c3aed', '#b3261e', '#3f6212'];
/** months since the year 0, so that two of them can be subtracted */
const months = (m: string | null) => { const d = new Date(); const [y, n] = m === null ? [d.getFullYear(), d.getMonth() + 1] : m.split('-').map(Number); return y * 12 + n - 1; };
const long = (n: number) => [Math.floor(n / 12) && `${Math.floor(n / 12)} y`, n % 12 && `${n % 12} m`].filter(Boolean).join(' ') || '0 m';
const done = (j: Job) => /^\d{4}-\d\d$/.test(j.from) && (j.to === null || (/^\d{4}-\d\d$/.test(j.to) && j.to >= j.from));

/** Where somebody worked, drawn on a line of time. A gap of `gap` months or more is shown, so nobody has to search for it. */
export function JobHistory({ value, onChange, most = 8, gap = 3, disabled, ...rest }: Props) {
  const [now, setNow] = useState(value), sent = useRef(value);
  // a value from outside; Form.js gives the component's own value back as a copy
  useEffect(() => { if (JSON.stringify(value) !== JSON.stringify(sent.current)) { sent.current = value; setNow(value); } }, [value]);
  const rows = now.length ? now : [{ place: '', role: '', from: '', to: '' } as Job];
  const send = (next: Job[]) => { setNow(next); sent.current = next.filter((j) => j.place.trim() && done(j)); onChange(sent.current); };
  const set = (i: number, part: Partial<Job>) => send(rows.map((j, k) => (k === i ? { ...j, ...part } : j)));
  const drawn = rows.map((j, i) => ({ ...j, i })).filter(done).sort((a, b) => a.from.localeCompare(b.from));
  const start = drawn.length ? months(drawn[0].from) : 0, end = Math.max(start + 12, ...drawn.map((j) => months(j.to) + 1)), at = (m: number) => `${((m - start) / (end - start)) * 100}%`;
  const gaps = drawn.flatMap((j, k) => { const before = Math.max(...drawn.slice(0, k).map((x) => months(x.to) + 1)), free = months(j.from) - before; return k && free >= gap ? [{ from: before, free }] : []; });
  return (
    <div {...rest} role="group" className="job-history">
      {drawn.length > 0 && (
        <div className="time" role="img" aria-label={`${drawn.length} jobs in ${long(end - start)}${gaps.length ? `, free for ${gaps.map((g) => long(g.free)).join(' and ')}` : ''}`}>
          {drawn.map((j) => <i key={j.i} title={j.place} style={{ left: at(months(j.from)), width: `calc(${at(start + months(j.to) + 1 - months(j.from))} - 2px)`, background: COLORS[j.i % 6] }}>{long(months(j.to) + 1 - months(j.from))}</i>)}
          {gaps.map((g) => <i key={g.from} className="gap" style={{ left: at(g.from), width: `calc(${at(start + g.free)} - 2px)` }} />)}
          <small>{Math.floor(start / 12)}</small>{gaps.length > 0 && <small className="free">free for {gaps.map((g) => long(g.free)).join(' and ')}</small>}<small>{drawn.some((j) => j.to === null) ? 'now' : Math.floor((end - 1) / 12)}</small>
        </div>
      )}
      {rows.map((j, i) => (
        <div key={i} className="job" style={{ borderLeftColor: COLORS[i % 6] }}>
          <input type="text" aria-label={`Employer ${i + 1}`} placeholder="Employer" disabled={disabled} value={j.place} onChange={(e) => set(i, { place: e.target.value })} />
          <input type="text" aria-label={`Work ${i + 1}`} placeholder="Your work there" disabled={disabled} value={j.role} onChange={(e) => set(i, { role: e.target.value })} />
          <button type="button" className="drop" aria-label={`Remove job ${i + 1}`} disabled={disabled} onClick={() => send(rows.filter((_, k) => k !== i))}>×</button>
          <input type="month" aria-label={`First month ${i + 1}`} disabled={disabled} value={j.from} onChange={(e) => set(i, { from: e.target.value })} />
          {j.to === null ? <span>until now</span> : <input type="month" aria-label={`Last month ${i + 1}`} disabled={disabled} value={j.to} onChange={(e) => set(i, { to: e.target.value })} />}
          <label><input type="checkbox" disabled={disabled} checked={j.to === null} onChange={(e) => set(i, { to: e.target.checked ? null : '' })} />still there</label>
        </div>
      ))}
      {rows.length < most && <button type="button" className="add" disabled={disabled} onClick={() => setNow([...rows, { place: '', role: '', from: '', to: '' }])}>Add a job</button>}
    </div>
  );
}
