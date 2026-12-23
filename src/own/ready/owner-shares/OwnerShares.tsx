import { useEffect, useRef, useState } from 'react';
import type { ComponentProps } from 'react';
import './owner-shares.css';

type Owner = { name: string; share: number };
type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: Owner[];
  onChange: (value: Owner[]) => void;
  threshold?: number;
  most?: number;
  disabled?: boolean;
};

const COLORS = ['#0077cc', '#12a594', '#e5a32e', '#8e4ec6', '#e5484d', '#5c7cfa', '#46a758', '#f76b15'];

/** Who owns how much, with a ring that fills up. Owners at or above the threshold are marked. */
export function OwnerShares({ value, onChange, threshold = 25, most = 8, disabled, ...rest }: Props) {
  const [now, setNow] = useState(value), sent = useRef(value);
  // a value from outside; Form.js gives the component's own value back as a copy
  useEffect(() => { if (JSON.stringify(value) !== JSON.stringify(sent.current)) { sent.current = value; setNow(value); } }, [value]);
  const [added, setAdded] = useState(-1);
  const send = (rows: Owner[]) => { setNow(rows); sent.current = rows.filter((o) => o.name.trim()); onChange(sent.current); };
  const set = (i: number, part: Partial<Owner>) => send(now.map((o, k) => (k === i ? { ...o, ...part } : o)));
  const total = Math.round(now.reduce((sum, o) => sum + o.share, 0) * 100) / 100, before = (i: number) => now.slice(0, i).reduce((sum, o) => sum + o.share, 0);
  return (
    <div {...rest} role="group" className="owner-shares">
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle cx="60" cy="60" r="46" pathLength="100" />
        {total <= 100 && now.map((o, i) => o.share > 0 && <circle key={i} cx="60" cy="60" r="46" pathLength="100" style={{ stroke: COLORS[i % 8] }} strokeDasharray={`${Math.max(0.1, o.share - 1)} 100`} strokeDashoffset={-before(i)} transform="rotate(-90 60 60)" />)}
        <text x="60" y="64">{total} %</text><text x="60" y="80" className="small">named</text>
      </svg>
      <div className="rows">
        {now.map((o, i) => (
          <div key={i}>
            <i style={{ background: COLORS[i % 8] }} />
            <input type="text" aria-label={`Name of owner ${i + 1}`} placeholder="Name" autoFocus={i === added} disabled={disabled} value={o.name} onChange={(e) => set(i, { name: e.target.value })} />
            <input type="number" aria-label={`Percent of owner ${i + 1}`} min={0} max={100} step="any" placeholder="0" disabled={disabled} value={o.share || ''} onChange={(e) => set(i, { share: Number(e.target.value) })} />
            <span aria-hidden="true">%</span>
            <button type="button" className="drop" aria-label={`Remove owner ${i + 1}`} disabled={disabled} onClick={() => send(now.filter((_, k) => k !== i))}>×</button>
            {o.share >= threshold && <small>{threshold} % or more: has to be checked</small>}
          </div>
        ))}
        {now.length < most && <button type="button" className="add" disabled={disabled} onClick={() => { setAdded(now.length); send([...now, { name: '', share: 0 }]); }}>Add an owner</button>}
        {total > 100 ? <p role="alert" className="wrong">The shares add up to {total} %.</p> : now.length > 0 && <p role="status">{total} % named{total < 100 && `, ${Math.round((100 - total) * 100) / 100} % not named`}</p>}
      </div>
    </div>
  );
}
