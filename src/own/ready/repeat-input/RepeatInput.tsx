import { useEffect, useRef, useState } from 'react';
import type { ComponentProps } from 'react';
import './repeat-input.css';

type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: string;
  onChange: (value: string) => void;
  kind?: 'text' | 'email' | 'tel';
  again?: string;
  disabled?: boolean;
};

/** Asks twice and compares. The value stays empty until both are the same. */
export function RepeatInput({ value, onChange, kind = 'email', again = 'Type it again', disabled, ...rest }: Props) {
  const [pair, setPair] = useState([value, value]), [left, setLeft] = useState(false), sent = useRef(value);
  // a value from outside
  useEffect(() => { if (value !== sent.current) { sent.current = value; setPair([value, value]); } }, [value]);
  const same = pair[0].trim() === pair[1].trim();
  const set = (i: number, text: string) => {
    const next = pair.map((t, k) => (k === i ? text : t));
    setPair(next);
    sent.current = next[0].trim() === next[1].trim() ? next[0].trim() : '';
    onChange(sent.current);
  };
  return (
    <div {...rest} role="group" className="repeat-input">
      <input type={kind} aria-label="First time" disabled={disabled} value={pair[0]} onChange={(e) => set(0, e.target.value)} />
      <label>{again}<input type={kind} autoComplete="off" disabled={disabled} value={pair[1]} onFocus={() => setLeft(false)} onBlur={() => setLeft(true)} onChange={(e) => set(1, e.target.value)} /></label>
      {pair[1] && same && <p>✓ Both are the same.</p>}
      {left && pair[1] && !same && <p role="alert" className="wrong">The two are not the same.</p>}
    </div>
  );
}
