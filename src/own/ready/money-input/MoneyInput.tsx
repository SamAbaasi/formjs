import { useState } from 'react';
import type { ComponentProps } from 'react';
import './money-input.css';

type Props = Omit<ComponentProps<'input'>, 'value' | 'onChange'> & {
  value: number | null;
  onChange: (value: number | null) => void;
  currency?: string;
  disabled?: boolean;
};

/** "1,234.50", "1.234,50" and "1234.5" are all the same number */
const read = (text: string) => {
  const t = text.replace(/[^\d.,-]/g, ''), cut = Math.max(t.lastIndexOf('.'), t.lastIndexOf(','));
  if (!/\d/.test(t)) return null;
  const cents = cut >= 0 && t.length - cut <= 3, n = Number((cents ? t.slice(0, cut) : t).replace(/[.,]/g, '') + (cents ? '.' + t.slice(cut + 1) : ''));
  return Number.isNaN(n) ? null : n;
};
const sign = (currency: string) => {
  try { return new Intl.NumberFormat(undefined, { style: 'currency', currency }).formatToParts(0).find((p) => p.type === 'currency')!.value; } catch { return currency; }
};

/** An amount with its currency. The value is a plain number. */
export function MoneyInput({ value, onChange, currency = 'EUR', disabled, ...rest }: Props) {
  const [draft, setDraft] = useState<string | null>(null);
  const shown = value === null ? '' : value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return (
    <div className="money-input">
      <span aria-hidden="true">{sign(currency)}</span>
      <input {...rest} type="text" inputMode="decimal" placeholder="0.00" disabled={disabled} value={draft ?? shown} onChange={(e) => { setDraft(e.target.value); onChange(read(e.target.value)); }} onBlur={() => setDraft(null)} />
    </div>
  );
}
