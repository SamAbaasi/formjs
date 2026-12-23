import { useEffect, useRef, useState } from 'react';
import type { ComponentProps } from 'react';
import './imei-input.css';

type Props = Omit<ComponentProps<'input'>, 'value' | 'onChange'> & {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
};

const tidy = (text: string) => text.replace(/\D/g, '');
const group = (imei: string) => imei.replace(/^(\d{2})(\d{6})(\d{6})(\d)$/, '$1 $2 $3 $4');
/** the Luhn formula: every second digit from the right counts twice */
const luhn = (digits: string) => [...digits].reverse().reduce((sum, d, i) => { const n = Number(d) * (i % 2 ? 2 : 1); return sum + (n > 9 ? n - 9 : n); }, 0) % 10 === 0;
const wrong = (imei: string) => (!imei ? '' : imei.length !== 15 ? `A device number has 15 digits, not ${imei.length}.` : luhn(imei) ? '' : 'This number has a typing error.');

/** The number of a phone or tablet (IMEI). The value stays empty until it is right. */
export function ImeiInput({ value, onChange, disabled, ...rest }: Props) {
  const [text, setText] = useState(group(value)), [left, setLeft] = useState(false), sent = useRef(value);
  // a value from outside
  useEffect(() => { if (value !== sent.current) { sent.current = value; setText(group(value)); } }, [value]);
  const clean = tidy(text), error = wrong(clean);
  const set = (typed: string) => { const next = tidy(typed); setText(typed); sent.current = wrong(next) ? '' : next; onChange(sent.current); };
  return (
    <div className="imei-input">
      <div>
        <input {...rest} type="text" placeholder="49 015420 323751 8" inputMode="numeric" spellCheck={false} disabled={disabled} value={text} aria-invalid={left && error ? true : rest['aria-invalid']} onFocus={() => setLeft(false)} onChange={(e) => set(e.target.value)} onBlur={() => { setLeft(true); setText(group(clean)); }} />
        {clean && !error && <span aria-hidden="true">✓</span>}
      </div>
      {left && error && <p role="alert">{error}</p>}
    </div>
  );
}
