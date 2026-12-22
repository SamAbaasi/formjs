/** Sentences typed in Ask, read with the fields of the opened form, as drafts the page shows for checking. */
import { componentAt, draftToChange, fieldAt, nameIn, nameOf, plainOp, sourcesFor, targetsFor, type Cond, type Draft, type Effect, type FormField, type OpenForm } from './formFile';
import { feelToCond } from './feelToCond';
import { readRequest, type Cond as Tree, type Leaf, type LeafOp, type Problem, type ReaderField, type ReadRule } from './ruleReader';

export interface Sentences {
  drafts: Draft[];
  /** what was not understood, in words, with the choices when something fits twice */
  problems: { message: string; text: string; choices: string[] }[];
}

/** 'no field called "the invoice"' reads better without the article. */
export const sayProblem = (message: string) => message.replace(/called "(?:the|an?|my|our|this) /i, 'called "');

const cache = new WeakMap<OpenForm, { fields: ReaderField[]; at: Map<string, string> }>();
/** The parts of the form as the reader wants them. Names are unique: two lists may both have a "count". */
export function wordsOf(form: OpenForm) {
  const known = cache.get(form);
  if (known) return known;
  const at = new Map<string, string>();
  const names = new Map<FormField, string>();
  for (const f of form.fields) {
    let key = f.key ? f.name : `part_${f.at.replace(/\W/g, '_')}`;
    if (at.has(key)) key = `${f.name}_in_${f.scope.join('_') || 'form'}`;
    while (at.has(key)) key += '_';
    at.set(key, f.at);
    names.set(f, key);
  }
  const fields = form.fields.map((f): ReaderField => {
    // a long label is typed as it is on the form, unless another field has the same one
    const label = f.whole && !form.fields.some((x) => x !== f && x.whole === f.whole) ? f.whole : nameOf(form, f);
    const group = [...f.parents].reverse().map((p) => fieldAt(form, p)).find((p) => p && p.type !== 'default');
    return {
      key: names.get(f)!, label, type: kind(f), subtype: f.subtype, options: f.options?.map((o) => ({ label: o.label, value: o.value })),
      ...(f.scope.length ? { list: f.scope.join('/') } : {}), ...(group ? { group: group.label } : {})
    };
  });
  // "when X is visible" is the condition X already has
  for (const [i, f] of form.fields.entries()) {
    const hide = componentAt(form.schema, f.at)?.conditional?.hide;
    if (typeof hide !== 'string' || !hide.trim()) continue;
    const sources = sourcesFor(form, f);
    const c = feelToCond(hide, (name) => { const x = sources.findIndex((s) => nameIn(s, f) === name); return x < 0 ? null : fields[form.fields.indexOf(sources[x])]; });
    if (!('skip' in c)) fields[i].hiddenWhen = c;
  }
  const out = { fields, at };
  cache.set(form, out);
  return out;
}
const kind = (f: FormField) => (f.many ? 'taglist' : f.options?.length ? 'select' : f.type === 'datetime' && f.subtype === 'time' ? 'textfield' : f.type);

const OPS: Record<LeafOp, [string, string]> = {
  eq: ['is', 'is not'], in: ['is one of', 'is none of'], empty: ['is empty', 'is filled'], filled: ['is filled', 'is empty'],
  on: ['is checked', 'is not checked'], off: ['is not checked', 'is checked'], has: ['contains', 'does not contain'],
  gt: ['>', 'not >'], ge: ['>=', 'not >='], lt: ['<', 'not <'], le: ['<=', 'not <='],
  past: ['is before now', 'not is before now'], future: ['is after now', 'not is after now'], before: ['is before', 'not is before'], after: ['is after', 'not is after']
};
const MAX_CONDITIONS = 12;

/** The condition tree as groups joined by "or", each a list joined by "and": the shape of the sentence on the page. */
function groups(x: Tree, not: boolean): [Leaf, boolean][][] {
  if ('not' in x) return groups(x.not, !not);
  if ('and' in x || 'or' in x) {
    const kids = ('and' in x ? x.and : x.or).map((y) => groups(y, not));
    if (('or' in x) !== not) return kids.flat();
    return kids.reduce((all, k) => all.flatMap((a) => k.map((b) => [...a, ...b])), [[]] as [Leaf, boolean][][]);
  }
  return [[[x, not]]];
}

/** "kind is A or kind is B" is said shorter as "kind is one of A, B". */
function shorter(x: Tree, choice: (field: string) => boolean): Tree {
  if ('not' in x) return { not: shorter(x.not, choice) };
  if ('and' in x) return { and: x.and.map((y) => shorter(y, choice)) };
  if (!('or' in x)) return x;
  const out: Tree[] = [];
  for (const y of x.or.map((k) => shorter(k, choice))) {
    const same = 'op' in y && (y.op === 'eq' || y.op === 'in') && choice(y.field) ? out.findIndex((o) => 'op' in o && (o.op === 'eq' || o.op === 'in') && o.field === y.field) : -1;
    if (same < 0) { out.push(y); continue; }
    const list = (l: Leaf) => (Array.isArray(l.value) ? l.value : [l.value]);
    out[same] = { field: (y as Leaf).field, op: 'in', value: [...new Set([...list(out[same] as Leaf), ...list(y as Leaf)])] };
  }
  return out.length === 1 ? out[0] : { or: out };
}

/** What the reader found, as an effect of the page and whether the condition counts the other way round. */
const EFFECT: Record<ReadRule['effect'], [Effect, boolean]> = {
  show: ['show', false], hide: ['hide', false], require: ['require', false], lock: ['lock', false], disable: ['disable', false],
  optional: ['require', true], unlock: ['lock', true], enable: ['disable', true]
};

export function ruleToDraft(form: OpenForm, rule: ReadRule): Draft | { why: string } {
  const { at } = wordsOf(form);
  let [effect, not] = EFFECT[rule.effect];
  let tree = rule.said;
  // "show A unless B" is "hide A when B"
  while ((effect === 'show' || effect === 'hide') && 'not' in tree) { tree = tree.not; effect = effect === 'show' ? 'hide' : 'show'; }
  const target = fieldAt(form, at.get(rule.target))!;
  if (!targetsFor(form, effect).includes(target)) return { why: `${target.label} is a ${target.type}. It can be shown or hidden, but not ${effect === 'require' ? 'required' : effect === 'lock' ? 'locked' : 'disabled'}.` };
  const all = groups(shorter(tree, (k) => !!fieldAt(form, at.get(k))?.options), not);
  if (all.flat().length > MAX_CONDITIONS) return { why: 'This rule has too many parts for one sentence. Say it as two rules.' };
  const can = sourcesFor(form, target);
  const conds: Cond[] = [];
  for (const [g, group] of all.entries()) for (const [i, [leaf, neg]] of group.entries()) {
    const f = fieldAt(form, at.get(leaf.field))!;
    if (!can.includes(f)) return { why: f.at === target.at ? `${f.label} cannot decide about itself.` : `${f.label} is in a list. Only a field in the same row can read it.` };
    const op = OPS[leaf.op][neg ? 1 : 0];
    const other = plainOp(op) === 'is before' || plainOp(op) === 'is after';
    conds.push({ field: f.at, op, ...(leaf.value !== undefined ? { value: other ? at.get(String(leaf.value)) : leaf.value } : {}), ...(g || i ? { join: i ? 'and' : 'or' } : {}) });
  }
  const joins = new Set(conds.slice(1).map((c) => c.join));
  const join = joins.size === 1 && joins.has('or') ? 'or' : 'and';
  const draft: Draft = { effect, target: target.at, join, conds: joins.size > 1 ? conds : conds.map(({ join: _, ...c }) => c), options: [] };
  const done = draftToChange(form, draft);
  return 'missing' in done ? { why: done.missing } : draft;
}

export function readSentences(form: OpenForm, text: string, reader = readRequest): Sentences {
  const r = reader(text, wordsOf(form).fields);
  const out: Sentences = { drafts: [], problems: r.problems.map((p: Problem) => ({ message: sayProblem(p.message), text: p.text, choices: p.choices || [] })) };
  for (const rule of r.rules) {
    const d = ruleToDraft(form, rule);
    if ('why' in d) out.problems.push({ message: d.why, text: '', choices: [] }); else out.drafts.push(d);
  }
  return out;
}

/** The sentence with the words that fit twice replaced by the field that was meant. */
export function withChoice(sentence: string, words: string, choice: string): string | null {
  const plain = words.trim().split(/\s+/).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s+');
  const at = plain ? sentence.search(new RegExp(plain, 'i')) : -1;
  return at < 0 ? null : sentence.replace(new RegExp(plain, 'i'), () => `"${choice}"`);
}
