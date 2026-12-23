import { useState } from 'react';
import type { ComponentProps } from 'react';
import './case-notes.css';

type Note = { at: string; text: string };
type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: Note[];
  onChange: (value: Note[]) => void;
  longest?: number;
  newestFirst?: boolean;
  disabled?: boolean;
};

/** Earlier notes stay as they are; a new one gets the time. Only a note added just now can be taken back. */
export function CaseNotes({ value, onChange, longest = 500, newestFirst = true, disabled, ...rest }: Props) {
  const [text, setText] = useState(''), [mine, setMine] = useState<string[]>([]);
  const add = () => { const at = new Date().toISOString(); setMine([...mine, at]); setText(''); onChange([...value, { at, text: text.trim() }]); };
  const list = value.map((n) => <li key={n.at + n.text}><time dateTime={n.at}>{new Date(n.at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</time>{n.text}{mine.includes(n.at) && !disabled && <button type="button" aria-label="Take the note back" onClick={() => onChange(value.filter((x) => x !== n))}>×</button>}</li>);
  return (
    <div {...rest} role="group" className="case-notes">
      {list.length > 0 && <ol>{newestFirst ? list.reverse() : list}</ol>}
      <textarea rows={2} aria-label="New note" placeholder="Write a note" maxLength={longest} disabled={disabled} value={text} onChange={(e) => setText(e.target.value)} />
      <button type="button" className="add" disabled={disabled || !text.trim()} onClick={add}>Add the note</button>
    </div>
  );
}
