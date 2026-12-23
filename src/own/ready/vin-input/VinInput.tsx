import { useEffect, useRef, useState } from 'react';
import type { ComponentProps } from 'react';
import './vin-input.css';

type Props = Omit<ComponentProps<'input'>, 'value' | 'onChange'> & {
  value: string;
  onChange: (value: string) => void;
  checkDigit?: boolean;
  disabled?: boolean;
};

const tidy = (text: string) => text.toUpperCase().replace(/[^A-Z0-9]/g, '');
const group = (vin: string) => vin;
/** The ninth character checks the others. Only vehicles for North America have to follow this. */
const checks = (vin: string) => {
  const worth = (c: string) => (/\d/.test(c) ? Number(c) : '12345678.12345.7.923456789'[c.charCodeAt(0) - 65]), weights = [8, 7, 6, 5, 4, 3, 2, 10, 0, 9, 8, 7, 6, 5, 4, 3, 2];
  const rest = [...vin].reduce((sum, c, i) => sum + Number(worth(c)) * weights[i], 0) % 11;
  return vin[8] === (rest === 10 ? 'X' : String(rest));
};
const wrong = (vin: string, checkDigit: boolean) => {
  if (!vin) return '';
  if (/[IOQ]/.test(vin)) return 'The letters I, O and Q are not used. Is it a 1 or a 0?';
  if (vin.length !== 17) return `A vehicle number has 17 characters, not ${vin.length}.`;
  return !checkDigit || checks(vin) ? '' : 'This number has a typing error.';
};

/** The 17 characters of a vehicle (VIN). The value stays empty until they are right. */
export function VinInput({ value, onChange, checkDigit = false, disabled, ...rest }: Props) {
  const [text, setText] = useState(group(value)), [left, setLeft] = useState(false), sent = useRef(value);
  // a value from outside
  useEffect(() => { if (value !== sent.current) { sent.current = value; setText(group(value)); } }, [value]);
  const clean = tidy(text), error = wrong(clean, checkDigit);
  const set = (typed: string) => { const next = tidy(typed); setText(typed); sent.current = wrong(next, checkDigit) ? '' : next; onChange(sent.current); };
  return (
    <div className="vin-input">
      <div>
        <input {...rest} type="text" placeholder="1M8GDM9AXKP042788" autoCapitalize="characters" spellCheck={false} disabled={disabled} value={text} aria-invalid={left && error ? true : rest['aria-invalid']} onFocus={() => setLeft(false)} onChange={(e) => set(e.target.value)} onBlur={() => { setLeft(true); setText(group(clean)); }} />
        {clean && !error && <span aria-hidden="true">✓</span>}
      </div>
      {left && error && <p role="alert">{error}</p>}
    </div>
  );
}
