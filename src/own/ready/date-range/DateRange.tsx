import type { ComponentProps } from 'react';
import './date-range.css';

type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: Record<string, string> | null;
  onChange: (value: Record<string, string> | null) => void;
  count?: 'days' | 'nights';
  disabled?: boolean;
};

/** Two dates that belong together. The value is { from, to }; the second one is never before the first. */
export function DateRange({ value, onChange, count = 'days', disabled, ...rest }: Props) {
  const from = value?.from ?? '', to = value?.to ?? '';
  const set = (a: string, b: string) => onChange(a || b ? { from: a, to: b && a > b ? a : b } : null);
  const n = from && to ? Math.round((Date.parse(to) - Date.parse(from)) / 864e5) + (count === 'days' ? 1 : 0) : 0;
  return (
    <div {...rest} role="group" className="date-range">
      <label>From<input type="date" disabled={disabled} value={from} onChange={(e) => set(e.target.value, to)} /></label>
      <label>To<input type="date" disabled={disabled} min={from} value={to} onChange={(e) => set(from, e.target.value)} /></label>
      {from && to && <output>{n} {n === 1 ? count.slice(0, -1) : count}</output>}
    </div>
  );
}
