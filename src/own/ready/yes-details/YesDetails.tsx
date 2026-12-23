import { useEffect, useRef, useState } from 'react';
import type { ComponentProps } from 'react';
import './yes-details.css';

type Answer = { answer: boolean; details: string };
type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: Answer | null;
  onChange: (value: Answer | null) => void;
  askOn?: 'yes' | 'no';
  ask?: string;
  disabled?: boolean;
};

/** Yes or no. For one of the two answers a text is needed, and the value stays empty until it is there. */
export function YesDetails({ value, onChange, askOn = 'yes', ask = 'Please give details', disabled, ...rest }: Props) {
  const [now, setNow] = useState(value), sent = useRef(value);
  // a value from outside; Form.js gives the component's own value back as a copy
  useEffect(() => { if (JSON.stringify(value) !== JSON.stringify(sent.current)) { sent.current = value; setNow(value); } }, [value]);
  const asks = (answer?: boolean) => answer === (askOn === 'yes');
  const set = (next: Answer) => { setNow(next); sent.current = asks(next.answer) && !next.details.trim() ? null : next; onChange(sent.current); };
  return (
    <div {...rest} role="group" className="yes-details">
      <div>
        {[true, false].map((answer) => <button key={String(answer)} type="button" aria-pressed={now?.answer === answer} disabled={disabled} onClick={() => set({ answer, details: asks(answer) ? now?.details ?? '' : '' })}>{answer ? 'Yes' : 'No'}</button>)}
      </div>
      {now && asks(now.answer) && <label>{ask}<textarea rows={2} disabled={disabled} value={now.details} onChange={(e) => set({ ...now, details: e.target.value })} /></label>}
    </div>
  );
}
