import { useState } from 'react';
import type { ComponentProps } from 'react';
import './due-date.css';

type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: string;
  onChange: (value: string) => void;
  workdaysOnly?: boolean;
  past?: boolean;
  disabled?: boolean;
};

const QUICK: [string, number][] = [['Tomorrow', 1], ['In 3 days', 3], ['In a week', 7], ['In 2 weeks', 14]];
const day = (d: Date) => [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
const free = (d: Date) => d.getDay() === 0 || d.getDay() === 6;

/** A date by one press, or any other day. With `workdaysOnly` the buttons skip Saturday and Sunday. */
export function DueDate({ value, onChange, workdaysOnly = true, past = false, disabled, ...rest }: Props) {
  const [today] = useState(() => new Date());
  const after = (days: number) => { const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + days); while (workdaysOnly && free(d)) d.setDate(d.getDate() + 1); return day(d); };
  const until = () => { let n = 0; for (const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1); day(d) <= value; d.setDate(d.getDate() + 1)) if (!free(d)) n++; return n; };
  const near = value > day(today) && value < after(800);
  return (
    <div {...rest} role="group" className="due-date">
      {QUICK.map(([label, days]) => <button key={label} type="button" aria-pressed={value === after(days)} disabled={disabled} onClick={() => onChange(after(days))}>{label}</button>)}
      <input type="date" aria-label="Another day" min={past ? undefined : day(today)} disabled={disabled} value={value} onChange={(e) => onChange(e.target.value)} />
      {!past && value > '1000' && value < day(today) ? <p role="alert" className="wrong">This day is in the past.</p>
        : value > '1000' && <p role="status">{new Date(value + 'T00:00').toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}{near && `, in ${until()} working days`}</p>}
    </div>
  );
}
