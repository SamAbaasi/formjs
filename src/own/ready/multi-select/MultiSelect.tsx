import { useEffect, useId, useRef, useState } from 'react';
import type { ComponentProps } from 'react';
import './multi-select.css';

type Option = { value: string; label: string };
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: string[];
  onChange: (value: string[]) => void;
  options: Option[];
  placeholder?: string;
  most?: number;
  disabled?: boolean;
};

/** Several of many: what is chosen stands in the box, and typing finds the rest. */
export function MultiSelect({ value, onChange, options, placeholder = 'Type to find', most = 0, disabled, ...rest }: Props) {
  const [open, setOpen] = useState(false), [look, setLook] = useState(''), [at, setAt] = useState(0), box = useRef<HTMLDivElement>(null), input = useRef<HTMLInputElement>(null), list = useRef<HTMLUListElement>(null), id = useId();
  const found = options.filter((o) => plain(o.label).includes(plain(look))), full = most > 0 && value.length >= most;
  useEffect(() => { list.current?.children[at]?.scrollIntoView({ block: 'nearest' }); }, [at]);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [open]);
  const turn = (v: string) => { if (value.includes(v)) onChange(value.filter((x) => x !== v)); else if (!full) onChange([...value, v]); };
  const key = (k: string) => {
    if (k === 'ArrowDown') { setOpen(true); setAt(Math.min(found.length - 1, at + 1)); }
    else if (k === 'ArrowUp') setAt(Math.max(0, at - 1));
    else if (k === 'Enter') { if (open && found[at]) { turn(found[at].value); setLook(''); } else setOpen(true); }
    else if (k === 'Escape') setOpen(false);
    else if (k === 'Backspace' && !look) { onChange(value.slice(0, -1)); return false; } else return false;
    return true;
  };
  return (
    <div {...rest} role="group" ref={box} className="multi-select" onBlur={(e) => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <div className="now" onClick={() => { if (!disabled) { input.current?.focus(); setOpen(true); } }}>
        {value.map((v) => { const label = options.find((o) => o.value === v)?.label ?? v; return <span key={v}>{label}<button type="button" aria-label={`Remove ${label}`} disabled={disabled} onClick={(e) => { e.stopPropagation(); turn(v); input.current?.focus(); }}>×</button></span>; })}
        <input ref={input} type="text" role="combobox" aria-label="Find" aria-expanded={open} aria-controls={open ? id : undefined} aria-activedescendant={open && found[at] ? `${id}-${at}` : undefined} placeholder={value.length ? '' : placeholder} disabled={disabled} value={look} onChange={(e) => { setLook(e.target.value); setAt(0); setOpen(true); }} onKeyDown={(e) => { if (key(e.key)) e.preventDefault(); }} />
      </div>
      {open && !disabled && (
        <div className="menu">
          <p><span role="status">{value.length} chosen{most > 0 && ` of ${most} at most`}</span>{!most && <button type="button" onClick={() => onChange(value.length < options.length ? options.map((o) => o.value) : [])}>{value.length < options.length ? 'All' : 'None'}</button>}</p>
          <ul ref={list} role="listbox" id={id} aria-label="Options" aria-multiselectable="true">
            {found.map((o, i) => <li key={o.value} id={`${id}-${i}`} role="option" aria-selected={value.includes(o.value)} aria-disabled={full && !value.includes(o.value)} className={i === at ? 'at' : ''} onPointerMove={() => i !== at && setAt(i)} onClick={() => turn(o.value)}><i aria-hidden="true" />{o.label}</li>)}
          </ul>
          {!found.length && <p>Nothing has “{look}” in it.</p>}
        </div>
      )}
    </div>
  );
}
