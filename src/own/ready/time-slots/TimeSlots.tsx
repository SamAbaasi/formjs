import type { ComponentProps } from 'react';
import './time-slots.css';

type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: string;
  onChange: (value: string) => void;
  start?: string;
  end?: string;
  minutes?: number;
  taken?: string;
  disabled?: boolean;
};

const count = (time: string) => { const [h, m] = time.split(':').map(Number); return (h || 0) * 60 + (m || 0); };
const clock = (n: number) => String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0');

/** Appointments to press. "taken" has the times that are gone, with commas between. */
export function TimeSlots({ value, onChange, start = '09:00', end = '12:00', minutes = 30, taken = '10:00', disabled, ...rest }: Props) {
  const step = Math.max(5, minutes), gone = taken.split(',').map((t) => t.trim()), times: string[] = [];
  for (let n = count(start); n < count(end) && n < 1440; n += step) times.push(clock(n));
  return (
    <div {...rest} role="group" className="time-slots">
      {times.map((t) => <button key={t} type="button" disabled={disabled || gone.includes(t)} aria-pressed={t === value} onClick={() => onChange(t === value ? '' : t)}>{t}</button>)}
    </div>
  );
}
