import { useEffect, useRef, useState } from 'react';
import type { ComponentProps } from 'react';
import './key-values.css';

type Pairs = Record<string, string>;
type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: Pairs | null;
  onChange: (value: Pairs | null) => void;
  most?: number;
  disabled?: boolean;
};

const EMPTY = [['', '']];

/** Rows of a name and a value, for whatever a form cannot know before. */
export function KeyValues({ value, onChange, most = 20, disabled, ...rest }: Props) {
  const [rows, setRows] = useState(value ? Object.entries(value) : EMPTY), sent = useRef(value);
  // a value from outside; Form.js gives the component's own value back as a copy
  useEffect(() => { if (JSON.stringify(value) !== JSON.stringify(sent.current)) { sent.current = value; setRows(value ? Object.entries(value) : EMPTY); } }, [value]);
  const twice = rows.find(([name], i) => name.trim() && rows.findIndex(([other]) => other.trim() === name.trim()) !== i)?.[0];
  const send = (next: string[][]) => {
    const named = next.filter(([name]) => name.trim());
    setRows(next);
    sent.current = named.length ? Object.fromEntries(named.map(([name, v]) => [name.trim(), v])) : null;
    onChange(sent.current);
  };
  const set = (i: number, part: 0 | 1, text: string) => send(rows.map((r, k) => (k === i ? (part ? [r[0], text] : [text, r[1]]) : r)));
  return (
    <div {...rest} role="group" className="key-values">
      {rows.map(([name, v], i) => (
        <div key={i}>
          <input type="text" aria-label={`Name ${i + 1}`} placeholder="Name" disabled={disabled} value={name} onChange={(e) => set(i, 0, e.target.value)} />
          <input type="text" aria-label={`Value ${i + 1}`} placeholder="Value" disabled={disabled} value={v} onChange={(e) => set(i, 1, e.target.value)} />
          <button type="button" className="drop" aria-label={`Remove row ${i + 1}`} disabled={disabled || rows.length === 1} onClick={() => send(rows.filter((_, k) => k !== i))}>×</button>
        </div>
      ))}
      {twice && <p role="alert" className="wrong">“{twice}” is there twice; the last one counts.</p>}
      {rows.length < most && <button type="button" className="add" disabled={disabled} onClick={() => send([...rows, ['', '']])}>Add a row</button>}
    </div>
  );
}
