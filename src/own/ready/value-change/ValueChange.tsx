import { useEffect, useRef, useState } from 'react';
import type { ComponentProps } from 'react';
import './value-change.css';

type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: number | null;
  onChange: (value: number | null) => void;
  current?: number;
  unit?: string;
  mostUp?: number;
  mostDown?: number;
  disabled?: boolean;
};

const nice = (n: number) => n.toLocaleString(undefined, { maximumFractionDigits: 2 });

/** The value now, the new one, and the difference. `mostUp` and `mostDown` are limits in percent; 0 means no limit. */
export function ValueChange({ value, onChange, current = 5000, unit = 'EUR', mostUp = 0, mostDown = 0, disabled, ...rest }: Props) {
  const [now, setNow] = useState(value), sent = useRef(value);
  // a value from outside; Form.js gives the component's own value back as a copy
  useEffect(() => { if (JSON.stringify(value) !== JSON.stringify(sent.current)) { sent.current = value; setNow(value); } }, [value]);
  const step = now === null ? 0 : now - current, percent = current ? Math.round((step / current) * 1000) / 10 : 0;
  const over = (n: number) => { const p = current ? ((n - current) / current) * 100 : 0; return mostUp > 0 && p > mostUp ? `The new value may be at most ${mostUp} % higher.` : mostDown > 0 && -p > mostDown ? `The new value may be at most ${mostDown} % lower.` : ''; };
  const set = (next: number | null) => { setNow(next); sent.current = next === null || over(next) ? null : next; onChange(sent.current); };
  return (
    <div {...rest} role="group" className="value-change">
      <div>
        <span><small>Now</small>{nice(current)} {unit}</span>
        <i aria-hidden="true">→</i>
        <label>New<input type="number" step="any" disabled={disabled} value={now ?? ''} onChange={(e) => set(e.target.value === '' ? null : Number(e.target.value))} /></label>
      </div>
      {now !== null && (over(now) ? <p role="alert" className="wrong">{over(now)}</p> : <p role="status">{step > 0 ? '+' : ''}{nice(step)} {unit} ({percent > 0 ? '+' : ''}{percent} %)</p>)}
    </div>
  );
}
