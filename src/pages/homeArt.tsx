/** The drawings of the home page. Plain SVG in the colours of the site; the big one reacts to clicks. */
import { useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import { sinceFirstPaint } from '../static';
import { useScene } from './useScene';

const press = (fn: () => void) => ({ onClick: fn, onKeyDown: (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(); } } });

/** When a part of the drawing appears, in ms after the page. */
const at = (ms: number, how = 'ha-up') => ({ className: how, style: { '--at': `${ms}ms` } as CSSProperties });

/**
 * A form that grows out of a book: a rule reads one field and locks another, and one field is the reader's own.
 * The drawing makes itself: the book opens, the form comes out of it, the rule finds its field. This is what Home shows
 * while its scripts load, and nobody waits for it: the text beside it is there at once.
 */
export function HeroArt() {
  const [closed, setClosed] = useState(true);
  const [stars, setStars] = useState(3);
  // The published HTML has this drawing already, and it began to draw itself there: go on from the same moment.
  const [since] = useState(sinceFirstPaint);
  const [mine, setMine] = useState(false);
  // the drawing makes itself first; then the stars go up and down, and the rule follows the status
  const { ref, stop } = useScene<HTMLDivElement>(async (wait) => {
    for (const n of [4, 5]) { setStars(n); await wait(650); }
    await wait(1300); setClosed(false); await wait(700);
    for (const n of [4, 3, 2]) { setStars(n); await wait(650); }
    await wait(1300); setClosed(true); await wait(900);
    setStars(3); await wait(1500);
  }, 3400);
  const use = (fn: () => void) => press(() => { stop(); setMine(true); fn(); });
  return (
    <div className="ha" ref={ref}>
      <svg viewBox="0 0 560 476" className={closed ? 'ha-svg closed' : 'ha-svg'} style={{ '--ha-t': `${Math.round(since)}ms` } as CSSProperties} role="group" aria-label="A form with a rule: when Status is Closed, the due date is locked">
        <defs>
          <marker id="ha-tip" viewBox="0 0 12 12" refX="9" refY="6" markerWidth="11" markerHeight="11" markerUnits="userSpaceOnUse" orient="auto-start-reverse"><path d="M2 2 9.5 6 2 10" className="ha-line" /></marker>
          <clipPath id="ha-out"><path d="M92-20H508V374c-74-20-150-14-208 22-58-36-134-42-208-22z" /></clipPath>
        </defs>
        <ellipse cx="300" cy="452" rx="236" ry="17" className="ha-shadow" />
        <g>
          <path d="M520 380c-78-22-160-16-220 22v66c60-30 142-34 220-16z" fill="var(--primary)" />
          <path d="M508 366c-74-20-150-14-208 22v70c58-30 134-34 208-18z" fill="#FDFBF7" stroke="#D9D4C8" />
          <path d="M336 396c48-18 98-21 148-12M336 414c48-18 98-21 148-12M336 432c30-11 60-15 92-14" className="ha-print" />
          <path d="M452 357v44l9-8 9 8v-42z" fill="var(--ok)" />
        </g>
        <g className="ha-leaf">
          <path d="M80 380c78-22 160-16 220.5 22v66c-60.5-30-142.5-34-220.5-16z" fill="var(--primary)" />
          <path d="M92 366c74-20 150-14 208 22v70c-58-30-134-34-208-18z" fill="#fff" stroke="#D9D4C8" />
          <path d="M116 384c50-9 100-6 148 12M116 402c50-9 100-6 148 12M116 420c40-7 74-6 108 3" className="ha-print" />
          <g className="ha-cover"><path d="M80 366c78-22 160-16 220.5 22v80c-60.5-30-142.5-34-220.5-16z" fill="var(--primary)" /><rect x="172" y="386" width="36" height="36" rx="9" fill="none" stroke="#fff" strokeWidth="4" /><rect x="181" y="395" width="18" height="18" rx="4" fill="#fff" /></g>
        </g>
        <g clipPath="url(#ha-out)"><g className="ha-form">
          <rect x="196" y="24" width="222" height="330" rx="14" fill="#E9E3D6" transform="translate(5 7)" />
          <rect x="196" y="24" width="222" height="330" rx="14" fill="#fff" stroke="#D9D4C8" />
          <text x="214" y="58" className="ha-title">Service request</text>
          <g {...at(1000)}>
            <text x="214" y="90" className="ha-label">Status</text>
            <g role="button" tabIndex={0} className="ha-hit" aria-label={`Status is ${closed ? 'Closed' : 'Open'}. Change it.`} data-testid="hero-status" {...use(() => setClosed(!closed))}>
              <rect x="214" y="98" width="186" height="40" rx="7" fill="#fff" stroke="#8D8D8D" />
              <text x="228" y="124" className="ha-value">{closed ? 'Closed' : 'Open'}</text>
              <path d="M376 114l7 8 7-8" className="ha-chevron" />
            </g>
          </g>
          <g {...at(1120)}>
            <text x="214" y="168" className="ha-label">Due date</text>
            <rect x="214" y="176" width="186" height="40" rx="7" className="ha-due" />
            <text x="228" y="202" className="ha-value ha-due-text">24 December</text>
          </g>
          <g {...at(2050, 'ha-drop')}><g className="ha-lock"><path d="M374 193v-5a7 7 0 0 1 14 0v5" className="ha-shackle" /><rect x="370" y="193" width="22" height="16" rx="3" fill="var(--primary)" /></g></g>
          <g {...at(1240)}>
            <text x="214" y="246" className="ha-label">Your rating</text>
            <rect x="209" y="253" width="196" height="42" rx="9" fill="var(--primary-soft)" stroke="var(--primary)" strokeDasharray="5 5" />
            {[1, 2, 3, 4, 5].map((n) => (
              <g key={n} role="button" tabIndex={0} className="ha-hit" aria-label={`Rate ${n} of 5`} aria-pressed={n === stars} {...use(() => setStars(n))}>
                <rect x={214 + (n - 1) * 37} y="256" width="37" height="36" fill="transparent" />
                <path transform={`translate(${232 + (n - 1) * 37} 275)`} style={{ '--n': n } as CSSProperties} d="M0-12 3.6-4.2 12-3.4 5.6 2.2 7.5 10.6 0 6.2-7.5 10.6-5.6 2.2-12-3.4-3.6-4.2z" className={n <= stars ? 'ha-star on' : 'ha-star'} />
              </g>
            ))}
          </g>
          <g {...at(1360)}><rect x="214" y="309" width="78" height="30" rx="7" fill="var(--fjs-blue)" /><text x="253" y="329" textAnchor="middle" className="ha-send">Send</text></g>
        </g></g>
        <g {...at(1420, 'ha-fade')}><path key={String(closed)} pathLength="1" d="M206 116C164 84 118 92 98 128" className="ha-arrow ha-again" markerEnd="url(#ha-tip)" /><text x="26" y="86" className="ha-note">a rule reads it</text></g>
        <g {...at(1600)}>
          <rect x="4" y="134" width="172" height="86" rx="11" fill="var(--code)" />
          <text x="20" y="162" className="ha-code">=status =</text>
          <text x="20" y="184" className="ha-code ha-string">"closed"</text>
          <rect x="110" y="190" width="56" height="21" rx="10.5" className="ha-pill" /><text x="138" y="205" textAnchor="middle" className="ha-truth">{closed ? 'true' : 'false'}</text>
        </g>
        <g {...at(1840, 'ha-fade')}><path d="M104 226C116 262 164 252 206 204" className="ha-arrow ha-effect" markerEnd="url(#ha-tip)" /><text x="28" y="276" className="ha-note">{closed ? 'and locks this' : 'nothing to lock'}</text></g>
        <g {...at(2200, 'ha-fade')}>
          <text x="432" y="82" className="ha-note">click it</text>
          <path d="M464 90c-4 22-22 32-54 29" className="ha-arrow" markerEnd="url(#ha-tip)" />
          <text x="436" y="196" className="ha-note">a component</text><text x="436" y="219" className="ha-note">you built</text>
          <path d="M480 228c2 32-24 48-66 47" className="ha-arrow" markerEnd="url(#ha-tip)" />
        </g>
      </svg>
      <span className="sr-only" aria-live={mine ? 'polite' : undefined}>{closed ? 'The due date is locked.' : 'The due date can be changed.'}</span>
    </div>
  );
}

/** An arrow between two stops. `n` picks the bend, so a row of them looks drawn by hand. */
export const Arrow = ({ n }: { n: number }) => (
  <svg className="hr-arrow" viewBox="0 0 90 44" aria-hidden="true">
    <path pathLength="1" d={['M4 30C24 4 56 4 82 24', 'M4 14C26 42 58 40 82 20', 'M4 26C20 6 34 40 50 22S72 10 82 20'][n % 3]} />
    <path pathLength="1" className="tip" d={['M69 23 82 24 78 12', 'M79 33 82 20 69 21', 'M69 18 82 20 80 7'][n % 3]} />
  </svg>
);

const ART: Record<string, ReactNode> = {
  components: <><rect x="8" y="10" width="22" height="22" rx="5" className="f1" /><rect x="34" y="10" width="22" height="22" rx="5" className="f2" /><rect x="8" y="36" width="22" height="22" rx="5" className="f2" /><path d="M38 40h5a4 4 0 1 1 8 0h5v16H38v-5a4 4 0 1 0 0-7z" className="f3" /></>,
  studio: <><rect x="5" y="11" width="54" height="42" rx="6" className="f2" /><path d="M5 21h54M20 21v32M44 21v32" /><rect x="25" y="27" width="14" height="6" rx="2" className="f3" /><rect x="25" y="38" width="14" height="6" rx="2" className="f1" /><path d="M10 28h5M10 35h5M49 28h5M49 35h5M49 42h5" /></>,
  learn: <><path d="M32 17c-7-6-17-7-26-5v36c9-2 19-1 26 5 7-6 17-7 26-5V12c-9-2-19-1-26 5z" className="f2" /><path d="M32 17v36M13 22c5-1 9 0 13 2M13 31c5-1 9 0 13 2" /><path d="M40 33l5 5 8-11" className="hot" /></>,
  feel: <><rect x="6" y="14" width="52" height="36" rx="7" className="f2" /><path d="M17 27h12M17 37h12" className="hot" /><path d="M38 38l5 5 9-13" /></>,
  articles: <><rect x="17" y="7" width="38" height="46" rx="5" className="f1" /><rect x="9" y="12" width="38" height="46" rx="5" className="f2" /><path d="M16 24h24M16 32h24M16 40h15" /></>,
  docs: <><path d="M10 8h36a6 6 0 0 1 6 6v42H16a6 6 0 0 1-6-6z" className="f2" /><path d="M10 50a6 6 0 0 1 6-6h36" /><circle cx="29" cy="25" r="8" className="f1" /><path d="M35 31l7 7" className="hot" /></>,
  book: <><path d="M14 8h34a4 4 0 0 1 4 4v44H18a6 6 0 0 1-6-6V10a2 2 0 0 1 2-2z" className="f3" /><path d="M12 50a6 6 0 0 1 6-6h34" /><path d="M32 17v16M25 27l7 7 7-7" className="light" /></>,
  agents: <><path d="M22 10c-9 0-6 9-7 15-.4 4-2 6-6 7 4 1 5.6 3 6 7 1 6-2 15 7 15M42 10c9 0 6 9 7 15 .4 4 2 6 6 7-4 1-5.6 3-6 7-1 6 2 15-7 15" /><circle cx="25" cy="32" r="2.5" className="dot" /><circle cx="39" cy="32" r="2.5" className="dot" /></>
};
export const Art = ({ name }: { name: string }) => <svg className="hart" viewBox="0 0 64 64" aria-hidden="true">{ART[name]}</svg>;
