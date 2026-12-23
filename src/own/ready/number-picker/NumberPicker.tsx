import { useState } from 'react';
import type { ComponentProps } from 'react';
import './number-picker.css';

type Option = { value: string; label: string };
/** the part that repeats, such as 777 or 1212, which people like and remember */
const catchy = (n: string) => n.match(/(\d)\1{2,}|(\d\d)\2+/)?.[0] ?? '';
const show = (n: string, part: string) => {
  const digits = n.replace(/\D/g, ''), at = part ? digits.indexOf(part) : -1;
  let seen = -1;
  return [...n].map((c, i) => { if (/\d/.test(c)) seen++; return at >= 0 && /\d/.test(c) && seen >= at && seen < at + part.length ? <mark key={i}>{c}</mark> : c; });
};
type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: string;
  onChange: (value: string) => void;
  options: Option[];
  most?: number;
  disabled?: boolean;
};

/** Choose a phone number from the free ones, and look for digits you like. */
export function NumberPicker({ value, onChange, options, most = 6, disabled, ...rest }: Props) {
  const [look, setLook] = useState(''), [page, setPage] = useState(0);
  const found = options.filter((o) => o.label.replace(/\D/g, '').includes(look)), from = page * most < found.length ? page * most : 0;
  return (
    <div {...rest} role="group" className="number-picker">
      <div className="look">
        <input type="search" inputMode="numeric" aria-label="Digits you like" placeholder="Digits you like, such as 77" disabled={disabled} value={look} onChange={(e) => { setLook(e.target.value.replace(/\D/g, '')); setPage(0); }} />
        {found.length > most && <button type="button" disabled={disabled} onClick={() => setPage(from + most < found.length ? from / most + 1 : 0)}>Others</button>}
      </div>
      <div className="free" role="group" aria-label="Free numbers">
        {found.slice(from, from + most).map((o) => <button key={o.value} type="button" aria-pressed={o.value === value} disabled={disabled} onClick={() => onChange(o.value === value ? '' : o.value)}><span>{show(o.label, look || catchy(o.label.replace(/\D/g, '')))}</span>{catchy(o.label.replace(/\D/g, '')) && <small>easy to remember</small>}</button>)}
      </div>
      <p role="status">{found.length ? value ? <>Yours: <b>{options.find((o) => o.value === value)?.label ?? value}</b></> : `${found.length} free` : 'No free number has these digits.'}</p>
    </div>
  );
}
