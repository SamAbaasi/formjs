// The Logic lab: "Why is this field locked?". A real form-js viewer with the Form Logics
// modules runs the starter sample; the table reads the running evaluators and explains,
// field by field, what is locked or required and why.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Form } from '@bpmn-io/form-js-viewer';
import '@bpmn-io/form-js-viewer/dist/assets/form-js.css';
import { sampleById, type Sample } from '../samples';
import { viewerModules } from './index';
import { collectLogicRows, formatValue, type LogicProperty, type LogicRow } from './explain';
import { getFormFields, validateFeel } from './tools';
import { FX_PROPERTIES } from './editor/fxProperties';
import { allComponents } from './runtime/schema';
import { LOGIC_FILM, WithFilm } from '../components/Film';

const PROPERTIES: LogicProperty[] = ['readonly', 'disabled', 'required'];
type Status = 'open' | 'closed';
const STARTER = sampleById('starter-service-request');

export interface LogicLabProps {
  /** default: the starter sample */
  sample?: Sample;
  /** the running viewer (null when it goes away), for lesson checks */
  onForm?: (form: any | null) => void;
  /** after every evaluation (a value, the form mode or the status changed) */
  onEvaluated?: () => void;
  /** the result of the Submit button */
  onSubmit?: (result: { data: Record<string, unknown>; errors: Record<string, unknown> }) => void;
  /** the /logic page: change the switches and the rules in the table, add rules, try situations */
  editable?: boolean;
}

/** One click sets the form up; the sentence says what to look at. */
const SITUATIONS: { id: string; label: string; look: string; readOnly: boolean; status: Status; data: Record<string, unknown> }[] = [
  { id: 'calm', label: 'Nothing special', look: 'Priority low, status open: no rule is true, so every field can be edited and none of these is required.', readOnly: false, status: 'open', data: { priority: 'low' } },
  { id: 'critical', label: 'Critical priority', look: 'The rule on Resolution details is true: look for the * on the field and the "required" pill.', readOnly: false, status: 'open', data: { priority: 'critical' } },
  { id: 'closed', label: 'Record closed', look: 'The host closed the record: the rule on Approver note makes only that field read-only.', readOnly: false, status: 'closed', data: { priority: 'low' } },
  { id: 'readonly', label: 'Whole form read-only', look: 'Now no switch and no rule matters: every field is read-only (form), and Submit is refused.', readOnly: true, status: 'open', data: { priority: 'critical' } }
];
const NAMES: Record<string, string> = { readonly: 'read-only', disabled: 'disabled', required: 'required' };

/** The lab itself: mode switches, the running form and the explanation table. */
export function LogicLabBody(props: LogicLabProps) {
  const sample = props.sample || STARTER;
  const [schema, setSchema] = useState<any>(sample.schema);
  const [situation, setSituation] = useState<string | null>(null);
  const [changed, setChanged] = useState<string[]>([]);
  const before = useRef<Record<string, string>>({});
  const kept = useRef(new Set<string>());
  const fields = useMemo(() => getFormFields(schema), [schema]);
  const hasStatus = !!schema.components?.some((c: any) => c.key === 'status');
  const host = useRef<HTMLDivElement>(null);
  const onEvaluated = useRef(props.onEvaluated);
  onEvaluated.current = props.onEvaluated;
  const form = useRef<any>(null);
  const data = useRef<Record<string, unknown>>({});
  const [readOnly, setReadOnly] = useState(false);
  const [status, setStatus] = useState<Status>('open');
  const [rows, setRows] = useState<LogicRow[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!host.current) return;
    const f = new Form({ container: host.current, additionalModules: viewerModules });
    form.current = f;
    props.onForm?.(f);
    const refresh = () => {
      // editable: a row stays in the table once it was there, also when its switch and rule are off
      const next = collectLogicRows((name) => f.get(name, false), { properties: PROPERTIES, all: props.editable })
        .filter((r) => {
          const set = r.static || !!r.expression;
          if (set) kept.current.add(r.id + r.property);
          return !props.editable || set || kept.current.has(r.id + r.property) || (r.property === 'readonly' && r.effective);
        });
      setRows(next);
      // mark the rows whose outcome just changed
      const now = Object.fromEntries(next.map((r) => [r.id + r.property, r.effectiveText]));
      const diff = Object.keys(now).filter((k) => k in before.current && before.current[k] !== now[k]);
      before.current = now;
      if (diff.length) setChanged(diff);
      onEvaluated.current?.();
    };
    f.on('formLogics.evaluated', refresh);
    f.on('changed', (e: any) => { data.current = { ...(e.data || {}) }; });
    const start = { ...(sample.data || {}), ...(hasStatus ? { status: 'open' } : {}) };
    data.current = start;
    setSchema(sample.schema);
    f.importSchema(sample.schema, start).catch((err: any) => setError(String(err?.message || err)));
    return () => {
      props.onForm?.(null);
      form.current = null;
      try { f.destroy(); } catch { /* gone */ }
      if (host.current) host.current.innerHTML = '';
    };
  }, [sample]);

  // Ask reads the fields of this form too
  const shown = useRef(schema);
  shown.current = schema;
  useEffect(() => {
    const lab = { getSchema: () => shown.current };
    if (!(window as any).__fgLab) (window as any).__fgLab = lab;
    return () => { if ((window as any).__fgLab === lab) delete (window as any).__fgLab; };
  }, []);

  const [submitted, setSubmitted] = useState<string | null>(null);
  const submit = () => {
    const f = form.current;
    if (!f) return;
    // Form.js refuses to submit a read-only (or disabled) form: it throws
    if (readOnly) { setSubmitted('A read-only form cannot be submitted.'); return; }
    try {
      const r = f.submit();
      const n = Object.keys(r.errors || {}).length;
      setSubmitted(n ? `Submitted: ${n} field${n === 1 ? '' : 's'} with errors` : 'Submitted: no errors');
      props.onSubmit?.(r);
    } catch (err: any) {
      setSubmitted(String(err?.message || err));
    }
  };

  const toggleReadOnly = (on: boolean) => {
    setSubmitted(null);
    setSituation(null);
    setReadOnly(on);
    form.current?.setProperty('readOnly', on);
  };

  useEffect(() => {
    if (!changed.length) return;
    const t = setTimeout(() => setChanged([]), 1600);
    return () => clearTimeout(t);
  }, [changed]);

  const toggleStatus = (next: Status, extra: Record<string, unknown> = {}, use = schema) => {
    setSituation(null);
    setStatus(next);
    const f = form.current;
    if (!f) return;
    // Host side: the record's own status. Form side: the `status` field the rule reads.
    const records = f.get('recordHistory', false);
    const mock = records?.getData() || {};
    records?.load({ ...mock, record: { ...(mock.record || {}), record_status: next } });
    f.importSchema(use, { ...data.current, ...extra, status: next }).catch((err: any) => setError(String(err?.message || err)));
  };

  const trySituation = (s: (typeof SITUATIONS)[number]) => {
    toggleReadOnly(s.readOnly);
    toggleStatus(s.status, s.data);
    setSituation(s.id);
  };
  /**
   * Set the switch or the rule of one field in the schema and run the form again. The panel's
   * fx toggle clears one when you use the other; here both may be set, to see how they combine.
   */
  const change = (id: string, property: LogicProperty, value: string | boolean) => {
    const next = structuredClone(schema);
    const field: any = allComponents(next.components || []).find((c: any) => (c.key || c.id) === id);
    const spec = FX_PROPERTIES.find((p) => p.id === property);
    if (!field || !spec) return;
    if (typeof value === 'string') { if (value) field[spec.expressionKey] = value; else delete field[spec.expressionKey]; }
    else if (spec.staticPath.length === 2) field[spec.staticPath[0]] = { ...(field[spec.staticPath[0]] || {}), [spec.staticPath[1]]: value };
    else field[spec.staticPath[0]] = value;
    kept.current.add(id + property);
    setSchema(next);
    setSubmitted(null);
    form.current?.importSchema(next, { ...data.current }).catch((err: any) => setError(String(err?.message || err)));
  };
  const reset = () => { kept.current.clear(); setSchema(sample.schema); toggleReadOnly(false); toggleStatus('open', sample.data || {}, sample.schema); };
  /** point at the field that a row is about */
  const point = (id: string | null) => {
    host.current?.querySelectorAll('.fl-pointed').forEach((el) => el.classList.remove('fl-pointed'));
    if (!id || !form.current) return;
    const field = form.current.get('formFieldRegistry').getAll().find((c: any) => (c.key || c.id) === id || c.id === id);
    if (field) host.current?.querySelector(`[data-id="${field.id}"], [id$="${field.id}"]`)?.closest('.fjs-layout-column, .fjs-form-field')?.classList.add('fl-pointed');
  };

  return (
    <>
      {props.editable && (
        <div className="fl-try" role="group" aria-label="Try a situation">
          <span className="small">Try a situation</span>
          {SITUATIONS.map((s) => <button key={s.id} type="button" className="btn" aria-pressed={situation === s.id} onClick={() => trySituation(s)} data-testid={`fl-try-${s.id}`}>{s.label}</button>)}
          <p role="status" data-testid="fl-look">{SITUATIONS.find((s) => s.id === situation)?.look || 'Pick one, or change anything yourself: the form, the switches and the rules in the table all work.'}</p>
        </div>
      )}
      <div className="fl-lab-bar">
        <span className="seg" role="group" aria-label="Form mode">
          <button type="button" aria-pressed={!readOnly} onClick={() => toggleReadOnly(false)} data-testid="fl-lab-editable">Form editable</button>
          <button type="button" aria-pressed={readOnly} onClick={() => toggleReadOnly(true)} data-testid="fl-lab-readonly">Form read-only</button>
        </span>
        {hasStatus && <span className="seg" role="group" aria-label="Record status">
          <button type="button" aria-pressed={status === 'open'} onClick={() => toggleStatus('open')} data-testid="fl-lab-status-open">Status: open</button>
          <button type="button" aria-pressed={status === 'closed'} onClick={() => toggleStatus('closed')} data-testid="fl-lab-status-closed">Status: closed</button>
        </span>}
        <button type="button" className="btn" onClick={submit} data-testid="fl-lab-submit">Submit</button>
        {props.editable && <button type="button" className="btn" onClick={reset} data-testid="fl-lab-reset">Start over</button>}
        {submitted && <span className="fl-muted" role="status" data-testid="fl-lab-submit-result">{submitted}</span>}
      </div>

      <div className="fl-lab">
        <div className="card fl-lab-form" data-testid="fl-lab-form">
          <div ref={host} className="fl-lab-host" />
          {error && <p className="fl-err">{error}</p>}
        </div>
        <div className="fl-lab-explain">
          <table className="fl-table" data-testid="fl-lab-table">
            <thead><tr><th>Field</th><th>Static</th><th>Rule (fx)</th><th>Result</th><th>Effective</th></tr></thead>
            {rows.map((r) => (
              <tbody key={r.id + r.property} data-testid={`fl-lab-row-${r.id}-${r.property}`} className={changed.includes(r.id + r.property) ? 'fl-changed' : undefined}
                onPointerEnter={() => point(r.id)} onPointerLeave={() => point(null)} onFocus={() => point(r.id)} onBlur={() => point(null)}>
                <tr>
                  <td>{r.label} <span className="fl-muted">· {r.property === 'readonly' ? 'read-only' : r.property}</span></td>
                  <td>{props.editable
                    ? <button type="button" role="switch" aria-checked={r.static} className="fl-switch" onClick={() => change(r.id, r.property, !r.static)} aria-label={`${r.label}: ${NAMES[r.property]} switch`} data-testid="fl-static">{r.static ? 'on' : 'off'}</button>
                    : r.static ? 'on' : 'off'}</td>
                  <td>{props.editable
                    ? <RuleInput value={r.expression || ''} label={`${r.label}: ${NAMES[r.property]} rule`} fields={fields} onApply={(v) => change(r.id, r.property, v)} />
                    : r.expression ? <code>{r.expression}</code> : '—'}</td>
                  <td>{r.error ? <span className="fl-err">error</span> : formatValue(r.result)}</td>
                  <td><span className={'fl-pill' + (r.effective ? ' fl-on' : '')} data-testid="fl-effective">{r.effectiveText}</span></td>
                </tr>
                <tr className="fl-why-row"><td colSpan={5} className="fl-why">{r.why}</td></tr>
              </tbody>
            ))}
          </table>
          {props.editable && <AddRule fields={fields} rows={rows} onAdd={(key, property) => change(key, property, '=true')} />}
          <p className="fl-note">
            Static <b>or</b> rule locks a field: a rule can add a lock, never remove one. When the whole form is
            read-only, every field is <i>read-only (form)</i> and nothing is disabled.
            {props.editable && <> <b>Required is different:</b> when it has a rule, the rule decides and the switch is not asked.</>}
            {sample.id === 'starter-service-request' && <> Required follows its rule: set <i>Priority</i> to Low and <i>Resolution details</i> stops being required.</>}
          </p>
        </div>
      </div>
    </>
  );
}

/** A rule in the table: Enter or leaving the field applies it; a syntax error is shown and not applied. */
function RuleInput(props: { value: string; label: string; fields: any[]; onApply: (v: string) => void }) {
  const [text, setText] = useState(props.value);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { setText(props.value); setError(null); }, [props.value]);
  const apply = () => {
    const v = text.trim() && !text.trim().startsWith('=') ? `=${text.trim()}` : text.trim();
    if (v === props.value) return setError(null);
    const bad = v ? validateFeel(v, props.fields).errors[0] : undefined;
    if (bad) return setError(bad.message);
    setError(null);
    props.onApply(v);
  };
  return (
    <>
      <input className="fl-rule" value={text} aria-label={props.label} placeholder="= no rule" spellCheck={false} aria-invalid={!!error} onChange={(e) => setText(e.target.value)} onBlur={apply}
        onKeyDown={(e) => { if (e.key === 'Enter') apply(); if (e.key === 'Escape') { setText(props.value); setError(null); } }} data-testid="fl-rule" />
      {error && <span className="fl-err" role="alert">{error}</span>}
    </>
  );
}

function AddRule(props: { fields: { key: string; type: string; label?: string }[]; rows: LogicRow[]; onAdd: (key: string, property: LogicProperty) => void }) {
  const [key, setKey] = useState(props.fields[0]?.key || '');
  const [property, setProperty] = useState<LogicProperty>('disabled');
  const taken = props.rows.some((r) => r.id === key && r.property === property);
  return (
    <div className="fl-add">
      <span className="small">Add a rule</span>
      <select className="btn" aria-label="Field" value={key} onChange={(e) => setKey(e.target.value)} data-testid="fl-add-field">{props.fields.map((f) => <option key={f.key} value={f.key}>{f.label || f.key}</option>)}</select>
      <select className="btn" aria-label="Property" value={property} onChange={(e) => setProperty(e.target.value as LogicProperty)} data-testid="fl-add-property">{PROPERTIES.map((p) => <option key={p} value={p}>{NAMES[p]}</option>)}</select>
      <button type="button" className="btn" disabled={taken || !key} onClick={() => props.onAdd(key, property)} data-testid="fl-add">Add</button>
      {taken && <span className="small">Already in the table.</span>}
    </div>
  );
}

function LogicLab() {
  return (
    <div className="wrap fl-page" data-testid="logic">
      <WithFilm file={LOGIC_FILM}>
        <p className="eyebrow">Form Logics lab</p>
        <h1>Why is this field locked?</h1>
        <p className="lead">
          A field can be locked by its own switch, by a FEEL rule, or by the whole form being read-only.
          Try a situation, or edit a switch or a rule in the table: the real form and the explanation change together.
        </p>
      </WithFilm>
      <ol className="fl-order" aria-label="What decides, in this order">
        <li><b>1. The form</b> Read-only? Then every field is read-only and the rest is not asked.</li>
        <li><b>2. The switch</b> On locks the field, whatever a rule says.</li>
        <li><b>3. The rule</b> True locks it too. A rule adds a lock; it never removes one.</li>
      </ol>
      <LogicLabBody editable />
    </div>
  );
}

/** The Logic page body (rendered by src/pages/Logic.tsx). */
export function logicLab() {
  return <LogicLab />;
}
