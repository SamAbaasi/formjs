/**
 * The words of a rule. A rule is shown as a sentence, and each part that can change is a word with a line and an arrow
 * under it. The word is what you see; a native control of the same size lies over it, so the keyboard, a phone and a
 * screen reader get a normal select or text box.
 */
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { markedParts } from './formFile';

/** A sentence with the names of its fields in bold, see `mark`. */
export const Marked = ({ text }: { text: string }) => <>{markedParts(text).map((t, i) => (i % 2 ? <b key={i}>{t}</b> : t))}</>;

/** The word itself, as wide as its text. `children` is the control that lies over it. */
export function Word({ text, empty, kind = '', children, below }: { text: string; empty?: boolean; kind?: string; children: ReactNode; /** a list that opens under the word */ below?: ReactNode }) {
  return (
    <span className={`fr-w ${kind} ${empty ? 'empty' : ''}`}>
      <span className="fr-w-box"><span className="fr-w-text" aria-hidden="true" dir="auto">{text}</span>{children}</span>
      {below}
    </span>
  );
}

/** One of a few words: a native select. */
export function Pick({ label, text, value, onChange, children, id, empty }: { label: string; /** what the sentence shows */ text: string; value: string; onChange: (v: string) => void; children: ReactNode; id: string; empty?: boolean }) {
  return <Word text={text} empty={empty}><select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} data-testid={id}>{children}</select></Word>;
}

/** Keeps a list that opens under a word inside the card of the sentence. */
export function usePlace<T extends HTMLElement>(open: boolean) {
  const box = useRef<T>(null);
  useLayoutEffect(() => {
    const list = box.current;
    const card = list?.closest<HTMLElement>('.fr-sentence');
    const word = list?.closest('.fr-w');
    if (!open || !list || !card || !word) return;
    const left = word.getBoundingClientRect().left - card.getBoundingClientRect().left;
    list.style.left = `${Math.max(8, Math.min(left, card.clientWidth - list.offsetWidth - 8))}px`;
  }, [open]);
  return box;
}

/** Several of a few words: boxes to tick, in a list under the word. */
export function PickMany({ legend, options, chosen, onChange, id }: { legend: string; options: { label: string; value: unknown }[]; chosen: unknown[]; onChange: (v: unknown[]) => void; id: string }) {
  // with less than two there is more to tick
  const [open, setOpen] = useState(chosen.length < 2);
  const box = usePlace<HTMLFieldSetElement>(open);
  const button = useRef<HTMLButtonElement>(null);
  const text = options.filter((o) => chosen.includes(o.value)).map((o) => o.label).join(', ');
  return (
    <span className="fr-many" onBlur={(e) => { if (chosen.length && e.relatedTarget && !e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false); }}
      onKeyDown={(e) => { if (e.key === 'Escape' && open) { e.stopPropagation(); setOpen(false); button.current?.focus(); } }}>
      <Word text={text || 'these…'} empty={!text} below={open && (
        <fieldset className="fr-options" ref={box}><legend>{legend}</legend>
          {options.map((o, i) => <label key={i}><input type="checkbox" checked={chosen.includes(o.value)} onChange={(e) => onChange(e.target.checked ? options.filter((x) => x === o || chosen.includes(x.value)).map((x) => x.value) : chosen.filter((x) => x !== o.value))} /> {o.label}</label>)}
          <button type="button" className="btn" onClick={() => { setOpen(false); button.current?.focus(); }}>Done</button>
        </fieldset>
      )}>
        <button ref={button} type="button" aria-expanded={open} aria-label={`${legend}: ${text || 'none yet'}`} onClick={() => setOpen(!open)} data-testid={id} />
      </Word>
    </span>
  );
}
