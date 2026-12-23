import { useState } from 'react';
import type { ComponentProps } from 'react';
import './percent-input.css';

type Props = Omit<ComponentProps<'input'>, 'value' | 'onChange'> & {
  value: number | null;
  onChange: (value: number | null) => void;
  least?: number;
  most?: number;
  asFraction?: boolean;
  disabled?: boolean;
};

const round = (n: number) => Math.round(n * 1e6) / 1e6;

/** 6.5 or 6,5 percent. With `asFraction` the value is 0.065. */
export function PercentInput({ value, onChange, least = 0, most = 100, asFraction = false, disabled, ...rest }: Props) {
  const [text, setText] = useState<string | null>(null), shown = value === null ? '' : String(round(asFraction ? value * 100 : value));
  const read = (typed: string) => { const n = Number(typed.trim().replace(',', '.')); return typed.trim() && !Number.isNaN(n) ? n : null; };
  const n = text === null ? null : read(text), out = n !== null && (n < least || n > most);
  const set = (typed: string) => { const next = read(typed); setText(typed); onChange(next === null || next < least || next > most ? null : round(asFraction ? next / 100 : next)); };
  return (
    <div className="percent-input">
      <div><input {...rest} type="text" inputMode="decimal" placeholder="0" disabled={disabled} value={text ?? shown} onChange={(e) => set(e.target.value)} onBlur={() => { if (!out) setText(null); }} /><span aria-hidden="true">%</span></div>
      {out && <p role="alert" className="wrong">Enter a percent between {least} and {most}.</p>}
    </div>
  );
}
