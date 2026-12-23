import type { ComponentProps } from 'react';
import './stamp-time.css';

type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: string;
  onChange: (value: string) => void;
  action?: string;
  undo?: boolean;
  disabled?: boolean;
};

/** date and time here, with the distance to UTC: "2026-12-23T08:42:10+01:00" */
const stamp = () => {
  const now = new Date(), off = -now.getTimezoneOffset(), two = (n: number) => String(Math.floor(Math.abs(n))).padStart(2, '0');
  return new Date(now.getTime() + off * 60000).toISOString().slice(0, 19) + (off < 0 ? '-' : '+') + two(off / 60) + ':' + two(off % 60);
};

/** One press keeps the time. It is the time of this device; your server can hold its own against it. */
export function StampTime({ value, onChange, action = 'I have arrived', undo = true, disabled, ...rest }: Props) {
  return (
    <div {...rest} role="group" className="stamp-time">
      {value ? <p role="status"><b>{new Date(value).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}</b> {new Date(value).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}{undo && <button type="button" disabled={disabled} onClick={() => onChange('')}>Undo</button>}</p>
        : <button type="button" className="press" disabled={disabled} onClick={() => onChange(stamp())}>{action}</button>}
    </div>
  );
}
