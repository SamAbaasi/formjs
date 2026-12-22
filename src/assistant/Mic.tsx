/**
 * Speak instead of type. What is said is added to the text that is already there, until the button is pressed again.
 * The browser has its own speech service for this (Chrome sends the sound to Google), so the reader is asked first.
 * A browser that already has a speech pack for the language works on the device. This page never asks for that pack:
 * in Chrome on macOS (2026-12, real microphone) nothing was written any more after `install()`, on the device or by
 * the service, while the same sentence came out right in a profile without the pack. Where a pack is there and
 * writes nothing, the reader is told and offered the service.
 */
import { useEffect, useRef, useState } from 'react';

const Speech: any = typeof window === 'undefined' ? null : (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
/** The languages Ask can read. */
type Lang = 'en' | 'fa';
const LANGS: [Lang, string][] = [['en', 'English'], ['fa', 'فارسی']];
type Where = 'device' | 'service' | 'none';
type State = 'off' | 'ask' | 'on';

const mine = () => (typeof navigator === 'undefined' ? [] : [...(navigator.languages || [navigator.language])]);
const tagOf = (l: Lang) => mine().find((x) => x.toLowerCase().startsWith(`${l}-`)) || (l === 'fa' ? 'fa-IR' : 'en-US');
const KEY = 'fg-speech';
const saved = (): { lang?: Lang; service?: boolean; deaf?: number } => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } };
const save = (x: object) => { try { localStorage.setItem(KEY, JSON.stringify({ ...saved(), ...x })); } catch { /* private window */ } };

/** The browser must be told the language, so this is a guess: the text so far, the last choice, the reader's own languages. */
export function guessLang(text: string): Lang {
  if (/[\u0600-\u06FF]/.test(text)) return 'fa';
  const last = saved().lang;
  if (last) return last;
  // UTC+3:30 is used only where most people speak Persian
  return mine().some((x) => /^fa\b/i.test(x)) || new Date().getTimezoneOffset() === -210 ? 'fa' : 'en';
}

/** After speech began, this long without a word means that no words will come. */
const DEAF = 5000;
const MONTH = 30 * 86_400_000;

async function whereFor(lang: Lang): Promise<Where> {
  if (typeof Speech.available === 'function' && 'processLocally' in Speech.prototype) {
    const deaf = Date.now() - (saved().deaf || 0) < MONTH;
    const a = deaf ? 'unavailable' : await Promise.resolve(Speech.available({ langs: [tagOf(lang)], processLocally: true })).catch(() => 'unavailable');
    if (a === 'available') return 'device';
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
/** "Hide the comment" is often written down as "hi the comment" or "high the comment". */
export const mend = (said: string) => said.replace(/(^|[.,;]\s*|\b(?:and|then)\s+)(?:hi|high|height|hyde)(?=\s+(?:the|my|this|that|these|those)\b)/gi, '$1hide');
const add = (a: string, b: string) => [a.trim(), b.trim()].filter(Boolean).join(' ');

export function Mic({ text, onText }: { text: string; onText: (text: string) => void }) {
  const [state, setState] = useState<State>('off');
  const [note, setNote] = useState('');
  const [lang, setLang] = useState<Lang>('en');
  const [mute, setMute] = useState(false);
  const rec = useRef<any>(null);
  const wanted = useRef(false);
  const now = useRef(text);
  const written = useRef<string | null>(null);
  now.current = text;

  const timer = useRef(0);
  const button = useRef<HTMLButtonElement>(null);
  const off = () => { wanted.current = false; clearTimeout(timer.current); const r = rec.current; rec.current = null; r?.abort?.(); };
  useEffect(() => off, []);
  // the question was sent, or the line was cleared: what comes next is not part of it
  useEffect(() => { if (state === 'on' && !text && written.current) { off(); setState('off'); } }, [text]);

  /** What was said is ready to be changed or sent: the cursor goes to its end. Not on a phone, where the keyboard would open. */
  const toText = () => {
    const box = button.current?.closest('form')?.querySelector<HTMLTextAreaElement>('textarea, input');
    if (!box || !matchMedia('(pointer: fine)').matches) return;
    box.focus();
    box.setSelectionRange(box.value.length, box.value.length);
  };
  const listen = (l: Lang, local: boolean) => {
    off();
    setNote('');
    wanted.current = true;
    written.current = null;
    let quiet = 0;
    let words = false;
    setMute(false);
    /** Speech was heard, but no word was written. */
    const noWords = async () => {
      if (!local) { setMute(true); return; }
      off();
      save({ deaf: Date.now() });
      const w = await whereFor(l);
      if (w === 'none') { setState('off'); setNote(FAILED); } else if (saved().service) listen(l, false); else { setMute(true); setState('ask'); }
    };
    const session = () => {
      const r = new Speech();
      rec.current = r;
      let before = now.current;
      let skip = 0;
      let heard = false;
      let failed = '';
      let spoke = false;
      r.lang = tagOf(l);
      if (local) r.processLocally = true;
      r.interimResults = true;
      // on Android a long session repeats its own results; short ones, one after the other, do not
      r.continuous = !/Android/i.test(navigator.userAgent);
      r.onspeechstart = () => { spoke = true; clearTimeout(timer.current); if (!words) timer.current = window.setTimeout(() => { if (rec.current === r && !words) noWords(); }, DEAF); };
      r.onresult = (e: any) => {
        if (rec.current !== r) return;
        if (!words && [...e.results].some((x: any) => x[0].transcript.trim())) { words = true; clearTimeout(timer.current); setMute(false); }
        // the reader typed in between: keep that, and add only what is said from here on
        if (written.current !== null && heard && now.current !== written.current) { before = now.current; skip = e.resultIndex || 0; }
        heard = true;
        quiet = 0;
        const said = join([...e.results].slice(skip).map((x: any) => x[0].transcript.trim()));
        written.current = add(before, mend(said));
        onText(written.current);
      };
      r.onerror = (e: any) => { failed = e.error || 'unknown'; };
      r.onend = () => {
        if (rec.current !== r) return;
        rec.current = null;
        clearTimeout(timer.current);
        if (local && spoke && !words && !failed) { noWords(); return; }
        const stop = !wanted.current || (failed && failed !== 'no-speech') || (!heard && ++quiet >= 2);
        if (!stop) { try { session(); return; } catch { failed = 'unknown'; } }
        wanted.current = false;
        setState('off');
        if (written.current) toText();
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
    setMute(false);
    const w = await whereFor(l);
    if (w === 'none') { setState('off'); setNote(WHY['language-not-supported']); }
    else if (w === 'device' || saved().service) listen(l, w === 'device');
    else setState('ask');
  };
  const agree = () => { save({ service: true }); listen(lang, false); };
  if (!Speech) return null;
  const on = state === 'on';
  return (
    <span className="ask-mic">
      <button ref={button} type="button" className={on ? 'on' : ''} aria-pressed={on} aria-label={on ? 'Stop listening' : 'Speak'} title={on ? 'Stop listening' : 'Speak'} data-testid="ask-mic"
        onClick={() => { if (on) { wanted.current = false; rec.current?.stop?.(); } else if (state === 'ask') setState('off'); else begin(guessLang(text)); }}>
        <svg viewBox="0 0 20 20" width="17" height="17" aria-hidden="true"><path d="M10 3a2.4 2.4 0 0 1 2.4 2.4v4.2a2.4 2.4 0 0 1-4.8 0V5.4A2.4 2.4 0 0 1 10 3zM5 9.4a5 5 0 0 0 10 0M10 14.4V17" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
      </button>
      {(note || state !== 'off') && (
        <span className="ask-mic-note" role="status" data-testid="ask-mic-note">
          {state === 'ask' && <>{mute && 'The speech pack of your browser wrote nothing. '}Your browser uses its own speech service for this: your voice is sent there (in Chrome, to Google). This page gets only the text. <button type="button" className="linkish" onClick={agree}>Turn on voice</button></>}
          {on && (mute ? <>I hear you, but the browser writes no words. Speak slowly, or type.</> : <>Listening. Press the button again to stop.</>)}
          {state === 'off' && note}
          {(on || state === 'ask') && <span className="ask-langs">{LANGS.map(([l, name]) => <button key={l} type="button" className="linkish" lang={l} aria-pressed={l === lang} onClick={() => { save({ lang: l }); if (l !== lang) begin(l); }}>{name}</button>)}</span>}
        </span>
      )}
    </span>
  );
}
