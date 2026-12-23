import { useEffect, useRef, useState } from 'react';
import type { ComponentProps } from 'react';
import './leave-days.css';

type Leave = { from: string; to: string; halfFirst: boolean; halfLast: boolean; days: number };
type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: Leave | null;
  onChange: (value: Leave | null) => void;
  workdays?: string;
  daysOff?: string;
  balance?: number;
  disabled?: boolean;
};

const NAMES = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
/** the working days from the first to the last date */
const count = ({ from, to, halfFirst, halfLast }: Leave, workdays: string, daysOff: string) => {
  const works = (d: Date) => workdays.toLowerCase().includes(NAMES[d.getUTCDay()]) && !daysOff.includes(d.toISOString().slice(0, 10));
  const first = new Date(from), last = new Date(to);
  let days = 0;
  for (const d = new Date(from); d <= last; d.setUTCDate(d.getUTCDate() + 1)) if (works(d)) days++;
  return days - (halfFirst && works(first) ? 0.5 : 0) - (halfLast && from !== to && works(last) ? 0.5 : 0);
};

/** Two dates, half days if needed, and the working days between them. `balance` is what is left; 0 hides it. */
export function LeaveDays({ value, onChange, workdays = 'mon, tue, wed, thu, fri', daysOff = '', balance = 0, disabled, ...rest }: Props) {
  const [now, setNow] = useState(value), sent = useRef(value);
  // a value from outside; Form.js gives the component's own value back as a copy
  useEffect(() => { if (JSON.stringify(value) !== JSON.stringify(sent.current)) { sent.current = value; setNow(value); } }, [value]);
  const v = now ?? { from: '', to: '', halfFirst: false, halfLast: false, days: 0 };
  const set = (part: Partial<Leave>) => {
    const next = { ...v, ...part }, whole = next.from > '1000' && next.to >= next.from;
    next.days = whole ? count(next, workdays, daysOff) : 0;
    setNow(next);
    sent.current = whole && (!balance || next.days <= balance) ? next : null;
    onChange(sent.current);
  };
  const wrong = v.from && v.to > '1000' && v.to < v.from ? 'The last day is before the first.' : balance > 0 && v.days > balance ? `This is more than the ${balance} days that are left.` : '';
  return (
    <div {...rest} role="group" className="leave-days">
      <label>First day<input type="date" disabled={disabled} value={v.from} onChange={(e) => set({ from: e.target.value })} /></label>
      <label>Last day<input type="date" disabled={disabled} min={v.from} value={v.to} onChange={(e) => set({ to: e.target.value })} /></label>
      <label className="half"><input type="checkbox" disabled={disabled} checked={v.halfFirst} onChange={(e) => set({ halfFirst: e.target.checked })} />only half of it</label>
      <label className="half"><input type="checkbox" disabled={disabled || v.from === v.to} checked={v.halfLast} onChange={(e) => set({ halfLast: e.target.checked })} />only half of it</label>
      {wrong ? <p role="alert" className="wrong">{wrong}</p> : v.to && <p role="status"><b>{v.days}</b> working days{balance > 0 && `, ${balance - v.days} left after this`}</p>}
    </div>
  );
}
