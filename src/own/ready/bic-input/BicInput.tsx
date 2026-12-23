import { useEffect, useRef, useState } from 'react';
import type { ComponentProps } from 'react';
import './bic-input.css';

type Props = Omit<ComponentProps<'input'>, 'value' | 'onChange'> & {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
};

const tidy = (text: string) => text.toUpperCase().replace(/[^A-Z0-9]/g, '');
const group = (bic: string) => bic;
const wrong = (bic: string) => (!bic || /^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(bic) ? '' : 'A BIC has 8 or 11 characters and starts with 6 letters.');

/** The code of a bank. The value stays empty until its shape is right. */
export function BicInput({ value, onChange, disabled, ...rest }: Props) {
  const [text, setText] = useState(group(value)), [left, setLeft] = useState(false), sent = useRef(value);
  // a value from outside
  useEffect(() => { if (value !== sent.current) { sent.current = value; setText(group(value)); } }, [value]);
  const clean = tidy(text), error = wrong(clean);
  const set = (typed: string) => { const next = tidy(typed); setText(typed); sent.current = wrong(next) ? '' : next; onChange(sent.current); };
  return (
    <div className="bic-input">
      <div>
        <input {...rest} type="text" placeholder="ABCDDEFF" autoCapitalize="characters" spellCheck={false} disabled={disabled} value={text} aria-invalid={left && error ? true : rest['aria-invalid']} onFocus={() => setLeft(false)} onChange={(e) => set(e.target.value)} onBlur={() => { setLeft(true); setText(group(clean)); }} />
        {clean && !error && <span aria-hidden="true">✓</span>}
      </div>
      {left && error && <p role="alert">{error}</p>}
    </div>
  );
}
