/** Why the picked field is as it is, with the values that are in the form now, and what turns it around. */
import { useMemo } from 'react';
import { explainField, type Why } from '../assistant/formCheck';
import { fieldAt, rulesIn, type OpenForm } from '../assistant/formFile';
import type { FormState, Situation } from '../assistant/formState';
import type { Spot, Values } from './CheckLive';

const STATES = [['hidden', 'hidden'], ['readonly', 'read only'], ['disabled', 'disabled'], ['required', 'required']] as const;
const said = (w: Why) => { const l = STATES.filter(([k]) => w.state[k]).map(([, t]) => t); return (w.state.hidden ? ['hidden'] : l).join(' and '); };

export function Reason({ form, spot, situation, state, onPut }: { form: OpenForm; spot: Spot; situation: Situation; state: FormState; onPut: (v: Values) => void }) {
  const why = useMemo(() => explainField(form, spot.at, situation, spot.row, state), [form, spot, state]);
  const rules = useMemo(() => [...new Set(rulesIn(form).map((r) => r.expression))].sort((a, b) => b.length - a.length), [form]);
  const button = fieldAt(form, spot.at)?.type === 'button';
  const is = said(why);
  // the title says the state already
  const lines = why.lines.map((l) => STATES.reduce((t, [, word]) => (t.startsWith(`${why.field} is ${word}. `) ? t.slice(`${why.field} is ${word}. `.length) : t), l).replace(`${why.field} is shown and can be used. `, '').replace(`${why.field} is shown. `, ''));
  const shown = button && !is ? lines.filter((l) => !l.startsWith('Nothing hides or locks it')) : lines;
  const withRule = (l: string) => { const r = rules.find((x) => l.includes(x)); if (!r) return l; const i = l.indexOf(r); return <>{l.slice(0, i)}<code>{r}</code>{l.slice(i + r.length)}</>; };
  return (
    <div className="ck-why" role="status" data-testid="check-why">
      <h3>{why.field} is {is || (button ? 'not locked' : 'free to use')}</h3>
      {shown.map((l, i) => <p key={i}>{withRule(l)}</p>)}
      {why.changes.map((c, n) => (
        <div key={c.what} className="ck-turns">
          <span>It would be {c.what} when</span>
          {c.turns.slice(0, 3).map((t, i) => (t.host ? <span key={t.say}>{t.say}</span> : <button key={t.say} type="button" className={`btn ${n || i || why.state.required && !why.state.hidden ? '' : 'primary'}`} onClick={() => onPut(t.data)}>{t.say}</button>))}
        </div>
      ))}
    </div>
  );
}
