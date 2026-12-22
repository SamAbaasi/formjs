/**
 * One question in, one checked answer out. Three skills, tried in this order:
 *  1. a FEEL expression is linted and repaired;
 *  2. a sentence such as "show X when Y is Z" becomes a FEEL rule for the form at hand;
 *  3. anything else is looked up in this site's docs.
 * It is not a language model: it does not make up text, and it says when it does not know.
 */
import { BASE } from '../router';
import { autoCases, effectSentence, namesIn, playgroundContext, runPlayground, showValue, type PlaygroundField } from '../feel/playground';
import { validateFeel } from '../formjs/tools';
import { loadSearchData } from '../search/searchData';
import type { SearchDoc } from '../search/searchIndex';
import { buildIndex, excerpt, type AnswerIndex } from './answer';
import type { FormContext } from './bridge';
import { looksLikeRule, repairFeel, sentenceToRule, type RuleAnswer } from './rules';

export interface Link { title: string; url: string; kind: string }
export type Answer =
  | { kind: 'rule'; rule: RuleAnswer; form: string | null; rows: { given: string; result: string }[] }
  | { kind: 'check'; expression: string; problems: { level: 'error' | 'warning'; message: string }[]; fixed: string | null }
  | { kind: 'doc'; page: Link; heading: string | null; md: string; more: Link[] }
  | { kind: 'unknown'; why: string; more: Link[] };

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

export function answerRule(sentence: string, form: FormContext | null): Answer {
  const r = sentenceToRule(sentence, form?.fields || []);
  if (!r.ok) return { kind: 'unknown', why: r.why, more: [] };
  const { rule } = r;
  const read = namesIn(rule.body).filter((n) => rule.fields.some((f) => f.key === n));
  const seen = new Set<string>();
  const rows = autoCases(rule.body, rule.fields).map(({ data }) => {
    const out = runPlayground('=' + rule.body, playgroundContext(data, rule.fields), rule.fields);
    return { given: read.map((k) => `${k}: ${showValue(data[k] ?? null)}`).join(', '), result: effectSentence(rule.use, out).replace(/^Used as [^:]+: the field /, '').replace(/^The field gets the value /, '').replace(/ \(.*?\)/, '').replace(/\.$/, '') };
  }).filter((x) => !seen.has(x.given) && !!seen.add(x.given)).slice(0, 6);
  return { kind: 'rule', rule, form: form?.label || null, rows };
}

let index: Promise<AnswerIndex> | null = null;
const loadIndex = () => (index ??= loadSearchData().then((d) => buildIndex(d.docs, d.chunks)).catch((e) => { index = null; throw e; }));
const link = (d: SearchDoc): Link => ({ title: d.title, url: d.url, kind: d.kind });

export async function ask(question: string, form: FormContext | null): Promise<Answer> {
  const q = question.trim();
  if (looksLikeFeel(q)) return checkFeel(q, form?.fields || []);
  let ruleFailed: Answer | null = null;
  if (looksLikeRule(q)) {
    const a = answerRule(q, form);
    if (a.kind === 'rule') return a;
    ruleFailed = a;
  }
  const idx = await loadIndex();
  const hits = idx.find(q, 4);
  const more = hits.slice(0, 3).map((h) => link(h.doc));
  if (ruleFailed && ruleFailed.kind === 'unknown') return { ...ruleFailed, more };
  if (!hits.length || idx.knows(q) < KNOWN) return { kind: 'unknown', why: 'I have no page about that. I only know Form.js, FEEL and this guide.', more: [] };
  const top = hits[0];
  let part = { title: top.heading, md: top.doc.summary || '' };
  if (top.doc.kind !== 'component') {
    try {
      const r = await fetch(`${BASE}/docs/${top.doc.id}.md`);
      if (r.ok) part = excerpt(await r.text(), top.heading, top.doc.kind);
    } catch { /* the summary is still an answer */ }
  }
  return { kind: 'doc', page: link(top.doc), heading: part.title, md: part.md || top.doc.summary || '', more: more.slice(1) };
}
export const KNOWN = 0.6;
