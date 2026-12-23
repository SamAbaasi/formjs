import { useEffect, useId, useRef, useState } from 'react';
import type { ComponentProps } from 'react';
import './loan-terms.css';

type Loan = { amount: number; months: number; rate: number; payment: number };
type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: Loan | null;
  onChange: (value: Loan | null) => void;
  rate?: number;
  least?: number;
  most?: number;
  months?: string;
  currency?: string;
  disabled?: boolean;
};

const nice = (n: number, cents = 0) => n.toLocaleString(undefined, { minimumFractionDigits: cents, maximumFractionDigits: cents });
/** the same payment every month: P · r / (1 − (1 + r)^−n) */
const payment = (amount: number, months: number, rate: number) => { const r = rate / 1200; return Math.round((r ? (amount * r) / (1 - (1 + r) ** -months) : amount / months) * 100) / 100; };
/** what is still owed after each month, as a line in a box of 300 by 90 */
const owed = (amount: number, months: number, rate: number) => {
  const pay = payment(amount, months, rate), points = ['0,6'];
  for (let i = 1, left = amount; i <= months; i++) { left = Math.max(0, left * (1 + rate / 1200) - pay); points.push(`${((i / months) * 300).toFixed(1)},${(6 + (1 - left / amount) * 84).toFixed(1)}`); }
  return points.join(' ');
};

/** How much and for how long, with the payment per month. `rate` is percent per year: set it from your process. */
export function LoanTerms({ value, onChange, rate = 6.5, least = 1000, most = 50000, months = '12, 24, 36, 48, 60', currency = 'EUR', disabled, ...rest }: Props) {
  const [now, setNow] = useState({ amount: value?.amount ?? least, months: value?.months ?? 0 }), sent = useRef(value), fade = useId();
  // a value from outside; Form.js gives the component's own value back as a copy
  useEffect(() => { if (JSON.stringify(value) !== JSON.stringify(sent.current)) { sent.current = value; setNow({ amount: value?.amount ?? least, months: value?.months ?? 0 }); } }, [value, least]);
  const fits = now.amount >= least && now.amount <= most, pay = now.months ? payment(now.amount, now.months, rate) : 0, interest = Math.max(0, pay * now.months - now.amount);
  const set = (more: Partial<typeof now>) => {
    const next = { ...now, ...more };
    setNow(next);
    sent.current = next.months && next.amount >= least && next.amount <= most ? { ...next, rate, payment: payment(next.amount, next.months, rate) } : null;
    onChange(sent.current);
  };
  return (
    <div {...rest} role="group" className="loan-terms">
      <label><span>Amount in {currency}</span><input type="number" min={least} max={most} step={100} disabled={disabled} value={now.amount || ''} onChange={(e) => set({ amount: Number(e.target.value) })} /></label>
      <input type="range" aria-label="Amount" min={least} max={most} step={100} disabled={disabled} value={now.amount} style={{ '--at': `${((now.amount - least) / (most - least)) * 100}%` } as object} onChange={(e) => set({ amount: Number(e.target.value) })} />
      <div role="group" aria-label="Months" className="months">
        {months.split(',').map(Number).filter(Boolean).map((m) => <button key={m} type="button" aria-label={`${m} months`} aria-pressed={now.months === m} disabled={disabled} onClick={() => set({ months: m })}>{m}</button>)}
        <small>months</small>
      </div>
      {!fits && <p role="alert" className="wrong">The amount has to be between {nice(least)} and {nice(most)}.</p>}
      {fits && !now.months && <p role="status">Choose how many months.</p>}
      {fits && now.months > 0 && (
        <div className="result">
          <p role="status">about <b>{nice(pay, 2)}</b> {currency} per month</p>
          <svg viewBox="0 0 300 92" preserveAspectRatio="none" aria-hidden="true">
            <defs><linearGradient id={fade} x2="0" y2="1"><stop stopColor="currentColor" stopOpacity=".34" /><stop offset="1" stopColor="currentColor" stopOpacity=".04" /></linearGradient></defs>
            <polygon points={`0,90 ${owed(now.amount, now.months, rate)} 300,90`} fill={`url(#${fade})`} />
            <polyline points={owed(now.amount, now.months, rate)} fill="none" stroke="currentColor" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
          </svg>
          <p className="ends"><span>{nice(now.amount)} now</span><span>0 after {now.months} months</span></p>
          <div className="split" aria-hidden="true"><i style={{ flexGrow: now.amount }} /><i style={{ flexGrow: interest }} /></div>
          <p className="ends"><span>you borrow {nice(now.amount)}</span><span>interest {nice(interest)} at {rate} %</span></p>
        </div>
      )}
    </div>
  );
}
