/** /check: open a form, see its mistakes and repair them; a click on a field says why it is hidden, locked or refused. */
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from '../router';
import { OpenFile } from '../assistant/OpenFile';
import { checkForm, usesExtension, whyNotSent, type FormCheck } from '../assistant/formCheck';
import { downloadName, formText, rulesIn, saveFile, type OpenForm } from '../assistant/formFile';
import { stateOf, type Situation } from '../assistant/formState';
import { keep, onWork, takeCheckStart, useWork, type Work } from '../assistant/work';
import { EXAMPLE } from '../check/example';
import { CHECK_FILM, WithFilm } from '../components/Film';
import { Mistakes, Plain, Rules, Tests, useLater, type View } from '../check/Findings';
import { Reason } from '../check/Reason';
import type { Spot, Values } from '../check/CheckLive';
import '../check/check.css';

const CheckLive = lazy(() => import('../check/CheckLive'));

export default function Check() {
  const work = useWork();
  const opened = useRef<{ first: OpenForm | null; n: number }>({ first: null, n: 0 });
  if (work && opened.current.first !== work.first) opened.current = { first: work.first, n: opened.current.n + 1 };
  return (
    <div className="ck" data-testid="check-page">
      {work ? <Opened key={opened.current.n} work={work} /> : (
        <div className="ck-start">
          <WithFilm file={CHECK_FILM}>
            <h1>Check a form</h1>
            <p className="lead">See its mistakes and repair them. Click a field to learn why it is hidden, locked or refused.</p>
          </WithFilm>
          <div className="ck-card"><OpenFile onOpen={(f) => keep({ first: f, steps: [] })} example={EXAMPLE} /></div>
        </div>
      )}
    </div>
  );
}

function Opened({ work }: { work: Work }) {
  const { go } = useRouter();
  const form = work.steps[work.steps.length - 1]?.form || work.first;
  const [view, setView] = useState<View>('mistakes');
  const [spot, setSpot] = useState<Spot | null>(null);
  /** counts up when the field should come into view */
  const [seek, setSeek] = useState(0);
  const [ask, setAsk] = useState<Values>({});
  const [initial, setInitial] = useState<Values>({});
  const [data, setData] = useState<Values>({});
  const side = useRef<HTMLDivElement>(null);
  const check = useLater<FormCheck>(() => checkForm(form, { ms: 1500 }), [form]);
  const extended = useMemo(() => usesExtension(form), [form]);
  const situation: Situation = useMemo(() => ({ data, initial, extended }), [data, initial, extended]);
  const state = useMemo(() => stateOf(form, situation), [form, situation]);
  const stops = useMemo(() => whyNotSent(form, situation, state), [state]);
  const rules = useMemo(() => rulesIn(form).length, [form]);

  const show = (at: string) => { setSpot({ at, row: [] }); setSeek((n) => n + 1); };
  const open = (v: View) => { setView(v); requestAnimationFrame(() => { const h = side.current; h?.focus({ preventScroll: true }); if (h && h.getBoundingClientRect().top < 60) h.scrollIntoView({ block: 'start' }); }); };
  // Ask sends the reader here, also when the page is open already
  useEffect(() => {
    const look = () => { const s = takeCheckStart(); if (!s) return; setView(s.tab === 'why' ? 'mistakes' : s.tab); if (s.at !== undefined) show(s.at); };
    look();
    return onWork(look);
  }, []);
  // a field that went away with "Undo"
  const spotNow = spot && form.fields.some((f) => f.at === spot.at) ? spot : null;

  const step = (next: OpenForm, did: string) => keep({ ...work, steps: [...work.steps, { form: next, did }] });
  const last = work.steps[work.steps.length - 1];
  const shared = { form, go, onShow: show };
  return (
    <>
      <div className="ck-head">
        <h1>Check a form</h1>
        <p><b data-testid="form-name">{form.name}</b>, stays in this tab</p>
        <button type="button" className="btn" onClick={() => keep(null)} data-testid="form-close">Open another form</button>
      </div>
      <div className="ck-cols">
        <div className="ck-side" ref={side} tabIndex={-1}>
          <section className="ck-card" aria-label="What was found">
            {view !== 'mistakes' && <button type="button" className="linkish ck-back" onClick={() => open('mistakes')} data-testid="check-back">← Things to fix</button>}
            {view === 'mistakes' && <Mistakes check={check} onFix={step} {...shared} />}
            {view === 'rules' && <Rules {...shared} />}
            {view === 'tests' && <Tests onRun={(t) => { setAsk(t.data); show(t.at); }} {...shared} />}
            {view === 'plain' && <Plain {...shared} />}
          </section>
          {last && (
            <div className="ck-done" data-testid="check-done">
              <button type="button" className="btn primary" onClick={() => saveFile(downloadName(form.name, 'fixed'), formText(form))} data-testid="check-download">Download the fixed form</button>
              <p role="status"><span>{last.did}</span> <button type="button" className="linkish" onClick={() => keep({ ...work, steps: work.steps.slice(0, -1) })} data-testid="check-undo">Undo</button></p>
            </div>
          )}
          <div className="ck-links">
            {rules > 0 && view !== 'rules' && <button type="button" className="linkish" onClick={() => open('rules')} data-testid="check-rules">{rules === 1 ? 'Its rule' : `All ${rules} rules`}</button>}
            {rules > 0 && view !== 'tests' && <button type="button" className="linkish" onClick={() => open('tests')} data-testid="check-tests">Test cases</button>}
            {view !== 'plain' && <button type="button" className="linkish" onClick={() => open('plain')} data-testid="check-plain">Runs in plain Form.js?</button>}
          </div>
        </div>
        <section className="ck-card ck-form" aria-label="Your form">
          <h2>Your form</h2>
          <p className="ck-hint">Click a field to see why it is the way it is.</p>
          <Suspense fallback={<p className="small" role="status">Starting the form…</p>}>
            <CheckLive form={form} ask={ask} spot={spotNow} seek={seek} onPick={setSpot} onOpened={setInitial} onData={setData}>
              {spotNow && <Reason form={form} spot={spotNow} situation={situation} state={state} onPut={setAsk} />}
            </CheckLive>
          </Suspense>
          <p className={`ck-send ${stops.length ? '' : 'ok'}`} role="status" data-testid="check-send">{stops.length ? <>Cannot be sent yet: {stops.slice(0, 3).map((s, i) => <span key={i}>{i ? '; ' : ''}{s.field ? <b>{s.field}</b> : 'the form'}, {s.message.replace(/\.$/, '')}</span>)}{stops.length > 3 ? ` and ${stops.length - 3} more` : ''}.</> : 'With these values it can be sent.'}</p>
        </section>
      </div>
    </>
  );
}
