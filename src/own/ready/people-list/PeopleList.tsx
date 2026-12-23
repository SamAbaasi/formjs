import { useEffect, useRef, useState } from 'react';
import type { ComponentProps } from 'react';
import './people-list.css';

type Option = { value: string; label: string };
type Person = { name: string; born: string; relation: string };
type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: Person[];
  onChange: (value: Person[]) => void;
  options: Option[];
  most?: number;
  withBirthDate?: boolean;
  disabled?: boolean;
};

/** Several people, one row for each. A row without a name is not in the value. */
export function PeopleList({ value, onChange, options, most = 8, withBirthDate = true, disabled, ...rest }: Props) {
  const [now, setNow] = useState(value), sent = useRef(value);
  // a value from outside; Form.js gives the component's own value back as a copy
  useEffect(() => { if (JSON.stringify(value) !== JSON.stringify(sent.current)) { sent.current = value; setNow(value); } }, [value]);
  const [added, setAdded] = useState(-1);
  const send = (rows: Person[]) => { setNow(rows); sent.current = rows.filter((p) => p.name.trim()); onChange(sent.current); };
  const set = (i: number, part: Partial<Person>) => send(now.map((p, k) => (k === i ? { ...p, ...part } : p)));
  return (
    <div {...rest} role="group" className="people-list">
      {now.map((p, i) => (
        <div key={i}>
          <input type="text" aria-label={`Name of person ${i + 1}`} placeholder="Name" autoFocus={i === added} disabled={disabled} value={p.name} onChange={(e) => set(i, { name: e.target.value })} />
          {withBirthDate && <input type="date" aria-label={`Date of birth of person ${i + 1}`} disabled={disabled} value={p.born} onChange={(e) => set(i, { born: e.target.value })} />}
          <select aria-label={`Who is person ${i + 1}`} disabled={disabled} value={p.relation} onChange={(e) => set(i, { relation: e.target.value })}>
            <option value="">Who is it?</option>
            {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <button type="button" className="drop" aria-label={`Remove person ${i + 1}`} disabled={disabled} onClick={() => send(now.filter((_, k) => k !== i))}>×</button>
        </div>
      ))}
      {now.length < most && <button type="button" className="add" disabled={disabled} onClick={() => { setAdded(now.length); send([...now, { name: '', born: '', relation: '' }]); }}>Add a person</button>}
    </div>
  );
}
