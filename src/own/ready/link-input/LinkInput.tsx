import { useEffect, useRef, useState } from 'react';
import type { ComponentProps } from 'react';
import './link-input.css';

type Props = Omit<ComponentProps<'input'>, 'value' | 'onChange'> & {
  value: string;
  onChange: (value: string) => void;
  onlyHttps?: boolean;
  disabled?: boolean;
};

const tidy = (text: string) => { const t = text.trim(); return !t || /^[a-z]+:/i.test(t) ? t : 'https://' + t; };
const group = (link: string) => link;
const wrong = (link: string, onlyHttps: boolean) => {
  if (!link) return '';
  if (!/^https?:\/\/[^\s/]+\.[^\s/.]{2,}(\/\S*)?$/i.test(link) || !URL.canParse(link)) return 'This is not a web address.';
  return onlyHttps && !/^https:/i.test(link) ? 'The address has to start with https.' : '';
};

/** A web address. "https://" is added when it is missing. */
export function LinkInput({ value, onChange, onlyHttps = true, disabled, ...rest }: Props) {
  const [text, setText] = useState(group(value)), [left, setLeft] = useState(false), sent = useRef(value);
  // a value from outside
  useEffect(() => { if (value !== sent.current) { sent.current = value; setText(group(value)); } }, [value]);
  const clean = tidy(text), error = wrong(clean, onlyHttps);
  const set = (typed: string) => { const next = tidy(typed); setText(typed); sent.current = wrong(next, onlyHttps) ? '' : next; onChange(sent.current); };
  return (
    <div className="link-input">
      <div>
        <input {...rest} type="text" placeholder="https://" inputMode="url" autoCapitalize="none" spellCheck={false} disabled={disabled} value={text} aria-invalid={left && error ? true : rest['aria-invalid']} onFocus={() => setLeft(false)} onChange={(e) => set(e.target.value)} onBlur={() => { setLeft(true); setText(group(clean)); }} />
        {clean && !error && <span aria-hidden="true">✓</span>}
      </div>
      {left && error && <p role="alert">{error}</p>}
    </div>
  );
}
