import { useEffect, useRef, useState } from 'react';
import type { ComponentProps } from 'react';
import './decision-buttons.css';

type Option = { value: string; label: string };
type Decision = { decision: string; reason: string };
type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: Decision | null;
  onChange: (value: Decision | null) => void;
  options: Option[];
  reasonFor?: string;
  shortest?: number;
  disabled?: boolean;
};

/** One press decides. Where a reason is needed, the value stays empty until it is written. */
export function DecisionButtons({ value, onChange, options, reasonFor = 'reject, back', shortest = 10, disabled, ...rest }: Props) {
  const [now, setNow] = useState(value), sent = useRef(value);
  // a value from outside; Form.js gives the component's own value back as a copy
  useEffect(() => { if (JSON.stringify(value) !== JSON.stringify(sent.current)) { sent.current = value; setNow(value); } }, [value]);
  const needs = (decision: string) => reasonFor.toLowerCase().split(',').some((r) => r.trim() === decision), short = (d: Decision) => needs(d.decision) && d.reason.trim().length < shortest;
  const set = (next: Decision) => { setNow(next); sent.current = short(next) ? null : next; onChange(sent.current); };
  return (
    <div {...rest} role="group" className="decision-buttons">
      <div>
        {options.map((o) => <button key={o.value} type="button" aria-pressed={now?.decision === o.value} disabled={disabled} onClick={() => set({ decision: o.value, reason: needs(o.value) ? now?.reason ?? '' : '' })}>{o.label}</button>)}
      </div>
      {now && needs(now.decision) && <label>Reason<textarea rows={2} disabled={disabled} value={now.reason} onChange={(e) => set({ ...now, reason: e.target.value })} /></label>}
      {now && short(now) && <p role="status">Give a reason of at least {shortest} characters.</p>}
    </div>
  );
}
