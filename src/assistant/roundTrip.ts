/**
 * The round trip with the reader's own assistant, without a server:
 *
 *   makePrompt(form, question)   -> a prompt to copy into any chat assistant
 *   readAnswer(text, form)       -> the rules in the pasted answer, checked on the form
 *   applyRule(form, rule)        -> the form with one of those rules in it
 *
 * Nothing from an answer runs except as FEEL: the text is searched for JSON and for FEEL,
 * JSON goes through JSON.parse only, and only the named properties of a rule are read.
 */
import {
  componentAt, fieldsRead, nameIn, rulesIn, setRule, targetsFor,
  type Effect, type FormField, type OpenForm
} from './formFile';
import { near, repairFeel } from './rules';
import { fxPatch, FX_PROPERTIES } from '../formjs/editor/fxProperties';
import { buildFeelContext } from '../formjs/feel/context';
import { evaluateFeel, feelString, hides, stripEquals, toBoolean } from '../formjs/feel/engine';

// ---------- the properties a rule can be written to ----------

export type PropertyId = 'hide' | 'readonly' | 'required' | 'disabled' | 'options' | 'value' | 'keep' | 'latest';

interface Property { id: PropertyId; key: string; effect: Effect | null; extension: boolean; says: string; on: string; off: string; doc: string }

export const PROPERTIES: Property[] = [
  { id: 'hide', key: 'conditional.hide', effect: 'hide', extension: false, says: 'true = the field is HIDDEN (negative logic; there is no "show" property)', on: 'hidden', off: 'shown', doc: 'reference/evaluator-hide' },
  { id: 'readonly', key: 'readonly', effect: 'lock', extension: false, says: 'true = the field cannot be edited', on: 'read only', off: 'can be edited', doc: 'reference/evaluator-readonly' },
  { id: 'required', key: 'requiredExpression', effect: 'require', extension: true, says: 'true = the field must be filled in', on: 'required', off: 'optional', doc: 'reference/evaluator-required' },
  { id: 'disabled', key: 'disabledExpression', effect: 'disable', extension: true, says: 'true = the field is disabled and not submitted', on: 'disabled', off: 'enabled', doc: 'reference/evaluator-disabled' },
  { id: 'options', key: 'valuesExpression', effect: 'offer', extension: false, says: 'a list of {label: "…", value: "…"} for a select, radio, checklist or taglist', on: '', off: '', doc: 'reference/schema-keys' },
  { id: 'value', key: 'feelExpression', effect: null, extension: true, says: 'the computed value of the field', on: '', off: '', doc: 'reference/evaluator-binding' },
  { id: 'keep', key: 'persistentExpression', effect: null, extension: true, says: 'true = the value is kept while the field is hidden', on: 'keeps its value', off: 'is emptied when hidden', doc: 'reference/evaluator-persistent' },
  { id: 'latest', key: 'showLatestValueExpression', effect: null, extension: true, says: 'true = the field shows the newest value from the record', on: 'shows the latest value', off: 'shows its own value', doc: 'reference/evaluator-show-latest-value' }
];

/** What assistants call the properties. "show" is not one: it is turned into hide. */
const PROPERTY_WORDS: Record<string, PropertyId | 'show'> = {
  hide: 'hide', hidden: 'hide', hideif: 'hide', conditionalhide: 'hide', conditional: 'hide',
  show: 'show', visible: 'show', visibility: 'show', showif: 'show', display: 'show',
  readonly: 'readonly', readonlyexpression: 'readonly', lock: 'readonly', locked: 'readonly',
  required: 'required', requiredexpression: 'required', require: 'required', mandatory: 'required', validaterequired: 'required',
  disabled: 'disabled', disabledexpression: 'disabled', disable: 'disabled',
  options: 'options', valuesexpression: 'options', values: 'options', offer: 'options',
  value: 'value', binding: 'value', feelexpression: 'value', computed: 'value', expression: 'value',
  keep: 'keep', persistent: 'keep', persistentexpression: 'keep', latest: 'latest', showlatestvalue: 'latest', showlatestvalueexpression: 'latest'
};

const propertyOf = (id: PropertyId) => PROPERTIES.find((p) => p.id === id)!;
const keyToProperty = (key: string): PropertyId | null => (key === 'readonlyExpression' ? 'readonly' : PROPERTIES.find((p) => p.key === key)?.id ?? null);

// ---------- makePrompt ----------

const SITE = 'https://samabaasi.github.io/formjs';
const NO_VALUE = ['text', 'html', 'image', 'spacer', 'separator', 'group', 'dynamiclist', 'iframe', 'table', 'button'];
const AUTO_KEY = /^(textfield|textarea|number|select|radio|checkbox|checklist|taglist|datetime|field)_?[a-z0-9]{4,}$/i;

export const FEEL_FACTS = [
  '- hide is negative logic. "Show X when A" is hide with not(A).',
  '- hide and readonly are run as unary tests, where a null result counts as true. A comparison with an empty field is null, so guard it: write x != null and x > 5, not x > 5. "=" and "in" are safe (false for an empty field).',
  '- An empty field is null; an empty text can also be "". A multi-select (checklist, taglist) is a list: use list contains(x, "v"), never x = "v", x in [...] or contains(x, "v").',
  '- Write not(x in ("a", "b")), never x not in (...). Put brackets around (x in ["a", "b"]) when "and" or "or" follows.',
  '- FEEL only: "=" not "==", "and" / "or" / not(...), double quotes, no JavaScript, no "if" without "then … else".',
  '- now() and today() exist. Compare a date field to today() and a date-time field to now(); date(x) drops the time.',
  '- A rule on a field must not read that field itself, and a hidden field has no value.'
];

export interface PromptOptions {
  /** the place (FormField.at) of the field the question is about, when the reader chose one */
  target?: string;
  property?: PropertyId;
  /**
   * 'auto' (default): a label is added only where the key does not say what the field is;
   * 'all': every label; 'none': keys, types and option values only.
   */
  labels?: 'auto' | 'all' | 'none';
  docsBase?: string;
  /** fields and options beyond these are counted, not listed */
  maxFields?: number;
  maxOptions?: number;
}

const quote = (v: unknown) => JSON.stringify(v ?? null);
const squash = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

function fieldLine(form: OpenForm, f: FormField, o: Required<Pick<PromptOptions, 'labels' | 'maxOptions'>>): string {
  const type = `${f.type}${f.subtype && f.subtype !== 'datetime' ? `/${f.subtype}` : ''}${f.many ? ', a list' : ''}`;
  const tell = o.labels === 'all' || (o.labels === 'auto' && (AUTO_KEY.test(f.key || '') || !squash(f.label).includes(squash(f.key || '')) && !squash(f.key || '').includes(squash(f.label))));
  const label = tell && f.label && f.label !== f.key ? ` "${f.label}"` : '';
  const shown = (f.options || []).slice(0, o.maxOptions);
  const more = (f.options?.length || 0) - shown.length;
  const options = shown.length ? ` values: ${shown.map((x) => quote(x.value)).join(', ')}${more > 0 ? ` (+${more} more)` : ''}` : '';
  return `- ${f.name} (${type})${label}${options}`;
}

/** A prompt for any assistant: the form in short, the facts that matter, and the answer format readAnswer reads. */
export function makePrompt(form: OpenForm, question: string, options: PromptOptions = {}): string {
  const base = (options.docsBase || SITE).replace(/\/$/, '');
  const o = { labels: options.labels || 'auto', maxOptions: options.maxOptions ?? 24 } as const;
  const maxFields = options.maxFields ?? 120;
  const valued = form.fields.filter((f) => f.key && !NO_VALUE.includes(f.type));
  const top = valued.filter((f) => !f.scope.length);
  const lists = [...new Set(valued.filter((f) => f.scope.length).map((f) => f.scope[f.scope.length - 1]))];
  const others = form.fields.filter((f) => NO_VALUE.includes(f.type) && f.type !== 'spacer' && f.type !== 'separator');
  const target = options.target ? form.fields.find((f) => f.at === options.target) : undefined;
  const existing = rulesIn(form);
  const idOf = (f: FormField) => String(componentAt(form.schema, f.at).id || '');
  const nameFor = (f: FormField) => f.key || idOf(f);

  let room = maxFields;
  const take = <T,>(list: T[]) => { const part = list.slice(0, Math.max(0, room)); room -= part.length; return part; };
  const lines: string[] = [];
  const topShown = take(top);
  lines.push('Fields (key, type, option values). Use these keys and values exactly; case matters:');
  lines.push(...topShown.map((f) => fieldLine(form, f, o)));
  for (const at of lists) {
    const list = form.fields.find((f) => f.at === at);
    const rows = take(valued.filter((f) => f.scope[f.scope.length - 1] === at));
    if (!rows.length) continue;
    lines.push(`Rows of the list ${quote(list && (componentAt(form.schema, list.at).path || list.key || idOf(list)))} (a rule on a field of a row reads the same row as this.key, never the bare key; fields outside lists keep their plain key):`);
    lines.push(...rows.map((f) => fieldLine(form, f, o)));
  }
  const left = valued.length - (maxFields - room);
  if (left > 0) lines.push(`(+${left} more fields not listed)`);
  const named = others.filter((f) => idOf(f)).slice(0, 20);
  if (named.length) {
    lines.push('Parts without a value (they can only be hidden; use the id as target):');
    lines.push(...named.map((f) => `- ${idOf(f)} (${f.type}) "${f.label}"`));
  }

  const chosen = options.property ? propertyOf(options.property) : undefined;
  const docs = [...new Set(['reference/feel-traps', 'reference/feel-examples', 'reference/feel-context', ...(chosen ? [chosen.doc] : ['reference/schema-keys'])])];

  return [
    'You help with a bpmn-io Form.js form (the form builder used by Camunda). Write FEEL rules for it.',
    '',
    `Question: ${question.trim().replace(/\s+/g, ' ').slice(0, 1200) || '(write your question here)'}`,
    ...(target ? [`It is about the field: ${nameFor(target)}${chosen ? `, property: ${chosen.id}` : ''}`] : chosen ? [`Property: ${chosen.id}`] : []),
    '',
    ...lines,
    '',
    ...(existing.length ? ['Rules that are in the form already:', ...existing.slice(0, 30).map((r) => `- ${nameFor(r.field)} · ${keyToProperty(r.key) || r.key}: ${r.expression}`), ...(existing.length > 30 ? [`(+${existing.length - 30} more)`] : []), ''] : []),
    'Properties you can write:',
    ...PROPERTIES.map((p) => `- ${p.id}: ${p.says}${p.extension ? ' (needs the Form Logics extension)' : ''}`),
    '',
    'Facts about FEEL in Form.js:',
    ...FEEL_FACTS,
    '',
    'Answer format (required). Give exactly one JSON block and keep any explanation outside it:',
    '```json',
    '{"rules": [{"target": "<key from the list>", "property": "<hide|readonly|required|disabled|options|value>", "expression": "=<FEEL>", "why": "<one short sentence>"}]}',
    '```',
    'One entry per field and property. If the form cannot do what is asked, answer {"rules": []} and say why outside the block. Do not return the whole form.',
    '',
    `Docs (Markdown): ${docs.map((d) => `${base}/docs/${d}.md`).join(' · ')} · index: ${base}/llms.txt`
  ].join('\n');
}

// ---------- readAnswer ----------

export interface Problem { level: 'error' | 'warning' | 'note'; message: string }
export interface TryRow { given: string; result: string; on: boolean | null; data: Record<string, unknown> }
export interface AnswerRule {
  /** FormField.at */
  target: string;
  /** the key or id the answer may use for it */
  name: string;
  label: string;
  property: PropertyId;
  /** the schema key it goes to */
  key: string;
  /** "=…", after the safe repairs */
  expression: string;
  /** what the answer had, when a repair changed it */
  repairedFrom: string | null;
  /** plain text from the answer: show it as text, never as HTML */
  why: string;
  /** 'ok': can be added; 'check': can be added, read the warnings; 'stop': cannot be added as it is */
  status: 'ok' | 'check' | 'stop';
  problems: Problem[];
  /** the rule on this field and property now */
  existing: string | null;
  extension: boolean;
  rows: TryRow[];
  from: 'json' | 'form' | 'expression';
}
export interface AnswerResult {
  /** what the answer was read as */
  kind: 'rules' | 'form' | 'expression' | 'none';
  rules: AnswerRule[];
  /** FEEL found without a field or property to put it on */
  loose: string[];
  /** about the answer as a whole */
  messages: string[];
  /** a text to send back to the assistant, when something has to be repaired */
  repair: string | null;
}
export interface AnswerHint { target?: string; property?: PropertyId }

const MAX_ANSWER = 400_000;
const MAX_RULES = 40;
const MAX_EXPRESSION = 2000;

/** Top-level {…} and […] in a text, strings respected. An opener that never closes is skipped, so what is inside is still found. */
function spans(text: string, from = 0, to = text.length): [number, number][] {
  const out: [number, number][] = [];
  let i = from;
  while (i < to) {
    const ch = text[i];
    if (ch !== '{' && ch !== '[') { i++; continue; }
    let depth = 0, j = i, quoteCh = '', closed = -1;
    for (; j < to; j++) {
      const c = text[j];
      if (quoteCh) { if (c === '\\') j++; else if (c === quoteCh || c === '\n') quoteCh = ''; continue; }
      if (c === '"') quoteCh = c;
      else if (c === '{' || c === '[') depth++;
      else if (c === '}' || c === ']') { depth--; if (depth === 0) { closed = j; break; } }
    }
    if (closed < 0) { i++; continue; }
    out.push([i, closed + 1]);
    i = closed + 1;
  }
  return out;
}

/** JSON as assistants write it: comments, trailing commas, curly quotes, single quotes, bare keys. */
function parseLoose(src: string): { ok: true; value: unknown } | { ok: false } {
  const attempt = (s: string) => { try { return { ok: true as const, value: JSON.parse(s) as unknown }; } catch { return null; } };
  const outside = (s: string, change: (code: string) => string) => s.split(/("(?:[^"\\\n]|\\.)*")/).map((p, i) => (i % 2 ? p : change(p))).join('');
  const steps = [
    (s: string) => s,
    (s: string) => outside(s, (c) => c.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, '').replace(/,(\s*[}\]])/g, '$1')),
    (s: string) => s.replace(/[\u201C\u201D]/g, '"').replace(/[\u2018\u2019]/g, "'"),
    (s: string) => outside(s, (c) => c.replace(/'((?:[^'\\\n]|\\.)*)'/g, (_m, inner) => JSON.stringify(String(inner).replace(/\\'/g, "'"))).replace(/([{,]\s*)([A-Za-z_]\w*)(\s*:)/g, '$1"$2"$3'))
  ];
  let s = src;
  for (const step of steps) {
    s = step(s);
    const got = attempt(s);
    if (got) return got;
  }
  return { ok: false };
}

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const own = (o: Record<string, unknown>, names: string[]) => { for (const n of names) if (Object.prototype.hasOwnProperty.call(o, n)) return o[n]; return undefined; };
const EXPRESSION_NAMES = ['expression', 'feel', 'rule', 'formula', 'condition'];
const ruleLike = (v: unknown) => isObject(v) && own(v, EXPRESSION_NAMES) !== undefined && (own(v, ['target', 'field', 'key']) !== undefined || own(v, ['property']) !== undefined);

/** Text from an answer, made safe to show: no tags, no control characters, one line, short. */
export function plainText(v: unknown, most = 300): string {
  if (typeof v !== 'string') return '';
  // eslint-disable-next-line no-control-regex
  const t = v.replace(/<[^>]*>?/g, ' ').replace(/[\u0000-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim();
  return t.length > most ? `${t.slice(0, most - 1)}…` : t;
}

const show = (s: string, most = 80) => { const t = plainText(s, most); return t || '(empty)'; };
const FEELISH = /[=<>]|\b(and|or|not|in|null|true|false|contains|today|now|if|some|every)\b|[A-Za-z_]\w*\s*\(/;
const CODEISH = /=>|;\s*$|\b(return|const|let|var|function|document|window|import|require|fetch|eval)\b|<\/?\w+[^>]*>/;

interface Raw { target: unknown; property: unknown; expression: unknown; why: unknown; from: AnswerRule['from']; at?: string; key?: string }

/** Reads what a reader pastes back from an assistant, and checks every rule on the form. */
export function readAnswer(answer: string, form: OpenForm, hint: AnswerHint = {}): AnswerResult {
  const out: AnswerResult = { kind: 'none', rules: [], loose: [], messages: [], repair: null };
  let text = String(answer ?? '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  if (!text.trim()) { out.messages.push('There is no answer here yet. Paste what your assistant wrote.'); return out; }
  if (text.length > MAX_ANSWER) { text = text.slice(0, MAX_ANSWER); out.messages.push('The answer is very long. Only the first part was read.'); }

  // 1. JSON: a block of rules, single rules, or a whole form
  const raws: Raw[] = [];
  let broken = false;
  let emptyRules = false;
  let whole = false;
  let formSeen: any = null;
  const visit = (from: number, to: number, depth: number) => {
    for (const [a, b] of spans(text, from, to)) {
      const piece = text.slice(a, b);
      const parsed = parseLoose(piece);
      if (!parsed.ok) {
        if (/["']?(rules|expression|components)["']?\s*:/.test(piece)) broken = true;
        if (depth < 4) visit(a + 1, b - 1, depth + 1);
        continue;
      }
      collect(parsed.value);
    }
  };
  const collect = (v: unknown) => {
    if (isObject(v) && Array.isArray(v.components)) { formSeen ??= v; return; }
    const list = isObject(v) && Array.isArray(own(v, ['rules', 'changes', 'result'])) ? own(v, ['rules', 'changes', 'result']) as unknown[] : Array.isArray(v) ? v : ruleLike(v) ? [v] : null;
    if (!list) return;
    if (isObject(v) && Array.isArray(v.rules)) whole = true;
    if (isObject(v) && !list.length) emptyRules = true;
    for (const r of list) {
      if (!ruleLike(r)) continue;
      const o = r as Record<string, unknown>;
      raws.push({ target: own(o, ['target', 'field', 'key']), property: own(o, ['property']), expression: own(o, EXPRESSION_NAMES), why: own(o, ['why', 'reason', 'explanation']), from: 'json' });
    }
  };
  visit(0, text.length, 0);
  // an answer that was cut off: the outer block never closes, the rules inside it are still read
  if (!whole && !formSeen && /["']?rules["']?\s*:\s*\[/.test(text)) broken = true;

  if (raws.length) out.kind = 'rules';
  else if (formSeen) {
    out.kind = 'form';
    raws.push(...rulesOfForm(form, formSeen, out.messages));
  }

  // 2. no JSON: FEEL in code blocks, in `code`, or on a line that starts with "="
  if (!raws.length && !formSeen) {
    const found = looseFeel(text);
    if (found.length) {
      out.kind = 'expression';
      const target = hint.target ? form.fields.find((f) => f.at === hint.target) : undefined;
      if (target && hint.property) raws.push(...found.slice(0, 5).map((e) => ({ target: null, at: target.at, property: hint.property, expression: e, why: '', from: 'expression' as const })));
      else {
        out.loose = found.slice(0, 5).map((e) => show(e, MAX_EXPRESSION));
        out.messages.push('The answer has an expression, but not in the format that says which field and which property it is for. Choose them here, or ask the assistant again.');
      }
    }
  }

  if (raws.length > MAX_RULES) { out.messages.push(`The answer has ${raws.length} rules. Only the first ${MAX_RULES} were read.`); raws.length = MAX_RULES; }

  // 3. check each rule on the form
  const seen = new Set<string>();
  for (const raw of raws) {
    const made = makeRule(form, raw);
    if ('skip' in made) { out.messages.push(made.skip); continue; }
    const id = `${made.target}|${made.key}`;
    if (seen.has(id)) { out.messages.push(`The answer has two rules for ${made.name} · ${made.property}. Only the first one is shown.`); continue; }
    seen.add(id);
    out.rules.push(made);
  }

  if (broken && !out.rules.length) out.messages.push('The JSON block in the answer is broken or cut off, so it could not be read.');
  else if (broken) out.messages.push('A part of the JSON in the answer is broken or cut off. The rules that could be read are shown.');
  if (out.kind === 'none' && !broken) out.messages.push(emptyRules ? 'The assistant answered with no rules. Read its explanation: the form may not be able to do this.' : 'There is no rule in this answer: no JSON block and no FEEL expression. It may be an explanation only.');
  if (CODEISH.test(text) && /<script|javascript:|on(error|load|click)\s*=/i.test(text)) out.messages.push('The answer contains HTML or script. It is shown as plain text and is never run.');

  out.repair = repairText(out, broken, emptyRules);
  return out;
}

/** FEEL outside JSON, in the order it appears. */
function looseFeel(text: string): string[] {
  const found: string[] = [];
  const add = (s: string) => {
    const e = s.trim().replace(/^`+|`+$/g, '').trim();
    if (!e || e.length > MAX_EXPRESSION || found.includes(e)) return;
    if (!FEELISH.test(e)) return;
    found.push(e);
  };
  const rest = text.replace(/```[ \t]*([\w-]*)[ \t]*\n([\s\S]*?)(```|$)/g, (_m, lang, body) => {
    const lines = String(body).split('\n').map((l) => l.trim()).filter(Boolean);
    if (/^(json|js|javascript|ts|typescript|html|xml|python|bash|sh)$/i.test(lang) && !lines.every((l) => l.startsWith('='))) { if (/^(js|javascript|ts|typescript|html)$/i.test(lang)) add(lines.join(' ')); return '\n'; }
    if (lines.length > 1 && lines.every((l) => l.startsWith('='))) lines.forEach(add);
    else add(lines.join(' '));
    return '\n';
  });
  for (const m of rest.matchAll(/`([^`\n]{3,})`/g)) if (/[=<>(]/.test(m[1]) && /\s|\(/.test(m[1])) add(m[1]);
  for (const line of rest.split('\n')) if (/^\s*=\s*\S/.test(line)) add(line);
  return found;
}

const RULE_KEYS = ['conditional.hide', 'readonly', 'readonlyExpression', 'disabledExpression', 'requiredExpression', 'valuesExpression', 'feelExpression', 'persistentExpression', 'showLatestValueExpression'];
const readKey = (c: any, key: string) => { const v = key.split('.').reduce((o: any, k) => (o && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined), c); return typeof v === 'string' && v.trim().startsWith('=') ? v.trim() : null; };

/** A whole form in the answer: only the rules that differ from the open form are taken, matched by key or id. */
function rulesOfForm(form: OpenForm, theirs: any, messages: string[]): Raw[] {
  const raws: Raw[] = [];
  const flat: any[] = [];
  const walk = (list: unknown, depth: number) => { if (!Array.isArray(list) || depth > 12) return; for (const c of list) if (isObject(c)) { flat.push(c); walk(c.components, depth + 1); } };
  walk(theirs.components, 0);
  const mine = form.fields.map((f) => ({ f, c: componentAt(form.schema, f.at) }));
  const used = new Set<any>();
  let unknown = 0;
  for (const c of flat.slice(0, 2000)) {
    const byKey = typeof c.key === 'string' ? mine.filter((m) => m.c.key === c.key) : [];
    const match = byKey.length === 1 ? byKey[0] : mine.find((m) => typeof c.id === 'string' && m.c.id === c.id && (byKey.length === 0 || byKey.includes(m)));
    if (!match || used.has(match)) { unknown++; continue; }
    used.add(match);
    for (const key of RULE_KEYS) {
      const next = readKey(c, key);
      if (next && next !== readKey(match.c, key)) raws.push({ target: null, at: match.f.at, key, property: keyToProperty(key), expression: next, why: '', from: 'form' });
    }
  }
  const missing = mine.length - used.size;
  messages.push('The answer is a whole form. Only its rules were compared with your form; nothing else was taken from it.');
  if (unknown) messages.push(`${unknown} ${unknown === 1 ? 'part' : 'parts'} of that form ${unknown === 1 ? 'is' : 'are'} not in yours and ${unknown === 1 ? 'was' : 'were'} ignored.`);
  if (missing > 0) messages.push(`${missing} of your fields are not in that form. They stay as they are.`);
  if (!raws.length) messages.push('It has no rule that differs from the ones in your form.');
  return raws;
}

/** The field an answer means: by key, by its path, by id, then by label. */
function findTarget(form: OpenForm, said: string): { field: FormField } | { why: string } {
  const t = said.trim().replace(/^["'`]+|["'`]+$/g, '').replace(/^(this|parent)\./, '');
  const ids = (f: FormField) => String(componentAt(form.schema, f.at).id || '');
  for (const test of [(f: FormField) => f.key === t, (f: FormField) => f.name === t, (f: FormField) => ids(f) === t, (f: FormField) => !!f.key && f.key.toLowerCase() === t.toLowerCase(), (f: FormField) => (f.whole || f.label).toLowerCase() === t.toLowerCase()]) {
    const hits = form.fields.filter(test);
    if (hits.length === 1) return { field: hits[0] };
    if (hits.length > 1) return { why: `"${show(t, 40)}" fits ${hits.length} fields of this form (${hits.slice(0, 3).map((h) => `${h.label}, ${ids(h) || h.at}`).join('; ')}). Use the id of the one you mean.` };
  }
  const close = form.fields.filter((f) => f.key && f.key.length > 3 && near(t.toLowerCase(), f.key.toLowerCase()));
  return { why: `"${show(t, 40)}" is not a field of this form.${close.length ? ` Did you mean ${close.slice(0, 2).map((f) => f.key).join(' or ')}?` : ''}` };
}

/** One rule for a field that is known already (its place in the form), checked like a rule of an answer. */
export const checkRule = (form: OpenForm, at: string, property: PropertyId, expression: string) => makeRule(form, { target: null, at, property, expression, why: '', from: 'expression' });

function makeRule(form: OpenForm, raw: Raw): AnswerRule | { skip: string } {
  // the field
  let field: FormField | undefined;
  if (raw.at) field = form.fields.find((f) => f.at === raw.at);
  else {
    if (typeof raw.target !== 'string' || !raw.target.trim()) return { skip: 'A rule in the answer does not say which field it is for.' };
    const got = findTarget(form, raw.target);
    if ('why' in got) return { skip: got.why };
    field = got.field;
  }
  if (!field) return { skip: 'A rule in the answer is for a field that is not in this form.' };
  const component = componentAt(form.schema, field.at);
  const name = field.key || String(component.id || field.at);

  // the property
  const word = typeof raw.property === 'string' && Object.prototype.hasOwnProperty.call(PROPERTY_WORDS, squash(raw.property)) ? PROPERTY_WORDS[squash(raw.property)] : undefined;
  if (!word) return { skip: `The rule for ${name} is for the property "${show(String(raw.property ?? ''), 30)}", which is not one of: ${PROPERTIES.map((p) => p.id).join(', ')}.` };
  const property = propertyOf(word === 'show' ? 'hide' : word);
  const key = raw.key && keyToProperty(raw.key) === property.id ? raw.key : property.id === 'readonly' && component.readonlyExpression ? 'readonlyExpression' : property.key;
  const problems: Problem[] = [];
  const allowed = property.effect ? targetsFor(form, property.effect) : targetsFor(form, 'require');
  if (!allowed.includes(field)) return { skip: `${name} is a ${field.type}: it has no "${property.id}".${property.id === 'options' ? ' Only a select, radio, checklist or taglist with options has it.' : ' It can only be hidden.'}` };

  // the expression
  if (typeof raw.expression === 'boolean') return { skip: `The rule for ${name} · ${property.id} is a fixed ${raw.expression}. That is a switch in the editor, not a rule.` };
  if (typeof raw.expression !== 'string' || !stripEquals(raw.expression.trim().replace(/^`+|`+$/g, ''))) return { skip: `The rule for ${name} · ${property.id} has no expression.` };
  let body = stripEquals(raw.expression.trim().replace(/^`+|`+$/g, '').trim());
  if (body.length > MAX_EXPRESSION) return { skip: `The rule for ${name} · ${property.id} is longer than ${MAX_EXPRESSION} characters. That is not a form rule.` };
  if (word === 'show') { body = `not(${body})`; problems.push({ level: 'note', message: 'The answer said when to show the field. Form.js only has Hide, so the rule was turned around with not(…).' }); }
  const given = `=${body}`;

  const check = (expression: string) => rulesIn(setRule(form, field!.at, key, expression)).find((r) => r.field.at === field!.at && r.key === key);
  let found = check(given);
  let expression = given;
  let repairedFrom: string | null = null;
  // the safe repairs: the site's own, and JavaScript habits that happen to parse as FEEL (x.includes("a"))
  const habits = `=${repairFeel(body)}`;
  for (const fixed of [found?.fixed, habits !== given ? habits : null]) {
    if (!fixed || fixed === expression) continue;
    const again = check(fixed);
    if (!again || again.problems.some((p) => p.level === 'error') || notFeel(form, field, stripEquals(again.fixed || fixed))) continue;
    const said = found?.problems.map((p) => p.message).join(' ') || 'the answer used JavaScript habits.';
    repairedFrom = given;
    expression = fixed;
    found = again;
    if (again.fixed && !check(again.fixed)?.problems.some((p) => p.level === 'error')) { expression = again.fixed; found = check(again.fixed); }
    problems.push({ level: 'note', message: `Repaired to FEEL: ${said}` });
    break;
  }
  for (const p of found?.problems || []) problems.push({ level: p.level, message: p.message });
  const js = problems.some((p) => p.level === 'error') ? null : notFeel(form, field, stripEquals(expression));
  if (js) problems.push({ level: 'error', message: js });
  const syntax = problems.some((p) => p.level === 'error');
  const inside_ = (n: string) => form.fields.some((f) => f.parents.includes(field!.at) && f.name.split('.')[0] === n);
  for (const n of syntax ? [] : (found?.outside || []).filter((x) => !inside_(x))) problems.push({ level: 'error', message: `"${show(n, 40)}" is not a field of this form, so it is always empty.` });

  // a rule must not wait for itself
  const now = stripEquals(expression);
  if (!syntax) {
    const own_ = nameIn(field, field);
    const readsName = (n: string | null) => !!n && new RegExp(`(^|[^\\w.])${n.replace(/\./g, '\\.')}(?!\\w)`).test(now.replace(/"(?:[^"\\]|\\.)*"/g, '""'));
    const reads = fieldsRead(form, field, now).map((at) => form.fields.find((f) => f.at === at)!);
    if (property.id === 'hide' || property.id === 'value') {
      const inside = form.fields.find((f) => f.parents.includes(field!.at) && f.key && readsName(f.name));
      if (field.key && (readsName(own_) || (field.scope.length > 0 && readsName(field.name)))) problems.push({ level: 'error', message: property.id === 'hide' ? `${name} would hide itself: while it is hidden it has no value, so the rule has nothing to read.` : `${name} would be computed from itself.` });
      else if (inside && property.id === 'hide') problems.push({ level: 'error', message: `${name} would be hidden by ${inside.key}, a field inside it: while it is hidden that field has no value.` });
    }
    if (property.id === 'hide') {
      const loop = reads.find((s) => waitsFor(form, s, field!, new Set()));
      if (loop) problems.push({ level: 'error', message: `${loop.key} is hidden by a rule that needs ${name}. The two would wait for each other.` });
    }
  }

  // try it
  const rows = syntax ? [] : tryRows(form, field, property, now);
  const failed = rows.find((r) => r.on === null);
  if (failed) problems.push({ level: 'error', message: `The rule cannot be run: ${failed.result}` });
  else if (rows.length > 1 && property.on && rows.every((r) => r.on === rows[0].on)) problems.push({ level: 'warning', message: `In every case tried the field is ${rows[0].on ? property.on : property.off}. Check that the rule does what you asked.` });
  if (property.id === 'options' && rows.some((r) => r.on === false)) problems.push({ level: 'error', message: 'The result must be a list of {label, value}. This rule gives something else.' });
  if (property.id === 'options' && Array.isArray(component.values) && component.values.length) problems.push({ level: 'note', message: 'The fixed options of the field are removed when this rule is added: Form.js reads only one of the two.' });
  if (property.extension || key === 'readonlyExpression') problems.push({ level: 'note', message: `"${property.id}" as a rule needs the Form Logics extension. Plain Form.js ignores it.` });

  const existing = readKey(component, key);
  if (existing && existing === expression) problems.push({ level: 'note', message: 'This rule is in the form already.' });
  const status = problems.some((p) => p.level === 'error') ? 'stop' : problems.some((p) => p.level === 'warning') ? 'check' : 'ok';
  return { target: field.at, name, label: field.label, property: property.id, key, expression, repairedFrom, why: plainText(raw.why), status, problems, existing, extension: property.extension || key === 'readonlyExpression', rows, from: raw.from };
}

/** JavaScript that feelin would accept as a path: members of the prototype, methods, parts of a plain value. */
function notFeel(form: OpenForm, target: FormField, body: string): string | null {
  const code = body.replace(/"(?:[^"\\]|\\.)*"/g, '""');
  const member = code.match(/(^|[^\w])(constructor|__proto__|prototype|__defineGetter__|__defineSetter__|__lookupGetter__|__lookupSetter__)(?!\w)/);
  if (member) return `"${member[2]}" is JavaScript, not FEEL. A form rule cannot use it.`;
  const method = code.match(/[\w\])]\s*\.\s*([A-Za-z_]\w*)\s*\(/);
  if (method) return `".${method[1]}(…)" is a JavaScript method. FEEL has functions only: write name(x), for example list contains(x, "a") or string length(x).`;
  for (const f of form.fields) {
    const name = f.key && !NO_VALUE.includes(f.type) && f.type !== 'datetime' ? nameIn(f, target) : null;
    if (!name) continue;
    const part = code.match(new RegExp(`(^|[^\\w.])${name.replace(/\./g, '\\.')}\\.([A-Za-z_]\\w*)`));
    if (part) return `"${name}.${part[2]}": ${name} is a ${f.type} and has no parts. ${f.many ? `Use count(${name}) or list contains(${name}, "…").` : 'Use a FEEL function.'}`;
  }
  return null;
}

/** Is `s` hidden (itself or through its groups) by a rule that reads `target`, directly or further up? */
function waitsFor(form: OpenForm, s: FormField, target: FormField, seen: Set<string>): boolean {
  if (seen.has(s.at)) return false;
  seen.add(s.at);
  for (const at of [s.at, ...s.parents]) {
    const holder = form.fields.find((f) => f.at === at);
    const rule = holder && readKey(componentAt(form.schema, at), 'conditional.hide');
    if (!holder || !rule) continue;
    const reads = fieldsRead(form, holder, stripEquals(rule));
    if (reads.includes(target.at)) return true;
    if (reads.some((r) => waitsFor(form, form.fields.find((f) => f.at === r)!, target, seen))) return true;
  }
  return false;
}

// ---------- trying a rule ----------

const isoDay = (days: number, dateOnly: boolean) => { const d = new Date(Date.now() + days * 86400000).toISOString(); return dateOnly ? d.slice(0, 10) : `${d.slice(0, 16)}Z`; };

/** Values worth trying for one field: its options, the numbers and texts the rule names, and empty. */
function valuesFor(f: FormField, body: string): { say: string; value: unknown }[] {
  const empty = { say: 'empty', value: f.many ? [] : null };
  const label = (v: unknown) => f.options?.find((o) => o.value === v)?.label ?? String(v);
  const texts = [...body.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((m) => m[1]);
  if (f.type === 'checkbox') return [{ say: 'checked', value: true }, { say: 'not checked', value: false }];
  if (f.type === 'datetime') { const day = f.subtype === 'date'; return [{ say: 'in the past', value: isoDay(-2, day) }, { say: 'in the future', value: isoDay(2, day) }, empty]; }
  if (f.type === 'number') {
    const ns = [...new Set([...body.matchAll(/(?<![\w."])-?\d+(?:\.\d+)?(?![\w"])/g)].map((m) => Number(m[0])))].slice(0, 2);
    const tries = ns.length ? [...new Set(ns.flatMap((n) => [n - 1, n, n + 1]))] : [0, 5];
    return [...tries.slice(0, 4).map((n) => ({ say: String(n), value: n as unknown })), empty];
  }
  if (f.options?.length) {
    const named = f.options.filter((o) => texts.includes(String(o.value)));
    const other = f.options.find((o) => !named.includes(o));
    const picks = [...named.slice(0, 3), ...(other ? [other] : [])];
    if (f.many) return [...picks.slice(0, 2).map((o) => ({ say: o.label, value: [o.value] as unknown })), ...(picks.length > 1 ? [{ say: `${picks[0].label}, ${picks[1].label}`, value: [picks[0].value, picks[1].value] as unknown }] : []), empty];
    return [...picks.map((o) => ({ say: label(o.value), value: o.value })), empty];
  }
  return [...texts.slice(0, 2).map((t) => ({ say: `"${t}"`, value: t as unknown })), { say: '"something else"', value: 'something else' }, empty];
}

function put(data: Record<string, unknown>, name: string, value: unknown) {
  const keys = name.split('.');
  let o: any = data;
  keys.slice(0, -1).forEach((k) => { o = o[k] ??= {}; });
  o[keys[keys.length - 1]] = value;
}

/** The rule run for a few cases: every value of the first field read, the others at their first value, then one field at a time. */
function tryRows(form: OpenForm, target: FormField, property: Property, body: string, max = 12): TryRow[] {
  const sources = fieldsRead(form, target, body).map((at) => form.fields.find((f) => f.at === at)!).slice(0, 4);
  const self = target.key && (property.id === 'readonly' || property.id === 'required' || property.id === 'disabled') && new RegExp(`(^|[^\\w.])${nameIn(target, target)!.replace(/\./g, '\\.')}(?!\\w)`).test(body) ? [target] : [];
  const all = [...sources, ...self];
  const sets = all.map((f) => ({ f, name: nameIn(f, target)!, values: valuesFor(f, body) }));
  const combos: { say: string; value: unknown }[][] = [];
  const total = sets.reduce((n, s) => n * s.values.length, 1);
  if (!sets.length) combos.push([]);
  else if (total <= max) {
    const walk = (i: number, picked: { say: string; value: unknown }[]) => { if (i === sets.length) { combos.push(picked); return; } for (const v of sets[i].values) walk(i + 1, [...picked, v]); };
    walk(0, []);
  } else {
    const base = sets.map((s) => s.values[0]);
    combos.push(base);
    sets.forEach((s, i) => s.values.slice(1).forEach((v) => { if (combos.length < max) combos.push(base.map((b, j) => (j === i ? v : b))); }));
  }
  const schema = { components: form.fields.filter((f) => f.key).map((f) => ({ key: f.key, type: f.type, subtype: f.subtype })) };
  return combos.map((combo) => {
    const data: Record<string, unknown> = {};
    combo.forEach((v, i) => put(data, sets[i].name, v.value));
    const context = buildFeelContext(data, { schema });
    const given = combo.length ? combo.map((v, i) => `${sets[i].f.label}: ${v.say}`).join(', ') : 'always';
    const outcome = evaluateFeel(body, context);
    if (!outcome.ok) return { given, result: plainText(outcome.error, 160), on: null, data };
    if (property.id === 'options') {
      const good = Array.isArray(outcome.value) && outcome.value.every((x) => isObject(x) && 'value' in x);
      return { given, result: good ? (outcome.value as any[]).map((x) => String(x.label ?? x.value)).join(', ') || '(no options)' : `not a list of options: ${feelString(outcome.value)}`, on: good, data };
    }
    if (property.id === 'value') return { given, result: outcome.value === null ? 'empty' : feelString(outcome.value), on: outcome.value !== null, data };
    const on = property.id === 'hide' || property.id === 'readonly' ? hides(body, context) : toBoolean(outcome.value);
    return { given, result: on ? property.on : property.off, on, data };
  });
}

// ---------- back to the assistant ----------

function repairText(r: AnswerResult, broken: boolean, emptyRules: boolean): string | null {
  const lines: string[] = [];
  for (const rule of r.rules) {
    const bad = rule.problems.filter((p) => p.level !== 'note');
    if (bad.length) lines.push(`- ${rule.name} · ${rule.property}: ${rule.repairedFrom || rule.expression}\n${bad.map((p) => `  · ${p.message}`).join('\n')}`);
  }
  const skipped = r.messages.filter((m) => /is not a field of this form|is not one of|has no expression|fits \d+ fields|does not say which field|it has no "|longer than/.test(m));
  lines.push(...skipped.map((m) => `- ${m}`));
  if (!lines.length && !broken && !(r.kind === 'none' && !emptyRules) && r.kind !== 'form' && !r.loose.length) return null;
  if (r.kind === 'form' && !lines.length) return null;
  const head = lines.length ? ['I checked your answer on the real form. Please correct these points:', ...lines]
    : broken ? ['Your JSON block was broken or cut off and could not be read.']
      : ['Your answer was not in the format I need.'];
  return [...head, '', 'Answer again with exactly one JSON block in this format, FEEL only, with the keys and option values of the form exactly as given:', '{"rules": [{"target": "<key>", "property": "<hide|readonly|required|disabled|options|value>", "expression": "=<FEEL>", "why": "<one short sentence>"}]}'].join('\n');
}

// ---------- adding a rule ----------

/** The form with the rule in it. Refuses a rule that cannot be added as it is. */
export function applyRule(form: OpenForm, rule: AnswerRule): OpenForm {
  if (rule.status === 'stop') throw new Error('This rule has an error and cannot be added as it is.');
  const next = setRule(form, rule.target, rule.key, rule.expression);
  const component = componentAt(next.schema, rule.target);
  const fx = FX_PROPERTIES.find((p) => p.expressionKey === rule.key);
  if (fx) for (const [k, v] of Object.entries(fxPatch(component, fx, rule.expression))) { if (v === undefined) delete component[k]; else component[k] = v; }
  if (rule.property === 'options') delete component.values;
  // setRule read the fields before the static options went; read them again
  return rule.property === 'options' ? setRule(next, rule.target, rule.key, rule.expression) : next;
}
