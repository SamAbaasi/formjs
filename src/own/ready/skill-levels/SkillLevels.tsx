import { useState } from 'react';
import type { ComponentProps } from 'react';
import './skill-levels.css';

type Option = { value: string; label: string };
type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: Record<string, number> | null;
  onChange: (value: Record<string, number> | null) => void;
  options?: Option[];
  words?: string;
  most?: number;
  disabled?: boolean;
};

/** Skills with a level each. The options are the skills asked for; others can be added. */
export function SkillLevels({ value: given, onChange, options = [], words = 'Heard of it, Tried it, Use it, Know it well, Teach it', most = 12, disabled, ...rest }: Props) {
  const value = given ?? {};
  const [text, setText] = useState(''), levels = words.split(',').map((w) => w.trim());
  const names = [...options.map((o) => o.value), ...Object.keys(value).filter((k) => !options.some((o) => o.value === k))];
  const add = () => { const name = text.trim(); if (name && names.length < most && !names.includes(name)) onChange({ ...value, [name]: 1 }); setText(''); };
  return (
    <div {...rest} role="group" className="skill-levels">
      {names.map((n) => {
        const label = options.find((o) => o.value === n)?.label ?? n, level = value[n] ?? 0;
        return (
          <div key={n}>
            <b>{label}</b><small>{level ? levels[level - 1] : 'not yet'}</small>
            <span role="group" aria-label={label}>
              {levels.map((w, i) => <button key={w} type="button" className={i < level ? 'full' : ''} style={{ '--n': i } as object} aria-label={`${label}: ${w}`} aria-pressed={level === i + 1} disabled={disabled} onClick={() => onChange(level === i + 1 ? Object.fromEntries(Object.entries(value).filter(([k]) => k !== n)) : { ...value, [n]: i + 1 })} />)}
            </span>
          </div>
        );
      })}
      {names.length < most && <p><input type="text" aria-label="Another skill" placeholder="Another skill" disabled={disabled} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} /><button type="button" className="add" disabled={disabled || !text.trim()} onClick={add}>Add</button></p>}
    </div>
  );
}
