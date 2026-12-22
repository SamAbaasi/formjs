/** "set the total to price times quantity", "offer only A and B when …": rules that give a value or options. */
import { fieldAt, nameIn, sourcesFor, type OpenForm } from './formFile';
import { sayProblem, wordsOf } from './formSentence';
import { applyRule, checkRule, type AnswerRule, type PropertyId } from './roundTrip';
import type { Talk } from './talk';
import { addStep, openedForm } from './work';
import { readOptionRule, readValueRule, type Problem, type ReaderField, type ValueRule } from './ruleReader';

export const PROPERTY: Record<ValueRule['key'], PropertyId> = { feelExpression: 'value', valuesExpression: 'options', persistentExpression: 'keep', showLatestValueExpression: 'latest' };
export type ReadValue = { rule: ValueRule } | { problem: Problem } | null;

/** null: the sentence is not about a value or about options. */
export function readValue(text: string, fields: ReaderField[]): ReadValue {
  const one = text.trim().replace(/[.!]+$/, '');
  const found = [readValueRule(one, fields), readOptionRule(one, fields)];
  const rule = found.flatMap((r) => (r.problems.length ? [] : r.rules));
  if (rule.length === 1) return { rule: rule[0] };
  const problem = found.flatMap((r) => r.problems).find((p) => p.kind !== 'not-a-rule' && p.kind !== 'not-understood');
  return problem ? { problem: { ...problem, message: sayProblem(problem.message) } } : null;
}

/** The rule on the opened form: names as this field sees them, then every check a rule of an assistant gets too. */
export function onForm(form: OpenForm, rule: ValueRule): { card: AnswerRule; say: string } | { why: string } {
  const { at } = wordsOf(form);
  const target = fieldAt(form, at.get(rule.target) || '');
  if (!target) return { why: 'This field is not in the form any more.' };
  const sources = sourcesFor(form, target);
  let body = rule.feel;
  for (const key of [...rule.reads].sort((a, b) => b.length - a.length)) {
    const source = fieldAt(form, at.get(key) || '');
    if (!source) continue;
    const name = nameIn(source, target);
    if (name === null || (!sources.includes(source) && source !== target)) return { why: `${source.label} is in a list. Only a field in the same row can read it.` };
    if (name === key) continue;
    const word = new RegExp(`(^|[^\\w.])${key.replace(/[.$]/g, '\\$&')}(?![\\w.])`, 'g');
    body = body.split(/("(?:[^"\\]|\\.)*")/).map((part, i) => (i % 2 ? part : part.replace(word, `$1${name}`))).join('');
  }
  const card = checkRule(form, target.at, PROPERTY[rule.key], `=${body}`);
  return 'skip' in card ? { why: card.skip } : { card, say: rule.said };
}

/** "Add it", for the value rule that was read last. */
export function addValue(v: NonNullable<Talk['value']>): { form: string; steps: number } | { no: 'form' | 'fit' | 'new' } {
  const form = openedForm();
  if (!form) return { no: 'form' };
  const card = checkRule(form, v.at, v.property, v.expression);
  if ('skip' in card || card.status === 'stop') return { no: 'fit' };
  if (card.existing === card.expression) return { no: 'new' };
  return { form: form.name, steps: addStep(applyRule(form, card), v.say) };
}
