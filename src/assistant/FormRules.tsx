/**
 * "My form" in Ask: open a .form file, fill in one sentence, see what it does, add it, take the file back.
 * The form stays in this tab: nothing is stored and nothing is sent.
 */
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ComponentProps, type DragEvent, type ReactNode } from 'react';
import { saveHandoff, SAMPLES } from '../samples';
import {
  EFFECTS, OR_EMPTY, applyChange, describe, downloadName, draftToChange, effectOf, examplesFor, nameOf, fieldAt, formText, needsValue, openForm, plainOp,
  opsOf, otherDates, review, rowsFor, rulesIn, setRule, sourcesFor, targetsFor, type Cond, type Draft, type Effect, type Engine, type FormField, type OpenForm
} from './formFile';
import { fieldsAround } from './formPreview';
import { readSentences, withChoice, wordsOf, type Sentences } from './formSentence';
import { SayRule } from './SayRule';
import { isPersian } from './persian';
import { FieldPicker } from './FieldPicker';
import { keep, keptWork, type Work } from './work';
import type { AnswerRule } from './roundTrip';
import { CopyFeel, useCopy } from '../feel/CopyFeel';

const LiveForm = lazy(() => import('./LiveForm'));
const OwnAssistant = lazy(() => import('./OwnAssistant'));
const RuleCard = lazy(() => import('./RuleCard').then((m) => ({ default: m.RuleCard })));
const Live = (p: ComponentProps<typeof LiveForm>) => <Suspense fallback={<p className="small" role="status">Starting the form…</p>}><LiveForm {...p} /></Suspense>;

const blank = (): Draft => ({ effect: 'show', target: '', join: 'and', conds: [{ field: '', op: 'is' }], options: [] });

/** The same FEEL engine that runs inside Form.js, so the table shows what the form will do. */
function useEngine(): Engine | null {
  const [engine, setEngine] = useState<Engine | null>(null);
  useEffect(() => {
    let live = true;
    import('@bpmn-io/feelin').then(({ evaluate, unaryTest }) => {
      const run = (f: typeof evaluate, body: string, data: Record<string, unknown>): unknown => { try { return (f(body, data as any) as any)?.value; } catch { return null; } };
      if (live) setEngine({ test: (b, d) => run(unaryTest as any, b, d) === true, value: (b, d) => run(evaluate, b, d) });
    }).catch(() => {});
    return () => { live = false; };
  }, []);
  return engine;
}

export default function FormRules({ go, sentence, own, onSentenceUsed, onOpened }: { go: (to: string) => void; sentence?: string; /** a question for the reader's own assistant */ own?: string; onSentenceUsed?: () => void; onOpened?: () => void }) {
  const [ownOpen, setOwnOpen] = useState(!!own);
  const [work, setWork] = useState<Work | null>(keptWork);
  const [draft, setDraft] = useState<Draft>(blank);
  const [said, setSaid] = useState('');
  /** a sentence that comes from the other tab */
  const [asked, setAsked] = useState('');
  /** more rules from the same sentence, still to be added */
  const [more, setMore] = useState<Draft[]>([]);
  const [whole, setWhole] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const save = (w: Work | null) => { keep(w); setWork(w); };
  const form = work ? work.steps[work.steps.length - 1]?.form || work.first : null;
  const start = (f: OpenForm) => { save({ first: f, steps: [] }); setDraft(blank()); setMore([]); setSaid(''); onOpened?.(); };

  useEffect(() => {
    if (!sentence || !form) return;
    setAsked(sentence);
    onSentenceUsed?.();
  }, [sentence]);

  if (!work || !form) return <OpenFile onOpen={start} />;
  const step = (next: OpenForm, did: string) => { save({ ...work, steps: [...work.steps, { form: next, did }] }); setSaid(`Added: ${did}`); };
  const undo = () => { const last = work.steps[work.steps.length - 1]; save({ ...work, steps: work.steps.slice(0, -1) }); setSaid(`Taken back: ${last.did}`); };
  const download = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([formText(form)], { type: 'application/json' }));
    a.download = downloadName(form.name);
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  return (
    <div className="fr" ref={top} data-testid="form-rules">
      <div className="fr-file">
        <div><b data-testid="form-name">{form.name}</b><span className="small">{form.fields.length} fields. Stays in this tab.</span></div>
        <button type="button" className="linkish" onClick={() => save(null)} data-testid="form-close">Open another form</button>
      </div>
      <p className="fr-said" role="status" data-testid="form-said">{said}</p>
      {work.steps.length > 0 && (
        <div className="fr-done" data-testid="form-done">
          <h3>Changes so far</h3>
          <ol>{work.steps.map((s, i) => <li key={i}>{s.did}</li>)}</ol>
          <div className="ask-actions">
            <button type="button" className="btn primary" onClick={download} data-testid="form-download">Download the form</button>
            <button type="button" className="btn" onClick={() => { saveHandoff({ title: form.name, schema: form.schema }); go('/studio?sample=handoff&mode=extended'); }} data-testid="form-studio">Open it in the Studio</button>
            <button type="button" className="btn" onClick={undo} data-testid="form-undo">Undo the last one</button>
          </div>
          <button type="button" className="linkish fr-whole" aria-expanded={whole} onClick={() => setWhole(!whole)} data-testid="form-whole">{whole ? 'Close the running form' : 'Run the whole form here'}</button>
          {whole && <div className="fr-scroll"><Live form={form} /></div>}
        </div>
      )}
      <Existing form={form} onFix={(next, did) => step(next, did)} />
      <Builder key={work.steps.length} asked={asked} onAsked={() => setAsked('')} more={more} setMore={setMore} go={go} form={form} draft={draft} setDraft={setDraft} onAdd={(next, did) => { step(next, did); setDraft(more[0] || blank()); setMore(more.slice(1)); top.current?.scrollIntoView({ block: 'start' }); }} />
      <details className="fr-own" open={ownOpen} onToggle={(e) => setOwnOpen(e.currentTarget.open)} data-testid="form-own">
        <summary>Ask your own ChatGPT or Claude, and check its answer here</summary>
        {ownOpen && <Suspense fallback={<p className="small" role="status">Loading…</p>}><OwnAssistant form={form} ask={own} onAdd={step} live={(next, r) => <Live form={next} only={fieldsAround(next, fieldAt(next, r.target)!, r.expression)} watch={watching(r)} />} /></Suspense>}
      </details>
    </div>
  );
}

/** What to watch in the running form while a rule of an assistant is tried. */
const watching = (r: AnswerRule) => { const effect = KEY_EFFECT[r.key]; return effect && { at: r.target, effect }; };

// ---------- open a file ----------

function OpenFile({ onOpen }: { onOpen: (f: OpenForm) => void }) {
  const [why, setWhy] = useState('');
  const [over, setOver] = useState(false);
  const [pasted, setPasted] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const take = (text: string, name: string) => { const r = openForm(text, name); if (r.ok) onOpen(r.form); else setWhy(r.why); };
  const read = async (f?: File | null) => {
    if (!f) return;
    setWhy('');
    try { take(await f.text(), f.name); } catch { setWhy('The browser could not read this file.'); }
  };
  const here = () => { try { return (window as any).__fgLab?.getSchema?.() ?? null; } catch { return null; } };
  const onPage = here();
  const drop = (e: DragEvent) => { e.preventDefault(); setOver(false); read(e.dataTransfer.files[0]); };
  return (
    <div className="fr" data-testid="form-open">
      <p>Open your form and say what should happen: which field, and when. You see the result before anything changes, and get the form back with the rules in it.</p>
      <div className={`fr-drop ${over ? 'over' : ''}`} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={drop}>
        <button type="button" className="btn primary" onClick={() => file.current?.click()}>Open a form file</button>
        <span className="small">.form or .json, or drop it here</span>
        <input ref={file} type="file" accept=".form,.json,application/json" hidden onChange={(e) => { read(e.target.files?.[0]); e.target.value = ''; }} data-testid="form-file" />
      </div>
      {why && <p className="ask-note" role="alert" data-testid="form-why">{why}</p>}
      <p className="small">The file is read in this tab. It is not stored and not sent anywhere.</p>
      {onPage && <button type="button" className="ask-chip" onClick={() => take(JSON.stringify(onPage, null, 2), 'form-on-this-page.form')} data-testid="form-here">Use the form on this page</button>}
      <button type="button" className="ask-chip" onClick={() => take(JSON.stringify(SAMPLES[0].schema, null, 2), 'service-request.form')} data-testid="form-sample">Try it with an example form</button>
      <details className="fr-paste">
        <summary>Paste the form's JSON instead</summary>
        <textarea rows={4} value={pasted} onChange={(e) => setPasted(e.target.value)} aria-label="The JSON of your form" spellCheck={false} data-testid="form-paste" />
        <button type="button" className="btn" disabled={!pasted.trim()} onClick={() => take(pasted, 'pasted.form')} data-testid="form-paste-open">Open</button>
      </details>
    </div>
  );
}

// ---------- the rules that are in it ----------

const KEY_NAMES: Record<string, string> = { 'conditional.hide': 'Hide', readonly: 'Read only', readonlyExpression: 'Read only', disabledExpression: 'Disabled', requiredExpression: 'Required', valuesExpression: 'Options', expression: 'Value', feelExpression: 'Value', persistentExpression: 'Persistent', showLatestValueExpression: 'Show latest value' };

const KEY_EFFECT: Record<string, Effect> = { 'conditional.hide': 'hide', readonly: 'lock', readonlyExpression: 'lock', disabledExpression: 'disable', requiredExpression: 'require' };

function Existing({ form, onFix }: { form: OpenForm; onFix: (f: OpenForm, did: string) => void }) {
  const rules = useMemo(() => rulesIn(form), [form]);
  const [text, setText] = useState('');
  const [running, setRunning] = useState('');
  const { copy, label } = useCopy();
  const outside = useMemo(() => [...new Set(rules.flatMap((r) => r.outside))], [rules]);
  const bad = rules.filter((r) => r.problems.length);
  if (!rules.length) return null;
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  const list = [...bad, ...rules.filter((r) => !r.problems.length)].filter((r) => words.every((w) => `${r.field.label} ${r.field.key} ${KEY_NAMES[r.key]} ${r.expression}`.toLowerCase().includes(w)));
  return (
    <details className="fr-existing" open={bad.some((r) => r.problems.some((p) => p.level === 'error' || r.fixed)) || undefined} data-testid="form-existing">
      <summary>{rules.length === 1 ? '1 rule in this form' : `${rules.length} rules in this form`}{bad.length ? `, ${bad.length} to look at` : ', no known problem'}</summary>
      {rules.length > 6 && <input className="fr-pick fr-filter" value={text} onChange={(e) => setText(e.target.value)} placeholder="Find a rule by field or value" aria-label="Find a rule by field or value" data-testid="form-filter" />}
      {outside.length > 0 && <p className="small">Read from outside the form: {outside.slice(0, 8).map((n, i) => <span key={n}>{i ? ', ' : ''}<code>{n}</code></span>)}{outside.length > 8 ? ` and ${outside.length - 8} more` : ''}. Fine if your process sets them, otherwise they are always empty.</p>}
      <ul tabIndex={0} aria-label="Rules in this form">
        {list.map((r) => (
          <li key={r.field.at + r.key}>
            <span><b>{KEY_NAMES[r.key]}</b> on {nameOf(form, r.field)}{KEY_EFFECT[r.key] && <button type="button" className="linkish" aria-expanded={running === r.field.at + r.key} onClick={() => setRunning(running === r.field.at + r.key ? '' : r.field.at + r.key)}>{running === r.field.at + r.key ? 'Close' : 'Try it'}</button>}<button type="button" className="linkish" aria-label={`Copy ${KEY_NAMES[r.key]} of ${r.field.label}`} onClick={() => copy(r.field.at + r.key, r.expression.replace(/^=\s*/, ''))}>{label(r.field.at + r.key, 'Copy')}</button></span>
            <code>{r.expression}</code>
            {r.problems.map((p, i) => <p key={i} className={`fr-problem ${p.level}`}>{p.message}</p>)}
            {r.fixed && <p className="fr-fix"><code>{r.fixed}</code><button type="button" className="btn" onClick={() => onFix(setRule(form, r.field.at, r.key, r.fixed!), `Repair ${KEY_NAMES[r.key]} on ${r.field.label}`)}>Use this instead</button></p>}
            {running === r.field.at + r.key && <Live form={form} only={fieldsAround(form, r.field, r.expression)} watch={{ at: r.field.at, effect: KEY_EFFECT[r.key] }} />}
          </li>
        ))}
      </ul>
    </details>
  );
}

// ---------- the sentence ----------

const EFFECT_CHOICES: { id: Effect; words: string }[] = [
  { id: 'show', words: 'Show' }, { id: 'hide', words: 'Hide' }, { id: 'require', words: 'Require' },
  { id: 'lock', words: 'Lock (read only)' }, { id: 'disable', words: 'Disable' }, { id: 'offer', words: 'Offer only some options of' }
];

function Pick({ label, value, onChange, children, id }: { label: string; value: string; onChange: (v: string) => void; children: ReactNode; id: string }) {
  return <select className="fr-pick" aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} data-testid={id}>{children}</select>;
}

interface BuilderProps {
  go: (to: string) => void; form: OpenForm; draft: Draft; setDraft: (d: Draft) => void; onAdd: (f: OpenForm, did: string) => void;
  asked: string; onAsked: () => void; more: Draft[]; setMore: (d: Draft[]) => void;
}
function Builder({ go, form, draft, setDraft, onAdd, asked, onAsked, more, setMore }: BuilderProps) {
  const engine = useEngine();
  const [both, setBoth] = useState(true);
  const [upstream, setUpstream] = useState(true);
  const [typed, setTyped] = useState('');
  const [why, setWhy] = useState<Sentences['problems']>([]);
  /** the sentence was about a value or about options: a rule of its own, not one the line below can show */
  const [value, setValue] = useState<{ card: AnswerRule; say: string } | null>(null);
  const target = fieldAt(form, draft.target);
  const sources = useMemo(() => sourcesFor(form, target), [form, draft.target]);
  const targets = useMemo(() => targetsFor(form, draft.effect), [form, draft.effect]);
  const examples = useMemo(() => examplesFor(form), [form]);
  const [tryData, setTryData] = useState<Record<string, unknown> | null>(null);
  const [whole, setWhole] = useState(false);
  const result = draftToChange(form, draft);
  const change = 'change' in result ? result.change : null;
  const check = useMemo(() => (change ? review(form, change) : null), [form, draft]);
  const rows = useMemo(() => (change && check && !check.stop && engine ? rowsFor(form, change, engine) : []), [form, draft, engine]);
  const next = useMemo(() => (change && check && !check.stop ? applyChange(form, change, { existing: both ? 'both' : 'replace', upstream }) : null), [form, draft, both, upstream]);
  const around = useMemo(() => (change && check ? fieldsAround(form, target!, `${check.body} ${both && check.existing ? check.existing.slice(1) : ''}`) : undefined), [form, draft, both]);
  useEffect(() => setTryData(null), [draft]);
  const untouched = !draft.target && !draft.conds[0]?.field;

  const set = (d: Partial<Draft>) => { setWhy([]); setValue(null); setDraft({ ...draft, ...d }); };
  const setCond = (i: number, c: Partial<Cond>) => set({ conds: draft.conds.map((x, n) => (n === i ? { ...x, ...c } : x)) });
  const setEffect = (effect: Effect) => {
    const fits = targetsFor(form, effect).some((f) => f.at === draft.target);
    set({ effect, options: [], ...(fits ? {} : { target: '' }) });
  };
  const setTarget = (at: string) => {
    const can = sourcesFor(form, fieldAt(form, at)).map((f) => f.at);
    set({ target: at, options: [], conds: draft.conds.map((c) => (!c.field || can.includes(c.field) ? c : { field: '', op: 'is' })) });
  };
  const setField = (i: number, at: string) => setCond(i, { field: at, op: opsOf(form, fieldAt(form, at), target)[0].op, value: undefined });
  const setJoin = (i: number, join: 'and' | 'or') => set({ conds: draft.conds.map((c, n) => (n === i ? { ...c, join } : n ? { ...c, join: c.join || draft.join } : c)) });
  const joins = new Set(draft.conds.slice(1).map((c) => c.join || draft.join));
  const setOp = (i: number, op: string) => {
    const many = (o: string) => o === 'is one of' || o === 'is none of';
    const date = (o: string) => ['is before', 'is after'].includes(plainOp(o));
    const old = draft.conds[i];
    const keep = many(op) === many(old.op) && date(op) === date(old.op) && needsValue(op) === needsValue(old.op);
    setCond(i, { op, value: keep ? old.value : many(op) && old.value !== undefined && needsValue(old.op) && !Array.isArray(old.value) ? [old.value] : undefined });
  };
  const read = async (text: string) => {
    const persian = isPersian(text);
    const r = persian ? readSentences(form, text, (await import('./ruleReaderFa')).readRequestFa) : readSentences(form, text);
    setTyped(text);
    setValue(null);
    if (!r.drafts.length && !persian) {
      // not a condition: a value or a set of options, perhaps
      const { onForm, readValue } = await import('./valueRule');
      const v = readValue(text, wordsOf(form).fields);
      const on = v && 'rule' in v ? onForm(form, v.rule) : null;
      if (on && 'card' in on) { setValue(on); setWhy([]); setMore([]); return; }
      if (on) { setWhy([{ message: on.why, text: '', choices: [] }]); return; }
    }
    if (r.drafts.length) setDraft(r.drafts[0]);
    setMore(r.drafts.slice(1));
    setWhy(r.problems);
  };
  useEffect(() => { if (asked) { read(asked); onAsked(); } }, [asked]);
  const effect = effectOf(draft.effect);

  return (
    <div className={`fr-build ${next ? 'split' : ''}`}>
      <div className="fr-a">
      <h3>What should happen?</h3>
      <SayRule form={form} text={typed} setText={setTyped} onRead={read} />
      {why.length > 0 && (
        <div className="ask-note" role="alert" data-testid="form-not-read">
          {why.map((w, i) => (
            <div key={i}>{w.message}
              {w.choices.length > 0 && <span className="fr-choices">{w.choices.map((c) => { const t = withChoice(typed, w.text, c); return t && <button key={c} type="button" className="btn" onClick={() => read(t)}>{c}</button>; })}</span>}
            </div>
          ))}
        </div>
      )}
      {value && <Suspense fallback={null}><RuleCard form={form} rule={value.card} did={value.say} onAdd={onAdd} live={(next, r) => <Live form={next} only={fieldsAround(next, fieldAt(next, r.target)!, r.expression)} watch={watching(r)} />} /></Suspense>}
      {more.length > 0 && <div className="fr-more small" data-testid="form-more">After this one, from the same sentence:<ul>{more.map((d, i) => { const r = draftToChange(form, d); return <li key={i}>{'change' in r ? describe(form, r.change) : r.missing}</li>; })}</ul></div>}

      <div className="fr-sentence" role="group" aria-label="The rule">
        <div className="fr-line">
          <Pick id="fr-effect" label="What happens" value={draft.effect} onChange={(v) => setEffect(v as Effect)}>{EFFECT_CHOICES.map((e) => <option key={e.id} value={e.id}>{e.words}</option>)}</Pick>
          <FieldPicker id="fr-target" label="The field that changes" form={form} list={targets} value={draft.target} onChange={setTarget} empty="this field…" />
        </div>
        {draft.effect === 'offer' && target && (
          <fieldset className="fr-options"><legend>Options that stay</legend>
            {(target.options || []).map((o, i) => <label key={i}><input type="checkbox" checked={draft.options.includes(o.value)} onChange={(e) => set({ options: e.target.checked ? [...draft.options, o.value] : draft.options.filter((x) => x !== o.value) })} /> {o.label}</label>)}
          </fieldset>
        )}
        {draft.conds.map((c, i) => {
          const f = fieldAt(form, c.field);
          return (
            <div className="fr-line" key={i}>
              {i === 0 ? <span className="fr-word">{effect.when}</span>
                : <Pick id={i === 1 ? 'fr-join' : `fr-join-${i}`} label="And or or" value={c.join || draft.join} onChange={(v) => setJoin(i, v as 'and' | 'or')}><option value="and">and</option><option value="or">or</option></Pick>}
              <FieldPicker id={`fr-field-${i}`} label="The field it depends on" form={form} list={sources} value={c.field} onChange={(v) => setField(i, v)} empty="this field…" />
              <Pick id={`fr-op-${i}`} label="Comparison" value={c.op} onChange={(v) => setOp(i, v)}>{opsOf(form, f, target, c.op).map((o) => <option key={o.op} value={o.op}>{o.words}</option>)}</Pick>
              {f && needsValue(c.op) && <Value i={i} form={form} field={f} target={target} cond={c} onChange={(value) => setCond(i, { value })} />}
              {draft.conds.length > 1 && <button type="button" className="fr-x" aria-label={`Remove condition ${i + 1}`} onClick={() => set({ conds: draft.conds.filter((_, n) => n !== i) })}>×</button>}
            </div>
          );
        })}
        <button type="button" className="linkish" onClick={() => set({ conds: [...draft.conds, { field: '', op: 'is', join: draft.conds.length > 1 ? draft.conds[draft.conds.length - 1].join || draft.join : draft.join }] })} data-testid="fr-more">+ one more condition</button>
        {joins.size > 1 && <p className="small" data-testid="form-mixed">Conditions joined with "and" are read together first. The sentence below shows it with brackets.</p>}
      </div>

      {untouched && examples.length > 0 && (
        <div className="fr-examples" data-testid="form-examples">
          <span className="small">Examples with your fields. Pick one and change it:</span>
          {examples.map((d, i) => { const r = draftToChange(form, d); return 'change' in r ? <button key={i} type="button" className="ask-chip" onClick={() => setDraft(d)}>{describe(form, r.change)}</button> : null; })}
        </div>
      )}
      {!change && !untouched && <p className="small" data-testid="form-missing">{(result as { missing: string }).missing}</p>}

      {change && check && (
        <div className="fr-result" data-testid="form-result">
          <p className="fr-says">{describe(form, change)}</p>
          {check.stop ? <p className="fr-problem error" role="alert" data-testid="form-stop">{check.stop}</p> : (
            <>
              <table className="ask-table fr-table"><thead><tr><th>When</th><th>{draft.effect === 'offer' ? `${target!.label} offers` : `${target!.label} is`}</th>{!target!.scope.length && <th><span className="sr">Try it</span></th>}</tr></thead>
                <tbody>{rows.map((r, i) => <tr key={i} className={r.on !== (draft.effect === 'show') ? 'on' : ''}><td>{r.given}</td><td>{r.result}</td>{!target!.scope.length && <td><button type="button" className="linkish" aria-label={`Try: ${r.given}`} onClick={() => setTryData({ ...r.data })}>Try</button></td>}</tr>)}</tbody></table>
            </>
          )}
        </div>
      )}
      </div>
      {next && (
        <section className="fr-tryout" aria-label="Try the rule" data-testid="form-tryout">
          <div className="fr-tryhead"><h3>Try it</h3><button type="button" className="linkish" onClick={() => setWhole(!whole)} data-testid="form-try-whole">{whole ? 'Only the fields of this rule' : 'With the whole form'}</button></div>
          <Live form={next} only={whole ? undefined : around} watch={{ at: target!.at, effect: draft.effect, body: check!.body, others: [check!.existing && both && 'the rule that was there before', check!.upstream && upstream && `the rules that can hide ${check!.upstream.labels.join(' and ')}`].filter(Boolean).join(' or ') }} tryData={tryData} />
        </section>
      )}
      {next && change && check && (
        <div className="fr-c">
          {check.existing && draft.effect !== 'offer' && (
            <fieldset className="fr-choice" data-testid="form-has-rule"><legend>{target!.label} already has a rule here: <code>{check.existing}</code></legend>
              <label><input type="radio" name="fr-existing" checked={both} onChange={() => setBoth(true)} /> Keep both: it is {effect.on} when one of them says so</label>
              <label><input type="radio" name="fr-existing" checked={!both} onChange={() => setBoth(false)} /> Replace the old rule</label>
            </fieldset>
          )}
          {check.upstream && (draft.effect === 'show' || draft.effect === 'hide') && (
            <label className="fr-choice" data-testid="form-upstream"><input type="checkbox" checked={upstream} onChange={(e) => setUpstream(e.target.checked)} /> {check.upstream.labels.join(' and ')} can be hidden too. Hide {target!.label} then as well, so it does not follow a value nobody sees.</label>
          )}
          {check.notes.map((n) => <p key={n} className="ask-note">{n}</p>)}
          <p className="fr-go"><button type="button" className="btn primary" onClick={() => onAdd(next!, describe(form, change))} data-testid="form-add">Add it to the form</button></p>
          {check.extension
            ? <p className="ask-note" data-testid="form-extension">Form.js itself has no rule for {draft.effect === 'require' ? 'Required' : draft.effect === 'disable' ? 'Disabled' : 'this key'}. This works in a form that uses the <button type="button" className="linkish" onClick={() => go('/docs/article/19-form-logics-group')}>Form Logics extension</button>.</p>
            : <p className="small">Form.js reads this itself, no extension needed.</p>}
          <div className="fr-feel"><p>Or put it in by hand, on {target!.key ? <code>{target!.key}</code> : target!.label}:</p><CopyFeel body={check.body} at={check.key} testid="form-feel" /></div>
        </div>
      )}
    </div>
  );
}

function Value({ i, form, field, target, cond, onChange }: { i: number; form: OpenForm; field: FormField; target?: FormField; cond: Cond; onChange: (v: unknown) => void }) {
  const many = cond.op === 'is one of' || cond.op === 'is none of';
  const [text, setText] = useState(Array.isArray(cond.value) ? cond.value.join(', ') : String(cond.value ?? ''));
  useEffect(() => { if (!many) setText(String(cond.value ?? '')); }, [cond.value]);
  if (['is before', 'is after'].includes(plainOp(cond.op))) return <FieldPicker id={`fr-value-${i}`} label="The other date" form={form} list={otherDates(form, field, target)} value={String(cond.value ?? '')} onChange={onChange} empty="this date…" />;
  if (field.options?.length) {
    const options = field.options;
    if (many) {
      const chosen = Array.isArray(cond.value) ? cond.value : [];
      return <fieldset className="fr-options"><legend>Values of {field.label}</legend>{options.map((o, n) => <label key={n}><input type="checkbox" checked={chosen.includes(o.value)} onChange={(e) => onChange(e.target.checked ? [...chosen, o.value] : chosen.filter((x) => x !== o.value))} /> {o.label}</label>)}</fieldset>;
    }
    // an option's value may be a number or a boolean, so the list is by position
    const at = options.findIndex((o) => o.value === cond.value);
    return <Pick id={`fr-value-${i}`} label={`Value of ${field.label}`} value={at < 0 ? '' : String(at)} onChange={(v) => onChange(v === '' ? undefined : options[Number(v)].value)}><option value="">this value…</option>{options.map((o, n) => <option key={n} value={n}>{o.label}</option>)}</Pick>;
  }
  return <input className="fr-pick" aria-label={many ? `Values of ${field.label}, separated by commas` : `Value of ${field.label}`} placeholder={many ? 'a, b, c' : field.type === 'number' ? '0' : 'value'} inputMode={field.type === 'number' ? 'decimal' : undefined} value={text} data-testid={`fr-value-${i}`}
    onChange={(e) => { setText(e.target.value); onChange(many ? e.target.value.split(',').map((x) => x.trim()).filter(Boolean) : e.target.value); }} />;
}
