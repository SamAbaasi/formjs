import { useState } from 'react';
import type { ComponentProps } from 'react';
import './month-picker.css';

type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
};

/** A month without a day, such as "2026-12". */
export function MonthPicker({ value, onChange, disabled, ...rest }: Props) {
  const [year, setYear] = useState(Number(value.slice(0, 4)) || new Date().getFullYear());
  return (
    <div {...rest} role="group" className="month-picker">
      <header>
        <button type="button" aria-label="Previous year" onClick={() => setYear(year - 1)}>‹</button>
        <b aria-live="polite">{year}</b>
        <button type="button" aria-label="Next year" onClick={() => setYear(year + 1)}>›</button>
      </header>
      {Array.from({ length: 12 }, (_, i) => {
        const month = year + '-' + String(i + 1).padStart(2, '0');
        return <button key={i} type="button" disabled={disabled} aria-pressed={month === value} onClick={() => onChange(month === value ? '' : month)}>{new Date(year, i, 1).toLocaleDateString(undefined, { month: 'short' })}</button>;
      })}
    </div>
  );
}
