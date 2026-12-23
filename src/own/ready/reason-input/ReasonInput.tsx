import { useEffect, useRef, useState } from 'react';
import type { ComponentProps } from 'react';
import './reason-input.css';

type Option = { value: string; label: string };
type Reason = { reason: string; text: string };
type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: Reason | null;
  onChange: (value: Reason | null) => void;
  options: Option[];
  other?: string;
  most?: number;
  disabled?: boolean;
};

/** One reason from the list. The option named in `other` asks for the reader's own words. */
export function ReasonInput({ value, onChange, options, other = 'other', most = 200, disabled, ...rest }: Props) {
  const [now, setNow] = useState(value), sent = useRef(value);
  // a value from outside; Form.js gives the component's own value back as a copy
  useEffect(() => { if (JSON.stringify(value) !== JSON.stringify(sent.current)) { sent.current = value; setNow(value); } }, [value]);
  const id = rest.id ?? 'reason';
  const set = (next: Reason) => { setNow(next); sent.current = next.reason === other && !next.text.trim() ? null : next; onChange(sent.current); };
  return (
    <div {...rest} role="group" className="reason-input">
      {options.map((o) => <label key={o.value}><input type="radio" name={`${id}-reason`} disabled={disabled} checked={now?.reason === o.value} onChange={() => set({ reason: o.value, text: o.value === other ? now?.text ?? '' : '' })} />{o.label}</label>)}
      {now?.reason === other && <input type="text" aria-label="The other reason" placeholder="Which reason?" maxLength={most} disabled={disabled} value={now.text} onChange={(e) => set({ ...now, text: e.target.value })} />}
    </div>
  );
}
