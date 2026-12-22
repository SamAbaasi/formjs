/** The line a rule is typed in. It offers what can come next: the fields of the form, the tests that fit them, their options. */
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import type { OpenForm } from './formFile';
import { sayProblem, wordsOf } from './formSentence';
import * as english from './ruleGuide';
import type { Suggestion } from './ruleGuide';
import { isPersian } from './persian';
import { readRequest } from './ruleReader';
import { Mic } from './Mic';

const MOST = 40;

export function SayRule({ form, text, setText, onRead }: { form: OpenForm; text: string; setText: (t: string) => void; onRead: (t: string) => void }) {
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(-1);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  // the Persian words are loaded with the first Persian letter
  const persian = isPersian(text);
  const [fa, setFa] = useState<Pick<typeof english, 'nextWords' | 'applySuggestion'> | null>(null);
  useEffect(() => { if (persian && !fa) import('./ruleReaderFa').then((m) => setFa({ nextWords: m.nextWordsFa, applySuggestion: m.applySuggestionFa })); }, [persian, fa]);
  const { nextWords, applySuggestion } = (persian && fa) || english;
  const guide = useMemo(() => nextWords(text, wordsOf(form).fields), [text, form, nextWords]);
  const whole = useMemo(() => guide.complete || (!!text.trim() && nextWords(`${text} `, wordsOf(form).fields).complete), [guide, text, form, nextWords]);
  // nothing to offer: the words may still be fine, except for a field that is not there
  const hint = useMemo(() => {
    if (persian) return guide.hint && fa ? guide.hint : 'با کلمه‌های خودتان ادامه بدهید، بعد Enter را بزنید.';
    if (guide.suggestions.length || !text.trim()) return guide.hint;
    const gone = readRequest(text.replace(/\s+(only\s+)?(when|if|unless)\s*$/i, ''), wordsOf(form).fields).problems.find((p) => p.kind === 'unknown-field' && text.toLowerCase().includes(p.text.toLowerCase()));
    return gone ? sayProblem(gone.message) : 'Go on in your own words, then press Enter.';
  }, [guide, text, form, persian, fa]);
  const items = guide.suggestions.filter((s) => s.kind !== 'number').slice(0, MOST);
  const shown = open;
  const type = (t: string) => { setText(t); setAt(-1); setOpen(true); };
  const take = (s: Suggestion) => { type(applySuggestion(text, s)); input.current?.focus(); };
  const move = (n: number) => { setAt(n); requestAnimationFrame(() => list.current?.children[n]?.scrollIntoView({ block: 'nearest' })); };
  const key = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); if (!shown) setOpen(true); else if (items.length) move((at + 1) % items.length); }
    else if (e.key === 'ArrowUp' && shown && items.length) { e.preventDefault(); move(at <= 0 ? items.length - 1 : at - 1); }
    else if (e.key === 'Escape' && shown) { e.stopPropagation(); setOpen(false); setAt(-1); }
    else if (e.key === 'Enter' && shown && items[at]) { e.preventDefault(); take(items[at]); }
  };
  return (
    <form className="fr-type" onSubmit={(e) => { e.preventDefault(); if (text.trim()) { setOpen(false); onRead(text); } }}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false); }}>
      <div className="fr-say">
        <input ref={input} dir="auto" value={text} onChange={(e) => type(e.target.value)} onFocus={() => setOpen(true)} onClick={() => setOpen(true)} onKeyDown={key} autoComplete="off" spellCheck={false}
          role="combobox" aria-expanded={shown} aria-controls="fr-next" aria-autocomplete="list" aria-activedescendant={shown && items[at] ? `fr-next-${at}` : undefined}
          aria-label="Say it in your own words" placeholder="Say it: lock the end date when the status is closed" data-testid="form-typed" />
        {shown && (
          <div className="fr-next" data-testid="form-next">
            <p className="small" dir="auto">{hint}{whole && (persian ? ' Enter را بزنید تا استفاده شود.' : ' Press Enter to use it.')}</p>
            <ul ref={list} id="fr-next" role="listbox" aria-label="What can come next" hidden={!items.length}>
              {items.map((s, i) => <li key={s.kind + s.label + i} id={`fr-next-${i}`} role="option" aria-selected={i === at} className={i === at ? 'on' : ''} onMouseDown={(e) => { e.preventDefault(); take(s); }} dir="auto">{s.label}</li>)}
            </ul>
          </div>
        )}
      </div>
      <Mic text={text} onText={type} />
      <button type="submit" className="btn" disabled={!text.trim()} data-testid="form-read">Fill in</button>
    </form>
  );
}
