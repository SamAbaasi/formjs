/**
 * One question in, one checked answer out. Three skills, tried in this order:
 *  1. a FEEL expression is linted and repaired;
 *  2. a sentence such as "show X when Y is Z" becomes a FEEL rule for the form at hand;
 *  3. anything else is looked up in this site's docs, and in the titles of the form-js issues. When it is not
 *     sure of one page it shows a few.
 * It is not a language model: it does not make up text, and it says when it does not know.
 */
import { BASE } from '../router';
import { bothSides } from '../feel/bothSides';
import { autoCases, effectSentence, namesIn, playgroundContext, runPlayground, showValue, type PlaygroundField } from '../feel/playground';
import { validateFeel } from '../formjs/tools';
import { loadSearchData } from '../search/searchData';
import type { SearchDoc } from '../search/searchIndex';
import { buildIndex, excerpt, type AnswerIndex } from './answer';
import { pick } from './pick';
import { loadReports, type Report } from './reports';
import type { FormContext } from './bridge';
import { aboutForm, askedField, plain, smallTalk } from './about';
import { answerCheck, askToOpen, checkTopic, wantsCheck, type CheckStart } from './askCheck';
import type { OpenForm } from './formFile';
import { sayProblem, withChoice, wordsOf } from './formSentence';
import { condToFeel, describeRule, leavesOf, readRequest, type ReadRule, type ReaderField } from './ruleReader';
import type { AnswerRule } from './roundTrip';
import { clean, follow, orderOf, type Pick, type Talk } from './talk';
import { isPersian } from './persian';
import { bare, looksLikeRule, repairFeel, sentenceToRule, type RuleAnswer } from './rules';

export interface Link { title: string; url: string; kind: string; /** what the page is about, in a line */ about?: string }
/** `next`: more rules from the same message; `lead`: how it follows from what was said before */
export interface ShownRule { kind: 'rule'; rule: RuleAnswer; form: string | null; rows: { given: string; result: string }[]; next?: ShownRule[]; lead?: string; /** the rule in one full sentence */ say?: string }
export type Answer =
  | ShownRule
  | { kind: 'check'; expression: string; problems: { level: 'error' | 'warning'; message: string }[]; fixed: string | null }
  | { kind: 'doc'; page: Link; heading: string | null; md: string; more: Link[]; /** a page from a reader that nobody has checked yet */ unchecked?: boolean; /** the same problem in the form-js project */ reports: Report[] }
  /** not sure which of these it is */
  | { kind: 'maybe'; pages: Link[]; reports: Report[] }
  | { kind: 'choose'; message: string; picks: Pick[] }
  | { kind: 'say'; md: string; /** the check of the opened form shows more */ check?: CheckStart }
  /** a rule that gives a value or options, checked on the opened form */
  | { kind: 'card'; card: AnswerRule; say: string }
  | { kind: 'added'; did: string[]; form: string; steps: number }
  | { kind: 'unknown'; why: string; more: Link[]; reports?: Report[] };
/** What to do with the opened form; the panel does it. */
export type Action = { kind: 'add'; existing?: 'both' | 'replace' } | { kind: 'undo' };
/** An answer, and what the next message may refer to. */
export interface Said { a: Answer | Action; talk?: Talk; /** in Persian */ fa?: true }

const CODE = /^\s*=|==|&&|\|\||\bnot\s+in\s*\(|list contains\(|\bsatisfies\b|\.includes\(|^\s*if\b.+\bthen\b.+\belse\b/i;
/** Is this text an expression to check (and not a sentence)? */
export const looksLikeFeel = (t: string) => CODE.test(t) && !/^(how|what|why|when|can|does|is|which)\b/i.test(t.trim());

export function checkFeel(text: string, fields: PlaygroundField[]): Answer {
  const expression = '=' + text.trim().replace(/^=\s*(?!=)/, '');
  const run = (e: string) => { const c = validateFeel(e, fields); return [...c.errors.map((x) => ({ level: 'error' as const, message: x.message })), ...c.warnings.map((x) => ({ level: 'warning' as const, message: x.message }))]; };
  const problems = run(expression);
  const repaired = '=' + repairFeel(expression.slice(1));
  const fixed = problems.length && repaired !== expression && run(repaired).length < problems.length ? repaired : null;
  return { kind: 'check', expression, problems, fixed };
}

const MULTI = ['checklist', 'taglist'];
export const readerField = (f: PlaygroundField): ReaderField => ({
  key: f.key, label: f.label, subtype: f.subtype,
  type: MULTI.includes(f.type) ? f.type : f.options?.length ? 'select' : f.type === 'datetime' && f.subtype === 'time' ? 'textfield' : f.type,
  options: f.options?.map((value, i) => ({ value, label: f.optionLabels?.[i] ?? String(value) }))
});
const USE = { hide: 'hide', required: 'required', readonly: 'readonly', disabled: 'disabled' } as const;

export const showRules = (rules: ReadRule[], fields: ReaderField[], form: FormContext, notes: string[] = [], lead?: string): ShownRule => {
  const [first, ...next] = rules.map((r) => ({
    ...showRule({ use: USE[r.property], target: r.target, body: condToFeel(r.when, fields, r.target).replace(/^not\((.*)\)$/s, (_, inner) => `not(${bare(inner)})`), read: [describeRule(r, fields)], notes, fields: form.fields, parts: [], negate: false }, form),
    say: describeRule(r, fields)
  }));
  return { ...first, ...(lead ? { lead } : {}), ...(next.length ? { next } : {}) };
};

/** A request in plain words for the form at hand: one rule, several, or what was not understood. */
export function answerRule(sentence: string, form: FormContext | null, opened: OpenForm | null = null): Answer {
  return readRule(sentence, form, opened).a as Answer;
}
function readRule(sentence: string, form: FormContext | null, opened: OpenForm | null, before: ReadRule[] = []): Said {
  if (!form?.fields.length) return { a: guessRule(sentence, []) };
  let fields = opened ? wordsOf(opened).fields : form.fields.map(readerField);
  let { rules, problems, partial } = readRequest(sentence, fields);
  const notes: string[] = [];
  // only the field that should change is missing: the condition is still written with the real fields
  const gone = problems.length === 1 && problems[0].kind === 'unknown-field' ? problems[0].text.trim().replace(/^(the|a|an|my|our|this)\s+/i, '') : '';
  if (gone) {
    const key = gone.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '_');
    const more = [...fields, { key, label: gone, type: 'textfield' }];
    const again = readRequest(sentence, more);
    if (again.rules.length && !again.problems.length && again.rules.every((r) => !leavesOf(r.when).some((l) => l.field === key || l.value === key))) {
      ({ rules, problems } = again);
      fields = more;
      notes.push(`There is no field called "${gone}" here; put the rule on the one you mean.`);
    }
  }
  if (rules.length) return { a: showRules(rules, fields, form, notes), talk: { rules } };
  const asked = problems.find((p) => (p.choices?.length || 0) > 1 && withChoice(sentence, p.text, p.choices![0]));
  if (asked) {
    return {
      a: { kind: 'choose', message: sayProblem(asked.message), picks: asked.choices!.map((c) => ({ label: c, say: withChoice(sentence, asked.text, c)! })) },
      talk: { rules: before, open: { sentence, text: asked.text, choices: asked.choices! } }
    };
  }
  // a calculation is not a condition, and a sentence about other fields is still worth an example
  const other = guessRule(sentence, form.fields);
  if (other.kind === 'rule' && other.rule.use === 'binding') return { a: other };
  if (problems.length && problems.every((p) => p.kind === 'unknown-field')) {
    const example = guessRule(sentence, []);
    if (example.kind === 'rule') { example.rule.notes.unshift(`${sayProblem(problems[0].message)} This is an example with the names you typed.`); return { a: example }; }
  }
  const understood = partial?.length ? `This much I understood: ${partial.map((r) => describeRule(r, fields)).join('. ')}. ` : '';
  return { a: { kind: 'unknown', why: understood + problems.map((p) => sayProblem(p.message)).join(' '), more: [] } };
}

function guessRule(sentence: string, fields: PlaygroundField[]): Answer {
  const r = sentenceToRule(sentence, fields);
  return r.ok ? showRule(r.rule, null) : { kind: 'unknown', why: r.why, more: [] };
}

function showRule(rule: RuleAnswer, form: FormContext | null): ShownRule {
  const read = namesIn(rule.body).filter((n) => rule.fields.some((f) => f.key === n));
  const seen = new Set<string>();
  const rows = bothSides(autoCases(rule.body, rule.fields, {}, 200).map(({ data }) => {
    const out = runPlayground('=' + rule.body, playgroundContext(data, rule.fields), rule.fields);
    return { given: read.map((k) => `${k}: ${showValue(data[k] ?? null)}`).join(', '), result: effectSentence(rule.use, out).replace(/^Used as [^:]+: the field /, '').replace(/^The field gets the value /, '').replace(/ \(.*?\)/, '').replace(/\.$/, '') };
  }).filter((x) => !seen.has(x.given) && !!seen.add(x.given)), (x) => x.result, 6);
  return { kind: 'rule', rule, form: form?.label || null, rows };
}

let index: Promise<AnswerIndex> | null = null;
const loadIndex = () => (index ??= loadSearchData().then((d) => buildIndex(d.docs, d.chunks)).catch((e) => { index = null; throw e; }));
const link = (d: SearchDoc): Link => ({ title: d.title, url: d.url, kind: d.kind });
const firstSentence = (t: string) => { const text = t.replace(/`/g, ''); const s = text.match(/^.+?[.!?](?=\s|$)/)?.[0] ?? text; return s.length > 140 ? s.slice(0, 140).replace(/\s+\S*$/, '') + '…' : s; };

const QUESTION = /^(how|what|why|which|who|where|when|can|could|does|do|is|are|should)\b.*\?\s*$/i;

/** One message of a conversation. `talk` is what the answer before it left behind. */
export async function reply(question: string, form: FormContext | null, talk: Talk = { rules: [] }, opened: OpenForm | null = null, wasPersian = false): Promise<Said> {
  const q = question.trim();
  if (isPersian(q) || (wasPersian && !looksLikeFeel(q))) {
    const said = await (await import('./replyFa')).replyFa(q, form, talk, opened);
    if (said) return said;
  }
  if (looksLikeFeel(q)) return { a: checkFeel(q, form?.fields || []), talk };
  const small = smallTalk(q);
  if (small) return { a: { kind: 'say', md: small }, talk };
  const asks = QUESTION.test(q);
  if (talk.value) {
    const order = orderOf(clean(q));
    if (order) return { a: order, talk };
  }
  if (form?.fields.length) {
    const fields = opened ? wordsOf(opened).fields : form.fields.map(readerField);
    // the form may have changed since: rules about fields that are gone are forgotten
    const known = talk.rules.every((r) => [r.target, ...leavesOf(r.when).map((l) => l.field)].every((k) => fields.some((f) => f.key === k)));
    const f = follow(q, known ? talk : { rules: [] }, fields);
    if (f?.kind === 'add' || f?.kind === 'undo') return { a: f, talk };
    if (f?.kind === 'rules') return { a: showRules(f.rules, fields, form, [], f.note), talk: { rules: f.rules } };
    if (f?.kind === 'choose') return { a: f, talk };
    if (f?.kind === 'say' && !asks) return { a: { kind: 'say', md: plain(f.text) }, talk };
  }
  const about = aboutForm(q, opened);
  if (about) { const at = askedField(q, opened!); return { a: { kind: 'say', md: about, ...(at !== undefined ? { check: { tab: 'why' as const, at } } : {}) }, talk }; }
  const topic = opened ? checkTopic(q) : wantsCheck(q);
  if (topic) return { a: { kind: 'say', ...(opened ? await answerCheck(topic, opened) : askToOpen(topic)) }, talk };
  let ruleFailed: Said | null = null;
  if (form?.fields.length && !asks) {
    const value = await replyValue(q, form, opened);
    if (value) return value;
  }
  if (looksLikeRule(q) || (form?.fields.length && !asks && readRequest(q, opened ? wordsOf(opened).fields : form.fields.map(readerField)).rules.length)) {
    const r = readRule(q, form, opened, talk.rules);
    if (r.a.kind !== 'unknown') return r;
    ruleFailed = r;
  }
  return { a: await fromDocs(q, ruleFailed?.a as Answer | null), talk };
}

/** "set the total to price times quantity", "offer only A and B in X when …" */
async function replyValue(q: string, form: FormContext, opened: OpenForm | null): Promise<Said | null> {
  const fields = opened ? wordsOf(opened).fields : form.fields.map(readerField);
  if (readRequest(q, fields).rules.length) return null;
  const { onForm, readValue } = await import('./valueRule');
  const v = readValue(q, fields);
  if (!v) return null;
  if ('problem' in v) return VALUE_ORDER.test(q) ? { a: { kind: 'unknown', why: v.problem.message, more: [] }, talk: { rules: [] } } : null;
  if (opened) {
    const on = onForm(opened, v.rule);
    if ('why' in on) return { a: { kind: 'unknown', why: on.why, more: [] }, talk: { rules: [] } };
    return { a: { kind: 'card', card: on.card, say: on.say }, talk: { rules: [], value: { at: on.card.target, property: on.card.property, expression: on.card.expression, say: on.say } } };
  }
  const { rule } = v;
  if (rule.key === 'feelExpression') return { a: { ...showRule({ use: 'binding', target: rule.target, body: rule.feel, read: [rule.said], notes: [], fields: form.fields, parts: [], negate: false }, form), say: rule.said }, talk: { rules: [] } };
  return { a: { kind: 'say', md: `${plain(rule.said)}.\n\nPut this on \`${rule.key}\` of \`${rule.target}\`:\n\n\`\`\`\n=${rule.feel}\n\`\`\`` }, talk: { rules: [] } };
}
const VALUE_ORDER = /^(?:please |can you |could you )?(?:set|copy|fill|join|combine|calculate|compute|offer|limit|keep|show the latest)\b/i;

export const ask = async (question: string, form: FormContext | null): Promise<Answer> => (await reply(question, form)).a as Answer;

export async function fromDocs(q: string, ruleFailed: Answer | null): Promise<Answer> {
  const [idx, known] = await Promise.all([loadIndex(), loadReports()]);
  const { how, pages, reports } = pick(q, idx, known);
  if (ruleFailed && ruleFailed.kind === 'unknown') return { ...ruleFailed, more: pages.map((p) => link(p.doc)) };
  if (how === 'none') return { kind: 'unknown', why: reports.length ? 'I have no page about that.' : 'I have no page about that. I only know Form.js, FEEL and this guide.', more: [], reports };
  if (how === 'maybe') return { kind: 'maybe', pages: pages.map((p) => ({ ...link(p.doc), about: firstSentence(p.doc.symptom || p.doc.summary || '') })), reports };
  const top = pages[0];
  let part = { title: top.heading, md: top.doc.summary || '' };
  if (top.doc.kind !== 'component') {
    try {
      const r = await fetch(`${BASE}/docs/${top.doc.id}.md`);
      if (r.ok) part = excerpt(await r.text(), top.heading, top.doc.kind);
    } catch { /* the summary is still an answer */ }
  }
  return { kind: 'doc', page: link(top.doc), heading: part.title, md: part.md || top.doc.summary || '', more: pages.slice(1).map((p) => link(p.doc)), reports, ...(top.doc.status === 'community-reported' ? { unchecked: true } : {}) };
}
