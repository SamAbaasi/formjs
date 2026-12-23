import { useState } from 'react';
import type { ComponentProps, KeyboardEvent } from 'react';
import './month-calendar.css';

type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: string;
  onChange: (value: string) => void;
  firstDay?: 'monday' | 'saturday' | 'sunday';
  noPast?: boolean;
  noWeekends?: boolean;
  disabled?: boolean;
};

const two = (n: number) => String(n).padStart(2, '0');
const iso = (d: Date) => [d.getFullYear(), two(d.getMonth() + 1), two(d.getDate())].join('-');

/** The month is always in sight. The value is a date such as "2026-12-24". */
export function MonthCalendar({ value, onChange, firstDay = 'monday', noPast = false, noWeekends = false, disabled, ...rest }: Props) {
  const today = iso(new Date());
  const [shown, setShown] = useState((/^\d{4}-\d\d/.test(value) ? value : today).slice(0, 7));
  const [year, month] = shown.split('-').map(Number), start = { sunday: 0, monday: 1, saturday: 6 }[firstDay];
  const first = new Date(year, month - 1, 1), before = (first.getDay() - start + 7) % 7;
  const days = Array.from({ length: new Date(year, month, 0).getDate() }, (_, i) => new Date(year, month - 1, i + 1));
  const go = (by: number) => setShown(iso(new Date(year, month - 1 + by, 1)).slice(0, 7));
  const keys = (e: KeyboardEvent<HTMLDivElement>) => {
    const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key]; if (!by) return;
    const all = [...e.currentTarget.querySelectorAll('button')], next = all[all.indexOf(document.activeElement as HTMLButtonElement) + by];
    e.preventDefault(); next?.focus();
  };
  return (
    <div {...rest} role="group" className="month-calendar">
      <header>
        <button type="button" aria-label="Previous month" onClick={() => go(-1)}>‹</button>
        <b aria-live="polite">{first.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</b>
        <button type="button" aria-label="Next month" onClick={() => go(1)}>›</button>
      </header>
      <div className="days" onKeyDown={keys}>
        {Array.from({ length: 7 }, (_, i) => <span key={i} aria-hidden="true">{new Date(2021, 0, 3 + start + i).toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 2)}</span>)}
        {days.map((d, i) => {
          const day = iso(d), off = (noPast && day < today) || (noWeekends && [0, 6].includes(d.getDay()));
          return <button key={day} type="button" style={i === 0 ? { gridColumnStart: before + 1 } : undefined} className={day === today ? 'today' : ''} aria-pressed={day === value} disabled={disabled || off}
            aria-label={d.toLocaleDateString(undefined, { dateStyle: 'full' })} onClick={() => onChange(day === value ? '' : day)}>{i + 1}</button>;
        })}
      </div>
    </div>
  );
}
