import { useEffect, useRef, useState } from 'react';
import type { ComponentProps } from 'react';
import './container-number.css';

type Props = Omit<ComponentProps<'input'>, 'value' | 'onChange'> & {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
};

const tidy = (text: string) => text.toUpperCase().replace(/[^A-Z0-9]/g, '');
const group = (number: string) => number.replace(/^(.{4})(.{6})(.)$/, '$1 $2 $3');
/** ISO 6346: letters count from 10 up without 11, 22 and 33; each place counts twice as much as the one before */
const digit = (number: string) => [...number.slice(0, 10)].reduce((sum, c, i) => { const n = c.charCodeAt(0) - 65; return sum + (n < 0 ? Number(c) : 10 + n + Math.ceil(n / 10)) * 2 ** i; }, 0) % 11 % 10;
const wrong = (number: string) => (!number ? '' : !/^[A-Z]{4}\d{7}$/.test(number) ? 'A container number has 4 letters and 7 digits.' : digit(number) === Number(number[10]) ? '' : 'This number has a typing error.');

/** The number on a shipping container. The value stays empty until it is right. */
export function ContainerNumber({ value, onChange, disabled, ...rest }: Props) {
  const [text, setText] = useState(group(value)), [left, setLeft] = useState(false), sent = useRef(value);
  // a value from outside
  useEffect(() => { if (value !== sent.current) { sent.current = value; setText(group(value)); } }, [value]);
  const clean = tidy(text), error = wrong(clean);
  const set = (typed: string) => { const next = tidy(typed); setText(typed); sent.current = wrong(next) ? '' : next; onChange(sent.current); };
  return (
    <div className="container-number">
      <div>
        <input {...rest} type="text" placeholder="CSQU 305438 3" autoCapitalize="characters" spellCheck={false} disabled={disabled} value={text} aria-invalid={left && error ? true : rest['aria-invalid']} onFocus={() => setLeft(false)} onChange={(e) => set(e.target.value)} onBlur={() => { setLeft(true); setText(group(clean)); }} />
        {clean && !error && <span aria-hidden="true">✓</span>}
      </div>
      {left && error && <p role="alert">{error}</p>}
    </div>
  );
}
