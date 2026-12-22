/** A small field that shows what the rule does right now: hidden, required, read-only, disabled or filled. */
import { toBoolean } from '../formjs/feel/engine';
import { showValue, type PlaygroundRun, type UseId } from './playground';

const TAG: Record<Exclude<UseId, 'binding'>, [string, string]> = {
  hide: ['Hidden', 'Shown'], required: ['Required', 'Optional'], readonly: ['Read-only', 'Editable'], disabled: ['Disabled', 'Enabled']
};

export function FieldEffect({ use, run, target }: { use: UseId; run: Pick<PlaygroundRun, 'ok' | 'value'>; target?: string }) {
  const name = (target || 'your field').split(/[,/"]/)[0].replace(/_/g, ' ').trim() || 'your field';
  const label = name[0].toUpperCase() + name.slice(1);
  const on = run.ok && use !== 'binding' && toBoolean(run.value);
  const tag = !run.ok ? 'Rule has an error' : use === 'binding' ? 'Filled by the rule' : TAG[use][on ? 0 : 1];
  const text = use === 'binding' && run.ok && run.value !== null ? (typeof run.value === 'string' ? run.value : showValue(run.value)) : '';
  const state = !run.ok ? 'error' : on ? use : 'plain';
  return (
    <div className={`feel-fx fx-${state}`} data-testid="feel-field" data-state={state}>
      <div className="feel-fx-head"><span className="feel-fx-label">{label}{on && use === 'required' && <span className="req">*</span>}</span><span className="feel-fx-tag">{tag}</span></div>
      <div className="feel-fx-box" aria-hidden="true">{text}</div>
      {on && use === 'hide' && <p className="small">The person filling in the form does not see this field.</p>}
      {on && use === 'required' && <p className="feel-fx-msg">Field is required.</p>}
    </div>
  );
}
