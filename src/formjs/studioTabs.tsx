// Extra Studio drawer tabs that only make sense when the Form Logics modules are loaded
// (Extended mode): "Context" (the FEEL context a field's rules see, and the mock record
// data) and "Runtime state" (static vs rule vs result vs effective, per field).
import { useEffect, useMemo, useState, type ComponentType } from 'react';
import type { FormLab, Schema } from '../lab/FormLab';
import { collectLogicRows, contextToJson, formatValue } from './explain';
import { buildLatestBindingContext } from './runtime/latestBinding';
import { DEFAULT_RECORD_DATA, setSharedRecordData } from './runtime/recordHistory';

export type ExtensionTabProps = { lab: FormLab | null; schema: Schema; data: Record<string, unknown>; selected: any | null };

/** Re-render when the viewer's rules have run (and when the lab or schema changes). */
function useEvaluations(lab: FormLab | null) {
  const [tick, setTick] = useState(0);
  const viewer = lab?.viewer;
  useEffect(() => {
    if (!viewer) return;
    const bump = () => setTick((t) => t + 1);
    viewer.on('formLogics.evaluated', bump);
    bump();
    return () => viewer.off('formLogics.evaluated', bump);
  }, [viewer]);
  return tick;
}

function NotRunning() {
  return <p className="fg-empty" data-testid="fl-not-running">The Form Logics runtime is not loaded. Switch to Extended mode.</p>;
}

// ---------- Context tab ----------

function ContextTab({ lab, selected }: ExtensionTabProps) {
  const tick = useEvaluations(lab);
  const runtime = lab?.getViewerService('formLogics');
  const records = lab?.getViewerService('recordHistory');
  const [text, setText] = useState('');
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (records) setText(JSON.stringify(records.getData(), null, 2));
  }, [records]);

  const { title, json } = useMemo(() => {
    if (!runtime) return { title: '', json: '' };
    const base = runtime.currentContext();
    const field = selected && selected.type !== 'default' ? selected : null;
    let context = base;
    let title = 'Context every rule sees';
    if (field) {
      title = `Context the rules of ${field.label || field.key || field.id} see`;
      const latest = typeof field.latestBindingExpression === 'string' && field.latestBindingExpression.trim();
      if (latest) {
        const access = lab!.getViewerService('formAccess');
        const evaluator = lab!.getViewerService('latestBindingEvaluator');
        context = buildLatestBindingContext(access.getData(), latest, records?.getVariables() || [], base, evaluator?.liveKeys);
        title += ' (Latest binding: empty fields read the record history)';
      }
    }
    return { title, json: contextToJson(context) };
  }, [runtime, records, selected, tick]);

  if (!runtime) return <NotRunning />;

  const apply = (data: unknown) => {
    try {
      const parsed = typeof data === 'string' ? JSON.parse(data) : data;
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Expected a JSON object with "record", "history" and "otherRecords".');
      records.load(parsed);
      setSharedRecordData(parsed);
      setText(JSON.stringify(parsed, null, 2));
      setMessage({ ok: true, text: 'Applied. The rules ran again.' });
    } catch (err: any) {
      setMessage({ ok: false, text: String(err?.message || err) });
    }
  };

  return (
    <div className="fl-context" data-testid="fl-context">
      <section>
        <h4 className="fl-h">{title}</h4>
        <pre className="codeview fl-code" data-testid="fl-context-json">{json}</pre>
      </section>
      <section>
        <h4 className="fl-h">Mock record (host context, history, other records)</h4>
        <textarea className="fl-json" value={text} spellCheck={false} aria-label="Mock record JSON"
          onChange={(e) => setText(e.target.value)} data-testid="fl-record-json" />
        <div className="fl-actions">
          <button type="button" className="btn primary" onClick={() => apply(text)} data-testid="fl-record-apply">Apply</button>
          <button type="button" className="btn" onClick={() => apply(DEFAULT_RECORD_DATA)} data-testid="fl-record-reset">Reset</button>
          {message && <span className={message.ok ? 'fl-ok' : 'fl-err'} role="status" data-testid="fl-record-message">{message.text}</span>}
        </div>
      </section>
    </div>
  );
}

// ---------- Runtime state tab ----------

function RuntimeStateTab({ lab, selected }: ExtensionTabProps) {
  const tick = useEvaluations(lab);
  const access = lab?.getViewerService('formAccess');
  const rows = useMemo(() => (lab && access ? collectLogicRows((name) => lab.getViewerService(name)) : []), [lab, access, tick]);
  if (!access) return <NotRunning />;
  const selectedId = selected?.key || selected?.id;
  if (!rows.length) return <p className="fg-empty" data-testid="fl-runtime-empty">No field has a static flag or a rule for disabled, read-only, required, hidden or persistent.</p>;
  return (
    <table className="fl-table" data-testid="fl-runtime-table">
      <thead>
        <tr><th>Field</th><th>Property</th><th>Static</th><th>Rule (fx)</th><th>Result</th><th>Effective</th><th>Why</th></tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.id + r.property} className={r.id === selectedId ? 'fl-selected' : undefined} data-testid={`fl-row-${r.id}-${r.property}`}>
            <td>{r.label} <code>{r.id}</code></td>
            <td>{r.property}</td>
            <td>{r.static ? 'on' : 'off'}</td>
            <td>{r.expression ? <code>{r.expression}</code> : '—'}</td>
            <td>{r.error ? <span className="fl-err">error</span> : formatValue(r.result)}</td>
            <td><span className={'fl-pill' + (r.effective ? ' fl-on' : '')}>{r.effectiveText}</span></td>
            <td className="fl-why">{r.why}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export const extensionTabs: { id: string; label: string; Component: ComponentType<ExtensionTabProps> }[] = [
  { id: 'context', label: 'Context', Component: ContextTab },
  { id: 'runtime', label: 'Runtime state', Component: RuntimeStateTab }
];
