import type { ComponentProps } from 'react';
import './masked-input.css';

type Props = Omit<ComponentProps<'input'>, 'value' | 'onChange'> & {
  value: string;
  onChange: (value: string) => void;
  mask?: string;
  disabled?: boolean;
};

const FITS: Record<string, RegExp> = { 9: /\d/, A: /[a-z]/i, '*': /[a-z0-9]/i };
/** puts what was typed into the mask, as far as it goes */
const fill = (text: string, mask: string) => {
  const typed = [...text.replace(/[^a-z0-9]/gi, '')];
  let out = '';
  for (const m of mask) {
    if (!FITS[m]) { if (typed.length) out += m; continue; }
    while (typed.length && !FITS[m].test(typed[0])) typed.shift();
    if (!typed.length) break;
    out += typed.shift()!.toUpperCase();
  }
  return out;
};

/** For numbers with a fixed shape. In the mask 9 is a digit, A a letter, * both; the rest is written by itself. */
export function MaskedInput({ value, onChange, mask = 'AA-9999-99', disabled, ...rest }: Props) {
  return <input {...rest} type="text" className="masked-input" placeholder={mask.replace(/[9A*]/g, '_')} spellCheck={false} disabled={disabled} value={value} onChange={(e) => onChange(fill(e.target.value, mask))} />;
}
