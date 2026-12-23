import { useEffect, useRef, useState } from 'react';
import type { ComponentProps } from 'react';
import './vat-number.css';

type Props = Omit<ComponentProps<'input'>, 'value' | 'onChange'> & {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
};

/** the shape in each country, after the two letters */
const SHAPES: Record<string, RegExp> = {
  AT: /^U\d{8}$/, BE: /^[01]\d{9}$/, BG: /^\d{9,10}$/, CY: /^\d{8}[A-Z]$/, CZ: /^\d{8,10}$/, DE: /^\d{9}$/, DK: /^\d{8}$/, EE: /^\d{9}$/, EL: /^\d{9}$/,
  ES: /^[A-Z0-9]\d{7}[A-Z0-9]$/, FI: /^\d{8}$/, FR: /^[A-Z0-9]{2}\d{9}$/, GB: /^(\d{9}|\d{12})$/, HR: /^\d{11}$/, HU: /^\d{8}$/, IE: /^\d[A-Z0-9]\d{5}[A-Z]{1,2}$/,
  IT: /^\d{11}$/, LT: /^(\d{9}|\d{12})$/, LU: /^\d{8}$/, LV: /^\d{11}$/, MT: /^\d{8}$/, NL: /^\d{9}B\d\d$/, PL: /^\d{10}$/, PT: /^\d{9}$/, RO: /^\d{2,10}$/,
  SE: /^\d{12}$/, SI: /^\d{8}$/, SK: /^\d{10}$/, XI: /^(\d{9}|\d{12})$/
};
const tidy = (text: string) => text.toUpperCase().replace(/[^A-Z0-9]/g, '');
const group = (number: string) => number.replace(/^([A-Z]{2})(?=.)/, '$1 ');
const wrong = (number: string) => {
  if (!number) return '';
  const country = number.slice(0, 2), shape = SHAPES[country];
  if (!shape) return 'Start with the two letters of the country, such as DE or FR.';
  return shape.test(number.slice(2)) ? '' : `This is not the shape of a number from ${country}.`;
};

/** A VAT number of a country in the EU, or of the UK. It checks the shape; no register is asked. */
export function VatNumber({ value, onChange, disabled, ...rest }: Props) {
  const [text, setText] = useState(group(value)), [left, setLeft] = useState(false), sent = useRef(value);
  // a value from outside
  useEffect(() => { if (value !== sent.current) { sent.current = value; setText(group(value)); } }, [value]);
  const clean = tidy(text), error = wrong(clean);
  const set = (typed: string) => { const next = tidy(typed); setText(typed); sent.current = wrong(next) ? '' : next; onChange(sent.current); };
  return (
    <div className="vat-number">
      <div>
        <input {...rest} type="text" placeholder="DE123456789" autoCapitalize="characters" spellCheck={false} disabled={disabled} value={text} aria-invalid={left && error ? true : rest['aria-invalid']} onFocus={() => setLeft(false)} onChange={(e) => set(e.target.value)} onBlur={() => { setLeft(true); setText(group(clean)); }} />
        {clean && !error && <span aria-hidden="true">✓</span>}
      </div>
      {left && error && <p role="alert">{error}</p>}
    </div>
  );
}
