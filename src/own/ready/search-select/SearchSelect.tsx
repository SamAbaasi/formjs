import { useEffect, useId, useRef, useState } from 'react';
import type { ComponentProps } from 'react';
import './search-select.css';

type Option = { value: string; label: string };
/** "Vienna - Austria" is shown on two lines */
const split = (label: string) => { const at = label.indexOf(' - '); return at < 0 ? [label, ''] : [label.slice(0, at), label.slice(at + 3)]; };
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: string;
  onChange: (value: string) => void;
  options: Option[];
  placeholder?: string;
  disabled?: boolean;
};

/** One of many: type to find it, move with the arrow keys, Enter to take it. Works well with hundreds of options. */
export function SearchSelect({ value, onChange, options, placeholder = 'Choose', disabled, ...rest }: Props) {
  const [open, setOpen] = useState(false), [look, setLook] = useState(''), [at, setAt] = useState(0), box = useRef<HTMLDivElement>(null), list = useRef<HTMLUListElement>(null), id = useId();
  const found = options.filter((o) => plain(look).split(/\s+/).every((w) => plain(o.label).includes(w))), chosen = options.find((o) => o.value === value);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [open]);
  useEffect(() => { list.current?.children[at]?.scrollIntoView({ block: 'nearest' }); }, [at, open]);
  const show = () => { setLook(''); setAt(Math.max(0, options.findIndex((o) => o.value === value))); setOpen(true); };
  const take = (o?: Option) => { if (!o) return; onChange(o.value); setOpen(false); box.current?.querySelector<HTMLElement>('.now')?.focus(); };
  const key = (k: string) => {
    if (k === 'ArrowDown') setAt(Math.min(found.length - 1, at + 1));
    else if (k === 'ArrowUp') setAt(Math.max(0, at - 1));
    else if (k === 'Enter') take(found[at]);
    else if (k === 'Escape') { setOpen(false); box.current?.querySelector<HTMLElement>('.now')?.focus(); }
    else return false;
    return true;
  };
  const [name, more] = split(chosen?.label ?? '');
  return (
    <div {...rest} role="group" ref={box} className="search-select" onBlur={(e) => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <button type="button" className="now" aria-haspopup="listbox" aria-expanded={open} disabled={disabled} onClick={() => (open ? setOpen(false) : show())}>
        {chosen ? <span><b>{name}</b>{more && <small>{more}</small>}</span> : <span className="none">{placeholder}</span>}
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4" /></svg>
      </button>
      {chosen && !disabled && <button type="button" className="clear" aria-label="Clear" onClick={() => onChange('')}>×</button>}
      {open && (
        <div className="menu">
          <input type="text" role="combobox" aria-label="Find" aria-expanded="true" aria-controls={id} aria-activedescendant={found[at] ? `${id}-${at}` : undefined} placeholder="Type to find" autoFocus value={look} onChange={(e) => { setLook(e.target.value); setAt(0); }} onKeyDown={(e) => { if (key(e.key)) e.preventDefault(); }} />
          <ul ref={list} role="listbox" id={id} aria-label="Options">
            {found.map((o, i) => { const [first, second] = split(o.label); return <li key={o.value} id={`${id}-${i}`} role="option" aria-selected={o.value === value} className={i === at ? 'at' : ''} onPointerMove={() => i !== at && setAt(i)} onClick={() => take(o)}><b>{first}</b>{second && <small>{second}</small>}</li>; })}
          </ul>
          {!found.length && <p role="status">Nothing has “{look}” in it.</p>}
        </div>
      )}
    </div>
  );
}
