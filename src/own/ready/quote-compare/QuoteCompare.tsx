import { useEffect, useRef, useState } from 'react';
import type { ComponentProps } from 'react';
import './quote-compare.css';

type Quote = { supplier: string; amount: number };
type Quotes = { quotes: Quote[]; chosen: string; reason: string };
type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: Quotes | null;
  onChange: (value: Quotes | null) => void;
  most?: number;
  least?: number;
  currency?: string;
  disabled?: boolean;
};

/** Quotes side by side. Choosing one that is not the cheapest asks for a reason. */
export function QuoteCompare({ value, onChange, most = 3, least = 2, currency = 'EUR', disabled, ...rest }: Props) {
  const [now, setNow] = useState(value), sent = useRef(value);
  // a value from outside; Form.js gives the component's own value back as a copy
  useEffect(() => { if (JSON.stringify(value) !== JSON.stringify(sent.current)) { sent.current = value; setNow(value); } }, [value]);
  const empty: Quotes = { quotes: [], chosen: '', reason: '' }, all = now ?? empty, id = rest.id ?? 'quote';
  const rows = Array.from({ length: Math.max(most, all.quotes.length) }, (_, i) => all.quotes[i] ?? { supplier: '', amount: 0 });
  const full = (quotes: Quote[]) => quotes.filter((q) => q.supplier.trim() && q.amount > 0), cheapest = Math.min(...full(rows).map((q) => q.amount));
  const dearer = (q: Quotes) => { const list = full(q.quotes), pick = list.find((x) => x.supplier === q.chosen); return !!pick && list.some((x) => x.amount < pick.amount); };
  const set = (part: Partial<Quotes>) => {
    const next = { ...all, quotes: rows, ...part }, list = full(next.quotes);
    setNow(next);
    sent.current = list.length >= least && list.some((q) => q.supplier === next.chosen) && (!dearer(next) || next.reason.trim()) ? { quotes: list, chosen: next.chosen, reason: dearer(next) ? next.reason : '' } : null;
    onChange(sent.current);
  };
  const edit = (i: number, part: Partial<Quote>) => set({ quotes: rows.map((q, k) => (k === i ? { ...q, ...part } : q)), ...('supplier' in part && all.chosen && rows[i].supplier === all.chosen && { chosen: part.supplier }) });
  return (
    <div {...rest} role="group" className="quote-compare">
      {rows.map((q, i) => (
        <div key={i} className={q.supplier && q.supplier === all.chosen ? 'on' : ''}>
          <input type="radio" name={`${id}-chosen`} aria-label={`Choose quote ${i + 1}`} disabled={disabled || !full([q]).length} checked={!!q.supplier && q.supplier === all.chosen} onChange={() => set({ chosen: q.supplier })} />
          <input type="text" aria-label={`Supplier ${i + 1}`} placeholder={`Supplier ${i + 1}`} disabled={disabled} value={q.supplier} onChange={(e) => edit(i, { supplier: e.target.value })} />
          <input type="number" aria-label={`Amount ${i + 1} in ${currency}`} min={0} step="any" placeholder="0" disabled={disabled} value={q.amount || ''} onChange={(e) => edit(i, { amount: Number(e.target.value) })} />
          <small>{q.amount > 0 && q.amount === cheapest ? 'lowest' : ''}</small>
        </div>
      ))}
      {dearer(all) && <label>Why not the lowest one?<input type="text" disabled={disabled} value={all.reason} onChange={(e) => set({ reason: e.target.value })} /></label>}
      {full(rows).length < least && <p>Enter at least {least} quotes, then choose one.</p>}
    </div>
  );
}
