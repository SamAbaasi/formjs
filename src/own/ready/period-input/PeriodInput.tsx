import { useEffect, useRef, useState } from 'react';
import type { ComponentProps } from 'react';
import './period-input.css';

type Period = { from: string; to: string | null };
type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: Period | null;
  onChange: (value: Period | null) => void;
  untilNow?: boolean;
  disabled?: boolean;
};

const MONTHS = Array.from({ length: 12 }, (_, i) => ({ id: String(i + 1).padStart(2, '0'), name: new Date(2021, i, 1).toLocaleDateString(undefined, { month: 'long' }) }));
const whole = (month: string) => /^\d{4}-\d\d$/.test(month);

function Month({ name, month, disabled, onGive }: { name: string; month: string; disabled?: boolean; onGive: (month: string) => void }) {
  const [y = '', m = ''] = month.split('-');
  return (
    <div role="group" aria-label={name}>
      <span>{name}</span>
      <select aria-label={`${name}: month`} disabled={disabled} value={m} onChange={(e) => onGive(`${y}-${e.target.value}`)}><option value="" />{MONTHS.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
      <input type="text" inputMode="numeric" aria-label={`${name}: year`} placeholder="2024" maxLength={4} disabled={disabled} value={y} onChange={(e) => onGive(`${e.target.value.replace(/\D/g, '')}-${m}`)} />
    </div>
  );
}

/** From one month to another. `to` is null while it goes on. */
export function PeriodInput({ value, onChange, untilNow = true, disabled, ...rest }: Props) {
  const [now, setNow] = useState(value), sent = useRef(value);
  // a value from outside; Form.js gives the component's own value back as a copy
  useEffect(() => { if (JSON.stringify(value) !== JSON.stringify(sent.current)) { sent.current = value; setNow(value); } }, [value]);
  const [today] = useState(() => new Date()), v = now ?? { from: '', to: '' };
  const set = (part: Partial<Period>) => { const next = { ...v, ...part }; setNow(next); sent.current = whole(next.from) && (next.to === null || (whole(next.to) && next.to >= next.from)) ? next : null; onChange(sent.current); };
  const end = v.to ?? `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
  const months = whole(v.from) && whole(end) ? (Number(end.slice(0, 4)) - Number(v.from.slice(0, 4))) * 12 + Number(end.slice(5)) - Number(v.from.slice(5)) + 1 : 0;
  const both = [months >= 12 && `${Math.floor(months / 12)} years`, months % 12 && `${months % 12} months`].filter(Boolean).join(' and ').replace(/\b1 (year|month)s/g, '1 $1');
  return (
    <div {...rest} role="group" className="period-input">
      <Month name="From" month={v.from} disabled={disabled} onGive={(from) => set({ from })} />
      {v.to !== null && <Month name="To" month={v.to} disabled={disabled} onGive={(to) => set({ to })} />}
      {untilNow && <label><input type="checkbox" disabled={disabled} checked={v.to === null} onChange={(e) => set({ to: e.target.checked ? null : '' })} />until now</label>}
      {months > 0 ? <p role="status">{both}</p> : whole(v.from) && whole(end) && <p role="alert" className="wrong">The end is before the start.</p>}
    </div>
  );
}
