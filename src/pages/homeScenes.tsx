/** What the tools do, as small pictures on Home that move and can be used. */
import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useRouter } from '../router';
import { READY } from '../own/ready';
import { drawing } from '../own/icons';
import { useCopy } from '../feel/CopyFeel';
import { Arrow } from './homeArt';
import { moving, useScene } from './useScene';

/** Checked against the engine of Ask in tests/unit/home.test.ts */
export const SAID = [
  { say: 'Hide the comment when status is closed', key: 'Hide', feel: '=status = "closed"', reads: 'Status', is: 'closed', field: 'Comment', how: 'hidden', now: 'hidden' },
  { say: 'Require the phone when priority is high', key: 'Required', feel: '=priority = "high"', reads: 'Priority', is: 'high', field: 'Phone', how: 'required', now: 'must be filled in' },
  { say: 'Show the reason when request type is other', key: 'Hide', feel: '=request_type != "other"', reads: 'Request type', is: 'other', field: 'Reason', how: '', now: 'shown' }
];
/** The words of Check: tests/unit/home.test.ts lets it read a form with these mistakes */
export const WRONG = [
  { field: 'Amount', what: 'min 10 is higher than max 2, so no value is accepted.', fix: 'Swap them' },
  { field: 'Phone', what: 'the id "phone" is used twice.', fix: 'Give it a new id' },
  { field: 'Code', what: 'the pattern has slashes around it.', fix: 'Take the slashes away' }
];
/** Four of the issues. The titles are the ones of their pages: tests/unit/home.test.ts */
export const ERRORS = [
  { to: '/issues/duplicate-preact-hooks-crash', area: 'Rendering', title: 'Hooks crash when a custom field is dropped or selected', symptom: "Cannot read properties of undefined (reading '__H') the moment a custom field is dropped on the canvas." },
  { to: '/issues/field-type-not-registered', area: 'Registration & DI', title: 'form field of type <x> not supported, or the field is missing from the editor', symptom: 'importSchema rejects with form field of type <myfield> not supported, or the field is missing from the palette.' },
  { to: '/issues/typed-text-disappears', area: 'Validation & data', title: 'Typed text disappears, or validation comes late', symptom: 'Characters vanish from a text field while typing, or the error message comes about 300 ms late.' },
  { to: '/issues/values-missing-at-submit', area: 'Validation & data', title: 'A value is missing or undefined in the submitted data', symptom: 'submit().data has no entry for a custom field or a disabled field.' }
];

export function AskScene() {
  const [{ n, typed }, set] = useState({ n: 0, typed: -1 });
  const at = useRef(0);
  const { ref, stop } = useScene<HTMLDivElement>(async (wait) => {
    await wait(2800);
    const next = at.current = (at.current + 1) % SAID.length;
    for (let i = 0; i <= SAID[next].say.length; i++) { set({ n: next, typed: i }); await wait(i ? 34 : 350); }
    await wait(450);
    set({ n: next, typed: -1 });
  });
  const s = SAID[n], done = typed < 0;
  return (
    <div ref={ref} className={done ? 'hs hs-ask done' : 'hs hs-ask'}>
      <p className="hs-say">{done ? s.say : s.say.slice(0, typed)}{!done && <i className="hs-caret" />}</p>
      <p className="hs-feel">{done ? <><span>{s.key}</span><code>{s.feel}</code></> : <em>the rule comes here</em>}</p>
      <div className="hs-two">
        <p className="hs-field"><small>{s.reads}</small>{s.is}</p>
        <p className={`hs-field ${done ? s.how : ''}`}><small>{s.field}</small>{done ? <em>{s.now}</em> : ' '}</p>
      </div>
      <button type="button" className="linkish" onClick={() => { stop(); at.current = done ? (n + 1) % SAID.length : n; set({ n: at.current, typed: -1 }); }}>Another sentence</button>
    </div>
  );
}

export function CheckScene() {
  const [fixed, setFixed] = useState([true, false, false]);
  const [mine, setMine] = useState(false), [press, setPress] = useState(-1);
  const { ref, stop } = useScene<HTMLDivElement>(async (wait) => {
    for (let i = 0; i <= WRONG.length; i++) {
      setFixed(WRONG.map((_, k) => k < i));
      await wait(i === WRONG.length ? 2600 : 1700);
      if (i < WRONG.length) { setPress(i); await wait(260); setPress(-1); }
    }
  }, 1800);
  const left = fixed.filter((f) => !f).length;
  return (
    <div ref={ref} className="hs hs-check">
      <p className="hs-top" role={mine ? 'status' : undefined}><b>{left ? `${left} thing${left > 1 ? 's' : ''} to fix` : 'Nothing left to fix'}</b><span>request.form</span></p>
      <ul>
        {WRONG.map((w, i) => (
          <li key={w.field} className={fixed[i] ? 'fixed' : ''}>
            <span><b>{w.field}</b>: {w.what}</span>
            {fixed[i] ? <span className="hs-ok">✓ Done</span> : <button type="button" className={i === press ? 'btn press' : 'btn'} onClick={() => { stop(); setMine(true); setFixed(fixed.map((f, k) => f || k === i)); }}>{w.fix}</button>}
          </li>
        ))}
      </ul>
      <p className="hs-note">{left ? 'one click each' : 'now download the repaired form'}</p>
    </div>
  );
}

const LOCKS = [['form', 'Form', 'the form'], ['switch', 'Switch', 'its switch'], ['rule', 'Rule', 'a rule']] as const;
export function LogicScene() {
  const [on, setOn] = useState<Record<string, boolean>>({ rule: true });
  const [mine, setMine] = useState(false);
  const { ref, stop } = useScene<HTMLDivElement>(async (wait) => {
    for (const now of ['rule', 'switch rule', 'form switch rule', 'switch rule', 'rule', '']) { setOn(Object.fromEntries(now.split(' ').map((k) => [k, true]))); await wait(1700); }
  }, 900);
  const by = LOCKS.find(([k]) => on[k]);
  return (
    <div ref={ref} className="hs hs-logic">
      <div className="hs-order" role="group" aria-label="What can lock the field">
        {LOCKS.map(([k, name], i) => <span key={k}>{i > 0 && <Arrow n={i - 1} />}<label className={by?.[0] === k ? 'by' : ''}><input type="checkbox" checked={!!on[k]} onChange={(e) => { stop(); setMine(true); setOn({ ...on, [k]: e.target.checked }); }} />{name}</label></span>)}
      </div>
      <p className="hs-note">asked in this order</p>
      <p className={by ? 'hs-field locked' : 'hs-field'}><span><small>Due date</small>24 December</span><i className="hs-lock" /></p>
      <p role={mine ? 'status' : undefined} data-testid="home-why">{by ? <>Locked by <b>{by[2]}</b></> : 'Nothing locks it'}</p>
    </div>
  );
}

const marked = (text: string, q: string): ReactNode => { const i = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1; return i < 0 ? text : <>{text.slice(0, i)}<mark>{text.slice(i, i + q.length)}</mark>{text.slice(i + q.length)}</>; };
export function IssuesScene() {
  const [q, setQ] = useState('__H');
  const { go } = useRouter();
  const { ref, stop } = useScene<HTMLFormElement>(async (wait) => {
    for (const text of ['not supported', 'disappears', '__H']) {
      setQ('');
      await wait(700);
      for (let i = 1; i <= text.length; i++) { setQ(text.slice(0, i)); await wait(90); }
      await wait(3000);
    }
  }, 2600);
  const has = (text: string) => text.toLowerCase().includes(q.trim().toLowerCase());
  const hits = ERRORS.filter((e) => has(e.title) || has(e.symptom)).slice(0, 3), all = `/issues${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''}`;
  return (
    <form ref={ref} className="hs hs-issues" role="search" aria-label="Issues" onSubmit={(e: FormEvent) => { e.preventDefault(); go(all); }}>
      <label className="hs-q"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="M16 16l5 5" /></svg>
        <input type="search" aria-label="Search a symptom or an error message" placeholder="Search a symptom or an error message" autoComplete="off" value={q} onFocus={(e) => e.target.select()} onChange={(e) => { stop(); setQ(e.target.value); }} /></label>
      {hits.length > 0 ? (
        <ul className={hits.length === 1 ? 'one' : ''}>
          {hits.map((e) => <li key={e.to}><Link to={e.to}><small>{e.area}</small><b>{marked(e.title, q.trim())}</b>{(hits.length === 1 || !has(e.title)) && <span>{marked(e.symptom, q.trim())}</span>}</Link></li>)}
        </ul>
      ) : <p>Not one of these four. <Link to={all}>Search all issues</Link></p>}
      {hits.length === 1 && <p className="hs-note">a piece of the error is enough</p>}
    </form>
  );
}

const STAR = 'M0-12 3.6-4.2 12-3.4 5.6 2.2 7.5 10.6 0 6.2-7.5 10.6-5.6 2.2-12-3.4-3.6-4.2z';
/** the ones shown on Home; the page has all of them */
export const SHOWN = ['signature-pad', 'car-damage', 'file-upload', 'photo-notes', 'loan-terms', 'plan-builder', 'job-history', 'tooth-chart', 'search-select', 'router-lights'];
const COMMAND = 'npx shadcn@latest add https://samabaasi.github.io/formjs/r/star-rating.json';

/** Your own component: a property lights up in the file together with what it became. */
export function OwnScene() {
  const [s, set] = useState({ value: 4, max: 5, size: 'small', hot: 'value' });
  const { label, copy } = useCopy();
  const { ref, stop } = useScene<HTMLDivElement>(async (wait) => {
    const step = async (p: Partial<typeof s>, ms: number) => { set((now) => ({ ...now, ...p })); await wait(ms); };
    for (const value of [4, 5, 4, 2, 3]) await step({ value, hot: 'value' }, 620);
    await wait(700);
    await step({ hot: 'max' }, 700); await step({ max: 7 }, 1500); await step({ max: 5 }, 900);
    await step({ hot: 'size' }, 700); await step({ size: 'large' }, 1500); await step({ size: 'small' }, 900);
  }, 1200);
  const lit = (name: string, text: string) => <i className={s.hot === name ? 'hot' : ''}>{text}</i>;
  return (
    <>
      <div ref={ref} className="ho-flow">
        <div>
          <p className="ho-cap">Your file, as it is</p>
          <pre className="ho-file"><code>{'export function StarRating({\n  '}{lit('value', 'value')}{',\n  '}{lit('value', 'onChange')}{',\n  '}{lit('max', 'max = 5')}{',\n  '}{lit('size', "size = 'small'")}{'\n}) { … }'}</code></pre>
        </div>
        <Arrow n={0} />
        <div>
          <p className="ho-cap">What you get</p>
          <div className="ho-tree">
            <p>src/formjs/star-rating/</p>
            <ul><li>StarRating.tsx<span>your code, not changed</span></li><li>star-rating.css</li><li className="ours"><b>star-rating-field.ts</b><span>its name, icon and settings</span></li></ul>
          </div>
        </div>
        <Arrow n={1} />
        <div>
          <p className="ho-cap">In the form and in the editor</p>
          <div className="ho-out">
            <div className="ho-form">
              <small>Your rating</small>
              <div className={`ho-stars ${s.size}`} role="group" aria-label="Your rating">
                {Array.from({ length: s.max }, (_, i) => i + 1).map((n) => <button key={n} type="button" aria-label={`Rate ${n} of ${s.max}`} aria-pressed={n === s.value} onClick={() => { stop(); set({ ...s, value: n, hot: 'value' }); }}><svg viewBox="-13 -13 26 26"><path d={STAR} className={n <= s.value ? 'ha-star on' : 'ha-star'} /></svg></button>)}
              </div>
              <span className="ho-data">rating: <b>{s.value}</b></span>
            </div>
            <div className="ho-pp"><b>Properties Panel</b><div><small>Max</small><span className={s.hot === 'max' ? 'hot' : ''}>{s.max}</span></div><div><small>Size</small><span className={s.hot === 'size' ? 'hot' : ''}>{s.size}</span></div></div>
          </div>
        </div>
      </div>
      <div className="ho-cmd"><code>{COMMAND}</code><button type="button" className="btn" onClick={() => copy('own', COMMAND)}>{label('own', 'Copy')}</button></div>
      <h3>Or take one that is ready</h3>
      <ul className="ho-ready">
        {SHOWN.map((name) => READY.find((r) => r.name === name)!).map((r) => (
          <li key={r.name}><Link to={`/components/your-own?take=${r.name}`}><svg viewBox="8 8 38 38" aria-hidden="true" dangerouslySetInnerHTML={{ __html: drawing(r.icon) }} />{r.label}</Link></li>
        ))}
      </ul>
      <p className="ho-all"><Link to="/components/your-own" data-testid="home-ready">See all {READY.length}, running</Link></p>
      <p className="ho-all">Or a whole form: {['Apply for a job', 'Report a claim', 'Open an account'].map((n) => <Link key={n} to={`/components/your-own?form=${n.toLowerCase().replace(/ /g, '-')}`}>{n}</Link>)}</p>
    </>
  );
}

export function PauseButton() {
  const [paused, setPaused] = useState(moving.paused);
  return <button type="button" className="linkish hs-pause" aria-pressed={paused} onClick={() => { moving.paused = !paused; setPaused(!paused); }}>Pause the pictures</button>;
}
