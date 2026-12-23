/** The box a rule is said or typed in. It offers what can come next: the fields of the form, the tests that fit them, their options. */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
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
  /** the microphone is in use: nothing is offered then, and nothing moves */
  const [mic, setMic] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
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
  const shown = open && !mic;
  const type = (t: string) => { setText(t); setAt(-1); setOpen(true); };
  const take = (s: Suggestion) => { type(applySuggestion(text, s)); input.current?.focus(); };
  const move = (n: number) => { setAt(n); requestAnimationFrame(() => list.current?.children[n]?.scrollIntoView({ block: 'nearest' })); };
  const send = () => { if (text.trim()) { setOpen(false); onRead(text); } };
  const key = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); if (!shown) setOpen(true); else if (items.length) move((at + 1) % items.length); }
    else if (e.key === 'ArrowUp' && shown && items.length) { e.preventDefault(); move(at <= 0 ? items.length - 1 : at - 1); }
    else if (e.key === 'Escape' && shown) { e.stopPropagation(); setOpen(false); setAt(-1); }
    else if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); if (shown && items[at]) take(items[at]); else send(); }
  };
  // a long sentence gets a second line, in browsers without field-sizing too
  useLayoutEffect(() => { const t = input.current; if (t) { t.style.height = 'auto'; t.style.height = `${t.scrollHeight}px`; } }, [text]);
  return (
    <form className="fr-type" onSubmit={(e) => { e.preventDefault(); send(); }}>
      <div className="fr-say">
        <textarea ref={input} rows={1} dir="auto" value={text} onChange={(e) => type(e.target.value.replace(/\n/g, ' '))} onClick={() => setOpen(true)} onKeyDown={key} autoComplete="off" spellCheck={false} enterKeyHint="go"
          role="combobox" aria-expanded={shown} aria-controls="fr-next" aria-autocomplete="list" aria-activedescendant={shown && items[at] ? `fr-next-${at}` : undefined}
          aria-label="Say it in your own words" placeholder="Say it in your own words" data-testid="form-typed" />
        <Mic text={text} onText={type} onBusy={setMic} />
        <button type="submit" className="fr-send" disabled={!text.trim()} aria-label="Make the rule" title="Make the rule" data-testid="form-read"><svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M4 10h11.5M11 5.2 15.8 10 11 14.8" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" /></svg></button>
      </div>
      {shown && (
        <div className="fr-next" data-testid="form-next">
          <p className="small" dir="auto">{hint}{whole && (persian ? ' Enter را بزنید تا استفاده شود.' : ' Press Enter to use it.')}</p>
          <ul ref={list} id="fr-next" role="listbox" aria-label="What can come next" hidden={!items.length}>
            {items.map((s, i) => <li key={s.kind + s.label + i} id={`fr-next-${i}`} role="option" aria-selected={i === at} className={i === at ? 'on' : ''} onMouseDown={(e) => { e.preventDefault(); take(s); }} dir="auto">{s.label}</li>)}
          </ul>
        </div>
      )}
    </form>
  );
}
