import { useEffect, useRef, useState } from 'react';
import type { ComponentProps } from 'react';
import './iccid-input.css';

type Props = Omit<ComponentProps<'input'>, 'value' | 'onChange'> & {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
};

const tidy = (text: string) => text.replace(/\D/g, '');
const group = (sim: string) => sim.replace(/(\d{4})(?=\d)/g, '$1 ');
/** the Luhn formula: every second digit from the right counts twice */
const luhn = (digits: string) => [...digits].reverse().reduce((sum, d, i) => { const n = Number(d) * (i % 2 ? 2 : 1); return sum + (n > 9 ? n - 9 : n); }, 0) % 10 === 0;
const wrong = (sim: string) => {
  if (!sim) return '';
  if (!sim.startsWith('89')) return 'The number of a SIM card starts with 89.';
  if (sim.length < 19 || sim.length > 20) return `The number has 19 or 20 digits, not ${sim.length}.`;
  return luhn(sim) ? '' : 'This number has a typing error.';
};

/** The number printed on a SIM card (ICCID). The value stays empty until it is right. */
export function IccidInput({ value, onChange, disabled, ...rest }: Props) {
  const [text, setText] = useState(group(value)), [left, setLeft] = useState(false), sent = useRef(value);
  // a value from outside
  useEffect(() => { if (value !== sent.current) { sent.current = value; setText(group(value)); } }, [value]);
  const clean = tidy(text), error = wrong(clean);
  const set = (typed: string) => { const next = tidy(typed); setText(typed); sent.current = wrong(next) ? '' : next; onChange(sent.current); };
  return (
    <div className="iccid-input">
      <div>
        <input {...rest} type="text" placeholder="8999 0000 0000 0000 013" inputMode="numeric" spellCheck={false} disabled={disabled} value={text} aria-invalid={left && error ? true : rest['aria-invalid']} onFocus={() => setLeft(false)} onChange={(e) => set(e.target.value)} onBlur={() => { setLeft(true); setText(group(clean)); }} />
        {clean && !error && <span aria-hidden="true">✓</span>}
      </div>
      {left && error && <p role="alert">{error}</p>}
    </div>
  );
}
