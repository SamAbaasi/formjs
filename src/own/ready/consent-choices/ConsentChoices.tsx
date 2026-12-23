import { useEffect, useRef, useState } from 'react';
import type { ComponentProps } from 'react';
import './consent-choices.css';

type Option = { value: string; label: string };
type Consents = { answers: Record<string, boolean>; at: string };
type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: Consents | null;
  onChange: (value: Consents | null) => void;
  options: Option[];
  needed?: string;
  disabled?: boolean;
};

/** Yes or no for each line, and when. The value stays empty until every line has its answer and the needed ones a yes. */
export function ConsentChoices({ value, onChange, options, needed = 'terms', disabled, ...rest }: Props) {
  const [now, setNow] = useState(value), sent = useRef(value);
  // a value from outside; Form.js gives the component's own value back as a copy
  useEffect(() => { if (JSON.stringify(value) !== JSON.stringify(sent.current)) { sent.current = value; setNow(value); } }, [value]);
  const answers = now?.answers ?? {}, must = (id: string) => needed.toLowerCase().split(',').some((n) => n.trim() === id);
  const set = (id: string, yes: boolean) => {
    const next = { answers: { ...answers, [id]: yes }, at: new Date().toISOString() };
    setNow(next);
    sent.current = options.every((o) => (must(o.value) ? next.answers[o.value] : o.value in next.answers)) ? next : null;
    onChange(sent.current);
  };
  return (
    <div {...rest} role="group" className="consent-choices">
      {options.map((o) => (
        <div key={o.value} role="group" aria-label={o.label}>
          <span>{o.label}{must(o.value) && <small>needed to go on</small>}</span>
          {[true, false].map((yes) => <button key={String(yes)} type="button" aria-label={`${yes ? 'Yes' : 'No'}: ${o.label}`} aria-pressed={answers[o.value] === yes} disabled={disabled} onClick={() => set(o.value, yes)}>{yes ? 'Yes' : 'No'}</button>)}
          {must(o.value) && answers[o.value] === false && <p role="alert" className="wrong">Without this we cannot go on.</p>}
        </div>
      ))}
    </div>
  );
}
