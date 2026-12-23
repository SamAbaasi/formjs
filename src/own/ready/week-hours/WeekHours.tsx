import type { ComponentProps } from 'react';
import './week-hours.css';

type Hours = Record<string, number>;
type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: Hours | null;
  onChange: (value: Hours | null) => void;
  target?: number;
  most?: number;
  weekend?: boolean;
  disabled?: boolean;
};

const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

/** The hours of one week, with their sum. */
export function WeekHours({ value, onChange, target = 40, most = 12, weekend = false, disabled, ...rest }: Props) {
  const total = Object.values(value ?? {}).reduce((sum, h) => sum + h, 0);
  const set = (day: string, text: string) => {
    const next = { ...value, [day]: Math.min(most, Math.max(0, Number(text))) };
    if (text === '') delete next[day];
    onChange(Object.keys(next).length ? next : null);
  };
  return (
    <div {...rest} role="group" className="week-hours">
      {DAYS.slice(0, weekend ? 7 : 5).map((day, i) => <label key={day}>{new Date(2024, 0, i + 1).toLocaleDateString(undefined, { weekday: 'short' })}<input type="number" aria-label={`Hours on ${day}`} min={0} max={most} step={0.25} disabled={disabled} value={value?.[day] ?? ''} onChange={(e) => set(day, e.target.value)} /></label>)}
      <p role="status"><b>{total}</b>{target > 0 && ` of ${target}`} hours</p>
    </div>
  );
}
