import { useRef } from 'react';
import type { ComponentProps } from 'react';
import './quick-text.css';

type Option = { value: string; label: string };
type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: string;
  onChange: (value: string) => void;
  options: Option[];
  most?: number;
  disabled?: boolean;
};

/** A text with buttons for the sentences that are written every day. They go in where the cursor is. */
export function QuickText({ value, onChange, options, most = 1000, disabled, ...rest }: Props) {
  const box = useRef<HTMLTextAreaElement>(null);
  const put = (text: string) => {
    const b = box.current!, before = value.slice(0, b.selectionStart), after = value.slice(b.selectionEnd);
    const start = before + (before && !/\s$/.test(before) ? ' ' : '') + text;
    onChange((start + (after && !/^\s/.test(after) ? ' ' : '') + after).slice(0, most));
    b.focus();
    // after the new text is in, unless somebody typed on already
    requestAnimationFrame(() => { if (b.value.length === Math.min(most, start.length + after.length + (after && !/^\s/.test(after) ? 1 : 0))) b.setSelectionRange(start.length, start.length); });
  };
  return (
    <div {...rest} role="group" className="quick-text">
      <div>{options.map((o) => <button key={o.value} type="button" disabled={disabled} onClick={() => put(o.label)}>{o.label.length > 34 ? o.label.slice(0, 32) + '…' : o.label}</button>)}</div>
      <textarea ref={box} rows={4} aria-label="Text" maxLength={most} disabled={disabled} value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}
