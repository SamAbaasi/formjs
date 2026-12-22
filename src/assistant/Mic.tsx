/**
 * Speak instead of type. Only where the browser turns speech into text on the device itself
 * (`processLocally`): there the sound never leaves the computer. Anywhere else there is no button.
 */
import { useEffect, useRef, useState } from 'react';

const Speech: any = typeof window === 'undefined' ? null : (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
const LOCAL = { langs: ['en-US'], processLocally: true };
type State = 'none' | 'ready' | 'needs' | 'ask' | 'loading' | 'on';

const WHY: Record<string, string> = {
  'not-allowed': 'The browser did not allow the microphone.', 'audio-capture': 'No microphone was found.', 'no-speech': 'I heard nothing. Try again.'
};

export function Mic({ onText }: { onText: (text: string) => void }) {
  const [state, setState] = useState<State>('none');
  const [note, setNote] = useState('');
  const rec = useRef<any>(null);
  const live = useRef(true);

  useEffect(() => {
    live.current = true;
    if (Speech && 'processLocally' in Speech.prototype && typeof Speech.available === 'function') {
      Promise.resolve(Speech.available(LOCAL)).then((a: string) => { if (live.current) setState(a === 'available' ? 'ready' : a === 'downloadable' || a === 'downloading' ? 'needs' : 'none'); }).catch(() => {});
    }
    return () => { live.current = false; rec.current?.abort?.(); };
  }, []);

  const listen = () => {
    setNote('');
    const r = new Speech();
    rec.current = r;
    r.lang = 'en-US';
    r.processLocally = true;
    r.interimResults = true;
    r.onresult = (e: any) => onText([...e.results].map((x: any) => x[0].transcript).join('').trim());
    r.onerror = (e: any) => { if (live.current && e.error !== 'aborted') setNote(WHY[e.error] || 'Speech did not work in this browser. Please type.'); };
    r.onend = () => { if (live.current) setState('ready'); };
    try { r.start(); setState('on'); } catch { setState('ready'); setNote('Speech did not work in this browser. Please type.'); }
  };
  const install = async () => {
    setState('loading');
    const done = await Promise.race([Promise.resolve(Speech.install(LOCAL)).catch(() => false), new Promise((x) => setTimeout(() => x(false), 180_000))]);
    if (!live.current) return;
    if (done) listen(); else { setState('needs'); setNote('The browser could not get its speech pack. Please type.'); }
  };
  if (state === 'none') return null;
  return (
    <span className="ask-mic">
      <button type="button" className={state === 'on' ? 'on' : ''} aria-pressed={state === 'on'} aria-label={state === 'on' ? 'Stop listening' : 'Speak'} title={state === 'on' ? 'Stop listening' : 'Speak (English)'} disabled={state === 'loading'} data-testid="ask-mic"
        onClick={() => { if (state === 'on') rec.current?.stop(); else if (state === 'needs') { setNote(''); setState('ask'); } else if (state === 'ask') setState('needs'); else listen(); }}>
        <svg viewBox="0 0 20 20" width="17" height="17" aria-hidden="true"><path d="M10 3a2.4 2.4 0 0 1 2.4 2.4v4.2a2.4 2.4 0 0 1-4.8 0V5.4A2.4 2.4 0 0 1 10 3zM5 9.4a5 5 0 0 0 10 0M10 14.4V17" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
      </button>
      {(note || state === 'ask' || state === 'loading' || state === 'on') && (
        <span className="ask-mic-note" role="status" data-testid="ask-mic-note">
          {state === 'ask' ? <>Your browser can write down what you say on this device, so the sound is not sent anywhere. It first downloads its own English pack. <button type="button" className="linkish" onClick={install}>Download and speak</button></>
            : state === 'loading' ? 'The browser is getting its English pack. You can go on typing.' : state === 'on' ? 'Listening, in English…' : note}
        </span>
      )}
    </span>
  );
}
