/** The "Ask" button in the top bar. The panel and its engine load on the first click. */
import { lazy, Suspense, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

const load = () => import('./AskPanel');
const AskPanel = lazy(load);

export function AskButton() {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button ref={button} type="button" className="search-btn ask-btn" aria-expanded={open} aria-label="Ask the guide" onClick={() => setOpen((o) => !o)} onPointerEnter={() => load().catch(() => {})} data-testid="ask-open">
        <svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true"><path d="M3 4.5h14v9H9l-4 3.2v-3.2H3z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" /></svg>
        <span className="search-btn-text">Ask</span>
      </button>
      {/* in <body>: the top bar's blur would otherwise become the box that "fixed" is measured from */}
      {open && createPortal(<Suspense fallback={null}><AskPanel onClose={() => { setOpen(false); button.current?.focus(); }} /></Suspense>, document.body)}
    </>
  );
}
