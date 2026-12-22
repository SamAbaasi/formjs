/**
 * From a sentence to a FEEL rule, without a language model: find what the rule does (hide,
 * required, …), cut the condition at "and" / "or", and match every part against the form's own
 * fields and options. The FEEL itself comes from the rule builder (conditionToFeel), so it
 * already avoids the known traps, and the caller runs it through the linter and the engine.
 * A part that is not understood is reported, never guessed.
 */
import { conditionToFeel, type PlaygroundField, type RuleCondition, type RuleOp, type UseId } from '../feel/playground';

export interface RuleAnswer {
  use: UseId;
  target?: string;
  /** FEEL without the leading "=" */
  body: string;
  /** how the sentence was read, part by part */
  read: string[];
  /** things to check: a guessed key, a value that is not an option */
  notes: string[];
  fields: PlaygroundField[];
  /** the condition, part by part; `negate`: the rule is true when it does not match */
  parts: Part[];
  negate: boolean;
}
export type RuleResult = { ok: true; rule: RuleAnswer } | { ok: false; why: string };

const norm = (s: string) => s.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase().replace(/[_\-.]+/g, ' ').replace(/[^\p{L}\p{N} ]+/gu, ' ').replace(/\s+/g, ' ').trim();
const FILLER = /\b(the|a|an|my|our|this|that|field|fields|value|input|box|checkbox|dropdown|select|question|selected|chosen|of|for|user|customer's)\b/g;
const words = (s: string) => norm(s).replace(FILLER, ' ').split(' ').filter(Boolean).map((w) => (w.length > 3 ? w.replace(/(ies)$/, 'y').replace(/([^siu])s$/, '$1') : w));
const slug = (s: string) => words(s).join('_') || norm(s).replace(/ /g, '_');

/** one typo is fine in words of five letters or more */
export function near(a: string, b: string) {
  if (a === b) return true;
  if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const [x, y] = [a.slice(i), b.slice(i)];
  return x.slice(1) === y.slice(1) || x.slice(1) === y || x === y.slice(1) || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2));
}

export function findField(phrase: string, fields: PlaygroundField[]): PlaygroundField | undefined {
  const p = words(phrase);
  if (!p.length) return undefined;
  let best: PlaygroundField | undefined;
  let bestScore = 0;
  for (const f of fields) {
    for (const name of [f.key, f.label || '']) {
      const n = words(name);
      if (!n.length) continue;
      const hit = p.filter((w) => n.some((x) => near(w, x))).length;
      const score = (2 * hit) / (p.length + n.length);
      if (score > bestScore) { bestScore = score; best = f; }
    }
  }
  return bestScore >= 0.6 ? best : undefined;
}

const unquote = (s: string) => s.trim().replace(/^["'“”‘’](.*)["'“”‘’]$/s, '$1').trim();
const VALUE_FILLER = /^(?:the|a|an|set to|equal to|equals)\s+/i;

function findOption(raw: string, f?: PlaygroundField): { value: unknown; known: boolean } {
  const text = unquote(raw.replace(VALUE_FILLER, ''));
  if (!f?.options?.length) return { value: f?.type === 'number' && text !== '' && !Number.isNaN(Number(text)) ? Number(text) : text, known: !f?.options };
  const t = norm(text);
  const hit = f.options.find((o) => String(o) === text) ?? f.options.find((o) => norm(String(o)) === t) ?? f.options.find((o) => near(norm(String(o)), t));
  return hit === undefined ? { value: text, known: false } : { value: hit, known: true };
}

// Longest wording first; the first pattern that matches cuts "field" from "value".
const NOT = "(?:is not|isn't|isnt|are not|aren't|was not|wasn't|does not|doesn't|doesnt|do not|don't|has not|hasn't|not)";
const IS = '(?:is|are|was|has|has been|gets|becomes|must be|should be)';
const OPS: [RegExp, RuleOp][] = [
  [/^(.*?)\s+(?:is (?:in the past|before now|before today|overdue)|has passed)()$/i, 'is before now'],
  [/^(.*?)\s+(?:is (?:in the future|after now|after today))()$/i, 'is after now'],
  [new RegExp(`^(.*?)\\s+(?:${NOT} (?:one|any) of|is none of|is neither|${NOT} in|not in)\\s+(.+)$`, 'i'), 'is none of'],
  [new RegExp(`^(.*?)\\s+(?:${IS} (?:one|any|either) of|is either|is in|in)\\s+(.+)$`, 'i'), 'is one of'],
  [new RegExp(`^(.*?)\\s+(?:${NOT} (?:empty|blank|missing|null)|${IS} (?:filled in|filled|entered|given|provided|set|present|not empty)|has (?:a|any) value|exists)()$`, 'i'), 'is filled'],
  [new RegExp(`^(.*?)\\s+(?:is empty|is blank|is missing|is null|are empty|has no value|${NOT} (?:filled in|filled|entered|given|provided|set|present|have a value))()$`, 'i'), 'is empty'],
  [new RegExp(`^(.*?)\\s+(?:${NOT} (?:checked|ticked|true)|is unchecked|is unticked|is false|is off)()$`, 'i'), 'is not checked'],
  [new RegExp(`^(.*?)\\s+(?:${IS} (?:checked|ticked|true|on))()$`, 'i'), 'is checked'],
  [new RegExp(`^(.*?)\\s+(?:${NOT} (?:contain|contains|include|includes|have|containing)|excludes|lacks)\\s+(.+)$`, 'i'), 'does not contain'],
  [/^(.*?)\s+(?:contains?|includes?|has the option|have the option)\s+(.+)$/i, 'contains'],
  [/^(.*?)\s*(?:>=|(?:is |are )?(?:at least|greater than or equal to|more than or equal to|not less than|no less than))\s*(.+)$/i, '>='],
  [/^(.*?)\s*(?:<=|(?:is |are )?(?:at most|less than or equal to|not more than|no more than|up to))\s*(.+)$/i, '<='],
  [/^(.*?)\s*(?:>|(?:is |are )?(?:more than|greater than|bigger than|higher than|larger than|above|over)|exceeds)\s*(.+)$/i, '>'],
  [/^(.*?)\s*(?:<|(?:is |are )?(?:less than|fewer than|smaller than|lower than|below|under))\s*(.+)$/i, '<'],
  [new RegExp(`^(.*?)\\s*(?:!=|<>|${NOT} (?:equal to|equal|equals|be)|is different from|differs from|(?:is not|isn't|are not|aren't))\\s*(.+)$`, 'i'), 'is not'],
  [/^(.*?)\s*(?:==?|\b(?:is equal to|equals|is set to|is|are|was)\b)\s*(.+)$/i, 'is']
];
const NO_VALUE: RuleOp[] = ['is empty', 'is filled', 'is checked', 'is not checked', 'is before now', 'is after now'];

export type Part = RuleCondition & { join: 'and' | 'or' | null };

/** "priority is critical and phone is empty" -> conditions with their joins, or the part that was not understood. */
function readConditions(text: string, fields: PlaygroundField[], invent: PlaygroundField[], notes: string[]): Part[] | string {
  const clean = text.replace(/\bboth\b|\balso\b|\bcurrently\b|\balready\b|\bonly\b/gi, ' ')
    .replace(/\bbetween\s+(\S+)\s+and\s+(\S+)/gi, 'between $1~$2').replace(/\s+/g, ' ').trim();
  const pieces = clean.split(/\s*,?\s+\b(and|or)\b\s+|\s*,\s*/i).filter((x) => x !== undefined && x !== '');
  const all = () => [...fields, ...invent];
  const field = (phrase: string, op: RuleOp): PlaygroundField | null => {
    const known = findField(phrase, all());
    if (known) return known;
    const w = words(phrase);
    if (!w.length || w.length > 4 || fields.length) return null; // with a form at hand, an unknown name is not understood
    const type = ['>', '>=', '<', '<='].includes(op) ? 'number' : ['is checked', 'is not checked'].includes(op) ? 'checkbox' : ['contains', 'does not contain'].includes(op) ? 'taglist' : ['is before now', 'is after now'].includes(op) ? 'datetime' : 'textfield';
    const f: PlaygroundField = { key: slug(phrase), type };
    invent.push(f);
    return f;
  };
  const out: Part[] = [];
  let join: Part['join'] = null;
  for (const piece of pieces) {
    if (/^(and|or)$/i.test(piece)) { join = piece.toLowerCase() as 'and' | 'or'; continue; }
    const p = piece.trim();
    const range = p.match(/^(.*?)\s+(?:is |are )?between (\S+)~(\S+)$/i);
    if (range) {
      const f = field(range[1], '>=');
      if (!f) return p;
      out.push({ key: f.key, op: '>=', value: findOption(range[2], f).value, join }, { key: f.key, op: '<=', value: findOption(range[3], f).value, join: 'and' });
      join = null;
      continue;
    }
    // "Other is one of the reasons": the option comes first
    const reversed = p.match(/^(.+?)\s+is\s+(?:one of|among|in|part of)\s+(.+)$/i);
    const list = reversed && findField(reversed[2], all());
    if (reversed && list && ['taglist', 'checklist'].includes(list.type) && !findField(reversed[1], all())) {
      const v = findOption(reversed[1], list);
      if (!v.known) notes.push(`"${v.value}" is not one of the options of ${list.key}: ${list.options!.join(', ')}.`);
      out.push({ key: list.key, op: 'contains', value: v.value, join });
      join = null;
      continue;
    }
    let done = false;
    for (const [re, op0] of OPS) {
      const m = p.match(re);
      if (!m) continue;
      let op = op0;
      const f = field(m[1], op);
      if (!f) continue;
      const many = f.type === 'taglist' || f.type === 'checklist';
      if (many && (op === 'is' || op === 'is one of')) op = 'contains';
      if (many && (op === 'is not' || op === 'is none of')) op = 'does not contain';
      if (f.type === 'checkbox' && op === 'is') op = /^(no|false|off)$/i.test(m[2]) ? 'is not checked' : 'is checked';
      let value: unknown;
      if (!NO_VALUE.includes(op)) {
        const raw = op === 'is one of' || op === 'is none of' ? m[2].replace(/^\(|\)$/g, '').split(/\s*,\s*/) : [m[2]];
        const read = raw.map((x) => findOption(x, f));
        for (const r of read) if (!r.known) notes.push(`"${r.value}" is not one of the options of ${f.key}: ${f.options!.join(', ')}.`);
        if (['>', '>=', '<', '<='].includes(op) && Number.isNaN(Number(read[0].value))) return p;
        value = op === 'is one of' || op === 'is none of' ? read.map((r) => r.value) : read[0].value;
      }
      out.push({ key: f.key, op, value, join });
      done = true;
      break;
    }
    if (!done) {
      // "priority is high or critical": the second piece is one more value of the first
      const prev = out[out.length - 1];
      const f = prev && all().find((x) => x.key === prev.key);
      const v = f ? findOption(p, f) : null;
      const listLike = prev && ['is', 'is one of', 'is not', 'is none of'].includes(prev.op);
      if (!prev || !listLike || !v || (!v.known && f!.options?.length) || p.split(' ').length > 4) return p;
      const negative = prev.op === 'is not' || prev.op === 'is none of';
      prev.op = negative ? 'is none of' : 'is one of';
      prev.value = [...(Array.isArray(prev.value) ? prev.value : [prev.value]), v.value];
    }
    join = null;
  }
  // a comma without a word joins like the next word, else "and"
  out.forEach((c, i) => { if (i && !c.join) c.join = out.slice(i + 1).find((x) => x.join)?.join || 'and'; });
  return out;
}

/** "and" binds tighter than "or"; groups are bracketed so nobody has to remember that. */
function toBody(parts: Part[], fields: PlaygroundField[], use: UseId) {
  const groups: string[][] = [];
  for (const p of parts) {
    const text = conditionToFeel(p, fields.find((f) => f.key === p.key), use);
    if (p.join === 'and' && groups.length) groups[groups.length - 1].push(text);
    else groups.push([text]);
  }
  return groups.map((g) => (g.length > 1 && groups.length > 1 ? `(${g.join(' and ')})` : g.join(' and '))).join(' or ');
}

const WHEN = '(?:only )?(?:when|if|once|whenever|as soon as|in case|while|where)';
type Effect = { re: RegExp; use: UseId; negate?: boolean };
// what the sentence wants, tried on the part that is not the condition
const EFFECTS: Effect[] = [
  { re: /^(?:do not show|don't show|hide)\s+(.*)$|^(.*?)\s+(?:is|should be|must be|stays|gets|becomes) hidden$/i, use: 'hide' },
  { re: /^(?:only )?(?:show|display|reveal)\s+(.*)$|^(.*?)\s+(?:is|should be|must be|gets|becomes) (?:shown|visible|displayed)$|^(.*?)\s+(?:appears|shows up)$/i, use: 'hide', negate: true },
  { re: /^(?:make |mark )?(.*?)\s+(?:is |should be |becomes |as )?(?:not required|optional)$/i, use: 'required', negate: true },
  { re: /^(?:make |mark )?(.*?)\s+(?:is |are |should be |must be |becomes |as )?(?:required|mandatory|obligatory)$|^(.*?)\s+(?:must|has to|needs to) be (?:filled in|filled|entered|given)$|^(?:require|ask for|demand)\s+(.*)$/i, use: 'required' },
  { re: /^(?:make |set )?(.*?)\s+(?:is |should be |must be |becomes |to )?(?:read ?-?only|locked|not editable)$|^lock\s+(.*)$|^(.*?)\s+(?:can't|cannot|can not|can no longer) be (?:edited|changed)$/i, use: 'readonly' },
  { re: /^(?:make )?(.*?)\s+(?:is |should be |must be |becomes )?(?:disabled|greyed out|grayed out)$|^(?:disable|grey out|gray out)\s+(.*)$/i, use: 'disabled' },
  { re: /^(?:make )?(.*?)\s+(?:is |should be |becomes )?enabled$|^enable\s+(.*)$/i, use: 'disabled', negate: true }
];

function readEffect(text: string): { use: UseId; negate: boolean; target: string } | null {
  const t = text.trim().replace(/[,.]+$/, '').replace(/^(?:then|please|i want to|i need to|i would like to|how (?:do|can) i|can you)\s+/i, '');
  for (const e of EFFECTS) {
    const m = t.match(e.re);
    if (m) return { use: e.use, negate: !!e.negate, target: (m.slice(1).find((x) => x !== undefined) || '').trim() };
  }
  return null;
}

/** Does this sentence ask for a rule at all (and not for an explanation)? */
export const looksLikeRule = (text: string) => {
  const t = text.trim();
  if (/^(what|why|which|where|who|when does|does|difference)\b/i.test(t)) return false;
  return !!splitSentence(t) || !!readCalculation(t);
};

function splitSentence(sentence: string) {
  const s = sentence.trim().replace(/[.!?]+$/, '');
  const unless = s.match(/^(.+?)\s*,?\s+unless\s+(.+)$/i);
  if (unless) { const e = readEffect(unless[1]); if (e) return { effect: { ...e, negate: !e.negate }, condition: unless[2] }; }
  const tail = s.match(new RegExp(`^(.+?)\\s*,?\\s+${WHEN}\\s+(.+)$`, 'i'));
  if (tail) { const e = readEffect(tail[1]); if (e) return { effect: e, condition: tail[2] }; }
  const head = s.match(new RegExp(`^${WHEN}\\s+(.+)$`, 'i'));
  if (head) {
    // "when C, then E" / "if C then E": the last cut whose tail is an effect
    const cuts = [...head[1].matchAll(/\s*,?\s+then\s+|\s*,\s+/gi)].reverse();
    for (const c of cuts) {
      const e = readEffect(head[1].slice(c.index! + c[0].length));
      if (e) return { effect: e, condition: head[1].slice(0, c.index!) };
    }
  }
  return null;
}

function readCalculation(sentence: string) {
  const m = sentence.trim().replace(/[.!?]+$/, '').match(/^(?:calculate|compute|set|fill|make)\s+(.+?)\s+(?:to|as|=|with|from|equal to)\s+(.+)$/i);
  if (!m) return null;
  const math = m[2].replace(/\s+(?:times|multiplied by|x)\s+/gi, ' * ').replace(/\s+divided by\s+/gi, ' / ').replace(/\s+plus\s+/gi, ' + ').replace(/\s+minus\s+/gi, ' - ')
    .replace(/^(?:the )?sum of (.+?) and (.+)$/i, '$1 + $2');
  return /\s[*/+-]\s/.test(math) ? { target: m[1], math } : null;
}

export function sentenceToRule(sentence: string, fields: PlaygroundField[] = []): RuleResult {
  const calc = readCalculation(sentence);
  const invent: PlaygroundField[] = [];
  const notes: string[] = [];
  if (calc) {
    const parts = calc.math.split(/\s([*/+-])\s/);
    const used: string[] = [];
    const body: string[] = [];
    for (const [i, p] of parts.entries()) {
      if (i % 2) { body.push(p); continue; }
      if (/^\d+(\.\d+)?$/.test(p.trim())) { body.push(p.trim()); continue; }
      let f = findField(p, [...fields, ...invent]);
      if (!f && !fields.length && words(p).length <= 3) { f = { key: slug(p), type: 'number' }; invent.push(f); }
      if (!f) return { ok: false, why: `I do not know the field "${p.trim()}".` };
      if (!used.includes(f.key)) used.push(f.key);
      body.push(f.key);
    }
    const target = findField(calc.target, fields)?.key || slug(calc.target);
    return { ok: true, rule: { use: 'binding', target, body: `if ${used.map((k) => `${k} = null`).join(' or ')} then null else ${body.join(' ')}`, read: [`${target} = ${body.join(' ')}`, 'empty while one of them is empty'], notes, fields: [...fields, ...invent], parts: [], negate: false } };
  }
  const split = splitSentence(sentence);
  if (!split) return { ok: false, why: 'I need two things: what happens to the field (show, hide, require, lock, disable) and when.' };
  const { effect, condition } = split;
  if (!condition.trim()) return { ok: false, why: 'The condition is missing.' };
  const parts = readConditions(condition, fields, invent, notes);
  if (typeof parts === 'string') return { ok: false, why: `I understood the effect, but not this part of the condition: "${parts}".` };
  if (!parts.length) return { ok: false, why: 'The condition is missing.' };
  const all = [...fields, ...invent];
  const single = toBody(parts, all, effect.use);
  // one comparison is simply turned around; anything longer is wrapped in not( … )
  const one = parts.length === 1 && FLIP[parts[0].op];
  const body = !effect.negate ? single : one ? conditionToFeel({ ...parts[0], op: one }, all.find((f) => f.key === parts[0].key), effect.use) : `not(${bare(single)})`;
  const targetField = effect.target ? findField(effect.target, all) : undefined;
  if (effect.target && !targetField && fields.length) notes.push(`There is no field called "${effect.target}" here; put the rule on the one you mean.`);
  if (!fields.length) notes.push('I guessed the field keys from your words. Use the Key and the option Value from your Properties Panel: they are case-sensitive.');
  return {
    ok: true,
    rule: {
      use: effect.use, target: targetField?.key || (effect.target ? slug(effect.target) : undefined), body: bare(body),
      read: parts.map((p, i) => `${i ? `${p.join} ` : ''}${p.key} ${p.op}${NO_VALUE.includes(p.op) ? '' : ` ${Array.isArray(p.value) ? p.value.join(', ') : p.value}`}`), notes, fields: all, parts, negate: effect.negate
    }
  };
}

export const FLIP: Partial<Record<RuleOp, RuleOp>> = {
  is: 'is not', 'is not': 'is', 'is one of': 'is none of', 'is none of': 'is one of', 'is empty': 'is filled', 'is filled': 'is empty',
  contains: 'does not contain', 'does not contain': 'contains', 'is checked': 'is not checked', 'is not checked': 'is checked'
};

/** Without a pair of brackets around the whole text. */
export const bare = (s: string) => s.replace(/^\((.*)\)$/s, (m, inner) => (balanced(inner) ? inner : m));

function balanced(s: string) {
  let n = 0;
  for (const c of s) { if (c === '(') n++; if (c === ')') n--; if (n < 0) return false; }
  return n === 0;
}

// ---------- repair ----------

/** The usual JavaScript habits and the known traps, rewritten to FEEL. Only what can be done safely. */
export function repairFeel(expression: string): string {
  const parts = expression.split(/("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')/); // keep texts as they are
  const code = parts.map((p, i) => (i % 2 ? (p[0] === "'" ? `"${p.slice(1, -1)}"` : p)
    : p.replace(/!==/g, '!=').replace(/={2,3}/g, '=').replace(/\s*&&\s*/g, ' and ').replace(/\s*\|\|\s*/g, ' or '))).join('');
  return code
    .replace(/([A-Za-z_][\w.]*)\s+not\s+in\s*(\([^()]*\)|\[[^\]]*\])/g, 'not($1 in $2)')
    .replace(/!\s*([A-Za-z_][\w.]*)(?!\s*[=(])/g, 'not($1)')
    .replace(/([A-Za-z_][\w.]*)\.includes\(([^()]*)\)/g, 'list contains($1, $2)');
}
