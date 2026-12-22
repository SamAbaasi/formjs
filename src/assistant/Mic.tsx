/**
 * Speak instead of type. What is said is added to the text that is already there, until the button is pressed again.
 * Recognition runs on the device where the browser can do that. Where it cannot, the browser has its own
 * speech service (Chrome sends the sound to Google): then the reader is asked first.
 */
import { useEffect, useRef, useState } from 'react';

const Speech: any = typeof window === 'undefined' ? null : (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
/** The languages Ask can read. */
type Lang = 'en' | 'fa';
const LANGS: [Lang, string][] = [['en', 'English'], ['fa', 'فارسی']];
type Where = 'device' | 'pack' | 'service' | 'none';
type State = 'off' | 'ask' | 'loading' | 'on';

const mine = () => (typeof navigator === 'undefined' ? [] : [...(navigator.languages || [navigator.language])]);
const tagOf = (l: Lang) => mine().find((x) => x.toLowerCase().startsWith(`${l}-`)) || (l === 'fa' ? 'fa-IR' : 'en-US');
const KEY = 'fg-speech';
const saved = (): { lang?: Lang; service?: boolean } => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } };
const save = (x: object) => { try { localStorage.setItem(KEY, JSON.stringify({ ...saved(), ...x })); } catch { /* private window */ } };

/** The browser must be told the language, so this is a guess: the text so far, the last choice, the reader's own languages. */
export function guessLang(text: string): Lang {
  if (/[\u0600-\u06FF]/.test(text)) return 'fa';
  const last = saved().lang;
  if (last) return last;
  // UTC+3:30 is used only where most people speak Persian
  return mine().some((x) => /^fa\b/i.test(x)) || new Date().getTimezoneOffset() === -210 ? 'fa' : 'en';
}

async function whereFor(lang: Lang): Promise<Where> {
  if (typeof Speech.available === 'function' && 'processLocally' in Speech.prototype) {
    const a = await Promise.resolve(Speech.available({ langs: [tagOf(lang)], processLocally: true })).catch(() => 'unavailable');
    if (a === 'available') return 'device';
    if (a === 'downloadable' || a === 'downloading') return 'pack';
    const s = await Promise.resolve(Speech.available({ langs: [tagOf(lang)], processLocally: false })).catch(() => 'available');
    if (s === 'unavailable') return 'none';
  }
  return 'service';
}

const WHY: Record<string, string> = {
  'not-allowed': 'The browser did not allow the microphone.', 'service-not-allowed': 'The browser did not allow its speech service.', 'audio-capture': 'No microphone was found.',
  'no-speech': 'I heard nothing. Press the button and try again.', network: 'The speech service of the browser could not be reached. Please type.', 'language-not-supported': 'This browser cannot write down this language. Please type.'
};
const FAILED = 'Speech did not work in this browser. Please type.';
/** Some phones give the whole sentence again with every result: a result that begins with the one before replaces it. */
export const join = (parts: string[]) => parts.reduce<string[]>((out, p) => { const last = out.at(-1); return last && /Android/i.test(navigator.userAgent) && p.toLowerCase().startsWith(last.toLowerCase()) ? [...out.slice(0, -1), p] : [...out, p]; }, []).join(' ');
const add = (a: string, b: string) => [a.trim(), b.trim()].filter(Boolean).join(' ');

export function Mic({ text, onText }: { text: string; onText: (text: string) => void }) {
  const [state, setState] = useState<State>('off');
  const [note, setNote] = useState('');
  const [lang, setLang] = useState<Lang>('en');
  const [where, setWhere] = useState<Where>('service');
  const rec = useRef<any>(null);
  const wanted = useRef(false);
  const now = useRef(text);
  const written = useRef<string | null>(null);
  now.current = text;

  const off = () => { wanted.current = false; const r = rec.current; rec.current = null; r?.abort?.(); };
  useEffect(() => off, []);
  // the question was sent, or the line was cleared: what comes next is not part of it
  useEffect(() => { if (state === 'on' && !text && written.current) { off(); setState('off'); } }, [text]);

  const listen = (l: Lang, local: boolean) => {
    off();
    setNote('');
    wanted.current = true;
    written.current = null;
    let quiet = 0;
    const session = () => {
      const r = new Speech();
      rec.current = r;
      let before = now.current;
      let skip = 0;
      let heard = false;
      let failed = '';
      r.lang = tagOf(l);
      if (local) r.processLocally = true;
      r.interimResults = true;
      // on Android a long session repeats its own results; short ones, one after the other, do not
      r.continuous = !/Android/i.test(navigator.userAgent);
      r.onresult = (e: any) => {
        if (rec.current !== r) return;
        // the reader typed in between: keep that, and add only what is said from here on
        if (written.current !== null && heard && now.current !== written.current) { before = now.current; skip = e.resultIndex || 0; }
        heard = true;
        quiet = 0;
        const said = join([...e.results].slice(skip).map((x: any) => x[0].transcript.trim()));
        written.current = add(before, said);
        onText(written.current);
      };
      r.onerror = (e: any) => { failed = e.error || 'unknown'; };
      r.onend = () => {
        if (rec.current !== r) return;
        rec.current = null;
        const stop = !wanted.current || (failed && failed !== 'no-speech') || (!heard && ++quiet >= 2);
        if (!stop) { try { session(); return; } catch { failed = 'unknown'; } }
        wanted.current = false;
        setState('off');
        if (failed && failed !== 'aborted' && !(failed === 'no-speech' && written.current !== null)) setNote(WHY[failed] || FAILED);
      };
      r.start();
    };
    try { session(); setState('on'); } catch { off(); setState('off'); setNote(FAILED); }
  };
  const begin = async (l: Lang) => {
    off();
    setNote('');
    setLang(l);
    const w = await whereFor(l);
    setWhere(w);
    if (w === 'none') { setState('off'); setNote(WHY['language-not-supported']); }
    else if (w === 'device' || (w === 'service' && saved().service)) listen(l, w === 'device');
    else setState('ask');
  };
  const agree = async () => {
    if (where === 'service') { save({ service: true }); listen(lang, false); return; }
    setState('loading');
    const done = await Promise.race([Promise.resolve(Speech.install({ langs: [tagOf(lang)], processLocally: true })).catch(() => false), new Promise((x) => setTimeout(() => x(false), 180_000))]);
    if (done) listen(lang, true); else { setState('off'); setNote('The browser could not get its speech pack. Please type.'); }
  };
  if (!Speech) return null;
  const on = state === 'on';
  return (
    <span className="ask-mic">
      <button type="button" className={on ? 'on' : ''} aria-pressed={on} aria-label={on ? 'Stop listening' : 'Speak'} title={on ? 'Stop listening' : 'Speak'} disabled={state === 'loading'} data-testid="ask-mic"
        onClick={() => { if (on) { wanted.current = false; rec.current?.stop?.(); } else if (state === 'ask') setState('off'); else begin(guessLang(text)); }}>
        <svg viewBox="0 0 20 20" width="17" height="17" aria-hidden="true"><path d="M10 3a2.4 2.4 0 0 1 2.4 2.4v4.2a2.4 2.4 0 0 1-4.8 0V5.4A2.4 2.4 0 0 1 10 3zM5 9.4a5 5 0 0 0 10 0M10 14.4V17" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
      </button>
      {(note || state !== 'off') && (
        <span className="ask-mic-note" role="status" data-testid="ask-mic-note">
          {state === 'ask' && <>{where === 'pack' ? 'Your browser needs a speech pack, once. Your voice stays on this device.' : 'Your browser uses its own speech service for this: your voice is sent there (in Chrome, to Google). This page gets only the text.'} <button type="button" className="linkish" onClick={agree}>Turn on voice</button></>}
          {state === 'loading' && 'Getting the speech pack. You can go on typing.'}
          {on && <>Listening. Press the button again to stop.</>}
          {state === 'off' && note}
          {(on || state === 'ask') && <span className="ask-langs">{LANGS.map(([l, name]) => <button key={l} type="button" className="linkish" lang={l} aria-pressed={l === lang} onClick={() => { save({ lang: l }); if (l !== lang) begin(l); }}>{name}</button>)}</span>}
        </span>
      )}
    </span>
  );
}
