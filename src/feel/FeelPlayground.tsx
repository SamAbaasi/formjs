/**
 * The FEEL playground: typed context on the left, the expression in the middle (write it,
 * build it, or ask your own AI), and the result with its effect on a field on the right.
 * Used by /feel and, compact, by the FEEL lessons.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from '../router';
import { SAMPLES, sampleById, saveHandoff } from '../samples';
import { getFormFields } from '../formjs/tools';
import { applyExpression } from '../formjs/tools';
import { stripEquals } from '../formjs/feel/engine';
import { RECORD_KEYS } from '../formjs/feel/context';
import { FeelEditorBox, FeelSnippets, type FeelEditorApi } from './FeelEditorBox';
import { PracticePanel } from './PracticePanel';
import { FieldEffect } from './FieldEffect';
import { CopyFeel, KEY_OF_USE, PasteHint, useCopy } from './CopyFeel';
import { CHALLENGES, asExample, challengeById, solvedIds, type Challenge } from './practice';
import {
  FEEL_EXAMPLES, USES, autoCases, buildPrompt, buildRule, contextRows, effectSentence, exampleById, namesIn, opsFor,
  playgroundContext, runPlayground, showValue, useForProperty,
  type FeelExample, type PlaygroundField, type PlaygroundRun, type RuleCondition, type RuleOp, type UseId
} from './playground';
import { bothSides } from './bothSides';
import { provideForm, takeFromAssistant } from '../assistant/bridge';
import { answerRule } from '../assistant/ask';
import './feel.css';

const FEEL_VERSION = '4.6.0';

export interface PlaygroundState {
  expression: string;
  run: PlaygroundRun;
  values: Record<string, unknown>;
}

export interface PlaygroundProps {
  example?: string | null;
  expression?: string | null;
  context?: Record<string, unknown> | null;
  sample?: string | null;
  compact?: boolean;
  /** start with a practice task (?practice=P01) */
  practice?: string | null;
  /** keep ?example= / ?expr= in the address bar (the /feel page) */
  syncUrl?: boolean;
  onState?: (state: PlaygroundState) => void;
}

type Source = 'example' | string;

function fieldsOfSample(id: string): PlaygroundField[] {
  return getFormFields(sampleById(id).schema).filter((f) => !['text', 'html', 'image', 'spacer', 'separator', 'group', 'dynamiclist', 'iframe', 'table', 'documentPreview', 'button'].includes(f.type));
}

function initialFrom(props: PlaygroundProps) {
  const ex = exampleById(props.example) || (!props.expression && !props.sample ? FEEL_EXAMPLES[0] : undefined);
  if (props.sample) {
    const fields = fieldsOfSample(props.sample);
    const values = Object.fromEntries(fields.map((f) => [f.key, props.context?.[f.key] ?? null]));
    return { source: props.sample as Source, ex: undefined, fields, values, body: stripEquals(props.expression || '') };
  }
  if (ex) {
    return { source: 'example' as Source, ex, fields: ex.fields, values: { ...ex.context, ...(props.context || {}) }, body: stripEquals(props.expression || ex.expression || '') };
  }
  const values = { ...(props.context || {}) };
  const fields: PlaygroundField[] = Object.entries(values).map(([key, v]) => ({ key, type: guessType(v) }));
  return { source: 'example' as Source, ex: undefined, fields, values, body: stripEquals(props.expression || '') };
}

export function FeelPlayground(props: PlaygroundProps) {
  const { go } = useRouter();
  const init = useMemo(() => initialFrom(props), []);
  const [source, setSource] = useState<Source>(init.source);
  const [example, setExample] = useState<FeelExample | undefined>(init.ex);
  const [fields, setFields] = useState<PlaygroundField[]>(init.fields);
  const [values, setValues] = useState<Record<string, unknown>>(init.values);
  const [host, setHost] = useState<Record<string, unknown>>({});
  const [body, setBody] = useState(init.body);
  const [use, setUse] = useState<UseId>(useForProperty(init.ex?.property));
  const [tab, setTab] = useState<'write' | 'practice' | 'build' | 'ai'>('write');
  const [practice, setPractice] = useState<Challenge | null>(null);
  const editorApi = useRef<FeelEditorApi | null>(null);
  const { copy, label } = useCopy();
  // while typing in Practice the reader's text is kept per task, so tasks can be left and resumed
  const drafts = useRef<Record<string, string>>({});
  const [jsonMode, setJsonMode] = useState(false);
  const [jsonText, setJsonText] = useState('');
  const [jsonError, setJsonError] = useState<string | null>(null);

  const context = useMemo(() => playgroundContext(values, fields, host), [values, fields, host]);
  const run = useMemo(() => runPlayground('=' + body, context, fields), [body, context, fields]);
  const rows = useMemo(() => contextRows(context, fields), [context, fields]);
  const variables = useMemo(() => [...new Set([...fields.map((f) => f.key), ...RECORD_KEYS, 'record', 'now', 'today'])], [fields]);

  useEffect(() => {
    props.onState?.({ expression: '=' + body, run, values });
  }, [body, run, values]);

  useEffect(() => {
    if (!props.syncUrl) return;
    const url = new URL(window.location.href);
    url.search = '';
    if (practice) url.searchParams.set('practice', practice.id);
    else if (example && stripEquals(example.expression || '') === body) url.searchParams.set('example', example.id);
    else {
      if (source !== 'example') url.searchParams.set('sample', source);
      if (body) url.searchParams.set('expr', body);
    }
    window.history.replaceState({}, '', url);
  }, [example, body, source, practice, props.syncUrl]);

  const startTask = (c: Challenge) => {
    if (practice) drafts.current[practice.id] = body;
    setPractice(c);
    setSource('example');
    setExample(asExample(c));
    setFields(c.fields);
    setValues({ ...c.cases[0] });
    setBody(drafts.current[c.id] ?? c.start ?? '');
    setUse(c.use);
    setJsonMode(false);
    setTab('practice');
  };
  const openTab = (t: typeof tab) => {
    if (t !== 'practice' || practice) return setTab(t);
    const solved = solvedIds();
    startTask(CHALLENGES.find((c) => !solved.includes(c.id)) || CHALLENGES[0]);
  };
  useEffect(() => { const c = challengeById(props.practice); if (c) startTask(c); }, []);

  // the assistant reads the fields of this page and can put its rule here
  const live = useRef(fields);
  live.current = fields;
  useEffect(() => {
    if (!props.syncUrl) return;
    const stop = provideForm(() => ({ label: 'the fields on this page', fields: live.current }));
    const take = () => {
      const h = takeFromAssistant();
      if (!h) return;
      const same = h.fields.length > 0 && h.fields.every((f) => live.current.some((x) => x.key === f.key));
      if (!same && h.fields.length) {
        setPractice(null);
        setSource('example');
        setFields(h.fields);
        setValues(Object.fromEntries(h.fields.map((f) => [f.key, null])));
        setExample(undefined);
      }
      setBody(h.body);
      setUse(h.use);
      setTab('write');
    };
    take();
    window.addEventListener('fg-feel-handoff', take);
    return () => { stop(); window.removeEventListener('fg-feel-handoff', take); };
  }, [props.syncUrl]);

  const loadExample = (id: string) => {
    const ex = exampleById(id);
    if (!ex) return;
    setPractice(null);
    setSource('example');
    setExample(ex);
    setFields(ex.fields);
    setValues({ ...ex.context });
    setBody(stripEquals(ex.expression || ''));
    setUse(useForProperty(ex.property));
    setTab('write');
  };

  const loadSource = (next: Source) => {
    if (next === 'example') return loadExample((!practice && example?.id) || FEEL_EXAMPLES[0].id);
    const f = fieldsOfSample(next);
    setPractice(null);
    if (tab === 'practice') setTab('write');
    setSource(next);
    setExample(undefined);
    setFields(f);
    setValues(Object.fromEntries(f.map((x) => [x.key, null])));
  };

  const setValue = (key: string, value: unknown) => setValues((v) => ({ ...v, [key]: value }));

  const openJson = () => {
    setJsonText(JSON.stringify(values, null, 2));
    setJsonError(null);
    setJsonMode(true);
  };
  const applyJson = () => {
    try {
      const parsed = JSON.parse(jsonText);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Use an object, e.g. { "priority": "low" }.');
      const extra = Object.keys(parsed).filter((k) => !fields.some((f) => f.key === k)).map((key) => ({ key, type: guessType(parsed[key]) }));
      if (extra.length) setFields((f) => [...f, ...extra]);
      setValues(parsed);
      setJsonMode(false);
    } catch (err: any) {
      setJsonError(String(err?.message || err));
    }
  };

  const issues = [...run.check.errors.map((i) => ({ ...i, level: 'error' })), ...run.check.warnings.map((i) => ({ ...i, level: 'warning' }))];
  const isExampleText = !!example && stripEquals(example.expression || '') === body;

  return (
    <div className={`feel-pg${props.compact ? ' compact' : ''}`} data-testid="feel-playground">
      <section className="feel-col feel-context" aria-label="Context" data-region="feel-context">
        <div className="feel-head">
          <h2>Context</h2>
          <label className="sr-only" htmlFor="feel-source">Fields from</label>
          <select id="feel-source" className="btn" value={source} onChange={(e) => loadSource(e.target.value)} data-testid="feel-source">
            <option value="example">{practice ? 'Fields of the task' : 'Fields of the example'}</option>
            {SAMPLES.map((s) => <option key={s.id} value={s.id}>Form: {s.title}</option>)}
          </select>
        </div>
        {jsonMode ? (
          <div className="feel-json">
            <textarea aria-label="Form values as JSON" value={jsonText} onChange={(e) => setJsonText(e.target.value)} spellCheck={false} data-testid="feel-json" />
            {jsonError && <div className="feel-err" role="alert">{jsonError}</div>}
            <div className="feel-row-actions">
              <button type="button" className="btn primary" onClick={applyJson} data-testid="feel-json-apply">Apply</button>
              <button type="button" className="btn" onClick={() => setJsonMode(false)}>Cancel</button>
            </div>
          </div>
        ) : (
          <>
            <div className="feel-group-title">Form values <button type="button" className="linkish" onClick={openJson} data-testid="feel-json-open">edit as JSON</button></div>
            {fields.filter((f) => !f.host).length === 0 && <div className="fg-empty">No fields.</div>}
            {fields.filter((f) => !f.host).map((f) => (
              <ValueRow key={f.key} field={f} value={values[f.key]} feelValue={context[f.key]} onChange={(v) => setValue(f.key, v)} onInsert={(k) => editorApi.current?.insert(k)} />
            ))}
            <details className="feel-host" open={fields.some((f) => f.host)}>
              <summary>Record data (from the host app)</summary>
              {fields.filter((f) => f.host).map((f) => (
                <ValueRow key={f.key} field={f} value={values[f.key]} feelValue={context[f.key]} onChange={(v) => setValue(f.key, v)} />
              ))}
              {RECORD_KEYS.filter((k) => !fields.some((f) => f.key === k)).slice(0, 6).map((k) => (
                <ValueRow key={k} field={{ key: k, type: 'textfield' }} value={host[k] ?? null} feelValue={context[k]} onChange={(v) => setHost((h) => ({ ...h, [k]: v }))} />
              ))}
              <p className="feel-note">More record keys: {RECORD_KEYS.slice(6).join(', ')}. The host app sends them with <code>record.context.set</code>.</p>
            </details>
            <div className="feel-group-title">Helpers</div>
            {rows.filter((r) => r.source === 'helper').map((r) => (
              <div className="feel-row helper" key={r.key}><code>{r.key}()</code><span className="type">{r.type}</span></div>
            ))}
          </>
        )}
      </section>

      <section className="feel-col feel-expr" aria-label="Expression" data-region="feel-expression">
        <div className="feel-tabs" role="tablist" aria-label="Expression">
          {(['write', 'practice', 'build', 'ai'] as const).filter((t) => t !== 'practice' || !props.compact).map((t) => (
            <button key={t} type="button" role="tab" id={`feel-tab-${t}`} aria-selected={tab === t} aria-controls={`feel-panel-${t}`} className={tab === t ? 'on' : ''} onClick={() => openTab(t)} data-testid={`feel-tab-${t}`}>
              {t === 'write' ? 'Write' : t === 'practice' ? 'Practice' : t === 'build' ? 'Build a rule' : 'Describe it'}
            </button>
          ))}
        </div>
        {tab === 'practice' && practice && (
          <div role="tabpanel" id="feel-panel-practice" aria-labelledby="feel-tab-practice">
            <PracticePanel key={practice.id} challenge={practice} body={body} setBody={setBody} variables={variables} pick={startTask} loadCase={(d) => setValues({ ...d })} api={editorApi} />
          </div>
        )}
        {tab === 'write' && (
          <div role="tabpanel" id="feel-panel-write" aria-labelledby="feel-tab-write">
            <div className="feel-head">
              <label htmlFor="feel-example" className="small">Real examples</label>
              <select id="feel-example" className="btn" value={source === 'example' && example && !practice ? example.id : ''} onChange={(e) => loadExample(e.target.value)} data-testid="feel-example">
                {(source !== 'example' || !example || practice) && <option value="">(choose an example)</option>}
                {USES.map((u) => (
                  <optgroup key={u.id} label={u.label}>
                    {FEEL_EXAMPLES.filter((e) => useForProperty(e.property) === u.id).map((e) => (
                      <option key={e.id} value={e.id}>{e.id} · {e.plain?.slice(0, 60) || e.expression}</option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>
            <div className="feel-editor-wrap">
              <span className="feel-eq" aria-hidden="true">=</span>
              <FeelEditorBox value={body} onChange={setBody} variables={variables} label="FEEL expression" api={editorApi} />
              <button type="button" className="feel-editor-copy" disabled={!body.trim()} onClick={() => copy('rule', body.trim())} aria-live="polite" data-testid="feel-copy">{label('rule', 'Copy')}</button>
            </div>
            <PasteHint body={body.trim()} at={KEY_OF_USE[use]} />
            <FeelSnippets api={editorApi} />
            {issues.length > 0 && (
              <ul className="feel-issues" data-testid="feel-issues">
                {issues.map((i, n) => (
                  <li key={n} className={i.level}>
                    <b>{i.level === 'error' ? 'Error' : 'Trap'}</b> {i.message}{typeof i.from === 'number' ? <span className="at"> (at {i.from + 1})</span> : null}
                  </li>
                ))}
              </ul>
            )}
            {practice && <p className="feel-note">You are on the task <b>{practice.title}</b>. <button type="button" className="linkish" onClick={() => setTab('practice')}>Back to the task</button></p>}
            {example && !practice && (
              <div className="feel-source" data-testid="feel-example-note">
                <p><b>Where it comes from.</b> {example.property} on <code>{example.on || 'a field'}</code> in a real form (names changed). {example.plain}</p>
                {example.lesson && <p><b>Lesson.</b> {example.lesson}</p>}
                {example.note && <p>{example.note}</p>}
                <div className="feel-row-actions">
                  {example.original && isExampleText && (
                    <button type="button" className="btn" onClick={() => setBody(stripEquals(example.original!))} data-testid="feel-original">Show the original (with its trap)</button>
                  )}
                  {example.original && !isExampleText && body === stripEquals(example.original) && (
                    <button type="button" className="btn" onClick={() => setBody(stripEquals(example.expression || ''))}>Back to the fixed version</button>
                  )}
                  {(example.alternatives || []).map((alt) => (
                    <button key={alt} type="button" className="btn" onClick={() => setBody(stripEquals(alt))}>Try: <code>{alt.length > 40 ? alt.slice(0, 40) + '…' : alt}</code></button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
        {tab === 'build' && (
          <div role="tabpanel" id="feel-panel-build" aria-labelledby="feel-tab-build">
            <RuleBuilder fields={fields} use={use} setUse={setUse} onUse={(expr) => { setBody(stripEquals(expr)); setTab(practice ? 'practice' : 'write'); }} />
          </div>
        )}
        {tab === 'ai' && (
          <div role="tabpanel" id="feel-panel-ai" aria-labelledby="feel-tab-ai">
            <AskYourAi fields={fields} use={use} setUse={setUse} expression={'=' + body} defaultTarget={example?.on} onUse={(b, u) => { setBody(b); setUse(u); setTab(practice ? 'practice' : 'write'); }} />
          </div>
        )}
      </section>

      <section className="feel-col feel-result" aria-label="Result" data-region="feel-result">
        <h2>Result</h2>
        <div className={`feel-value ${run.ok ? '' : 'bad'}`} data-testid="feel-result" aria-live="polite">
          {run.ok ? run.text : 'error'}
        </div>
        <div className="feel-meta" data-testid="feel-type">
          {run.ok ? <>type: <b>{run.type}</b></> : <span className="feel-err">{run.error}</span>} · {run.ms.toFixed(1)} ms · feelin {FEEL_VERSION}
        </div>
        {run.steps.length > 0 && (
          <table className="feel-steps" data-testid="feel-steps">
            <thead><tr><th>Step</th><th>Value</th></tr></thead>
            <tbody>{run.steps.map((s, i) => <tr key={i}><td><code>{s.text}</code></td><td>{s.value}</td></tr>)}</tbody>
          </table>
        )}
        <div className="feel-use">
          <label htmlFor="feel-use" className="small">Used as</label>
          <select id="feel-use" className="btn" value={use} onChange={(e) => setUse(e.target.value as UseId)} data-testid="feel-use">
            {USES.map((u) => <option key={u.id} value={u.id}>{u.label}</option>)}
          </select>
          <p data-testid="feel-effect">{effectSentence(use, run)}</p>
        </div>
        <FieldEffect use={use} run={run} target={example?.on} />
        <TruthTable body={body} fields={fields} values={values} host={host} example={practice || isExampleText ? example : undefined} practice={!!practice} />
        <ApplyToStudio key={example?.id || source} fields={fields} source={source} example={example} body={body} use={use} values={values} go={go} />
      </section>
    </div>
  );
}

// ---------- context rows ----------

const FEEL_TYPE_OF: Record<string, string> = { number: 'number', checkbox: 'boolean', taglist: 'list', checklist: 'list', datetime: 'date and time' };

const isPlainObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v) && !(v as any).isLuxonDateTime;
const guessType = (v: unknown) => (typeof v === 'number' ? 'number' : typeof v === 'boolean' ? 'checkbox' : Array.isArray(v) ? 'taglist' : 'textfield');

function ValueRow(props: { field: PlaygroundField; value: unknown; feelValue: unknown; onChange: (v: unknown) => void; onInsert?: (key: string) => void }) {
  const { field: f, value, onChange } = props;
  if (isPlainObject(value)) {
    // a context (e.g. `record`): one row per key, edited in place
    const inner = isPlainObject(props.feelValue) ? props.feelValue : {};
    return (
      <div className="feel-row feel-object" data-testid={`feel-row-${f.key}`}>
        <span><code>{f.key}</code></span>
        <span className="type">context</span>
        <div className="feel-nested">
          {Object.entries(value).map(([k, v]) => (
            <ValueRow key={k} field={{ key: `${f.key}.${k}`, type: guessType(v) }} value={v} feelValue={inner[k]} onChange={(nv) => onChange({ ...value, [k]: nv })} />
          ))}
        </div>
      </div>
    );
  }
  const id = `feel-v-${f.key}`;
  const expected = FEEL_TYPE_OF[f.type] || 'string';
  let editor;
  if ((f.type === 'taglist' || f.type === 'checklist') && f.options?.length) {
    const list = Array.isArray(value) ? value : [];
    editor = (
      <div className="feel-checks" role="group" aria-label={f.key}>
        {f.options.map((o) => (
          <label key={String(o)}><input type="checkbox" checked={list.includes(o)} onChange={(e) => onChange(e.target.checked ? [...list, o] : list.filter((x) => x !== o))} />{String(o)}</label>
        ))}
      </div>
    );
  } else if (f.options?.length) {
    editor = (
      <select id={id} className="btn" value={value === null || value === undefined ? '\u0000null' : String(value)} onChange={(e) => onChange(e.target.value === '\u0000null' ? null : f.options!.find((o) => String(o) === e.target.value) ?? e.target.value)}>
        <option value={'\u0000null'}>null (not set)</option>
        <option value="">"" (empty text)</option>
        {f.options.map((o) => <option key={String(o)} value={String(o)}>{String(o)}</option>)}
      </select>
    );
  } else if (f.type === 'number') {
    editor = <input id={id} type="text" inputMode="decimal" value={value === null || value === undefined ? '' : String(value)} placeholder="null" onChange={(e) => onChange(e.target.value === '' ? null : Number.isNaN(Number(e.target.value)) ? e.target.value : Number(e.target.value))} />;
  } else if (f.type === 'checkbox') {
    editor = (
      <select id={id} className="btn" value={String(value ?? 'null')} onChange={(e) => onChange(e.target.value === 'null' ? null : e.target.value === 'true')}>
        <option value="null">null</option><option value="true">true</option><option value="false">false</option>
      </select>
    );
  } else if (f.type === 'datetime') {
    const t = f.subtype === 'date' ? 'date' : f.subtype === 'time' ? 'time' : 'datetime-local';
    editor = <input id={id} type={t} value={typeof value === 'string' ? value.slice(0, t === 'date' ? 10 : 16) : ''} onChange={(e) => onChange(e.target.value || null)} />;
  } else if (f.type === 'taglist' || f.type === 'checklist') {
    editor = <input id={id} type="text" value={Array.isArray(value) ? value.join(', ') : ''} placeholder="a, b" onChange={(e) => onChange(e.target.value.trim() ? e.target.value.split(',').map((s) => s.trim()).filter(Boolean) : null)} />;
  } else {
    editor = <input id={id} type="text" value={value === null || value === undefined ? '' : String(value)} placeholder="null" onChange={(e) => onChange(e.target.value)} />;
  }
  const actual = props.feelValue === undefined ? 'null' : feelTypeLabel(props.feelValue);
  return (
    <div className="feel-row" data-testid={`feel-row-${f.key}`}>
      <span className="feel-key"><label htmlFor={id}><code>{f.key}</code></label>{props.onInsert && <button type="button" className="feel-ins" onClick={() => props.onInsert!(f.key)} aria-label={`Insert ${f.key} into the expression`} title="Insert into the expression">+</button>}</span>
      <span className={`type${actual !== 'null' && actual !== expected ? ' warn' : ''}`} title={`Field type: ${f.type}`}>{actual}</span>
      <div className="feel-edit">
        {editor}
        {value !== null && value !== undefined && <button type="button" className="null-btn" onClick={() => onChange(null)} aria-label={`Set ${f.key} to null`} title="Set to null">×</button>}
      </div>
    </div>
  );
}

function feelTypeLabel(v: unknown) {
  if (v === null) return 'null';
  if (typeof v === 'string') return 'string';
  if (typeof v === 'number') return 'number';
  if (typeof v === 'boolean') return 'boolean';
  if (Array.isArray(v)) return 'list';
  if (v && typeof v === 'object' && (v as any).isLuxonDateTime) return 'date and time';
  return typeof v;
}

// ---------- rule builder ----------

function RuleBuilder(props: { fields: PlaygroundField[]; use: UseId; setUse: (u: UseId) => void; onUse: (expr: string) => void }) {
  const { fields } = props;
  const first = fields[0];
  const [conds, setConds] = useState<RuleCondition[]>(() => [{ key: first?.key || '', op: opsFor(first)[0], value: first?.options?.[0] ?? '' }]);
  const [join, setJoin] = useState<'and' | 'or'>('and');
  const [when, setWhen] = useState<'match' | 'show'>('show');
  const hide = props.use === 'hide';
  const expr = buildRule(conds, join, fields, hide ? when : 'match', props.use);
  const update = (i: number, patch: Partial<RuleCondition>) => setConds((c) => c.map((x, n) => (n === i ? { ...x, ...patch } : x)));

  return (
    <div className="feel-builder" data-testid="feel-builder">
      <div className="feel-builder-line">
        <span>Rule for</span>
        <div className="seg" role="group" aria-label="Property">
          {USES.filter((u) => u.boolean).map((u) => <button key={u.id} type="button" aria-pressed={props.use === u.id} onClick={() => props.setUse(u.id)}>{u.label}</button>)}
        </div>
      </div>
      {hide && (
        <div className="feel-builder-line">
          <span>Write it as</span>
          <div className="seg" role="group" aria-label="Write the rule as">
            <button type="button" aria-pressed={when === 'show'} onClick={() => setWhen('show')}>Show the field when…</button>
            <button type="button" aria-pressed={when === 'match'} onClick={() => setWhen('match')}>Hide the field when…</button>
          </div>
        </div>
      )}
      {conds.map((c, i) => {
        const f = fields.find((x) => x.key === c.key);
        const ops = opsFor(f);
        const needsValue = !['is empty', 'is filled', 'is checked', 'is not checked', 'is before now', 'is after now'].includes(c.op);
        const multi = c.op === 'is one of' || c.op === 'is none of';
        return (
          <div className="feel-cond" key={i} data-testid={`feel-cond-${i}`}>
            {i > 0 && <span className="feel-join">{join}</span>}
            <select className="btn" aria-label="Field" value={c.key} onChange={(e) => { const nf = fields.find((x) => x.key === e.target.value); update(i, { key: e.target.value, op: opsFor(nf)[0], value: nf?.options?.[0] ?? '' }); }}>
              {fields.map((x) => <option key={x.key} value={x.key}>{x.key}</option>)}
            </select>
            <select className="btn" aria-label="Condition" value={c.op} onChange={(e) => update(i, { op: e.target.value as RuleOp, value: e.target.value === 'is one of' || e.target.value === 'is none of' ? [] : f?.options?.[0] ?? '' })}>
              {ops.map((o) => <option key={o} value={o}>{o}</option>)}
            </select>
            {needsValue && (multi && f?.options?.length ? (
              <span className="feel-checks" role="group" aria-label="Values">
                {f.options.map((o) => {
                  const list = Array.isArray(c.value) ? c.value : [];
                  return <label key={String(o)}><input type="checkbox" checked={list.includes(o)} onChange={(e) => update(i, { value: e.target.checked ? [...list, o] : list.filter((x) => x !== o) })} />{String(o)}</label>;
                })}
              </span>
            ) : f?.options?.length ? (
              <select className="btn" aria-label="Value" value={String(c.value ?? '')} onChange={(e) => update(i, { value: f.options!.find((o) => String(o) === e.target.value) ?? e.target.value })}>
                {f.options.map((o) => <option key={String(o)} value={String(o)}>{String(o)}</option>)}
              </select>
            ) : (
              <input aria-label="Value" value={Array.isArray(c.value) ? c.value.join(', ') : String(c.value ?? '')} onChange={(e) => update(i, { value: multi ? e.target.value.split(',').map((s) => s.trim()) : e.target.value })} />
            ))}
            {conds.length > 1 && <button type="button" className="null-btn" aria-label="Remove condition" onClick={() => setConds((cs) => cs.filter((_, n) => n !== i))}>×</button>}
          </div>
        );
      })}
      <div className="feel-builder-line">
        <button type="button" className="btn" onClick={() => setConds((c) => [...c, { key: first?.key || '', op: opsFor(first)[0], value: first?.options?.[0] ?? '' }])} data-testid="feel-add-cond">+ Condition</button>
        {conds.length > 1 && (
          <div className="seg" role="group" aria-label="Combine">
            <button type="button" aria-pressed={join === 'and'} onClick={() => setJoin('and')}>all (and)</button>
            <button type="button" aria-pressed={join === 'or'} onClick={() => setJoin('or')}>any (or)</button>
          </div>
        )}
      </div>
      <CopyFeel body={stripEquals(expr)} at={KEY_OF_USE[props.use]} testid="feel-built" />
      <p className="feel-note">The builder avoids the known traps: <code>not(x in (…))</code> instead of <code>x not in (…)</code>, <code>list contains()</code> for lists, and "empty" means null or "".</p>
      <button type="button" className="btn primary" onClick={() => props.onUse(expr)} disabled={expr === '='} data-testid="feel-use-rule">Use this rule</button>
    </div>
  );
}

// ---------- ask your AI ----------

function AskYourAi(props: { fields: PlaygroundField[]; use: UseId; setUse: (u: UseId) => void; expression: string; defaultTarget?: string; onUse: (body: string, use: UseId) => void }) {
  const [sentence, setSentence] = useState('');
  const [target, setTarget] = useState(props.defaultTarget || '');
  const [copied, setCopied] = useState(false);
  const here = useMemo(() => (sentence.trim().split(/\s+/).length >= 4 ? answerRule(sentence, { label: '', fields: props.fields }) : null), [sentence, props.fields]);
  const prompt = buildPrompt({ fields: props.fields, use: props.use, target: target || undefined, sentence, expression: props.expression, docsBase: window.location.origin + (import.meta.env.BASE_URL || '/').replace(/\/$/, '') });
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(prompt);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };
  return (
    <div className="feel-ai" data-testid="feel-ai">
      <label className="small" htmlFor="feel-ai-sentence">Describe the rule in your own words</label>
      <textarea id="feel-ai-sentence" rows={3} value={sentence} onChange={(e) => setSentence(e.target.value)} placeholder="Show the comment field only when the visit is declined for another reason." data-testid="feel-ai-sentence" />
      <div className="feel-heard" role="status" data-testid="feel-heard">
        {!here ? <p className="feel-note">Say what happens to the field and when: “require the comment when priority is high”. The rule appears here, from your words and the fields on the left. Nothing is sent.</p>
          : here.kind === 'rule' ? (
            <>
              <CopyFeel body={here.rule.body} at={KEY_OF_USE[here.rule.use]} testid="feel-heard-rule" />
              <p className="feel-note">Read as: {here.rule.read.join(' ')}. For the property <b>{USES.find((u) => u.id === here.rule.use)!.label}</b>.</p>
              {here.rule.notes.map((n) => <p key={n} className="feel-note warn">{n}</p>)}
              <button type="button" className="btn primary" onClick={() => props.onUse(here.rule.body, here.rule.use)} data-testid="feel-heard-use">Use this rule</button>
            </>
          ) : here.kind === 'unknown' ? <p className="feel-note">{here.why} Say it more simply, or use the prompt below with your own AI.</p> : null}
      </div>
      <h3 className="feel-own-ai">With your own AI</h3>
      <p className="feel-note">Copy the prompt into any chat assistant you already use, then paste its answer into <b>Write</b> and test it here.</p>
      <div className="feel-builder-line">
        <label className="small" htmlFor="feel-ai-use">Property</label>
        <select id="feel-ai-use" className="btn" value={props.use} onChange={(e) => props.setUse(e.target.value as UseId)}>
          {USES.map((u) => <option key={u.id} value={u.id}>{u.label}</option>)}
        </select>
        <label className="small" htmlFor="feel-ai-target">on field</label>
        <input id="feel-ai-target" value={target} onChange={(e) => setTarget(e.target.value)} placeholder="field key" />
      </div>
      <pre className="feel-prompt" data-testid="feel-prompt">{prompt}</pre>
      <button type="button" className="btn primary" onClick={copy} data-testid="feel-copy-prompt">{copied ? 'Copied' : 'Copy prompt for your AI'}</button>
    </div>
  );
}

// ---------- truth table ----------

function TruthTable(props: { body: string; fields: PlaygroundField[]; values: Record<string, unknown>; host: Record<string, unknown>; example?: FeelExample; practice?: boolean }) {
  const { body, fields } = props;
  const read = namesIn(body).filter((n) => fields.some((f) => f.key === n));
  const cases = props.example?.cases.length ? props.example.cases : autoCases(body, fields, props.values, 120);
  if (!body.trim() || !read.length || !cases.length) return null;
  const all = cases.map((c) => {
    // a real-form case is complete on its own (a missing key is null); generated cases vary only the fields the rule reads
    const data = props.example ? { ...Object.fromEntries(read.map((k) => [k, null])), ...c.data } : { ...props.values, ...c.data };
    const r = runPlayground('=' + body, playgroundContext(data, fields, props.host), fields);
    const expected = 'expected' in c ? c.expected : undefined;
    const pass = expected === undefined ? undefined : expected === 'error-or-null' ? !r.ok || r.value === null : r.ok && JSON.stringify(normalise(r.value)) === JSON.stringify(normalise(expected));
    return { data, r, expected, pass };
  });
  const rows = props.example ? all : bothSides(all, (x) => (x.r.ok ? x.r.text : 'error'), 24);
  return (
    <details className="feel-truth" open>
      <summary>Truth table <span className="small">({props.practice ? 'the cases of this task' : props.example ? 'cases from the real form' : all.length > rows.length ? `${rows.length} of ${all.length} cases, with every result` : 'every option, empty and null'})</span></summary>
      <div className="feel-truth-scroll">
        <table data-testid="feel-truth">
          <thead><tr>{read.map((k) => <th key={k}><code>{k}</code></th>)}<th>Result</th>{props.example && <th>Expected</th>}</tr></thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={i} className={row.pass === false ? 'fail' : ''}>
                {read.map((k) => <td key={k}>{showValue(row.data[k] ?? null)}</td>)}
                <td><b>{row.r.ok ? row.r.text : 'error'}</b></td>
                {props.example && <td>{row.expected === undefined ? '' : `${showValue(row.expected)} ${row.pass ? '✓' : '✗'}`}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

function normalise(v: unknown): unknown {
  if (v && typeof v === 'object' && (v as any).isLuxonDateTime) return new Date((v as any).toISO()).toISOString();
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v)) return new Date(v).toISOString();
  return v;
}

// ---------- apply to a field in the Studio ----------

const TYPE_FOR_STUDIO: Record<string, string> = { select: 'select', radio: 'radio', taglist: 'taglist', checklist: 'checklist', number: 'number', checkbox: 'checkbox', datetime: 'datetime', textarea: 'textarea' };

function ApplyToStudio(props: { fields: PlaygroundField[]; source: Source; example?: FeelExample; body: string; use: UseId; values: Record<string, unknown>; go: (to: string) => void }) {
  const inputs = props.fields.filter((f) => !f.host);
  const [target, setTarget] = useState(props.example?.on || inputs[0]?.key || 'my_field');
  const [error, setError] = useState<string | null>(null);
  const open = () => {
    try {
      let schema: any;
      if (props.source !== 'example') schema = structuredClone(sampleById(props.source).schema);
      else {
        schema = {
          type: 'default', id: 'feel_playground', schemaVersion: 18,
          components: inputs.map((f) => {
            const type = TYPE_FOR_STUDIO[f.type] || 'textfield';
            const c: any = { id: `f_${f.key}`, key: f.key, label: f.key.replace(/_/g, ' '), type };
            if (f.options?.length && ['select', 'radio', 'taglist', 'checklist'].includes(type)) c.values = f.options.map((o) => ({ label: String(o), value: o }));
            if (f.options?.length && type === 'textfield') { c.type = 'select'; c.values = f.options.map((o) => ({ label: String(o), value: o })); }
            if (type === 'datetime') { c.subtype = f.subtype || 'datetime'; c.dateLabel = f.key; c.timeLabel = 'Time'; }
            return c;
          })
        };
      }
      if (!JSON.stringify(schema).includes(`"key":"${target}"`)) schema.components.push({ id: `f_${target}`, key: target, label: target.replace(/_/g, ' '), type: 'textfield' });
      const withRule = applyExpression(schema, target, props.use, '=' + props.body);
      const data = Object.fromEntries(Object.entries(props.values).filter(([k, v]) => v !== null && inputs.some((f) => f.key === k)));
      saveHandoff({ title: 'From the FEEL playground', schema: withRule, data });
      props.go('/studio?sample=handoff&mode=extended');
    } catch (err: any) {
      setError(String(err?.message || err));
    }
  };
  return (
    <div className="feel-apply">
      <label className="small" htmlFor="feel-apply-target">Apply to field</label>
      <input id="feel-apply-target" value={target} onChange={(e) => setTarget(e.target.value.replace(/[^\w]/g, '_'))} list="feel-apply-fields" data-testid="feel-apply-target" />
      <datalist id="feel-apply-fields">{inputs.map((f) => <option key={f.key} value={f.key} />)}</datalist>
      <button type="button" className="btn" onClick={open} disabled={!props.body.trim()} data-testid="feel-apply">Open in Studio</button>
      {error && <div className="feel-err" role="alert">{error}</div>}
    </div>
  );
}
