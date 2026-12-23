import { useEffect, useRef, useState } from 'react';
import type { ComponentProps } from 'react';
import './birth-date.css';

type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
};

const split = (value: string) => { const [y = '', m = '', d = ''] = value.split('-'); return { d: d.replace(/^0/, ''), m: m.replace(/^0/, ''), y }; };
/** "2001-02-30" is not a date: then the value stays empty */
const join = ({ d, m, y }: ReturnType<typeof split>) => {
  const date = new Date(Number(y), Number(m) - 1, Number(d));
  return /^\d{4}$/.test(y) && d && m && date.getMonth() === Number(m) - 1 && date.getDate() === Number(d) ? [y, m.padStart(2, '0'), d.padStart(2, '0')].join('-') : '';
};

/** Three short fields instead of a calendar that has to be turned back forty years. */
export function BirthDate({ value, onChange, disabled, ...rest }: Props) {
  const [parts, setParts] = useState(split(value)), sent = useRef(value);
  useEffect(() => { if (value !== sent.current) { sent.current = value; setParts(split(value)); } }, [value]);
  const set = (more: Partial<typeof parts>) => { const next = { ...parts, ...more }; setParts(next); sent.current = join(next); onChange(sent.current); };
  const digits = (text: string, most: number) => text.replace(/\D/g, '').slice(0, most);
  const wrong = parts.d !== '' && parts.m !== '' && parts.y.length === 4 && !join(parts);
  return (
    <div {...rest} role="group" className="birth-date">
      <label>Day<input type="text" inputMode="numeric" autoComplete="bday-day" size={2} disabled={disabled} value={parts.d} onChange={(e) => set({ d: digits(e.target.value, 2) })} /></label>
      <label>Month
        <select autoComplete="bday-month" disabled={disabled} value={parts.m} onChange={(e) => set({ m: e.target.value })}>
          <option value="" />
          {Array.from({ length: 12 }, (_, i) => <option key={i} value={i + 1}>{new Date(2021, i, 1).toLocaleDateString(undefined, { month: 'long' })}</option>)}
        </select>
      </label>
      <label>Year<input type="text" inputMode="numeric" autoComplete="bday-year" size={4} disabled={disabled} value={parts.y} onChange={(e) => set({ y: digits(e.target.value, 4) })} /></label>
      {wrong && <p role="alert">This day does not exist.</p>}
    </div>
  );
}
