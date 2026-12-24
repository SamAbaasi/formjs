/**
 * Ask: a button in the top bar and a round one at the bottom right, both open the same panel.
 * The panel and its engine load on the first click. On a page the reader has not had it on yet,
 * one line says what it can do there; closing it, or using Ask once, ends that.
 */
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from '../router';
import { hintFor, hintSeen, markHint } from './hints';
import { ASK_EVENT } from './openAsk';
import './askFloat.css';

const load = () => import('./AskPanel');
const AskPanel = lazy(load);
const HINT_AFTER = 5000;

const Bubble = ({ size }: { size: number }) => <svg viewBox="0 0 20 20" width={size} height={size} aria-hidden="true"><path d="M3 4.5h14v9H9l-4 3.2v-3.2H3z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" /></svg>;

export function AskButton() {
  const { path } = useRouter();
  const [open, setOpen] = useState<false | 'ask' | 'form' | 'last'>(false);
  const [hint, setHint] = useState(false);
  const from = useRef<HTMLElement | null>(null);
  const float = useRef<HTMLButtonElement>(null);
  const h = hintFor(path);
  const quiet = path === '/components' && window.matchMedia?.('(max-width: 700px)').matches; // it would lie on the running components

  useEffect(() => {
    setHint(false);
    if (!h || open || quiet || hintSeen(h.section)) return;
    let t = 0;
    const show = () => {
      // one note at a time: the Studio has its own
      if (document.querySelector('[data-testid=hint]') || document.hidden) { t = window.setTimeout(show, 2000); return; }
      setHint(true);
    };
    t = window.setTimeout(show, HINT_AFTER);
    return () => window.clearTimeout(t);
  }, [h?.section, !!open, quiet]);

  const start = (tab: 'ask' | 'form' | 'last', e?: { currentTarget: HTMLElement }) => { from.current = e?.currentTarget || null; markHint('*'); setHint(false); setOpen(tab); };
  const close = () => { setOpen(false); requestAnimationFrame(() => (from.current?.isConnected ? from.current : float.current)?.focus()); };
  useEffect(() => {
    const ask = (e: Event) => { const { tab, from: el } = (e as CustomEvent).detail; start(tab, el && { currentTarget: el }); };
    window.addEventListener(ASK_EVENT, ask);
    return () => window.removeEventListener(ASK_EVENT, ask);
  }, []);
  const warm = () => { load().catch(() => {}); };

  return (
    <>
      <button type="button" className="search-btn ask-btn" aria-expanded={!!open} aria-label="Ask the guide" onClick={(e) => (open ? close() : start('last', e))} onPointerEnter={warm} data-testid="ask-open">
        <Bubble size={15} />
        <span className="search-btn-text">Ask</span>
      </button>
      {/* in <body>: the top bar's blur would otherwise become the box that "fixed" is measured from. Not in the HTML of the build, which has no document. */}
      {typeof document !== 'undefined' && createPortal(
        <>
          {!open && (
            <div className="ask-float">
              {hint && h && (
                <div className="ask-hint" role="status" data-testid="ask-hint">
                  <p>{h.text}</p>
                  <button type="button" className="linkish" onClick={() => start(h.tab)} data-testid="ask-hint-go">{h.action}</button>
                  <button type="button" className="ask-hint-x" aria-label="Close this note" onClick={() => { markHint(h.section); setHint(false); }} data-testid="ask-hint-close">×</button>
                </div>
              )}
              <button ref={float} type="button" className="ask-round" aria-label="Open Ask" title="Ask the guide" onClick={() => start('last')} onPointerEnter={warm} data-testid="ask-float"><Bubble size={22} /></button>
            </div>
          )}
          {open && <Suspense fallback={null}><AskPanel start={open === 'last' ? undefined : open} onClose={close} /></Suspense>}
        </>, document.body)}
    </>
  );
}
