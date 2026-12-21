// The Logic lab: "Why is this field locked?". A real form-js viewer with the Form Logics
// modules runs the starter sample; the table reads the running evaluators and explains,
// field by field, what is locked or required and why.
import { useEffect, useRef, useState } from 'react';
import { Form } from '@bpmn-io/form-js-viewer';
import '@bpmn-io/form-js-viewer/dist/assets/form-js.css';
import starter from '../samples/starter-service-request.form.json';
import { viewerModules } from './index';
import { collectLogicRows, formatValue, type LogicProperty, type LogicRow } from './explain';

const PROPERTIES: LogicProperty[] = ['readonly', 'disabled', 'required'];
type Status = 'open' | 'closed';

function LogicLab() {
  const host = useRef<HTMLDivElement>(null);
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
    const refresh = () => setRows(collectLogicRows((name) => f.get(name, false), { properties: PROPERTIES }));
    f.on('formLogics.evaluated', refresh);
    f.on('changed', (e: any) => { data.current = { ...(e.data || {}) }; });
    f.importSchema(starter, { status: 'open' }).catch((err: any) => setError(String(err?.message || err)));
    return () => { form.current = null; try { f.destroy(); } catch { /* gone */ } };
  }, []);

  const toggleReadOnly = (on: boolean) => {
    setReadOnly(on);
    form.current?.setProperty('readOnly', on);
  };

  const toggleStatus = (next: Status) => {
    setStatus(next);
    const f = form.current;
    if (!f) return;
    // Host side: the record's own status. Form side: the `status` field the rule reads.
    const records = f.get('recordHistory', false);
    const mock = records?.getData() || {};
    records?.load({ ...mock, record: { ...(mock.record || {}), record_status: next } });
    f.importSchema(starter, { ...data.current, status: next }).catch((err: any) => setError(String(err?.message || err)));
  };

  return (
    <div className="wrap" data-testid="logic">
      <p className="eyebrow">Form Logics lab</p>
      <h1>Why is this field locked?</h1>
      <p className="lead">
        A field can be locked by its own switch, by a FEEL rule, or by the whole form being read-only.
        Change the switches below and watch the real form and the explanation change together.
      </p>

      <div className="fl-lab-bar">
        <span className="seg" role="group" aria-label="Form mode">
          <button type="button" aria-pressed={!readOnly} onClick={() => toggleReadOnly(false)} data-testid="fl-lab-editable">Form editable</button>
          <button type="button" aria-pressed={readOnly} onClick={() => toggleReadOnly(true)} data-testid="fl-lab-readonly">Form read-only</button>
        </span>
        <span className="seg" role="group" aria-label="Record status">
          <button type="button" aria-pressed={status === 'open'} onClick={() => toggleStatus('open')} data-testid="fl-lab-status-open">Status: open</button>
          <button type="button" aria-pressed={status === 'closed'} onClick={() => toggleStatus('closed')} data-testid="fl-lab-status-closed">Status: closed</button>
        </span>
      </div>

      <div className="fl-lab">
        <div className="card fl-lab-form" data-testid="fl-lab-form">
          <div ref={host} />
          {error && <p className="fl-err">{error}</p>}
        </div>
        <div className="fl-lab-explain">
          <table className="fl-table" data-testid="fl-lab-table">
            <thead><tr><th>Field</th><th>Static</th><th>Rule (fx)</th><th>Result</th><th>Effective</th></tr></thead>
            {rows.map((r) => (
              <tbody key={r.id + r.property} data-testid={`fl-lab-row-${r.id}-${r.property}`}>
                <tr>
                  <td>{r.label} <span className="fl-muted">· {r.property === 'readonly' ? 'read-only' : r.property}</span></td>
                  <td>{r.static ? 'on' : 'off'}</td>
                  <td>{r.expression ? <code>{r.expression}</code> : '—'}</td>
                  <td>{r.error ? <span className="fl-err">error</span> : formatValue(r.result)}</td>
                  <td><span className={'fl-pill' + (r.effective ? ' fl-on' : '')} data-testid="fl-effective">{r.effectiveText}</span></td>
                </tr>
                <tr className="fl-why-row"><td colSpan={5} className="fl-why">{r.why}</td></tr>
              </tbody>
            ))}
          </table>
          <p className="fl-note">
            Static <b>or</b> rule locks a field: a rule can add a lock, never remove one. When the whole form is
            read-only, every field is <i>read-only (form)</i> and nothing is disabled. Required follows its rule:
            set <i>Priority</i> to Low and <i>Resolution details</i> stops being required.
          </p>
        </div>
      </div>
    </div>
  );
}

/** The Logic page body (rendered by src/pages/Logic.tsx). */
export function logicLab() {
  return <LogicLab />;
}
