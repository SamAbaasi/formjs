import { useState } from 'react';
import type { ComponentProps } from 'react';
import './user-picker.css';

type Option = { value: string; label: string };
const COLORS = ['#1f6feb', '#0f766e', '#a1480b', '#7c3aed', '#b3261e', '#3f6212', '#9d174d', '#475569'];
/** "Mira Klein - Claims" is a name and a team */
const read = (label: string) => { const at = label.indexOf(' - '), name = at < 0 ? label : label.slice(0, at); return { name, team: at < 0 ? '' : label.slice(at + 3), short: name.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase(), color: COLORS[[...name].reduce((n, c) => n + c.charCodeAt(0), 0) % 8] }; };
type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: string;
  onChange: (value: string) => void;
  options: Option[];
  me?: string;
  disabled?: boolean;
};

/** Who takes it over? Set `me` to the signed-in person to get the shortcut. */
export function UserPicker({ value, onChange, options, me = '', disabled, ...rest }: Props) {
  const [look, setLook] = useState(''), [change, setChange] = useState(false);
  const chosen = options.find((o) => o.value === value), found = options.filter((o) => o.label.toLowerCase().includes(look.toLowerCase()));
  const take = (v: string) => { onChange(v); setLook(''); setChange(false); };
  const face = (o: Option) => { const p = read(o.label); return <><i style={{ background: p.color }} aria-hidden="true">{p.short}</i><span><b>{p.name}</b>{p.team && <small>{p.team}</small>}</span></>; };
  return (
    <div {...rest} role="group" className="user-picker">
      {chosen && !change ? <p>{face(chosen)}<button type="button" disabled={disabled} onClick={() => setChange(true)}>Change</button></p> : (
        <>
          <div className="look">
            <input type="search" aria-label="Find a person" placeholder="Name or team" disabled={disabled} value={look} onChange={(e) => setLook(e.target.value)} />
            {options.some((o) => o.value === me) && <button type="button" disabled={disabled} onClick={() => take(me)}>Me</button>}
          </div>
          <ul>{found.slice(0, 5).map((o) => <li key={o.value}><button type="button" disabled={disabled} onClick={() => take(o.value)}>{face(o)}</button></li>)}</ul>
          <small role="status">{found.length ? found.length > 5 ? `and ${found.length - 5} more: type a name` : '' : 'Nobody has this name.'}</small>
        </>
      )}
    </div>
  );
}
