import { useEffect, useRef, useState } from 'react';
import type { ComponentProps } from 'react';
import './line-items.css';

type Item = { text: string; amount: number; price: number };
type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: Item[];
  onChange: (value: Item[]) => void;
  currency?: string;
  most?: number;
  disabled?: boolean;
};

const nice = (n: number) => n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Rows with an amount and a price, and their sum. A row without a text is not in the value. */
export function LineItems({ value, onChange, currency = 'EUR', most = 20, disabled, ...rest }: Props) {
  const [now, setNow] = useState(value), sent = useRef(value);
  // a value from outside; Form.js gives the component's own value back as a copy
  useEffect(() => { if (JSON.stringify(value) !== JSON.stringify(sent.current)) { sent.current = value; setNow(value); } }, [value]);
  const [added, setAdded] = useState(-1);
  const rows = now.length ? now : [{ text: '', amount: 1, price: 0 }];
  const send = (next: Item[]) => { setNow(next); sent.current = next.filter((r) => r.text.trim()); onChange(sent.current); };
  const set = (i: number, part: Partial<Item>) => send(rows.map((r, k) => (k === i ? { ...r, ...part } : r)));
  const add = () => { setAdded(rows.length); send([...rows, { text: '', amount: 1, price: 0 }]); };
  return (
    <div {...rest} role="group" className="line-items">
      {rows.map((r, i) => (
        <div key={i}>
          <input type="text" aria-label={`Item ${i + 1}`} placeholder="Item" autoFocus={i === added} disabled={disabled} value={r.text} onChange={(e) => set(i, { text: e.target.value })} />
          <input type="number" aria-label={`Amount of item ${i + 1}`} min={0} step="any" disabled={disabled} value={r.amount || ''} onChange={(e) => set(i, { amount: Number(e.target.value) })} />
          <span aria-hidden="true">×</span>
          <input type="number" className="price" aria-label={`Price of item ${i + 1}`} min={0} step="any" placeholder="0.00" disabled={disabled} value={r.price || ''} onChange={(e) => set(i, { price: Number(e.target.value) })} />
          <output>{nice(r.amount * r.price)}</output>
          <button type="button" className="drop" aria-label={`Remove item ${i + 1}`} disabled={disabled || rows.length === 1} onClick={() => send(rows.filter((_, k) => k !== i))}>×</button>
        </div>
      ))}
      <p>{rows.length < most && <button type="button" className="add" disabled={disabled} onClick={add}>Add a row</button>}<b role="status">{nice(rows.reduce((sum, r) => sum + r.amount * r.price, 0))} {currency}</b></p>
    </div>
  );
}
