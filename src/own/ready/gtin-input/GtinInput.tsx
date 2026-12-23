import { useEffect, useRef, useState } from 'react';
import type { ComponentProps } from 'react';
import './gtin-input.css';

type Props = Omit<ComponentProps<'input'>, 'value' | 'onChange'> & {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
};

const tidy = (text: string) => text.replace(/\D/g, '');
const group = (number: string) => number;
/** from the right, the digits count 1 and 3 in turn, and the sum ends with 0 */
const adds = (digits: string) => [...digits].reverse().reduce((sum, d, i) => sum + Number(d) * (i % 2 ? 3 : 1), 0) % 10 === 0;
const wrong = (number: string) => (!number ? '' : ![8, 12, 13, 14].includes(number.length) ? `The number under a barcode has 8, 12, 13 or 14 digits, not ${number.length}.` : adds(number) ? '' : 'This number has a typing error.');

/** The number under a barcode (GTIN, EAN). The value stays empty until it is right. */
export function GtinInput({ value, onChange, disabled, ...rest }: Props) {
  const [text, setText] = useState(group(value)), [left, setLeft] = useState(false), sent = useRef(value);
  // a value from outside
  useEffect(() => { if (value !== sent.current) { sent.current = value; setText(group(value)); } }, [value]);
  const clean = tidy(text), error = wrong(clean);
  const set = (typed: string) => { const next = tidy(typed); setText(typed); sent.current = wrong(next) ? '' : next; onChange(sent.current); };
  return (
    <div className="gtin-input">
      <div>
        <input {...rest} type="text" placeholder="9521234543213" inputMode="numeric" spellCheck={false} disabled={disabled} value={text} aria-invalid={left && error ? true : rest['aria-invalid']} onFocus={() => setLeft(false)} onChange={(e) => set(e.target.value)} onBlur={() => { setLeft(true); setText(group(clean)); }} />
        {clean && !error && <span aria-hidden="true">✓</span>}
      </div>
      {left && error && <p role="alert">{error}</p>}
    </div>
  );
}
