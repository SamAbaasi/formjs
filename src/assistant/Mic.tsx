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
import { useEffect, useRef, useState, type CSSProperties } from 'react';

const Speech: any = typeof window === 'undefined' ? null : (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
/** The languages Ask can read. */
type Lang = 'en' | 'fa';
const LANGS: Lang[] = ['en', 'fa'];
type Where = 'device' | 'service' | 'none';
/** `start`: the microphone is being opened, nothing is heard yet. */
type State = 'off' | 'ask' | 'start' | 'on';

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
  'no-speech': 'Microphone off: I heard nothing. Press the button and try again.', network: 'The speech service of the browser could not be reached. Please type.', 'language-not-supported': 'This browser cannot write down this language. Please type.'
};
const FAILED = 'Speech did not work in this browser. Please type.';
/** Some phones give the whole sentence again with every result: a result that begins with the one before replaces it. */
export const join = (parts: string[]) => parts.reduce<string[]>((out, p) => { const last = out.at(-1); return last && /Android/i.test(navigator.userAgent) && p.toLowerCase().startsWith(last.toLowerCase()) ? [...out.slice(0, -1), p] : [...out, p]; }, []).join(' ');
/** "Hide the comment" is often written down as "hi the comment" or "high the comment". */
export const mend = (said: string) => said.replace(/(^|[.,;]\s*|\b(?:and|then)\s+)(?:hi|high|height|hyde)(?=\s+(?:the|my|this|that|these|those)\b)/gi, '$1hide');
/** Words of nearly every Persian sentence here. Not the ones that sound like an English word, such as "to", "in" or "man". */
const COMMON = new Set(('را رو از که یا تا است هست هستش نیست بود نبود باشد باشه نباشد نباشه شد شود بشه نشود نشه شده کن کنید کنم کند کنه نکن نکنید بکن بکنید کرد بده بدهید نده وقتی اگر اگه زمانی هنگامی موقعی مگر '
  + 'همه هیچ فقط اما ولی چه چی چیست چیه چرا چطور چطوری چگونه کجا کدام کدوم برای روی باید نباید نشان نشون مخفی پنهان قفل اجباری اختیاری الزامی خالی پر باز بسته برابر مساوی بیشتر کمتر بزرگتر کوچکتر بالای زیر '
  + 'مقدار قانون شرط بذار بگذار حذف اضافه نمایش ببین بگو می نمی میخوام میخواهم خواهم سلام ممنون لطفا بله نه قبلی همین اون آن چند یک').split(' '));
/** English that was heard as Persian gives these too ("can", "as", "may", "row", "should", "on", "but"): alone they prove nothing, and they count half. */
const DOUBTFUL = new Set('کن از می رو که تا نه پر باز بود شد شود بشه آن اون چه چی یک هست'.split(' '));
/** How sure is it that a sentence is Persian? 0: no word that only Persian has. */
const persianIn = (fa: string) => {
  const found = fa.replace(/ي/g, 'ی').replace(/ك/g, 'ک').split(/[\s\u200c.,،؛؟!?]+/).filter((w) => COMMON.has(w));
  const half = found.filter((w) => DOUBTFUL.has(w)).length;
  return found.length > half ? found.length - half / 2 : 0;
};
/**
 * Which of the two understood? English makes the Persian one write nothing, or English words in Persian letters; Persian
 * makes the English one write nonsense. Once English words are on the screen, one common Persian word is not enough to replace them.
 */
export const spokenLang = (en: string, fa: string, shown = false): Lang | null => {
  if (fa.trim() && (!en.trim() || persianIn(fa) >= (shown ? 2 : 1))) return 'fa';
  return en.trim() ? 'en' : null;
};
/** Only a browser that takes a microphone track can listen in two languages. */
const canBoth = () => 'processLocally' in Speech.prototype && !/Android/i.test(navigator.userAgent) && !!navigator.mediaDevices?.getUserMedia;
/** This long without a sound: say so, the microphone may be muted or the wrong one. */
const SILENT = 5000;
const BARS = [.55, .85, 1, .8, .5];
/** Shows on `box` how loud it is, as the CSS variable --loud from 0 to 1. `last` is when something was heard. Gives back how to end it. */
function meter(track: MediaStreamTrack, box: () => HTMLElement | null, last: { current: number }, silent: (yes: boolean) => void) {
  const Ctx = window.AudioContext || (window as any).webkitAudioContext;
  if (!Ctx) return () => {};
  const sound = new MediaStream([track]), ctx: AudioContext = new Ctx(), ear = ctx.createAnalyser(), wave = new Float32Array(ear.fftSize = 1024);
  ctx.createMediaStreamSource(sound).connect(ear);
  ctx.resume().catch(() => {});
  last.current = Date.now();
  let told = false;
  const every = window.setInterval(() => {
    ear.getFloatTimeDomainData(wave);
    const loud = Math.min(1, Math.sqrt(wave.reduce((a, x) => a + x * x, 0) / wave.length) * 9);
    box()?.style.setProperty('--loud', loud.toFixed(2));
    // a level that is not running measures nothing
    if (loud > .03 || ctx.state !== 'running') last.current = Date.now();
    const now = Date.now() - last.current > SILENT;
    if (now !== told) silent(told = now);
  }, 90);
  return () => { clearInterval(every); box()?.style.removeProperty('--loud'); ctx.close().catch(() => {}); };
}
/** The words of one recognizer alone may be the other language, heard wrong: they wait this long for the other one. */
const HOLD = 700;
/** So long after a finished sentence the other recognizer may still write the same sound down. */
const LATE = 1500;
const OFF = 'Microphone off.';
const OFF_ALONE = 'Microphone off: the browser stopped it, as it does after a silence. Press the button to go on.';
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
  /** no sound arrives */
  const [silent, setSilent] = useState(false);
  /** there is a sound level to show */
  const [bars, setBars] = useState(false);
  /** "Microphone off", for a moment after it was on */
  const [bye, setBye] = useState('');
  const byeTimer = useRef(0);
  const box = useRef<HTMLSpanElement>(null);
  const lastSound = useRef(0);
  /** the button was pressed, the last words are still being written */
  const [ending, setEnding] = useState(false);
  const rec = useRef<any>(null);
  const wanted = useRef(false);
  const now = useRef(text);
  const written = useRef<string | null>(null);
  now.current = text;

  const timer = useRef(0);
  const button = useRef<HTMLButtonElement>(null);
  const off = () => { wanted.current = false; clearTimeout(timer.current); const r = rec.current; rec.current = null; r?.abort?.(); };
  useEffect(() => () => { off(); clearTimeout(byeTimer.current); }, []);
  const live = () => setState((x) => (x === 'start' ? 'on' : x));
  const ended = (text: string) => { setBye(text); clearTimeout(byeTimer.current); byeTimer.current = window.setTimeout(() => setBye(''), 6000); };
  /** It is off: why, when it was not the button. */
  const over = (failed: string, alone: boolean) => {
    if (failed && failed !== 'aborted' && (!written.current || (alone && failed !== 'no-speech'))) setNote(WHY[failed] || FAILED);
    else ended(alone ? OFF_ALONE : OFF);
  };
  const opening = () => { setNote(''); setBye(''); setMute(false); setSilent(false); setBars(false); setEnding(false); setState('start'); };
  // the question was sent, or the line was cleared: what comes next is not part of it
  useEffect(() => { if (state === 'on' && !text && written.current) { off(); setState('off'); ended(OFF); } }, [text]);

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
    opening();
    wanted.current = true;
    written.current = null;
    let before = now.current;
    let picked: Lang | null = null;
    let settled: Lang | null = null;
    let held = 0;
    let failed = '';
    let tracks: MediaStreamTrack[] = [];
    let noMeter = () => {};
    const ears = LANGS.map((l) => ({ l, r: null as any, done: '', live: '', skip: 0, count: 0, quiet: 0, final: false, out: false, late: '', lateAt: 0 }));
    let closed: { l: Lang; at: number } | null = null;
    const free = () => { clearTimeout(timer.current); clearTimeout(held); noMeter(); tracks.forEach((t) => t.stop()); };
    const finish = () => {
      const alone = wanted.current;
      // words that still waited for the other language
      if (!picked) show(true);
      rec.current = null;
      wanted.current = false;
      free();
      setState('off');
      if (written.current) toText();
      over(failed, alone);
    };
    /** From here on only this language: it was heard, or the reader changed its text by hand. */
    const settle = (l: Lang) => { settled = l; ears.forEach((e) => { if (e.l !== l) { e.out = true; e.r?.abort(); } }); };
    const show = (late = false) => {
      const [en, fa] = ears.map((e) => add(e.done, e.live));
      const l = settled || spokenLang(en, fa, picked === 'en');
      if (!l) return;
      const sure = l === 'fa' && persianIn(fa) >= 2;
      if (!picked && !settled && !late && !sure) { held ||= window.setTimeout(() => { held = 0; if (rec.current === hub && !picked) { show(true); close(); } }, HOLD); return; }
      clearTimeout(held);
      held = 0;
      // typed while the words were waiting
      if (!picked) before = now.current;
      picked = l;
      // not on the first Persian letters: the English recognizer may only be slower
      if (sure && !settled) settle(l);
      written.current = now.current = add(before, mend(l === 'en' ? en : fa));
      lastSound.current = Date.now();
      setMute(false);
      onText(written.current);
    };
    /** A sentence is finished, and the other language has nothing to say about it: it stays, and the next one may be in the other language. */
    const close = () => {
      const [en, fa] = ears;
      const none = (e: (typeof ears)[number]) => !e.done && !e.live;
      if (settled || !picked || !(picked === 'en' ? en.final && (none(fa) || (fa.final && !persianIn(add(fa.done, fa.live)))) : fa.final && (none(en) || en.final))) return;
      before = written.current!;
      ears.forEach((x) => { x.done = x.live = x.late = ''; x.final = false; x.skip = x.count; });
      closed = { l: picked, at: Date.now() };
      if (picked === 'fa') picked = null;
    };
    const hub = {
      stop: () => { ears.forEach((e) => e.r?.stop()); timer.current = window.setTimeout(() => { if (rec.current === hub) { ears.forEach((e) => e.r?.abort()); finish(); } }, 3000); },
      abort: () => { ears.forEach((e) => e.r?.abort()); free(); }
    };
    rec.current = hub;
    const hear = (ear: (typeof ears)[number], track: MediaStreamTrack) => {
      const r = new Speech();
      let heard = false;
      let error = '';
      ear.r = r;
      ear.skip = ear.count = ear.lateAt = 0;
      ear.late = '';
      r.lang = tagOf(ear.l);
      r.interimResults = true;
      r.continuous = true;
      r.onstart = () => { if (rec.current === hub) live(); };
      r.onspeechstart = () => { if (rec.current !== hub) return; live(); if (!wanted.current) return; clearTimeout(timer.current); if (written.current === null) timer.current = window.setTimeout(() => { if (rec.current === hub && written.current === null) setMute(true); }, DEAF); };
      r.onresult = (e: any) => {
        if (rec.current !== hub || ear.out) return;
        live();
        ear.count = e.results.length;
        // the reader typed in between: keep that, and add only what is said from here on, in the same language
        if (written.current !== null && now.current !== written.current) {
          if (picked) settle(picked);
          if (ear.out) return;
          before = written.current = now.current;
          const from = Math.max(ear.skip, e.resultIndex || 0);
          ears.forEach((x) => { x.done = x.live = ''; x.final = false; x.skip = x.count; });
          ear.skip = from;
        }
        const said = () => join([...e.results].slice(ear.skip).map((x: any) => x[0].transcript.trim()));
        // the sentence before, once more, from the slower one: not a new one, unless it goes on
        if (ear.late && ear.count > ear.lateAt) { ear.skip = Math.max(ear.skip, ear.lateAt); ear.late = ''; }
        ear.live = said();
        if (!ear.live.trim()) return;
        if (closed && closed.l !== ear.l && !settled && (Date.now() - closed.at < LATE || ear.live === ear.late) && !(ear.l === 'fa' && persianIn(ear.live) >= 2)) {
          ear.late = ear.live; ear.lateAt = ear.count; ear.live = '';
          return;
        }
        ear.final = !!e.results[ear.count - 1].isFinal;
        heard = true;
        ears.forEach((x) => { x.quiet = 0; });
        // after the button was pressed the timer ends a recognizer that never does
        if (wanted.current) clearTimeout(timer.current);
        setMute(false);
        show();
        close();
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
      try { noMeter = meter(tracks[0], () => box.current, lastSound, setSilent); setBars(true); } catch { /* it works without the level */ }
      ears.forEach((e, i) => hear(e, tracks[i]));
    } catch { if (rec.current === hub) begin(first, true); }
  };
  const listen = (l: Lang, local: boolean) => {
    off();
    setHere(local);
    opening();
    wanted.current = true;
    written.current = null;
    let quiet = 0;
    let words = false;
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
      r.onstart = () => { if (rec.current === r) live(); };
      r.onspeechstart = () => { if (rec.current !== r) return; spoke = true; live(); clearTimeout(timer.current); if (!words) timer.current = window.setTimeout(() => { if (rec.current === r && !words) noWords(); }, DEAF); };
      r.onresult = (e: any) => {
        if (rec.current !== r) return;
        live();
        if (!words && [...e.results].some((x: any) => x[0].transcript.trim())) { words = true; clearTimeout(timer.current); setMute(false); }
        // the reader typed in between: keep that, and add only what is said from here on
        if (written.current !== null && heard && now.current !== written.current) { before = now.current; skip = e.resultIndex || 0; }
        heard = true;
        quiet = 0;
        const said = join([...e.results].slice(skip).map((x: any) => x[0].transcript.trim()));
        // `now` too: the next words may come before the page has drawn these, and that is not the reader typing
        written.current = now.current = add(before, mend(said));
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
        const alone = wanted.current;
        wanted.current = false;
        setState('off');
        if (written.current) toText();
        over(failed, alone);
      };
      r.start();
    };
    try { session(); } catch { off(); setState('off'); setNote(FAILED); }
  };
  const begin = async (l: Lang, one = false) => {
    off();
    setNote('');
    setBye('');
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
  const busy = on || state === 'start';
  const label = on ? 'Turn the microphone off' : busy ? 'Cancel' : 'Speak: turn the microphone on';
  const press = () => {
    if (on) { wanted.current = false; setEnding(true); rec.current?.stop?.(); }
    else if (busy) { off(); setState('off'); ended(OFF); }
    else if (state === 'ask') setState('off');
    else begin(guessLang(text));
  };
  return (
    <span className="ask-mic" ref={box}>
      <button ref={button} type="button" className={on ? 'on' : busy ? 'start' : ''} aria-pressed={busy} aria-label={label} title={label} data-testid="ask-mic" onClick={press}>
        {on ? <svg viewBox="0 0 20 20" width="17" height="17" aria-hidden="true"><rect x="5" y="5" width="10" height="10" rx="1.6" fill="currentColor" /></svg>
          : <svg viewBox="0 0 20 20" width="17" height="17" aria-hidden="true"><path d="M10 3a2.4 2.4 0 0 1 2.4 2.4v4.2a2.4 2.4 0 0 1-4.8 0V5.4A2.4 2.4 0 0 1 10 3zM5 9.4a5 5 0 0 0 10 0M10 14.4V17" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>}
      </button>
      {(note || bye || state !== 'off') && (
        <span className="ask-mic-note" role="status" data-testid="ask-mic-note">
          {state === 'ask' && <>{mute && 'The speech pack of your browser wrote nothing. '}Your browser uses its own speech service for this: your voice is sent there (in Chrome, to Google). This page gets only the text. <button type="button" className="linkish" onClick={agree}>Turn on voice</button>{pack && <> or <button type="button" className="linkish" onClick={() => { save({ device: true }); listen(lang, true); }}>only {lang === 'fa' ? 'Persian' : 'English'}, on this device</button></>}</>}
          {state === 'start' && <><b>Opening the microphone…</b> If your browser asks, allow it.</>}
          {on && <>
            <span className="mic-on"><b>Microphone on</b>{bars && <span className="mic-bars" aria-hidden="true">{BARS.map((h, i) => <i key={i} style={{ '--h': h } as CSSProperties} />)}</span>}</span>
            {ending ? <>Stopping… The last words are still being written.</> : mute ? <>I hear you, but the browser writes no words. Speak slowly, or type.</> : silent ? <>I hear nothing. Speak, or check which microphone your browser uses.</> : <>Speak now. Press the red square to stop.</>}
            <span className="mic-where">{here ? 'Your voice stays on this device.' : <>Your voice goes to the speech service of your browser. <button type="button" className="linkish" onClick={() => { off(); save({ service: false, device: false }); setState('off'); setNote('Voice is off. The button asks you again next time.'); }} data-testid="ask-voice-off">Do not use it any more</button></>}</span>
          </>}
          {state === 'off' && (note || bye)}
        </span>
      )}
    </span>
  );
}
