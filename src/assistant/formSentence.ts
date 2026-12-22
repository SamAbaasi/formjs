/** A typed sentence, read with the fields of the opened form, as the draft the page shows for checking. */
import { draftToChange, fieldAt, readerFields, valueOf, type Cond, type Draft, type Effect, type OpenForm } from './formFile';
import { sentenceToRule } from './rules';

const EFFECT: Record<string, Effect> = { hide: 'hide', readonly: 'lock', required: 'require', disabled: 'disable' };

export function readSentence(form: OpenForm, text: string): { draft: Draft } | { why: string } {
  const r = sentenceToRule(text, readerFields(form));
  if (!r.ok) return { why: r.why };
  const { rule } = r;
  const at = (key: unknown) => form.fields.find((f) => f.name === key)?.at;
  const effect = rule.use === 'hide' && rule.negate ? 'show' : EFFECT[rule.use];
  const target = at(rule.target);
  if (!effect) return { why: 'I can show, hide, require, lock or disable a field. Fill in the sentence below for the rest.' };
  if (!target) return { why: `I did not find the field that should change${rule.target ? ` ("${rule.target}")` : ''}. Name it as it is in your form, or pick it below.` };
  if (rule.negate && effect !== 'show') return { why: 'Say when it applies, not when it does not: for example "lock the date when status is closed".' };
  const joins = new Set(rule.parts.map((p) => p.join).filter(Boolean));
  if (joins.size > 1) return { why: 'This mixes "and" with "or". Add it as two rules, or fill in the sentence below.' };
  const conds: Cond[] = [];
  for (const p of rule.parts) {
    const field = at(p.key);
    if (!field) return { why: `"${p.key}" is not a field of this form.` };
    const f = fieldAt(form, field)!;
    conds.push({ field, op: p.op, value: Array.isArray(p.value) ? p.value.map((v) => valueOf(f, v)) : valueOf(f, p.value) });
  }
  const draft: Draft = { effect, target, join: joins.has('or') ? 'or' : 'and', conds, options: [] };
  const done = draftToChange(form, draft);
  return 'missing' in done && !conds.length ? { why: done.missing } : { draft };
}
