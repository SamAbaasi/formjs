/** Choose a field of the form by typing a part of its label or key. Made for forms with a hundred fields. */
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { fieldAt, type FormField, type OpenForm } from './formFile';
import { Word, usePlace } from './Words';

export function FieldPicker({ form, list, value, onChange, label, empty, id }: { form: OpenForm; list: FormField[]; value: string; onChange: (at: string) => void; label: string; empty: string; id: string }) {
  const chosen = fieldAt(form, value);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const box = usePlace<HTMLUListElement>(open);
  const uid = useId();
  const groupOf = (f: FormField) => f.parents.map((p) => fieldAt(form, p)?.label).filter(Boolean).join(' › ');
  const found = useMemo(() => {
    const words = text.toLowerCase().split(/[\s_]+/).filter(Boolean);
    if (!words.length) return list;
    const score = (f: FormField) => {
      const names = `${f.label} ${f.key || ''}`.toLowerCase();
      if (words.every((w) => names.includes(w))) return names.startsWith(words[0]) ? 0 : 1;
      return words.every((w) => `${names} ${groupOf(f).toLowerCase()} ${f.type}`.includes(w)) ? 2 : 9;
    };
    return list.map((f) => ({ f, s: score(f) })).filter((x) => x.s < 9).sort((a, b) => a.s - b.s).map((x) => x.f);
  }, [list, text]);
  useEffect(() => { if (open) box.current?.children[active]?.scrollIntoView({ block: 'nearest' }); }, [active, open]);
  const close = () => { setOpen(false); setText(''); };
  const take = (f?: FormField) => { if (f) onChange(f.at); close(); };
  const shown = chosen && list.includes(chosen) ? (chosen.key && list.some((x) => x !== chosen && x.label === chosen.label) ? `${chosen.label} (${chosen.key})` : chosen.label) : '';

  return (
    <span className={`fr-field ${open ? 'open' : ''}`} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) close(); }}>
      <Word text={(open && text) || shown || empty} empty={!shown} below={open && (
        <ul className="fr-list" role="listbox" id={uid} aria-label={label} ref={box}>
          {found.map((f, i) => (
            <li key={f.at} id={`${uid}-${i}`} role="option" aria-selected={f.at === value} className={i === active ? 'active' : ''} onPointerDown={(e) => { e.preventDefault(); take(f); }} onPointerMove={() => i !== active && setActive(i)}>
              <span>{f.label}</span><small>{[f.key !== f.label && f.key, f.type, groupOf(f) && `in ${groupOf(f)}`].filter(Boolean).join(' · ')}</small>
            </li>
          ))}
          {!found.length && <li role="option" aria-selected="false" aria-disabled="true" className="none">No field with “{text}”</li>}
        </ul>
      )}>
        <input ref={input} role="combobox" aria-label={label} aria-expanded={open} aria-controls={uid} aria-autocomplete="list" aria-activedescendant={open && found[active] ? `${uid}-${active}` : undefined}
          placeholder={shown || empty} value={open ? text : shown} title={chosen?.key} autoComplete="off" spellCheck={false} data-testid={id}
          onFocus={() => { setOpen(true); setActive(Math.max(0, list.findIndex((f) => f.at === value))); }}
          onClick={() => setOpen(true)}
          onChange={(e) => { setText(open ? e.target.value : e.target.value.replace(shown, '')); setActive(0); setOpen(true); }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setOpen(true); setActive((a) => Math.max(0, Math.min(found.length - 1, a + (e.key === 'ArrowDown' ? 1 : -1)))); }
            else if (e.key === 'Enter' && open) { e.preventDefault(); take(found[active]); }
            else if (e.key === 'Escape' && open) { e.stopPropagation(); close(); }
          }} />
      </Word>
    </span>
  );
}
