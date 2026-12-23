import { useEffect, useRef, useState } from 'react';
import type { ComponentProps } from 'react';
import './creditor-reference.css';

type Props = Omit<ComponentProps<'input'>, 'value' | 'onChange'> & {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
};

const tidy = (text: string) => text.toUpperCase().replace(/[^A-Z0-9]/g, '');
const group = (reference: string) => reference.replace(/(.{4})(?=.)/g, '$1 ');
/** ISO 11649: letters count as 10 to 35, and the rest of a division by 97 is 1 */
const rest97 = (text: string) => [...text].reduce((rest, c) => Number(`${rest}${parseInt(c, 36)}`) % 97, 0);
const wrong = (reference: string) => {
  if (!reference) return '';
  if (!/^RF\d\d[A-Z0-9]{1,21}$/.test(reference)) return 'A reference starts with RF and two digits, and has at most 25 characters.';
  return rest97(reference.slice(4) + reference.slice(0, 4)) === 1 ? '' : 'This reference has a typing error.';
};

/** A payment reference that checks itself. The value stays empty until it is right. */
export function CreditorReference({ value, onChange, disabled, ...rest }: Props) {
  const [text, setText] = useState(group(value)), [left, setLeft] = useState(false), sent = useRef(value);
  // a value from outside
  useEffect(() => { if (value !== sent.current) { sent.current = value; setText(group(value)); } }, [value]);
  const clean = tidy(text), error = wrong(clean);
  const set = (typed: string) => { const next = tidy(typed); setText(typed); sent.current = wrong(next) ? '' : next; onChange(sent.current); };
  return (
    <div className="creditor-reference">
      <div>
        <input {...rest} type="text" placeholder="RF18 5390 0754 7034" autoCapitalize="characters" spellCheck={false} disabled={disabled} value={text} aria-invalid={left && error ? true : rest['aria-invalid']} onFocus={() => setLeft(false)} onChange={(e) => set(e.target.value)} onBlur={() => { setLeft(true); setText(group(clean)); }} />
        {clean && !error && <span aria-hidden="true">✓</span>}
      </div>
      {left && error && <p role="alert">{error}</p>}
    </div>
  );
}
