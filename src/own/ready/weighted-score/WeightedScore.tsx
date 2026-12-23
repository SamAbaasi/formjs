import { useEffect, useRef, useState } from 'react';
import type { ComponentProps } from 'react';
import './weighted-score.css';

type Option = { value: string; label: string };
type Score = { scores: Record<string, number>; total: number };
type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: Score | null;
  onChange: (value: Score | null) => void;
  options: Option[];
  most?: number;
  disabled?: boolean;
};

/** Points for each line, counted with its weight. In "Price - 40" the weight is 40. */
export function WeightedScore({ value, onChange, options, most = 5, disabled, ...rest }: Props) {
  const [now, setNow] = useState(value), sent = useRef(value);
  // a value from outside; Form.js gives the component's own value back as a copy
  useEffect(() => { if (JSON.stringify(value) !== JSON.stringify(sent.current)) { sent.current = value; setNow(value); } }, [value]);
  const rows = options.map((o) => { const [name, weight] = o.label.split(' - '); return { id: o.value, name, weight: Number(weight) || 1 }; });
  const total = (scores: Record<string, number>) => { const given = rows.filter((r) => scores[r.id]); return Math.round((given.reduce((sum, r) => sum + scores[r.id] * r.weight, 0) / (given.reduce((sum, r) => sum + r.weight, 0) || 1)) * 10) / 10; };
  const scores = now?.scores ?? {}, left = rows.filter((r) => !scores[r.id]).length;
  const set = (id: string, n: number) => {
    const next = { ...scores, [id]: n };
    setNow({ scores: next, total: total(next) });
    sent.current = rows.every((r) => next[r.id]) ? { scores: next, total: total(next) } : null;
    onChange(sent.current);
  };
  return (
    <div {...rest} role="group" className="weighted-score">
      {rows.map((r) => (
        <div key={r.id} role="group" aria-label={r.name}>
          <span>{r.name} <small>{r.weight}</small></span>
          {Array.from({ length: most }, (_, i) => i + 1).map((n) => <button key={n} type="button" aria-label={`${r.name}: ${n} of ${most}`} aria-pressed={scores[r.id] === n} disabled={disabled} onClick={() => set(r.id, n)}>{n}</button>)}
        </div>
      ))}
      <p role="status">{left ? `${left} still to score` : <>Together <b>{total(scores)}</b> of {most}</>}</p>
    </div>
  );
}
