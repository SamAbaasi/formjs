import { useEffect, useRef, useState } from 'react';
import type { ComponentProps } from 'react';
import './visit-window.css';

type Option = { value: string; label: string };
type Visit = { date: string; part: string };
type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: Visit | null;
  onChange: (value: Visit | null) => void;
  options: Option[];
  days?: number;
  firstIn?: number;
  weekend?: boolean;
  disabled?: boolean;
};

const day = (d: Date) => [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');

/** A day, and a part of that day. Your process still has to say whether somebody is free. */
export function VisitWindow({ value, onChange, options, days = 7, firstIn = 1, weekend = false, disabled, ...rest }: Props) {
  const [now, setNow] = useState(value), sent = useRef(value);
  // a value from outside; Form.js gives the component's own value back as a copy
  useEffect(() => { if (JSON.stringify(value) !== JSON.stringify(sent.current)) { sent.current = value; setNow(value); } }, [value]);
  const [today] = useState(() => new Date()), v = now ?? { date: '', part: '' }, list: Date[] = [];
  for (let i = firstIn; list.length < Math.min(31, days); i++) { const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i); if (weekend || d.getDay() % 6) list.push(d); }
  const set = (part: Partial<Visit>) => { const next = { ...v, ...part }; setNow(next); sent.current = next.date && next.part ? next : null; onChange(sent.current); };
  return (
    <div {...rest} role="group" className="visit-window">
      <div role="group" aria-label="Day" className="days">
        {list.map((d) => <button key={day(d)} type="button" title={d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })} aria-pressed={v.date === day(d)} disabled={disabled} onClick={() => set({ date: day(d) })}><small>{d.toLocaleDateString(undefined, { weekday: 'short' })}</small> {d.getDate()}</button>)}
      </div>
      <div role="group" aria-label="Part of the day">
        {options.map((o) => <button key={o.value} type="button" className="part" aria-pressed={v.part === o.value} disabled={disabled} onClick={() => set({ part: o.value })}>{o.label}</button>)}
      </div>
    </div>
  );
}
