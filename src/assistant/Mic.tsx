/**
 * Speak instead of type. What is said is added to the text that is already there, until the button is pressed again.
 * The browser has its own speech service for this (Chrome sends the sound to Google), so the reader is asked first.
 * A browser that already has a speech pack for the language works on the device. This page never asks for that pack:
 * in Chrome on macOS (2026-12, real microphone) nothing was written any more after `install()`, on the device or by
 * the service, while the same sentence came out right in a profile without the pack. Where a pack is there and
 * writes nothing, the reader is told and offered the service.
 * There is no language to choose. A recognizer must be told one. Chrome can give one microphone to two of them at once, so there
 * both write, and the text of the one that understood is shown. Elsewhere it is English.
 */
import { useEffect, useRef, useState } from 'react';

const Speech: any = typeof window === 'undefined' ? null : (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
/** The languages Ask can read. */
type Lang = 'en' | 'fa';
const LANGS: Lang[] = ['en', 'fa'];
type Where = 'device' | 'service' | 'none';
type State = 'off' | 'ask' | 'on';

const mine = () => (typeof navigator === 'undefined' ? [] : [...(navigator.languages || [navigator.language])]);
const tagOf = (l: Lang) => mine().find((x) => x.toLowerCase().startsWith(`${l}-`)) || (l === 'fa' ? 'fa-IR' : 'en-US');
/** Such a reader gets a Persian example too. UTC+3:30 is used only where most people speak Persian. */
export const readsPersian = () => mine().some((x) => /^fa\b/i.test(x)) || new Date().getTimezoneOffset() === -210;
const KEY = 'fg-speech';
const saved = (): { service?: boolean; device?: boolean; deaf?: number } => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } };
const save = (x: object) => { try { localStorage.setItem(KEY, JSON.stringify({ ...saved(), ...x })); } catch { /* private window */ } };

/** One recognizer must be told its language: Persian after Persian text, English otherwise. */
const guessLang = (text: string): Lang => (/[\u0600-\u06FF]/.test(text) ? 'fa' : 'en');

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
/** Words of nearly every Persian sentence here. Not the ones that sound like an English word, such as "to", "in" or "man". */
const COMMON = new Set(('را رو از که یا تا است هست هستش نیست بود نبود باشد باشه نباشد نباشه شد شود بشه نشود نشه شده کن کنید کنم کند کنه نکن نکنید بکن بکنید کرد بده بدهید نده وقتی اگر اگه زمانی هنگامی موقعی مگر '
  + 'همه هیچ فقط اما ولی چه چی چیست چیه چرا چطور چطوری چگونه کجا کدام کدوم برای روی باید نباید نشان نشون مخفی پنهان قفل اجباری اختیاری الزامی خالی پر باز بسته برابر مساوی بیشتر کمتر بزرگتر کوچکتر بالای زیر '
  + 'مقدار فیلد فرم قانون شرط بذار بگذار حذف اضافه نمایش ببین بگو می نمی میخوام میخواهم خواهم سلام ممنون لطفا بله نه قبلی همین اون آن چند یک').split(' '));
/** How many words of a sentence are common Persian ones. */
const common = (fa: string) => fa.replace(/ي/g, 'ی').replace(/ك/g, 'ک').split(/[\s\u200c.,،؛؟!?]+/).filter((w) => COMMON.has(w)).length;
/**
 * Which of the two understood? English makes the Persian one write nothing, or no common word; Persian makes the
 * English one write nonsense. Once English words are on the screen, one common Persian word is not enough to replace them.
 */
export const spokenLang = (en: string, fa: string, shown = false): Lang | null => {
  if (fa.trim() && (!en.trim() || common(fa) > (shown ? 1 : 0))) return 'fa';
  return en.trim() ? 'en' : null;
};
/** Only a browser that takes a microphone track can listen in two languages. */
const canBoth = () => 'processLocally' in Speech.prototype && !/Android/i.test(navigator.userAgent) && !!navigator.mediaDevices?.getUserMedia;
/** English words alone may be Persian that was heard wrong: they wait this long for the Persian ones. */
const HOLD = 700;
const add = (a: string, b: string) => [a.trim(), b.trim()].filter(Boolean).join(' ');

export function Mic({ text, onText }: { text: string; onText: (text: string) => void }) {
  const [state, setState] = useState<State>('off');
  const [note, setNote] = useState('');
  const [lang, setLang] = useState<Lang>('en');
  const [mute, setMute] = useState(false);
  /** The browser has a speech pack for the language: the voice can stay on the device, in that one language. */
  const [pack, setPack] = useState(false);
  /** the sound stays on the device now */
  const [here, setHere] = useState(false);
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
  const listenBoth = async (first: Lang) => {
    off();
    setHere(false);
    setNote('');
    setMute(false);
    wanted.current = true;
    written.current = null;
    let before = now.current;
    let picked: Lang | null = null;
    let settled: Lang | null = null;
    let held = 0;
    let failed = '';
    let tracks: MediaStreamTrack[] = [];
    const ears = LANGS.map((l) => ({ l, r: null as any, done: '', live: '', skip: 0, count: 0, quiet: 0, out: false }));
    const free = () => { clearTimeout(timer.current); clearTimeout(held); tracks.forEach((t) => t.stop()); };
    const finish = () => {
      rec.current = null;
      wanted.current = false;
      free();
      setState('off');
      if (written.current) toText(); else if (failed) setNote(WHY[failed] || FAILED);
    };
    /** From here on only this language: it was heard, or the reader changed its text by hand. */
    const settle = (l: Lang) => { settled = l; ears.forEach((e) => { if (e.l !== l) { e.out = true; e.r?.abort(); } }); };
    const show = (late = false) => {
      const [en, fa] = ears.map((e) => add(e.done, e.live));
      const l = settled || spokenLang(en, fa, picked === 'en');
      if (!l) return;
      if (l === 'en' && !picked && !late) { held ||= window.setTimeout(() => { if (rec.current === hub && !picked) show(true); }, HOLD); return; }
      picked = l;
      if (l === 'fa' && !settled) settle(l);
      written.current = now.current = add(before, mend(l === 'en' ? en : fa));
      onText(written.current);
    };
    const hub = {
      stop: () => { ears.forEach((e) => e.r?.stop()); timer.current = window.setTimeout(() => { if (rec.current === hub) { ears.forEach((e) => e.r?.abort()); finish(); } }, 3000); },
      abort: () => { ears.forEach((e) => e.r?.abort()); free(); }
    };
    rec.current = hub;
    setState('on');
    const hear = (ear: (typeof ears)[number], track: MediaStreamTrack) => {
      const r = new Speech();
      let heard = false;
      let error = '';
      ear.r = r;
      ear.skip = ear.count = 0;
      r.lang = tagOf(ear.l);
      r.interimResults = true;
      r.continuous = true;
      r.onspeechstart = () => { clearTimeout(timer.current); if (written.current === null) timer.current = window.setTimeout(() => { if (rec.current === hub && written.current === null) setMute(true); }, DEAF); };
      r.onresult = (e: any) => {
        if (rec.current !== hub || ear.out) return;
        ear.count = e.results.length;
        // the reader typed in between: keep that, and add only what is said from here on, in the same language
        if (written.current !== null && picked && now.current !== written.current) {
          settle(picked);
          if (ear.out) return;
          before = now.current;
          ear.done = '';
          ear.skip = e.resultIndex || 0;
        }
        ear.live = join([...e.results].slice(ear.skip).map((x: any) => x[0].transcript.trim()));
        if (!ear.live.trim()) return;
        heard = true;
        ears.forEach((x) => { x.quiet = 0; });
        clearTimeout(timer.current);
        setMute(false);
        show();
        // a finished English sentence, and nothing in Persian: it stays, and the next one may be Persian
        if (!settled && picked === 'en' && ear.l === 'en' && e.results[ear.count - 1].isFinal && !ears[1].live && !ears[1].done) {
          before = written.current!;
          ears.forEach((x) => { x.done = x.live = ''; x.skip = x.count; });
        }
      };
      r.onerror = (e: any) => { error = e.error || 'unknown'; };
      r.onend = () => {
        if (rec.current !== hub || ear.r !== r) return;
        ear.done = add(ear.done, ear.live);
        ear.live = '';
        ear.r = null;
        if (error && error !== 'aborted') failed = error;
        const stop = !wanted.current || ear.out || (error && error !== 'no-speech') || (!heard && ++ear.quiet >= 2);
        if (!stop) { try { hear(ear, track); return; } catch { failed = 'unknown'; ear.r = null; } }
        if (ears.every((x) => !x.r)) finish();
      };
      r.start(track);
    };
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      tracks = stream.getAudioTracks();
      if (rec.current !== hub) { free(); return; }
      tracks.push(tracks[0].clone());
      ears.forEach((e, i) => hear(e, tracks[i]));
    } catch { if (rec.current === hub) begin(first, true); }
  };
  const listen = (l: Lang, local: boolean) => {
    off();
    setHere(local);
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
      save({ deaf: Date.now(), device: false });
      setPack(false);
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
  const begin = async (l: Lang, one = false) => {
    off();
    setNote('');
    setLang(l);
    setMute(false);
    if (!one && saved().service && canBoth()) { listenBoth(l); return; }
    const w = await whereFor(l);
    setPack(w === 'device');
    if (!one && w === 'device' && canBoth() && !saved().device) { setState('ask'); return; }
    if (w === 'none') { setState('off'); setNote(WHY['language-not-supported']); }
    else if (w === 'device' || saved().service) listen(l, w === 'device');
    else setState('ask');
  };
  const agree = () => { save({ service: true, device: false }); if (canBoth()) listenBoth(lang); else listen(lang, false); };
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
          {state === 'ask' && <>{mute && 'The speech pack of your browser wrote nothing. '}Your browser uses its own speech service for this: your voice is sent there (in Chrome, to Google). This page gets only the text. <button type="button" className="linkish" onClick={agree}>Turn on voice</button>{pack && <> or <button type="button" className="linkish" onClick={() => { save({ device: true }); listen(lang, true); }}>only {lang === 'fa' ? 'Persian' : 'English'}, on this device</button></>}</>}
          {on && (mute ? <>I hear you, but the browser writes no words. Speak slowly, or type.</> : <>Listening {here ? 'on this device' : 'through the speech service of your browser'}. Press the button again to stop. {!here && <button type="button" className="linkish" onClick={() => { off(); save({ service: false, device: false }); setState('off'); setNote('Voice is off. The button asks you again next time.'); }} data-testid="ask-voice-off">Turn voice off</button>}</>)}
          {state === 'off' && note}
        </span>
      )}
    </span>
  );
}
