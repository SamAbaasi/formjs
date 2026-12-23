/** One checked rule: what it writes, what is wrong with it, a table of cases, and the buttons to try and add it. */
import { useState, type ReactNode } from 'react';
import { fieldAt, nameOf, type OpenForm } from './formFile';
import { applyRule, type AnswerRule } from './roundTrip';

export const PROPERTY_NAMES: Record<AnswerRule['property'], string> = { hide: 'Hide', readonly: 'Read only', required: 'Required', disabled: 'Disabled', options: 'Options', value: 'Value', keep: 'Keep the value', latest: 'Latest value' };
const STATUS = { ok: 'Can be added', check: 'Look at the note first', stop: 'Cannot be added' };

export function RuleCard({ form, rule: r, onAdd, live, by, did, tried }: {
  form: OpenForm; rule: AnswerRule;
  onAdd: (next: OpenForm, did: string) => void;
  /** the rule in a running form; `next` is the form with the rule in it */
  live?: (next: OpenForm, rule: AnswerRule) => ReactNode;
  by?: string;
  /** the rule in one sentence, for the list of changes */
  did?: string;
  /** the model tried it, and did not list it in its answer */
  tried?: boolean;
}) {
  const [trying, setTrying] = useState(false);
  const f = fieldAt(form, r.target);
  const name = f ? nameOf(form, f) : r.name;
  const isIn = r.existing === r.expression;
  const canAdd = r.status !== 'stop' && !isIn;
  return (
    <section className={`own-rule ${r.status}`} data-testid="own-rule" aria-label={`${PROPERTY_NAMES[r.property]} on ${r.label || r.name}`}>
      <p className="own-head"><b>{PROPERTY_NAMES[r.property]}</b> on {name} <span className="own-status">{isIn ? 'In your form' : STATUS[r.status]}</span></p>
      <code>{r.expression}</code>
      {r.why && <p className="small">The assistant says: {r.why}</p>}
      {tried && !isIn && <p className="fr-problem check" data-testid="own-tried">ChatGPT tried this rule but did not list it in its answer. Check that it is what the answer describes.</p>}
      {!isIn && r.problems.map((p, i) => <p key={i} className={`fr-problem ${p.level}`}>{p.message}</p>)}
      {r.existing && !isIn && <p className="small">It replaces: <code className="own-old">{r.existing}</code></p>}
      {r.rows.length > 0 && canAdd && (
        <table className="ask-table"><thead><tr><th>When</th><th>The field</th></tr></thead>
          <tbody>{r.rows.slice(0, 8).map((row, i) => <tr key={i}><td>{row.given}</td><td>{row.result}</td></tr>)}</tbody></table>
      )}
      {canAdd && (
        <div className="ask-actions">
          <button type="button" className="btn primary" onClick={() => onAdd(applyRule(form, r), did || `${PROPERTY_NAMES[r.property]} on ${name}${by ? `, ${by}` : ''}`)} data-testid="own-add">Add it</button>
          {live && <button type="button" className="btn" aria-expanded={trying} onClick={() => setTrying(!trying)} data-testid="own-try">{trying ? 'Close the form' : 'Try it in the form'}</button>}
        </div>
      )}
      {trying && live && canAdd && live(applyRule(form, r), r)}
    </section>
  );
}
