import { useState } from 'react';
import type { ComponentProps } from 'react';
import './amount-per.css';

type Amount = { amount: number; per: string; yearly: number };
type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: Amount | null;
  onChange: (value: Amount | null) => void;
  currency?: string;
  periods?: string;
  disabled?: boolean;
};

const TIMES: Record<string, number> = { day: 365, week: 52, month: 12, quarter: 4, year: 1 };
const nice = (n: number) => n.toLocaleString(undefined, { maximumFractionDigits: 2 });

/** An amount per week, month or year. It is kept per year too, so your rules can compare. */
export function AmountPer({ value, onChange, currency = 'EUR', periods = 'week, month, year', disabled, ...rest }: Props) {
  const choices = periods.split(',').map((p) => p.trim()).filter((p) => TIMES[p]);
  const [picked, setPicked] = useState('month');
  const per = value?.per ?? (choices.includes(picked) ? picked : choices[0] ?? 'year');
  const set = (amount: number | null, p: string) => { setPicked(p); onChange(amount === null ? null : { amount, per: p, yearly: Math.round(amount * TIMES[p] * 100) / 100 }); };
  return (
    <div {...rest} role="group" className="amount-per">
      <div>
        <input type="number" aria-label={`Amount in ${currency}`} min={0} step="any" placeholder="0" disabled={disabled} value={value?.amount ?? ''} onChange={(e) => set(e.target.value === '' ? null : Math.max(0, Number(e.target.value)), per)} />
        <span aria-hidden="true">{currency}</span>
        <select aria-label="How often" disabled={disabled} value={per} onChange={(e) => set(value?.amount ?? null, e.target.value)}>
          {choices.map((p) => <option key={p} value={p}>per {p}</option>)}
        </select>
      </div>
      {value && per !== 'year' && <p role="status">{nice(value.yearly)} {currency} per year</p>}
    </div>
  );
}
