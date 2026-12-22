/**
 * From a request in plain words to rules for a form, without a language model.
 *
 *   tokens  ->  sentence layout (effect / when / otherwise)  ->  recursive-descent condition parser
 *           ->  { target, effect, condition tree }  or a problem ("I did not understand …", "did you mean A or B?")
 *
 * Every word of a sentence has to be accounted for: what is left over is reported, never skipped.
 * Fields and options are only ever taken from the form that was handed in. No dependencies.
 */

// ---------- what comes out ----------
export interface ReaderOption { label: string; value: unknown }
export interface ReaderField {
  key: string; label?: string; type: string; subtype?: string; options?: ReaderOption[];
  /** the dynamic list it sits in */ list?: string;
  /** the label of the group or section it sits in: "the phone in the contact section" */ group?: string;
  /** when it is hidden today, as a tree: lets "when X is visible" stand for that condition */ hiddenWhen?: Cond;
}
/** things on a form that hold no value: they can be shown or hidden, not tested */
export const NO_VALUE = new Set(['group', 'dynamiclist', 'text', 'html', 'image', 'spacer', 'separator', 'button', 'iframe', 'table', 'documentPreview']);
export type LeafOp = 'eq' | 'in' | 'gt' | 'ge' | 'lt' | 'le' | 'empty' | 'filled' | 'on' | 'off' | 'has' | 'past' | 'future' | 'before' | 'after';
export interface Leaf { field: string; op: LeafOp; value?: unknown }
export type Cond = { and: Cond[] } | { or: Cond[] } | { not: Cond } | Leaf;
export type Effect = 'show' | 'hide' | 'require' | 'optional' | 'lock' | 'unlock' | 'disable' | 'enable';
export type Property = 'hide' | 'required' | 'readonly' | 'disabled';
export interface ReadRule {
  target: string;
  effect: Effect;
  /** the condition as it was said ("show X when …": true = shown) */
  said: Cond;
  /** the form property the rule goes into, and when that property is on */
  property: Property;
  when: Cond;
}
export type ProblemKind = 'out-of-reach' | 'not-understood' | 'not-a-rule' | 'no-condition' | 'no-effect' | 'unknown-field' | 'ambiguous-field' | 'unknown-option' | 'ambiguous-option' | 'wrong-type' | 'ambiguous-logic' | 'never' | 'always';
export interface Problem { kind: ProblemKind; /** the words it is about */ text: string; message: string; choices?: string[] }
export interface Reading {
  rules: ReadRule[]; problems: Problem[];
  /** when a part of the message was not understood, `rules` is empty and what was understood of the other sentences is here: it may be only half of what was meant */
  partial?: ReadRule[];
}

const PROPERTY: Record<Effect, [Property, boolean]> = { show: ['hide', true], hide: ['hide', false], require: ['required', false], optional: ['required', true], lock: ['readonly', false], unlock: ['readonly', true], disable: ['disabled', false], enable: ['disabled', true] };
const OPPOSITE: Record<Effect, Effect> = { show: 'hide', hide: 'show', require: 'optional', optional: 'require', lock: 'unlock', unlock: 'lock', disable: 'enable', enable: 'disable' };

// ---------- words ----------
interface Tok { t: string; w: string; n?: number; plus?: boolean; q?: Tok[]; /** quoted text before it was put in lower case */ raw?: string }

const CONTRACTIONS: Record<string, string> = {
  "isn't": 'is not', isnt: 'is not', "aren't": 'are not', arent: 'are not', "wasn't": 'was not', wasnt: 'was not', "doesn't": 'does not', doesnt: 'does not', "don't": 'do not', dont: 'do not', "didn't": 'did not', didnt: 'did not',
  "can't": 'cannot', cant: 'cannot', "hasn't": 'has not', hasnt: 'has not', "haven't": 'have not', "it's": 'it is', r: 'are', pls: 'please', plz: 'please', u: 'you', "there's": 'there is', theres: 'there is', "what's": 'what is', its: 'it is', "they're": 'they are', "that's": 'that is', "won't": 'will not', "shouldn't": 'should not', "mustn't": 'must not', "cannot": 'cannot'
};
// several words that act as one; longest first when matching
const PHRASES: Record<string, string> = {
  'greater than or equal to': 'GE', 'more than or equal to': 'GE', 'less than or equal to': 'LE', 'no less than': 'GE', 'not less than': 'GE', 'no more than': 'LE', 'not more than': 'LE', 'at least': 'GE', 'at most': 'LE', 'up to': 'LE', '>=': 'GE', '<=': 'LE',
  'minimum of': 'GE', 'maximum of': 'LE', reaches: 'GE', 'gets to': 'GE', 'goes down to': 'LE',
  'more than': 'GT', 'greater than': 'GT', 'bigger than': 'GT', 'higher than': 'GT', 'larger than': 'GT', 'older than': 'GT', over: 'GT', above: 'GT', exceeds: 'GT', exceed: 'GT', '>': 'GT', 'goes above': 'GT', 'rises over': 'GT', 'rises above': 'GT', 'goes over': 'GT',
  'less than': 'LT', 'fewer than': 'LT', 'smaller than': 'LT', 'lower than': 'LT', 'younger than': 'LT', under: 'LT', below: 'LT', '<': 'LT', 'drops below': 'LT', 'falls under': 'LT', 'falls below': 'LT', 'drops under': 'LT',
  equals: 'EQ', 'equal to': 'EQ', equal: 'EQ', 'set to': 'EQ', 'changed to': 'EQ', 'changes to': 'EQ', 'switched to': 'EQ', exactly: 'EQ', '==': 'EQ', 'the same as': 'EQ',
  'anything except': 'NE', 'any option except': 'NE', 'everything except': 'NE', 'all but': 'NE', 'any option other than': 'NE', 'any option but': 'NE', 'everything but': 'NE', 'all except': 'NE', 'all options except': 'NE', 'any except': 'NE', 'all of': 'ALLOF', '!=': 'NE', '<>': 'NE', 'different from': 'NE', 'anything but': 'NE', 'other than': 'NE', 'something other than': 'NE', 'anything other than': 'NE',
  'left empty': 'EMPTY', 'left blank': 'EMPTY', 'no value': 'EMPTY', empty: 'EMPTY', blank: 'EMPTY', missing: 'EMPTY', cleared: 'EMPTY', unset: 'EMPTY', null: 'EMPTY',
  'filled in': 'FILLED', 'filled out': 'FILLED', written: 'FILLED', 'typed in': 'FILLED', typed: 'FILLED', named: 'FILLED', 'written in': 'FILLED', filled: 'FILLED', provided: 'FILLED', given: 'FILLED', entered: 'FILLED', answered: 'FILLED', present: 'FILLED', 'a value': 'FILLED', 'any value': 'FILLED', set: 'FILLED',
  checked: 'ON', ticked: 'ON', 'switched on': 'ON', unchecked: 'OFF', unticked: 'OFF', 'switched off': 'OFF', selected: 'SEL', chosen: 'SEL', picked: 'SEL',
  picks: 'PICK', pick: 'PICK', selects: 'PICK', select: 'PICK', chooses: 'PICK', choose: 'PICK', ticks: 'PICK', tick: 'PICK', checks: 'PICK', adds: 'PICK',
  unchecks: 'UNPICK', unticks: 'UNPICK', 'fills in': 'FILLS', enters: 'FILLS', 'fills out': 'FILLS', 'fill in': 'FILLS', 'fill out': 'FILLS', give: 'FILLS', gives: 'FILLS', gave: 'FILLS', provide: 'FILLS', provides: 'FILLS', enter: 'FILLS', empties: 'EMPTIES', clears: 'EMPTIES',
  'in the past': 'PAST', passed: 'PAST', overdue: 'PAST', 'before today': 'PAST', 'before now': 'PAST', 'earlier than today': 'PAST', 'earlier than now': 'PAST',
  'in the future': 'FUTURE', 'after today': 'FUTURE', 'after now': 'FUTURE', 'later than today': 'FUTURE', 'later than now': 'FUTURE', 'still to come': 'FUTURE', upcoming: 'FUTURE',
  before: 'BEFORE', 'earlier than': 'BEFORE', 'comes before': 'BEFORE', after: 'AFTER', 'later than': 'AFTER', 'comes after': 'AFTER',
  between: 'BETWEEN', 'in the range': 'BETWEEN', outside: 'OUTSIDE',
  includes: 'HAS', include: 'HAS', contains: 'HAS', contain: 'HAS', has: 'HAS', have: 'HAS', 'has been': 'COP', 'have been': 'COP',
  'one of': 'ONEOF', 'any of': 'ONEOF', among: 'ONEOF', 'as well': 'too', 'up to and including': 'to', 'none of': 'NONEOF',
  not: 'NOT', never: 'NOT', 'no longer': 'NOT',
  and: 'AND', '&': 'AND', '+': 'AND', plus: 'AND', 'as well as': 'AND', but: 'AND', or: 'OR',
  then: 'THEN', '->': 'THEN', '=>': 'THEN', '→': 'THEN',
  when: 'WHEN', if: 'WHEN', whenever: 'WHEN', once: 'WHEN', 'as soon as': 'WHEN', 'in case': 'WHEN', 'as long as': 'WHEN', while: 'WHEN', 'provided that': 'WHEN',
  unless: 'UNLESS', until: 'UNTIL', otherwise: 'OTHERWISE', else: 'OTHERWISE',
  'in that case': 'THATCASE', 'in this case': 'THATCASE', 'when that happens': 'THATCASE', 'if so': 'THATCASE',
  is: 'COP', are: 'COP', was: 'COP', were: 'COP', be: 'COP', been: 'COP', gets: 'COP', get: 'COP', becomes: 'COP', become: 'COP', goes: 'COP', lies: 'COP'
};
const MAX_PHRASE = 5;
/** words a typo is corrected to (only words that are not part of the form itself) */
const KEYWORDS = ['appear', 'disappear', 'there', 'each', 'among', 'written', 'typed', 'named', 'answered', 'must', 'without', 'when', 'whenever', 'unless', 'otherwise', 'show', 'hide', 'hidden', 'visible', 'display', 'required', 'require', 'mandatory', 'optional', 'disable', 'disabled', 'enable', 'enabled', 'locked', 'editable', 'checked', 'ticked', 'unchecked', 'selected', 'chosen', 'empty', 'blank', 'filled', 'between', 'includes', 'contains', 'either', 'neither', 'greater', 'equals', 'least', 'before', 'after', 'field', 'make', 'only', 'than', 'more', 'less', 'that', 'then', 'with', 'from', 'both', 'should', 'must', 'does', 'have', 'been', 'into', 'each', 'some', 'someone', 'user', 'please', 'thanks', 'want', 'need', 'also', 'case', 'soon', 'long', 'over', 'above', 'under', 'below', 'most', 'none', 'cannot', 'edited', 'changed', 'read', 'grey', 'gray', 'becomes', 'appears', 'disappears', 'value', 'past', 'future', 'today', 'still', 'come', 'earlier', 'later', 'higher', 'lower', 'smaller', 'bigger', 'exactly', 'different', 'anything', 'something', 'other', 'provided', 'given', 'missing', 'range', 'outside', 'picks', 'selects', 'chooses', 'ticks', 'changes', 'switched', 'reaches', 'drops', 'falls', 'rises', 'exceeds', 'cleared', 'entered', 'box', 'checkbox', 'not', 'the', 'and', 'for', 'are', 'was', 'has', 'any', 'one', 'out', 'too', 'well', 'just', 'can', 'you', 'could', 'would', 'like', 'this', 'what', 'sure', 'basically', 'hello', 'thank', 'following', 'gets', 'goes', 'comes', 'lies', 'equal', 'left', 'fills', 'enters', 'adds', 'somebody', 'checks', 'unchecks', 'empties', 'unticked', 'switch', 'made', 'needed', 'necessary', 'visible', 'shown', 'displayed', 'reveal', 'lock', 'freeze', 'unlock', 'greyed', 'grayed', 'up', 'down', 'off', 'yes', 'true', 'false', 'now', 'them', 'they', 'people', 'answer', 'in', 'is', 'if', 'it', 'to', 'of', 'on', 'or', 'as', 'at', 'be', 'by', 'do', 'no', 'so', 'we', 'i', 'a', 'an', 'me', 'my', 'ok', 'hi', 'set', 'nor', 'how'];
const KEYSET = new Set(KEYWORDS);

const stem = (w: string): string => { if (KEYSET.has(w)) return w; const s = w.replace(/['’]s$/, '').replace(/['’]/g, ''); return s.length > 3 ? s.replace(/ies$/, 'y').replace(/sses$/, 'ss').replace(/([^s])s$/, '$1') : s; };

/** Edit distance with swaps of neighbours, capped at 3. */
function distance(a: string, b: string): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > 2) return 3;
  const d: number[][] = [];
  for (let i = 0; i <= a.length; i++) { d[i] = [i]; for (let j = 1; j <= b.length; j++) d[i][j] = i ? 0 : j; }
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
}
/** the same word, give or take a typo: one slip from five letters on, two from nine */
const sameWord = (a: string, b: string) => a === b || (Math.min(a.length, b.length) >= 5 && distance(a, b) <= (Math.min(a.length, b.length) >= 9 ? 2 : 1)) || sameRoot(a, b);
/** approved / approval, urgent / urgency: the same first five letters or more, and at least 70% of the longer word */
function sameRoot(a: string, b: string) { let i = 0; while (i < a.length && a[i] === b[i]) i++; return i >= 5 && i >= 0.7 * Math.max(a.length, b.length); }

const RAW = /"[^"]*"|'[^']*'(?![\p{L}\p{N}])|>=|<=|!=|<>|==|->|=>|→|[(),:;=<>+&]|(?<![\p{L}\p{N}])-?\d+(?:\.\d+)?\+?|\d+(?:\.\d+)?\+?|[\p{L}][\p{L}\p{N}'’_]*|\S/gu;
/** signs that carry no meaning in a request; any other sign the reader does not know stops the reading */
const HARMLESS = /^[.!?'`_•·…\-–—\\\p{Extended_Pictographic}\ufe0f\u200d\u{1f3fb}-\u{1f3ff}]$/u;
const MONEY = new Set(['eur', 'euro', 'euros', 'usd', 'dollar', 'dollars', 'gbp', 'pound', 'pounds', 'percent', 'pct', 'chf']);
const NUMBER_WORDS: Record<string, number> = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
/** "two hundred and fifty" -> 250; "one" on its own stays a word ("the other one", "at least one") */
function numberWords(words: Tok[]): Tok[] {
  const out: Tok[] = [];
  for (let i = 0; i < words.length;) {
    let j = i, total = 0, cur = 0, seen = false;
    const w = (k: number) => (words[k] && !words[k].q && words[k].n === undefined ? words[k].w : '');
    if ((w(j) === 'a' || w(j) === 'an') && (w(j + 1) === 'hundred' || w(j + 1) === 'thousand')) j++;
    for (; j < words.length; j++) {
      const x = w(j);
      if (x in NUMBER_WORDS) { cur += NUMBER_WORDS[x]; seen = true; }
      else if (x === 'hundred') { cur = (cur || 1) * 100; seen = true; }
      else if (x === 'thousand') { total += (cur || 1) * 1000; cur = 0; seen = true; }
      else if (x === 'and' && seen && ['hundred', 'thousand'].includes(w(j - 1)) && (w(j + 1) in NUMBER_WORDS)) continue;
      else break;
    }
    if (!seen || (j === i + 1 && w(i) === 'one')) { out.push(words[i]); i++; continue; }
    out.push({ t: '#', w: String(total + cur), n: total + cur });
    i = j;
  }
  return out;
}

function tokens(text: string, formWords?: Set<string>): Tok[] {
  const prepare = (x: string) => x.replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/([\p{L}])-([\p{L}])/gu, '$1 $2')
    .replace(/≥/g, '>=').replace(/≤/g, '<=').replace(/≠/g, '!=')
    .replace(/(\d{1,3})((?:,\d{3})+)(?!\d)/g, (_, a, b) => a + b.replace(/,/g, '')) // 1,000
    .replace(/[€$£]\s?(?=\d)/g, '').replace(/(\d)\s?[€$£%]/g, '$1 ').replace(/(\d+(?:\.\d+)?)k\b/gi, (_, n) => String(Number(n) * 1000));
  const clean = prepare(text.toLowerCase());
  const orig = text.replace(/[“”]/g, '"'); // a value in quotes is taken letter for letter
  const cased = orig.length === clean.length;
  let words: Tok[] = [];
  for (const hit of clean.matchAll(RAW)) {
    const m = hit[0];
    if ([...m].length === 1 && !/[\p{L}\p{N}(),:;=<>+&→]/u.test(m)) { if (!HARMLESS.test(m)) words.push({ t: '?' + m, w: m }); continue; }
    if (MONEY.has(m) && words[words.length - 1]?.n !== undefined) continue; // 1000 eur, 5 percent
    if ((m[0] === '"' || m[0] === "'") && m.length > 1) { const inner = tokens(m.slice(1, -1), formWords); if (inner.length) words.push({ t: 'Q', w: m.slice(1, -1), q: inner, raw: cased ? orig.slice(hit.index! + 1, hit.index! + m.length - 1) : undefined }); continue; }
    if (/^-?\d/.test(m)) { words.push({ t: '#', w: m, n: Number(m.replace('+', '')), plus: m.endsWith('+') }); continue; }
    for (let w of (CONTRACTIONS[m] || m).split(' ')) {
      // a typo in a keyword ("wen", "requierd"): only when the word is neither a keyword nor a word of the form
      if (formWords && /^\p{L}+$/u.test(w) && !KEYSET.has(w) && !PHRASES[w] && !formWords.has(stem(w)) && w.length >= 3) {
        const near = [...KEYSET].filter((k) => k.length >= 4 && Math.abs(k.length - w.length) <= 1 && k[0] === w[0] && distance(k, w) === 1);
        const form = [...formWords].some((f) => sameWord(f, stem(w)) || (w.length >= 4 && (f.startsWith(w) || f.startsWith(stem(w)))));
        const pickOne = near.length > 1 && near.filter((k) => k.length === w.length).length === 1 ? near.filter((k) => k.length === w.length) : near;
        if (pickOne.length === 1 && !form) w = pickOne[0];
      }
      words.push({ t: w, w });
    }
  }
  words = numberWords(words);
  // phrases
  const out: Tok[] = [];
  for (let i = 0; i < words.length;) {
    let hit = 0;
    for (let n = Math.min(MAX_PHRASE, words.length - i); n >= 1 && !hit; n--) {
      const slice = words.slice(i, i + n);
      if (slice.some((x) => x.q || x.n !== undefined)) continue;
      const p = slice.map((x) => x.w).join(' ');
      if (PHRASES[p]) { out.push({ t: PHRASES[p], w: p }); hit = n; }
    }
    if (!hit) { const x = words[i]; out.push(x.q || x.n !== undefined || /^[^\p{L}]/u.test(x.w) ? x : { t: stem(x.w), w: x.w }); hit = 1; }
    i += hit;
  }
  // ", if not, …" is "otherwise"; "if not both …" is not
  for (let i = 0; i + 2 < out.length; i++) if (out[i].w === 'if' && out[i + 1].t === 'NOT' && out[i + 2].t === ',') out.splice(i, 2, { t: 'OTHERWISE', w: 'if not' });
  // "18s" -> 18
  return out.filter((x, i) => !(x.w === 's' && out[i - 1]?.n !== undefined));
}
const flat = (ts: Tok[]): Tok[] => ts.flatMap((x) => x.q || [x]);
const say = (ts: Tok[]) => ts.map((x) => (x.q ? `"${x.w}"` : x.w)).join(' ');
const isUpper = (t: string) => /^[A-Z]+$/.test(t);

// ---------- the form's own words ----------
const STOP = new Set(['the', 'a', 'an', 'of', 'for', 'to', 'i', 'this', 'that', 'me', 'my', 'you', 'your', 'it', 'at', 'on', 'in', 'COP']);
const FIELD_FILLER = new Set(['field', 'box', 'checkbox', 'question', 'dropdown', 'input', 'value', 'section', 'answer', 'whole', 'entire', 'current', 'selection', 'list', 'group', 'block', 'part']);
const WEAK = new Set(['no', 'NOT', 'yes', 'other', 'none', 'any', 'all', 'some']);
const OPTION_FILLER = new Set(['option', 'choice', 'one', 'request', 'type', 'kind', 'value']);
const content = (ts: Tok[]) => ts.filter((x) => !STOP.has(x.t));
/** what a token counts as when names are compared: a number is its own word */
const wkey = (x: Tok) => (x.n !== undefined ? '#' + x.w : x.t);

interface Name { toks: Tok[]; words: string[]; whole: string[] }
interface Index { cache: Map<string, Found<ReaderField>>; optionCache: Map<string, { o: ReaderOption; tier: number }[]>; groups: Map<string, string[]>; fields: ReaderField[]; names: Map<string, Name[]>; options: Map<string, { o: ReaderOption; toks: Tok[]; words: string[]; whole: string[] }[]>; words: Set<string> }
function index(fields: ReaderField[]): Index {
  const names = new Map<string, Name[]>();
  const options = new Map<string, { o: ReaderOption; toks: Tok[]; words: string[]; whole: string[] }[]>();
  const words = new Set<string>();
  const name = (s: string): Name => { const toks = tokens(s.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[_.]+/g, ' ')); toks.forEach((x) => words.add(x.t)); toks.forEach((x) => words.add(stem(x.w))); const c = content(toks); const plain = c.filter((x) => !isUpper(x.t)); const use = plain.length ? plain : c; return { toks, words: use.map(wkey), whole: use.map((x) => x.w) }; };
  for (const f of fields) {
    names.set(f.key, [name(f.label || ''), name(f.key)].filter((n) => n.words.length));
    if (f.options?.length) options.set(f.key, f.options.map((o) => ({ o, ...name(o.label) })));
  }
  const groups = new Map<string, string[]>();
  for (const f of fields) if (f.group && !groups.has(f.group)) groups.set(f.group, name(f.group).words);
  return { cache: new Map(), optionCache: new Map(), groups, fields, names, options, words };
}

type Found<T> = { one: T } | { many: T[] } | null;

/** Which field do these words name? Every word has to belong to the field's label or key. */
function findField(ix: Index, span: Tok[], only?: (f: ReaderField) => boolean): Found<ReaderField> {
  const plain = findFieldPlain(ix, span, only);
  if (plain && 'one' in plain) return plain;
  // "the phone in the contact section": the section tells two fields with the same label apart
  const flatSpan = flat(span);
  for (let p = flatSpan.length - 2; p > 0; p--) {
    if (!['in', 'of', 'from'].includes(flatSpan[p].t) && flatSpan[p].w !== 'under') continue;
    const where = content(flatSpan.slice(p + 1)).filter((x) => !FIELD_FILLER.has(x.t)).map((x) => x.t);
    if (!where.length) continue;
    const inside = (f: ReaderField) => !!f.group && where.every((w) => (ix.groups.get(f.group!) || []).some((g) => sameWord(g, w)));
    const r = findFieldPlain(ix, flatSpan.slice(0, p), (f) => inside(f) && (!only || only(f)));
    if (r && 'one' in r) return r;
  }
  return plain;
}
function findFieldPlain(ix: Index, span: Tok[], only?: (f: ReaderField) => boolean): Found<ReaderField> {
  if (only) return findFieldSlow(ix, span, only);
  const id = say(span);
  if (!ix.cache.has(id)) ix.cache.set(id, findFieldSlow(ix, span));
  return ix.cache.get(id)!;
}
function findFieldSlow(ix: Index, span: Tok[], only?: (f: ReaderField) => boolean): Found<ReaderField> {
  if (span.length === 1 && span[0].q) { // a label in quotes, letter for letter
    const norm = (x: string) => x.replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/([\p{L}])-([\p{L}])/gu, '$1 $2').replace(/\s+/g, ' ').trim().toLowerCase();
    const same = ix.fields.filter((f) => (!only || only(f)) && norm(f.label || '') === norm(span[0].w));
    if (same.length === 1) return { one: same[0] };
    if (same.length > 1) return { many: same };
  }
  const ts = flat(span).filter((x) => !FIELD_FILLER.has(x.t));
  const mine = content(ts);
  if (!mine.length || !mine.some((x) => !isUpper(x.t))) return null;
  const strict = findFieldWith(ix, ts, mine, only);
  // "the needed by date", "the order placed at time": one generic noun after the label may be extra
  if (strict || mine.length < 2 || !SOFT.has(mine[mine.length - 1].t)) return strict;
  return findFieldWith(ix, ts, mine.slice(0, -1), only);
}
const DANGER = new Set(['no', 'without', 'none', 'never', 'except', 'nor', 'neither', 'nothing', 'nobody']);
const SOFT = new Set(['date', 'time', 'number', 'name', 'box', 'option', 'text']);
function findFieldWith(ix: Index, ts: Tok[], mine: Tok[], only?: (f: ReaderField) => boolean): Found<ReaderField> {
  let best: { f: ReaderField; score: number; exact: boolean }[] = [];
  for (const f of ix.fields) {
    if (only && !only(f)) continue;
    let score = 0;
    let exactAll = false;
    for (const [ni, n] of (ix.names.get(f.key) || []).entries()) {
      if (ni > 0 && f.label && mine.some((x) => DANGER.has(x.t))) continue; // the second name is the key
      const hit = new Set<number>();
      let exact = 0;
      const all = mine.every((x) => {
        if (isUpper(x.t)) return n.toks.some((y) => y.t === x.t); // "under" in "Still under warranty"
        const at = n.words.findIndex((w, i) => !hit.has(i) && (x.n !== undefined || w[0] === '#' ? w === wkey(x) : sameWord(w, x.t) || sameWord(n.whole[i], x.w))); if (at < 0) return false; hit.add(at); if (n.words[at] === wkey(x)) exact++; return true;
      });
      // words of the label that are not content (is, of, under …) may be there or not; other odd words may not
      const odd = ts.some((x) => STOP.has(x.t) && x.t === 'COP' && !n.toks.some((y) => y.t === 'COP'));
      if (all && !odd && hit.size) { const sc = hit.size / n.words.length + exact * 0.001; if (sc > score) { score = sc; exactAll = exact === hit.size; } }
    }
    if (score) best.push({ f, score, exact: exactAll });
  }
  if (!best.length) return null;
  best.sort((a, b) => b.score - a.score);
  const top = best.filter((b) => best[0].score - b.score < 0.0005);
  // the best fit needed a typo or another word form, while another field has these very words: ask
  if (top.length === 1 && !top[0].exact) { const sure = best.filter((b) => b.exact && b.f !== top[0].f); if (sure.length) return { many: [top[0].f, ...sure.map((b) => b.f)] }; }
  return top.length === 1 ? { one: top[0].f } : { many: top.map((b) => b.f) };
}

/** Which option of this field do these words name? 3 = the label or value itself, 2 = with a typo, 1 = some of its words. */
function optionTier(ix: Index, f: ReaderField, span: Tok[]): { o: ReaderOption; tier: number }[] {
  const id = f.key + '\u0000' + (f.list || '') + '\u0000' + say(span);
  if (!ix.optionCache.has(id)) ix.optionCache.set(id, optionTierSlow(ix, f, span));
  return ix.optionCache.get(id)!;
}
function optionTierSlow(ix: Index, f: ReaderField, span: Tok[]): { o: ReaderOption; tier: number }[] {
  const raw = say(span).replace(/^"|"$/g, '');
  let ts = flat(span).filter((x) => !['the', 'a', 'an'].includes(x.t));
  if (!ts.length) ts = flat(span); // an option that is called "A"
  if (!ts.length) return [];
  const label = (ix.names.get(f.key) || [])[0]?.words || [];
  const out: { o: ReaderOption; tier: number }[] = [];
  for (const e of ix.options.get(f.key) || []) {
    const ws = e.toks.map(wkey);
    const mine = ts.map(wkey);
    if (String(e.o.value).toLowerCase() === raw || (mine.length === ws.length && mine.every((w, i) => w === ws[i]))) { out.push({ o: e.o, tier: 3 }); continue; }
    if (mine.length === ws.length && mine.every((w, i) => !isUpper(w) && sameWord(w, ws[i]))) { out.push({ o: e.o, tier: 2 }); continue; }
    const used = new Set<number>();
    const own = mine.filter((w) => { const at = ws.findIndex((x, i) => !used.has(i) && (isUpper(w) ? x === w : sameWord(x, w))); if (at >= 0) used.add(at); return at >= 0; });
    const rest = [...mine]; own.forEach((w) => rest.splice(rest.indexOf(w), 1));
    if (own.some((w) => !STOP.has(w) && !WEAK.has(w)) && rest.every((w) => OPTION_FILLER.has(w) || label.some((x) => sameWord(x, w)))) out.push({ o: e.o, tier: 1 });
  }
  const top = Math.max(0, ...out.map((x) => x.tier));
  return out.filter((x) => x.tier === top);
}

// ---------- the condition parser ----------
interface Soft { kind: ProblemKind; text: string; message: string; choices?: string[]; at: number; weight: number }
interface Alt { c: Cond; next: number; num?: string }
const isList = (f: ReaderField) => f.type === 'checklist' || f.type === 'taglist';
const isChoice = (f: ReaderField) => f.type === 'select' || f.type === 'radio';
const show = (f: ReaderField) => f.label || f.key;
const not = (c: Cond): Cond => ('not' in c ? c.not : { not: c });
const LINK = new Set(['COP', 'EQ', '=', 'does', 'do', 'did', 'still', 'currently', 'already', 'yet', 'actually']);
const COMP_START = new Set(['COP', 'NOT', 'GT', 'GE', 'LT', 'LE', 'EQ', '=', 'NE', 'EMPTY', 'FILLED', 'ON', 'OFF', 'SEL', 'PAST', 'FUTURE', 'BEFORE', 'AFTER', 'BETWEEN', 'OUTSIDE', 'HAS', 'ONEOF', 'NONEOF', '#', 'from', 'does', 'do', 'did']);
const BOUND = new Set(['AND', 'OR', 'nor', ',', 'THEN', ')', '(']);
const WHO = new Set(['someone', 'somebody', 'anyone', 'they', 'user', 'people', 'person', 'customer', 'he', 'she', 'visitor']);

class CondParser {
  soft: Soft[] = [];
  logic: Problem | null = null;
  /** a clash that makes the whole sentence unreadable */
  fatal: Problem | null = null;
  topic?: ReaderField;
  constructor(private ix: Index, private ts: Tok[]) {}

  private note(kind: ProblemKind, at: number, text: string, message: string, choices?: string[]) {
    const weight = { 'ambiguous-field': 5, 'ambiguous-option': 5, 'unknown-option': 4, 'wrong-type': 4, 'unknown-field': 2 }[kind as string] || 1;
    this.soft.push({ kind, text, message, choices, at, weight });
  }
  /** the text in quotes as it was typed: a value keeps its capitals */
  private literal(j: number): string { return this.ts[j].raw!; }
  private quiet<T>(f: () => T): T { const n = this.soft.length; const r = f(); this.soft.length = n; return r; }
  private bound(k: number, extra?: Set<string>) { let j = k; while (j < this.ts.length && !BOUND.has(this.ts[j].t) && !(extra && extra.has(this.ts[j].t))) j++; return j; }
  private ambiguous(at: number, span: Tok[], fs: ReaderField[]) { this.note('ambiguous-field', at, say(span), `"${say(span)}" fits more than one field. Did you mean ${fs.map((f) => `"${show(f)}"`).join(' or ')}?`, fs.map(show)); }

  /** the whole of ts[from, to) as one condition, or null */
  parse(from = 0, to = this.ts.length): Cond | null {
    if (from >= to) return null;
    const c = this.seq(from, to, [], []);
    return this.fatal ? null : c;
  }

  private seq(i: number, end: number, items: Cond[], conns: { type: 'and' | 'or' | null; comma: boolean }[], num?: string): Cond | null {
    for (const alt of this.unit(i, end, num)) {
      if (alt.next > end) continue;
      let next = alt.next; // "… is empty too", "… isn't empty either"
      while (next < end && (['too', 'also'].includes(this.ts[next].t) || (this.ts[next].t === 'either' && (next + 1 === end || [',', 'AND', 'OR'].includes(this.ts[next + 1].t))))) next++;
      if (next === end) { const c = this.build([...items, alt.c], conns); if (c) return c; continue; }
      const conn = this.conn(next, end);
      if (!conn) continue;
      const r = this.seq(conn.next, end, [...items, alt.c], [...conns, conn], alt.num);
      if (r) return r;
    }
    return null;
  }
  private conn(k: number, end: number) {
    const t = (j: number) => (j < end ? this.ts[j].t : '');
    let comma = false;
    let type: 'and' | 'or' | null = null;
    let j = k;
    if (t(j) === ',') { comma = true; j++; }
    if (t(j) === 'AND' || t(j) === 'OR') { type = t(j) === 'AND' ? 'and' : 'or'; j++; }
    else if (t(j) === 'with' && t(j + 1) === 'no') { type = 'and'; j++; } // "sick leave with no replacement entered"
    else if (!comma) return null;
    if (t(j) === 'also') j++;
    if (type && t(j) === 'WHEN' && j + 1 < end) j++; // "…, or if …"
    return { type, comma: comma && type !== null, next: j };
  }
  /** and / or: the same word all through, or told apart by ", and" / ", or". Anything else is asked back. */
  private build(items: Cond[], conns: { type: 'and' | 'or' | null; comma: boolean }[]): Cond | null {
    if (items.length === 1) return items[0];
    if (conns.some((c, i) => !c.type && conns.slice(0, i).some((x) => x.type))) return null; // "A and B, C" is not a list
    const types = conns.map((c, i) => c.type || conns.slice(i + 1).find((x) => x.type)?.type || conns.slice(0, i).reverse().find((x) => x.type)?.type || 'and');
    const join = (cs: Cond[], t: 'and' | 'or'): Cond => (cs.length === 1 ? cs[0] : t === 'and' ? { and: cs } : { or: cs });
    if (types.every((t) => t === types[0])) return join(items, types[0]);
    const cuts = conns.map((c, i) => (c.comma ? i : -1)).filter((i) => i >= 0);
    if (cuts.length && cuts.every((i) => types[i] === types[cuts[0]])) {
      const groups: Cond[] = [];
      let start = 0;
      let ok = true;
      for (const cut of [...cuts, conns.length]) {
        const inner = types.slice(start, cut);
        if (inner.length && !inner.every((t) => t === inner[0])) ok = false;
        groups.push(join(items.slice(start, cut + 1), inner[0] || 'and'));
        start = cut + 1;
      }
      if (ok) return join(groups, types[cuts[0]]);
    }
    this.logic = { kind: 'ambiguous-logic', text: say(this.ts), message: 'This mixes "and" and "or", and it can be read in two ways. Say which parts belong together, for example "either A or B, and C" or "A, or both B and C".' };
    return null;
  }

  private unit(i: number, end: number, num?: string): Alt[] {
    const t = (j: number) => (j < end ? this.ts[j].t : '');
    const out: Alt[] = [];
    if (t(i) === '(') {
      let depth = 0;
      for (let j = i; j < end; j++) { if (t(j) === '(') depth++; if (t(j) === ')' && --depth === 0) { const c = this.seq(i + 1, j, [], []); if (c) out.push({ c, next: j + 1 }); break; } }
      return out;
    }
    const pair = (from: number, word: string, make: (a: Cond, b: Cond) => Cond) => {
      for (const a of this.pred(from, end)) if (t(a.next) === word) for (const b of this.pred(a.next + 1, end, a.num)) out.push({ c: make(a.c, b.c), next: b.next });
    };
    if (t(i) === 'NOT' && t(i + 1) === '(') return this.unit(i + 1, end, num).map((a) => ({ c: not(a.c), next: a.next })); // pasted text: not (A or B)
    if (t(i) === 'NOT' && t(i + 1) === 'both') pair(i + 2, 'AND', (a, b) => ({ not: { and: [a, b] } }));
    if (t(i) === 'both' || t(i) === 'either' || t(i) === 'neither') {
      out.push(...this.subject(i, end)); // "both A and B are empty"
      if (t(i) === 'both') pair(i + 1, 'AND', (a, b) => ({ and: [a, b] }));
      if (t(i) === 'either') { pair(i + 1, 'OR', (a, b) => ({ or: [a, b] })); out.push(...this.unit(i + 1, end, num)); }
      if (t(i) === 'neither') pair(i + 1, 'nor', (a, b) => ({ and: [not(a), not(b)] }));
      out.push(...this.optionFirst(i, end));
      return out;
    }
    return [...out, ...this.pred(i, end, num)];
  }

  private pred(i: number, end: number, num?: string): Alt[] {
    return [...this.optionFirst(i, end), ...this.without(i, end), ...this.subject(i, end), ...this.numberFirst(i, end, num), ...this.bareBox(i, end), ...this.bareOption(i, end)];
  }

  /** "priority is high", "both A and B are empty" */
  private subject(i: number, end: number): Alt[] {
    const t = (j: number) => (j < end ? this.ts[j].t : '');
    const lead = ['both', 'either', 'neither'].includes(t(i)) ? t(i) : '';
    const from = lead ? i + 1 : i;
    if (!lead && t(i) === 'it' && this.topic && COMP_START.has(t(i + 1))) return this.compare(i + 1, end, this.topic).map((c) => ({ ...c, num: this.topic!.type === 'number' ? this.topic!.key : undefined }));
    let unknown: Tok[] | null = null;
    for (let j = from + 1; j < Math.min(end, from + 12); j++) {
      if (!COMP_START.has(t(j))) continue;
      const span = this.ts.slice(from, j);
      let fields: ReaderField[] | null = null;
      let how: 'and' | 'or' | 'nor' = 'and';
      const one = lead ? null : findField(this.ix, span);
      if (one && 'one' in one) fields = [one.one];
      else {
        const cut = span.findIndex((x) => x.t === 'AND' || x.t === 'OR' || x.t === 'nor');
        if (cut > 0) {
          const a = findField(this.ix, span.slice(0, cut)), b = findField(this.ix, span.slice(cut + 1));
          if (a && b && 'one' in a && 'one' in b) { fields = [a.one, b.one]; how = span[cut].t === 'AND' ? 'and' : span[cut].t === 'OR' ? 'or' : 'nor'; }
        }
        if (!fields && one && 'many' in one) {
          const fit = one.many.filter((f) => this.quiet(() => this.compare(j, end, f).length > 0)); // "days > 5": only the number field can be meant
          if (fit.length === 1) fields = fit; else this.ambiguous(j, span, one.many);
        }
        if (!fields && !one && !unknown && !span.some((x) => BOUND.has(x.t) || isUpper(x.t))) unknown = span;
      }
      if (!fields) continue;
      if (lead === 'neither') how = 'nor';
      const alts: Alt[] = [];
      for (const c of this.compare(j, end, fields[0])) {
        if (fields.length === 1) { alts.push({ c: c.c, next: c.next, num: fields[0].type === 'number' ? fields[0].key : undefined }); continue; }
        const other = this.compare(j, end, fields[1]).find((x) => x.next === c.next);
        if (!other) continue;
        alts.push({ c: how === 'and' ? { and: [c.c, other.c] } : how === 'or' ? { or: [c.c, other.c] } : { and: [not(c.c), not(other.c)] }, next: c.next });
      }
      if (alts.length) return alts;
    }
    if (unknown && content(unknown).length <= 5) this.note('unknown-field', from, say(unknown), `There is no field called "${say(unknown)}" on this form.`);
    return [];
  }

  /** what is said about a field, from position k on */
  private compare(k0: number, end: number, f: ReaderField): Alt[] {
    const t = (j: number) => (j < end ? this.ts[j].t : '');
    let k = k0;
    let neg = false;
    const named = (j: number) => (isChoice(f) || isList(f)) && this.quiet(() => this.values(j, end, f).length > 0); // an option called "Not sure"
    for (;; k++) {
      if (LINK.has(t(k)) || (t(k) === 'both' && k > k0) || (t(k) === 'HAS' && ['NOT', 'COP'].includes(t(k + 1)))) continue;
      if (t(k) === 'NOT' || t(k) === 'NE') {
        if (!named(k)) { neg = !neg; continue; }
        const first = (j: number) => this.quiet(() => this.values(j, end, f)[0]?.vals[0]);
        if (named(k + 1) && first(k + 1) !== first(k)) { // "is not approved": the option "Not approved", or not the option "Approved"?
          const stop = Math.min(end, this.bound(k));
          this.note('ambiguous-option', k, say(this.ts.slice(k, stop)), `"${say(this.ts.slice(k, stop))}" can be read in two ways for "${show(f)}": an option whose name starts with these words, or "not" and another option. Put the option in quotes.`, (f.options || []).map((o) => o.label));
          return [];
        }
      }
      break;
    }
    if (t(k) === 'HAS' && ['EMPTY', 'FILLED', 'PAST'].includes(t(k + 1))) k++; // "has no value", "has a value", "has passed"
    const leaf = (op: LeafOp, value?: unknown): Cond => ({ field: f.key, op, ...(value !== undefined ? { value } : {}) });
    const wrap = (c: Cond, next: number): Alt[] => [{ c: neg ? not(c) : c, next }];
    const wrong = (what: string) => { this.note('wrong-type', k, say(this.ts.slice(k0, Math.min(end, k + 2))), `"${show(f)}" is ${describeType(f)}, so "${what}" does not fit it.`); return [] as Alt[]; };
    if (['visible', 'shown', 'displayed', 'hidden', 'invisible'].includes(t(k)) && k + 1 <= end) { // "when X is visible": the rule X has already
      const hid = t(k) === 'hidden' || t(k) === 'invisible';
      if (f.hiddenWhen) return [{ c: hid !== neg ? f.hiddenWhen : not(f.hiddenWhen), next: k + 1 }];
      this.note('wrong-type', k, say(this.ts.slice(k0, k + 1)), `"${show(f)}" has no plain rule for when it is hidden, so I cannot tell when it is ${this.ts[k].w}. Say the condition itself.`);
      return [];
    }
    if (NO_VALUE.has(f.type)) return k < end ? wrong(this.ts[k].w) : [];
    // "is answered Yes", "is set to Yes", "answered with No": the word before a value is only a link
    if ((isChoice(f) || isList(f)) && (t(k) === 'FILLED' || t(k) === 'SEL')) { const v = t(k + 1) === 'with' || t(k + 1) === 'as' ? k + 2 : k + 1; if (v < end && this.quiet(() => this.values(v, end, f).length > 0)) k = v; }
    const tk = t(k);
    if (tk === 'SEL' && f.type !== 'checkbox' && !isUpper(t(k + 1) === 'AND' || t(k + 1) === 'OR' || k + 1 >= end || t(k + 1) === ',' ? '' : 'X')) return [{ c: leaf(neg ? 'empty' : 'filled'), next: k + 1 }]; // "once a reason is chosen"
    if (tk === 'EMPTY' || tk === 'FILLED') {
      if (f.type === 'checkbox') return wrong(this.ts[k].w);
      return [{ c: leaf((tk === 'EMPTY') !== neg ? 'empty' : 'filled'), next: k + 1 }];
    }
    if (f.type === 'checkbox') {
      if (['ON', 'SEL', 'on', 'true', 'yes', 'active'].includes(tk)) return [{ c: leaf(neg ? 'off' : 'on'), next: k + 1 }];
      if (['OFF', 'off', 'false', 'no'].includes(tk)) return [{ c: leaf(neg ? 'on' : 'off'), next: k + 1 }];
      return k < end && COMP_START.has(tk) ? wrong(this.ts[k].w) : [];
    }
    if (f.type === 'number') {
      const n = (j: number) => (j < end && this.ts[j].n !== undefined ? this.ts[j].n! : null);
      const cmp: Record<string, LeafOp> = { GT: 'gt', GE: 'ge', LT: 'lt', LE: 'le' };
      if (cmp[tk] && n(k + 1) !== null) return wrap(leaf(cmp[tk], n(k + 1)), k + 2);
      if ((tk === 'BETWEEN' || tk === 'from' || tk === 'OUTSIDE') && n(k + 1) !== null && (t(k + 2) === 'AND' || t(k + 2) === 'to') && n(k + 3) !== null) {
        const c: Cond = { and: [leaf('ge', n(k + 1)), leaf('le', n(k + 3))] };
        return wrap(tk === 'OUTSIDE' ? not(c) : c, k + 4);
      }
      if (tk === 'BETWEEN' && n(k + 1) !== null && t(k + 2) === 'to' && n(k + 3) !== null) return wrap({ and: [leaf('ge', n(k + 1)), leaf('le', n(k + 3))] }, k + 4);
      if (n(k) !== null) {
        const up = ['more', 'GT', 'higher', 'older', 'greater', 'bigger'], down = ['less', 'LT', 'fewer', 'lower', 'younger', 'smaller'];
        if (t(k + 1) === 'OR' && up.includes(t(k + 2))) return wrap(leaf('ge', n(k)), k + 3);
        if (t(k + 1) === 'OR' && down.includes(t(k + 2))) return wrap(leaf('le', n(k)), k + 3);
        return wrap(leaf(this.ts[k].plus ? 'ge' : 'eq', n(k)), k + 1);
      }
      return ['ON', 'OFF', 'SEL', 'PAST', 'FUTURE', 'HAS'].includes(tk) ? wrong(this.ts[k].w) : [];
    }
    if (f.type === 'datetime') {
      if (tk === 'PAST' || tk === 'FUTURE') return wrap(leaf(tk === 'PAST' ? 'past' : 'future'), k + 1);
      if (tk === 'BEFORE' || tk === 'AFTER') {
        if (t(k + 1) === 'today' || t(k + 1) === 'now') return wrap(leaf(tk === 'BEFORE' ? 'past' : 'future'), k + 2);
        const stop = this.bound(k + 1);
        const g = findField(this.ix, this.ts.slice(k + 1, Math.min(stop, end)));
        if (g && 'one' in g && g.one.type === 'datetime') return wrap(leaf(tk === 'BEFORE' ? 'before' : 'after', g.one.key), Math.min(stop, end));
        if (g && 'many' in g) this.ambiguous(k + 1, this.ts.slice(k + 1, Math.min(stop, end)), g.many);
        return [];
      }
      return ['ON', 'OFF', 'SEL', 'GT', 'GE', 'LT', 'LE', 'HAS', '#'].includes(tk) ? wrong(this.ts[k].w) : [];
    }
    if ((isChoice(f) || isList(f)) && f.options?.length) {
      let mode = '';
      if (isList(f) && tk === 'HAS') { k++; if (t(k) === 'NOT') { neg = !neg; k++; } }
      if (['ONEOF', 'NONEOF', 'ALLOF', 'either', 'neither', 'both', 'in'].includes(t(k))) { mode = t(k); k++; }
      if (!isList(f) && ['GT', 'GE', 'LT', 'LE', 'ON', 'OFF', 'BETWEEN', '#'].includes(t(k)) && !this.values(k, end, f).length) return wrong(this.ts[k].w);
      const lists = this.values(k, end, f);
      if (!lists.length && k < end) {
        const stop = Math.min(end, this.bound(k));
        if (stop > k) this.note('unknown-option', k, say(this.ts.slice(k, stop)), `"${say(this.ts.slice(k, stop))}" is not one of the options of "${show(f)}": ${(f.options || []).map((o) => o.label).join(', ')}.`, (f.options || []).map((o) => o.label));
      }
      return lists.map((l) => {
        const none = mode === 'NONEOF' || mode === 'neither' || l.how === 'nor';
        if (isChoice(f)) { const c = l.vals.length === 1 ? leaf('eq', l.vals[0]) : leaf('in', l.vals); return { c: neg !== none ? not(c) : c, next: l.next }; }
        const has = l.vals.map((v) => leaf('has', v));
        const c: Cond = has.length === 1 ? has[0] : none || neg ? { or: has } : mode === 'ALLOF' || mode === 'both' ? { and: has } : l.how === 'or' || mode === 'ONEOF' || mode === 'either' ? { or: has } : { and: has };
        return { c: neg !== none ? not(c) : c, next: l.next };
      });
    }
    // text, or a choice whose options are not in the form: only values in quotes can be compared ("is "a" or "b"")
    if (t(k) === 'ONEOF' || t(k) === 'either') k++; else if (t(k) === 'NONEOF' || t(k) === 'neither') { neg = !neg; k++; }
    if (this.ts[k]?.q && k < end) {
      if (this.ts.slice(k, end).some((x) => x.q && x.raw === undefined)) return []; // the capitals of the value are not known: do not guess
      const vals: string[] = [];
      let j = k;
      for (;;) { if (!this.ts[j]?.q || j >= end) break; vals.push(this.literal(j)); j++; if (j < end && this.ts[j]?.q) continue; const sep = t(j) === ',' && ['OR', 'nor'].includes(t(j + 1)) ? 2 : [',', 'OR', 'nor'].includes(t(j)) ? 1 : 0; if (!sep || !this.ts[j + sep]?.q || j + sep >= end) break; j += sep; }
      const out: Alt[] = [];
      if (vals.length > 1) out.push({ c: neg ? not(leaf('in', vals)) : leaf('in', vals), next: j });
      out.push(...wrap(leaf('eq', vals[0]), k + 1));
      return out;
    }
    return ['GT', 'GE', 'LT', 'LE', 'ON', 'OFF', 'SEL', 'PAST', 'FUTURE', 'BETWEEN'].includes(tk) ? wrong(this.ts[k].w) : [];
  }

  /** one option or a list of them ("high, critical or blocker"), longest list first */
  private values(k: number, end: number, f: ReaderField, stopAt?: Set<string>): { vals: unknown[]; how: 'and' | 'or' | 'nor'; next: number }[] {
    const t = (j: number) => (j < end ? this.ts[j].t : '');
    const open = t(k) === '(';
    const out: { vals: unknown[]; how: 'and' | 'or' | 'nor'; next: number }[] = [];
    const walk = (j: number, vals: unknown[], how: 'and' | 'or' | 'nor' | null) => {
      const stop = Math.min(end, this.bound(j, stopAt));
      if (stop === j) return;
      const hit = optionTier(this.ix, f, this.ts.slice(j, stop));
      if (hit.length !== 1) { if (hit.length > 1) this.note('ambiguous-option', j, say(this.ts.slice(j, stop)), `"${say(this.ts.slice(j, stop))}" fits more than one option of "${show(f)}": ${hit.map((h) => h.o.label).join(', ')}.`, hit.map((h) => h.o.label)); return; }
      const now = [...vals, hit[0].o.value];
      let n = stop;
      let word: 'and' | 'or' | 'nor' | null = how;
      if (t(n) === ',') n++;
      if (t(n) === 'AND' || t(n) === 'OR' || t(n) === 'nor') { word = t(n) === 'AND' ? 'and' : t(n) === 'OR' ? 'or' : 'nor'; n++; }
      if (n > stop) walk(n, now, word);
      const close = open && t(stop) === ')' ? stop + 1 : stop;
      out.push({ vals: now, how: how || 'or', next: close });
    };
    walk(open ? k + 1 : k, [], null);
    // the joining word of the longest list is the one that was said last
    return out.filter((l) => !open || this.ts[l.next - 1]?.t === ')').sort((a, b) => b.vals.length - a.vals.length);
  }

  /** "Vegan is ticked in dietary wishes", "someone picks VIP", "rash is one of the symptoms", "the user ticks half day" */
  private optionFirst(i: number, end: number): Alt[] {
    const t = (j: number) => (j < end ? this.ts[j].t : '');
    const out: Alt[] = [];
    let k = i;
    if (t(k) === 'the') k++;
    const nobody = t(k) === 'nobody' || (t(k) === 'no' && t(k + 1) === 'one');
    if (t(k) === 'no' && nobody) k++;
    const who = WHO.has(t(k)) || nobody;
    if (who && t(k + 1) === 'HAS') k++; // "nobody has entered …"
    const asVerb: Record<string, string> = { FILLED: 'FILLS', SEL: 'PICK', ON: 'PICK', OFF: 'UNPICK', EMPTY: 'EMPTIES' };
    if (who && asVerb[t(k + 1)]) this.ts[k + 1] = { ...this.ts[k + 1], t: asVerb[t(k + 1)] }; // "they entered", "someone picked"
    let did = nobody; // "they did not give …"
    if (who && ['did', 'do', 'does', 'HAS'].includes(t(k + 1)) && t(k + 2) === 'NOT') { did = true; k += 2; }
    else if (who && !nobody && t(k + 1) === 'NOT') { did = true; k += 1; }
    if (who && ['PICK', 'UNPICK', 'FILLS', 'EMPTIES'].includes(t(k + 1))) {
      const verb = did ? ({ PICK: 'UNPICK', UNPICK: 'PICK', FILLS: 'EMPTIES', EMPTIES: 'FILLS' } as Record<string, string>)[t(k + 1)] : t(k + 1);
      const stop = Math.min(end, this.bound(k + 2));
      const whole = findField(this.ix, this.ts.slice(k + 2, stop));
      if (whole && 'one' in whole) {
        const f = whole.one;
        if (verb === 'FILLS' && f.type !== 'checkbox') out.push({ c: { field: f.key, op: 'filled' }, next: stop });
        if (verb === 'EMPTIES' && f.type !== 'checkbox') out.push({ c: { field: f.key, op: 'empty' }, next: stop });
        if ((verb === 'PICK' || verb === 'UNPICK') && f.type === 'checkbox') out.push({ c: { field: f.key, op: verb === 'PICK' ? 'on' : 'off' }, next: stop });
      }
      if (verb === 'PICK' || (did && verb === 'UNPICK')) out.push(...this.optionList(k + 2, end, did, new Set(['in', 'for', 'as', 'to', 'on', 'from'])));
      return out;
    }
    if (t(i) === 'nothing') {
      let j = i + 1;
      while (LINK.has(t(j))) j++;
      if (['SEL', 'ON', 'FILLED'].includes(t(j)) && (['in', 'for', 'on'].includes(t(j + 1)) || this.ts[j + 1]?.w === 'under') && j + 1 < end) {
        const stop = Math.min(end, this.bound(j + 2));
        const f = findField(this.ix, this.ts.slice(j + 2, stop));
        if (f && 'one' in f && f.one.type !== 'checkbox') out.push({ c: { field: f.one.key, op: 'empty' }, next: stop });
      }
      return out;
    }
    // values … (is) (not) (both) selected (in F)
    let lead = '';
    if (['both', 'either', 'neither'].includes(t(k))) { lead = t(k); k++; }
    else if (t(k) === 'GE' && this.ts[k + 1]?.n !== undefined && t(k + 2) === 'of') { lead = 'atleast' + this.ts[k + 1].n; k += 3; }
    else if (this.ts[k]?.n !== undefined && t(k + 1) === 'OR' && t(k + 2) === 'more' && t(k + 3) === 'of') { lead = 'atleast' + this.ts[k].n; k += 4; }
    else if (t(k) === 'ALLOF') { lead = 'both'; k++; }
    else if (t(k) === 'ONEOF') { lead = 'either'; k++; }
    else if (t(k) === 'NONEOF') { lead = 'neither'; k++; }
    for (let s = k + 1; s < Math.min(end, k + 14); s++) {
      if (!['SEL', 'ON', 'ONEOF'].includes(t(s))) continue;
      let v = s;
      let neg = false;
      while (v > k && (LINK.has(t(v - 1)) || t(v - 1) === 'NOT' || t(v - 1) === 'both')) { v--; if (t(v) === 'NOT') neg = !neg; }
      if (v === k) continue;
      const isPrep = (j: number) => ['in', 'for', 'as', 'on', 'of', 'from'].includes(t(j)) || (j < end && this.ts[j].w === 'under');
      const prep = isPrep(s + 1) || t(s) === 'ONEOF';
      let fields: { f: ReaderField; next: number }[] = [];
      if (prep) {
        let start = t(s) === 'ONEOF' && !isPrep(s + 1) ? s + 1 : s + 2;
        while (start < end - 1 && ['the', 'SEL'].includes(t(start))) start++; // "among the selected cost centres"
        const stop = Math.min(end, this.bound(start));
        const f = findField(this.ix, this.ts.slice(start, stop), (x) => (t(s) === 'ONEOF' ? isList(x) : isChoice(x) || isList(x)));
        if (f && 'one' in f) fields = [{ f: f.one, next: stop }];
        else if (f && 'many' in f) this.ambiguous(start, this.ts.slice(start, stop), f.many);
      } else if (t(s) !== 'ONEOF') {
        fields = this.ownersOf(k, v, end).map((f) => ({ f, next: s + 1 }));
        if (fields.length && this.clash(k, v)) fields = [];
      }
      if (!prep && fields.length > 1) { this.note('ambiguous-option', k, say(this.ts.slice(k, v)), `"${say(this.ts.slice(k, v))}" is an option of more than one field: ${fields.map((x) => `"${show(x.f)}"`).join(', ')}. Name the field.`, fields.map((x) => show(x.f))); continue; }
      for (const { f, next } of fields) for (const l of this.values(k, v, f)) {
        if (l.next !== v) continue;
        out.push({ c: this.fromValues(f, l, neg, lead), next });
      }
      if (out.length) break;
    }
    return out;
  }
  /** the same words name a checkbox and an option of another field: nobody can tell which is meant */
  private clash(k: number, v: number): boolean {
    const span = this.ts.slice(k, v);
    const box = this.quiet(() => findField(this.ix, span, (x) => x.type === 'checkbox'));
    if (!box || !('one' in box) || this.fatal) return false;
    if (span.length === 1 && span[0].q && (box.one.label || '').trim().toLowerCase() === span[0].w.trim()) return true; // in quotes: the field of that name
    const owners = this.quiet(() => this.ownersOf(k, v, v)).filter((f) => f.key !== box.one.key);
    if (owners.length) this.fatal = { kind: 'ambiguous-option', text: say(span), message: `"${say(span)}" is the checkbox "${show(box.one)}" and also an option of "${show(owners[0])}". Say "${show(box.one)} is checked" or "${show(owners[0])} is …".`, choices: [show(box.one), show(owners[0])] };
    return false;
  }
  private fromValues(f: ReaderField, l: { vals: unknown[]; how: 'and' | 'or' | 'nor' }, neg: boolean, lead = ''): Cond {
    const none = lead === 'neither' || l.how === 'nor';
    if (isChoice(f)) { const c: Cond = l.vals.length === 1 ? { field: f.key, op: 'eq', value: l.vals[0] } : { field: f.key, op: 'in', value: l.vals }; return neg !== none ? not(c) : c; }
    const has: Cond[] = l.vals.map((value) => ({ field: f.key, op: 'has', value }));
    if (lead.startsWith('atleast')) { // "at least two of A, B, C": every pair
      const n = Number(lead.slice(7));
      const sets = (from: number, need: number): Cond[][] => (need === 0 ? [[]] : has.slice(from).flatMap((h, i) => sets(from + i + 1, need - 1).map((r) => [h, ...r])));
      const groups = n >= 1 && n <= has.length && has.length <= 5 ? sets(0, n) : [];
      const c: Cond = !groups.length ? { and: [has[0], { not: has[0] }] } : groups.length === 1 ? (groups[0].length === 1 ? groups[0][0] : { and: groups[0] }) : { or: groups.map((g) => (g.length === 1 ? g[0] : { and: g })) };
      return neg ? not(c) : c;
    }
    const c: Cond = has.length === 1 ? has[0] : none || neg || l.how === 'or' || lead === 'either' ? { or: has } : { and: has };
    return neg !== none ? not(c) : c;
  }
  /** the fields that have the words at [k, v) (up to the first joining word) as an option */
  private ownersOf(k: number, v: number, end: number): ReaderField[] {
    const stop = Math.min(v, this.bound(k));
    const span = this.ts.slice(k, stop);
    const hits = this.ix.fields.filter((f) => isChoice(f) || isList(f)).map((f) => ({ f, tier: Math.max(0, ...optionTier(this.ix, f, span).map((x) => x.tier)) })).filter((x) => x.tier > 0);
    const top = Math.max(0, ...hits.map((h) => h.tier));
    return hits.filter((h) => h.tier === top).map((h) => h.f);
  }
  /** options without their field: "sick", "laptops and phones", "they pick phone in how to reach you" */
  private optionList(k: number, end: number, neg: boolean, preps?: Set<string>): Alt[] {
    const t = (j: number) => (j < end ? this.ts[j].t : '');
    const out: Alt[] = [];
    if (preps) {
      for (let p = k + 1; p < Math.min(end, k + 10); p++) {
        if (!preps.has(t(p))) continue;
        const stop = Math.min(end, this.bound(p + 1));
        const f = findField(this.ix, this.ts.slice(p + 1, stop), (x) => isChoice(x) || isList(x));
        if (f && 'one' in f) for (const l of this.values(k, p, f.one)) if (l.next === p) out.push({ c: this.fromValues(f.one, l, neg), next: stop });
        if (out.length) return out;
      }
    }
    const first = Math.min(end, this.bound(k));
    if (first === k) return out;
    const owners = this.ownersOf(k, first, end);
    if (owners.length && this.clash(k, first)) return out;
    if (owners.length > 1) { this.note('ambiguous-option', k, say(this.ts.slice(k, first)), `"${say(this.ts.slice(k, first))}" is an option of more than one field: ${owners.map((f) => `"${show(f)}"`).join(', ')}. Name the field.`, owners.map(show)); return out; }
    for (const f of owners) for (const l of this.values(k, end, f)) out.push({ c: this.fromValues(f, l, neg), next: l.next });
    return out;
  }
  private bareOption(i: number, end: number): Alt[] {
    const t = (j: number) => (j < end ? this.ts[j].t : '');
    let k = i;
    let neg = false;
    if ((t(k) === 'it' || WHO.has(t(k)) || t(k) === 'answer' || (t(k) === 'the' && t(k + 1) === 'answer'))) { k += t(k) === 'the' ? 2 : 1; }
    while (LINK.has(t(k)) || t(k) === 'NOT') { if (t(k) === 'NOT') neg = !neg; k++; }
    return this.optionList(k, end, neg, new Set(['in']));
  }
  /** "more than 4 guests", and "… but less than 20" after a number test */
  private numberFirst(i: number, end: number, num?: string): Alt[] {
    const t = (j: number) => (j < end ? this.ts[j].t : '');
    const cmp: Record<string, LeafOp> = { GT: 'gt', GE: 'ge', LT: 'lt', LE: 'le' };
    let k = i;
    let neg = false;
    if (t(k) === 'NOT') { neg = true; k++; }
    if (!cmp[t(k)] || this.ts[k + 1]?.n === undefined || k + 1 >= end) return [];
    const out: Alt[] = [];
    const stop = Math.min(end, this.bound(k + 2));
    const make = (key: string): Cond => { const c: Cond = { field: key, op: cmp[t(k)], value: this.ts[k + 1].n }; return neg ? not(c) : c; };
    if (stop > k + 2) {
      const f = findField(this.ix, this.ts.slice(k + 2, stop), (x) => x.type === 'number');
      if (f && 'one' in f) out.push({ c: make(f.one.key), next: stop, num: f.one.key });
      else if (f && 'many' in f) this.ambiguous(k + 2, this.ts.slice(k + 2, stop), f.many);
    }
    if (num) out.push({ c: make(num), next: k + 2, num });
    return out;
  }
  /** "no insurance", "without a doctor's note number" */
  private without(i: number, end: number): Alt[] {
    const t = (j: number) => (j < end ? this.ts[j].t : '');
    let k = i;
    let empty: boolean | null = null;
    if (t(k) === 'there') { // "there is a serial number", "there's no home phone", "there is anything in X"
      k++;
      while (LINK.has(t(k))) k++;
      empty = false;
      if (t(k) === 'NOT') { empty = true; k++; }
      if (t(k) === 'no') { empty = !empty; k++; }
      if (['anything', 'something'].includes(t(k)) && t(k + 1) === 'in') k += 2;
      else if (t(k) === 'nothing' && t(k + 1) === 'in') { empty = !empty; k += 2; }
    } else if (t(k) === 'no' || t(k) === 'without') { empty = true; k++; }
    else if (['any', 'some'].includes(t(k)) || (t(k) === 'GE' && (this.ts[k + 1]?.n === 1 || t(k + 1) === 'one'))) { empty = false; k += t(k) === 'GE' ? 2 : 1; }
    if (empty === null) return [];
    let stop = Math.min(end, this.bound(k));
    const whole = stop;
    let state = false; // "no pain level is entered", "any dietary wish is selected"
    while (stop > k + 1 && ['COP', 'HAS', 'FILLED', 'SEL', 'ON'].includes(t(stop - 1))) { if (['FILLED', 'SEL', 'ON'].includes(t(stop - 1))) state = true; stop--; }
    if (!state && stop !== whole) return [];
    if (!state && (t(i) === 'any' || t(i) === 'some' || t(i) === 'GE')) return [];
    const f = findField(this.ix, this.ts.slice(k, stop));
    if (!f || !('one' in f)) return [];
    // "no service impact": nothing chosen, or the option "No impact"? ask
    const optionNo = (f.one.options || []).filter((o) => /^(?:no|none|not|without|n\/a)\b/i.test(o.label));
    if (empty && optionNo.length) { this.note('ambiguous-option', i, say(this.ts.slice(i, whole)), `"${say(this.ts.slice(i, whole))}" can mean that "${show(f.one)}" is empty, or that it is ${optionNo.map((o) => `"${o.label}"`).join(' / ')}. Say "${show(f.one)} is empty" or "${show(f.one)} is ${optionNo[0].label}".`, ['is empty', ...optionNo.map((o) => o.label)]); return []; }
    return [{ c: { field: f.one.key, op: f.one.type === 'checkbox' ? (empty ? 'off' : 'on') : empty ? 'empty' : 'filled' }, next: whole }];
  }
  /** a checkbox named on its own: "when urgent", "if not half day" */
  private bareBox(i: number, end: number): Alt[] {
    const t = (j: number) => (j < end ? this.ts[j].t : '');
    let k = i;
    let neg = false;
    if (t(k) === 'it' && LINK.has(t(k + 1))) k += 2;
    if (t(k) === 'NOT') { neg = true; k++; }
    const stop = Math.min(end, this.bound(k));
    if (stop === k) return [];
    const f = findField(this.ix, this.ts.slice(k, stop), (x) => x.type === 'checkbox');
    if (f && 'one' in f) return [{ c: { field: f.one.key, op: neg ? 'off' : 'on' }, next: stop }];
    if (f && 'many' in f) this.ambiguous(k, this.ts.slice(k, stop), f.many);
    return [];
  }
}
const describeType = (f: ReaderField) => ({ number: 'a number', checkbox: 'a checkbox', datetime: 'a date', select: 'a list of options', radio: 'a list of options', checklist: 'a multiple choice', taglist: 'a multiple choice' } as Record<string, string>)[f.type] || 'a text field';

// ---------- effects ----------
interface Clause { effect: Effect; targets: ReaderField[] }
const MODALS = /\b(?:should|must|shall|will|would|needs to|need to|has to|have to|always|now|just|also|too|as well|please|both|each)\b/g;
const P = (effect: Effect, verb: string, state: string) => ({ effect, verb, state });
// what is negative comes before what it negates
const EFFECT_WORDS = [
  P('optional', 'do not require|do not ask for|do not demand', 'optional|not required|not mandatory|not needed|not necessary|not filled in|not obligatory|not compulsory'),
  P('hide', "hide|do not show|do not display|nobody see|no one see|conceal", 'hidden|invisible|disappears?|not visible|not shown|not displayed|gone|goes? away|vanish(?:es)?|out of sight|kept hidden|removed'),
  P('lock', 'lock|freeze|do not allow changing|do not allow editing|no editing|do not let people change|do not let anyone change', 'read only|readonly|locked|locked down|not editable|not changeable|cannot edited|cannot changed|frozen'),
  P('disable', 'disable|grey out|gray out|deactivate|switch off', 'disabled|greyed out|grayed out|greyed|grayed|inactive|switched off|not usable|not fillable|not enterable|not tickable|not active'),
  P('unlock', 'unlock', 'editable|changeable|unlocked|can edited|can changed'),
  P('show', 'show|display|reveal|unhide|only show', 'visible|shown|displayed|appears?|shows? up|show up|pops? up|comes? up|on screen|show'),
  P('require', 'require|ask for|need|demand', 'required|mandatory|obligatory|compulsory|filled in|filled|needed|necessary'),
  P('enable', 'enable|activate|switch on', 'enabled|active|usable|fillable|enterable|tickable|switched on')
];

class Reader {
  ix: Index;
  soft: Soft[] = [];
  fatal: Problem | null = null;
  /** the field the message is about ("About X. When it is ticked, …") */
  topic?: ReaderField;
  topicOf(text: string): ReaderField | null { const f = findField(this.ix, tokens(text, this.ix.words)); return f && 'one' in f ? f.one : null; }
  constructor(public fields: ReaderField[]) { this.ix = index(fields); }

  private targets(text: string, it: ReaderField[] | undefined, pos: number): ReaderField[] | null {
    const ts = tokens(text, this.ix.words).filter((x) => x.t !== 'only');
    if (!ts.length) return null;
    if (ts.every((x) => ['it', 'them', 'that', 'this', 'field', 'one', 'the'].includes(x.t)) && ts.some((x) => ['it', 'them', 'that'].includes(x.t))) return it?.length ? it : null;
    const whole = findField(this.ix, ts);
    if (whole && 'one' in whole) return [whole.one];
    const parts: Tok[][] = [[]];
    for (const x of ts) { if (x.t === 'AND' || x.t === ',') parts.push([]); else parts[parts.length - 1].push(x); }
    const found = parts.filter((p) => p.length).map((p) => ({ p, f: findField(this.ix, p) }));
    if (found.length > 1 && found.every((x) => x.f && 'one' in x.f)) return found.map((x) => (x.f as { one: ReaderField }).one);
    for (const x of found.length > 1 ? found : [{ p: ts, f: whole }]) {
      if (x.f && 'many' in x.f) this.soft.push({ kind: 'ambiguous-field', at: pos, weight: 5, text: say(x.p), message: `"${say(x.p)}" fits more than one field. Did you mean ${x.f.many.map((f) => `"${show(f)}"`).join(' or ')}?`, choices: x.f.many.map(show) });
      else if (!x.f && !x.p.some((y) => isUpper(y.t) && y.t !== 'COP') && content(x.p).length <= 5) this.soft.push({ kind: 'unknown-field', at: pos, weight: 2, text: say(x.p), message: `There is no field called "${say(x.p)}" on this form.` });
    }
    return null;
  }

  private single(ts: Tok[], it: ReaderField[] | undefined, prev: Effect | undefined, pos: number): Clause | null {
    const text = ts.map((x) => (x.q ? `"${x.w}"` : x.w)).join(' ').replace(/\b(?:does|do) not (?:have|need) to\b|\bneed not\b/g, ' not ').replace(/\b(?:must|has to|have to|needs? to|should) be (?:answered|given|provided|entered|completed|filled(?: in| out)?)\b|\bis a must\b|\ba must\b/g, ' required ').replace(MODALS, ' ').replace(/\b(?:any more|anymore|at that point|in both cases|by default|simply)\b/g, ' ').replace(/\b(?:is|are|be|gets|get|becomes|become|to be|stays|stay|goes|go|turns|turn)\b(?= |$)/g, ' ').replace(/(^|\s):(?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim();
    if (!text) return null;
    for (const tx of text.includes('only') ? [text, text.replace(/\bonly\b/g, ' ').replace(/\s+/g, ' ').trim()] : [text]) {
      for (const e of EFFECT_WORDS) {
        for (const re of [new RegExp(`^(?:${e.verb}) (.+)$`), new RegExp(`^(?:make|mark|set|keep|leave) (.+?) (?:as |to )?(?:${e.state})$`), new RegExp(`^(.+?) (?:${e.state})$`)]) {
          const m = tx.match(re);
          if (!m) continue;
          const f = this.targets(m[1].replace(/ only$|^only /, ''), it, pos);
          if (f) return { effect: e.effect, targets: f };
        }
        // "otherwise disabled", "hidden otherwise": the field was named before
        if (it?.length && new RegExp(`^(?:${e.state})$`).test(tx)) return { effect: e.effect, targets: it };
      }
      // a note: "comment - hide", "priority: only show it"
      for (const e of EFFECT_WORDS) { const m = tx.match(new RegExp(`^(.+?) (?:${e.verb})(?: it)?$`)); const f = m && this.targets(m[1], it, pos); if (f) return { effect: e.effect, targets: f }; }
    }
    const only = text.match(/^(.+) only$/);
    if (only) { const f = this.targets(only[1], it, pos); if (f) return { effect: 'show', targets: f }; }
    if (prev) { const f = this.targets(text, it, pos); if (f) return { effect: prev, targets: f }; }
    return null;
  }
  /** "lock A, hide B and require C", "hide A and B", "show A and make it required" */
  effects(ts: Tok[], it?: ReaderField[], prev?: Effect, pos = 0): Clause[] | null {
    let t = ts;
    while (t.length && ['THEN', ',', 'also', 'AND', ':'].includes(t[0].t)) t = t.slice(1);
    while (t.length && [',', ':'].includes(t[t.length - 1].t)) t = t.slice(0, -1);
    if (!t.length) return null;
    const one = this.single(t, it, prev, pos);
    if (one) return [one];
    for (let p = 1; p < t.length - 1; p++) {
      if (t[p].t !== 'AND' && t[p].t !== ',') continue;
      const left = this.single(t.slice(0, p), it, prev, pos);
      if (!left) continue;
      const right = this.effects(t.slice(p + 1), left.targets, left.effect, pos + p + 1);
      if (right) return [left, ...right];
    }
    return null;
  }

  cond(ts: Tok[]): { c: Cond | null; logic: Problem | null } {
    const p = new CondParser(this.ix, ts);
    p.topic = this.topic;
    const c = p.parse();
    if (p.fatal) this.fatal = p.fatal;
    if (!c) this.soft.push(...p.soft);
    return { c, logic: c ? null : p.logic };
  }
}

// ---------- a sentence ----------
const LEAD = /^(?:(?:please|hi|hey|hello|ok|okay|so|basically|just|well|quick one|i want to|i would like to|i need to|we need to|we want to|can you|could you|you should|i want this|i want that|i want|i need this|i need the following|i need that|i need|make sure that|make sure|what i need is that|what i need is|it should work so that)\b[\s,:]*)+/i;
const TRAIL = /(?:[\s,]*\b(?:please|pls|plz|thanks|thank you|for me|thx)\b[\s,!.]*)+$/i;

/** a sentence made only of these words says nothing about the form */
const CHATTER = /^(?:(?:hi|hello|hey|there|team|all|everyone|dear|good|morning|afternoon|evening|hope|you|are|is|well|doing|fine|thanks|thank|a|lot|very|much|many|in|advance|cheers|regards|kind|best|quick|question|about|the|form|this|that|for|my|our|your|small|change|changes|request|please|i|we|need|want|would|like|help|with|so|far|be|great|following|here|one|two|three|things|thing|first|second|also|ok|okay|and|of|it|to|have|some|again|sorry|bother|just|could|can|me|us|out|on|appreciated|really|lovely|day|weekend|nice|see|below|as|discussed)\s*)+$/i;
interface Ctx { cond?: Cond; targets?: ReaderField[]; clauses?: Clause[] }
/** without "then" or a comma, what should happen has to start with an order: "if C hide X" */
const ORDER = /^(?:show|display|reveal|hide|require|make|mark|lock|unlock|freeze|disable|enable|grey|gray|do|ask|need|only|please|set|keep)$/;

function sentence(reader: Reader, text: string, ctx: Ctx, depth = 0): Reading {
  const whole = sentenceOnce(reader, text, ctx);
  if (!whole.problems.length || depth > 2 || !['not-understood', 'unknown-field', 'unknown-option', 'no-effect', 'wrong-type'].includes(whole.problems[0].kind)) return whole;
  // two thoughts in one sentence: "hide A when X is 1, and require B when Y is 2". Both halves have to be whole rules.
  const quoted = text.replace(/"[^"]*"/g, (m) => '\u0002'.repeat(m.length));
  for (const m of quoted.matchAll(/\s*(?:,\s*(?:and|but)\b|\band\b|\bbut\b|,)\s*/gi)) {
    const left = text.slice(0, m.index), right = text.slice(m.index! + m[0].length);
    if (!/\b(?:when|if|unless|once|until|whenever|while|for)\b/i.test(left) || !/\b(?:when|if|unless|once|until|whenever|while|for)\b/i.test(right)) continue;
    const c1: Ctx = { ...ctx };
    const a = sentenceOnce(reader, left, c1);
    if (a.problems.length || !a.rules.length) continue;
    const b = sentence(reader, right, c1, depth + 1);
    if (b.problems.length || !b.rules.length) continue;
    Object.assign(ctx, c1);
    return { rules: [...a.rules, ...b.rules], problems: [] };
  }
  return whole;
}
function sentenceOnce(reader: Reader, text: string, ctx: Ctx): Reading {
  const problems: Problem[] = [];
  const fail = (kind: ProblemKind, message: string, t = text): Reading => ({ rules: [], problems: [{ kind, text: t.trim(), message }] });
  let s = text.trim().replace(/[.!?]+$/, '');
  for (let i = 0; i < 3; i++) s = s.replace(LEAD, '').replace(TRAIL, '');
  const question = /^(?:what|why|which|who|where|explain|how|is it|does|difference)\b/i.test(s) || /\?\s*$/.test(text);
  const notRule = () => fail('not-a-rule', 'This looks like a question, not a rule. A rule says what happens to a field and when, for example "show the comment when priority is critical".');
  s = s.replace(/\s*\((?:read[- ]?only|either one(?: is enough)?|either(?: of them)?|both(?: of (?:those|them))?(?: together)?|both included|inclusive|or both|[ab]|i{1,3}|\d)\)/gi, '').replace(/,?\s*\b(?:both included|both inclusive|inclusive)\b/gi, '');
  let ts = tokens(s, reader.ix.words);
  if (!ts.length) return { rules: [], problems: [] };
  reader.soft = [];
  reader.fatal = null;
  if (/\b(?:no wait|i mean|i meant|scratch that|actually no|make that|correction|on second thought|or rather)\b/i.test(s)) return fail('not-understood', 'It looks as if you corrected yourself in the middle. Write only the final version, so that nothing of the first try is taken by mistake.');
  let logic: Problem | null = null;
  const cond = (x: Tok[]) => { const r = reader.cond(x); if (r.logic) logic = r.logic; return r.c; };

  // "…, otherwise hide it"
  let tail: Tok[] | null = null;
  const o = ts.findIndex((x, i) => x.t === 'OTHERWISE' && i < ts.length - 1 && !(x.w === 'else' && ['something', 'anything', 'someone', 'somebody', 'everything', 'nothing', 'OR'].includes(ts[i - 1]?.t)));
  if (o > 0) { tail = ts.slice(o + 1); ts = ts.slice(0, o); while (ts.length && ts[ts.length - 1].t === ',') ts = ts.slice(0, -1); }
  const thatCase = ts.some((x) => x.t === 'THATCASE') || ts[0]?.t === 'THEN' || ts[ts.length - 1]?.t === 'THEN' || ts.some((x) => ['also', 'too'].includes(x.t)) || / as well$/.test(s);
  ts = ts.filter((x) => x.t !== 'THATCASE');
  while (ts.length > 1 && (ts[0].t === 'also' || ts[0].t === ',')) ts = ts.slice(1);
  while (ts.length > 1 && ['THEN', 'too', ','].includes(ts[ts.length - 1].t)) ts = ts.slice(0, -1);

  // "Otherwise disabled." / "Hidden otherwise." as a sentence of its own, after a rule
  if (ctx.cond && ctx.clauses && ts.length > 1 && (ts[0].t === 'OTHERWISE' || ts[ts.length - 1].t === 'OTHERWISE')) {
    const other = reader.effects(ts.filter((x) => x.t !== 'OTHERWISE' && x.t !== ','), ctx.targets);
    if (other) {
      const rules: ReadRule[] = [];
      for (const cl of other) for (const f of cl.targets) {
        if (ctx.clauses.some((c) => c.targets.includes(f) && OPPOSITE[c.effect] === cl.effect)) continue;
        const [property, neg] = PROPERTY[cl.effect]; const said = not(ctx.cond);
        rules.push({ target: f.key, effect: cl.effect, said, property, when: neg ? not(said) : said });
      }
      return { rules, problems };
    }
  }
  if (ts[0].t === 'for' && ts.length > 2) ts = [{ t: 'WHEN', w: 'for' }, ...ts.slice(1)]; // "For critical ones, disable …"
  type Hit = { clauses: Clause[]; c: Cond; then?: { clauses: Clause[]; c: Cond } };
  let hit: Hit | null = null;
  const MARK = new Set(['WHEN', 'UNLESS', 'UNTIL', 'AFTER']);
  const flip = (m: string, c: Cond) => (m === 'UNLESS' || m === 'UNTIL' ? not(c) : c);
  const noOnly = (x: Tok[]) => x.filter((y) => y.t !== 'only');
  const n = ts.length;

  // 1. the condition first: "when C, E" / "if C then E" / "if C E"
  if (!hit && MARK.has(ts[0].t)) {
    const rest = ts.slice(1);
    const seps = rest.map((x, i) => (['THEN', ',', ':'].includes(x.t) ? i : -1)).filter((i) => i > 0);
    const found: Hit[] = [];
    for (const p of seps) {
      if (['AND', 'OR'].includes(rest[p + 1]?.t)) continue; // ", and …" goes on with the condition
      const c = cond(noOnly(rest.slice(0, p)));
      const clauses = c && reader.effects(rest.slice(p + 1), ctx.targets, undefined, p);
      if (c && clauses) found.push({ clauses, c: flip(ts[0].t, c) });
    }
    const same = (a: Hit, b: Hit) => JSON.stringify([a.c, a.clauses.map((x) => [x.effect, x.targets.map((f) => f.key)])]) === JSON.stringify([b.c, b.clauses.map((x) => [x.effect, x.targets.map((f) => f.key)])]);
    if (found.length > 1 && !found.every((x) => same(x, found[0]))) return fail('ambiguous-logic', 'I can read this in two ways: it is not clear where the condition ends and what should happen begins. Put "then" between the two.');
    hit = found[0] || null;
    for (let p = 1; p < rest.length && !hit; p++) {
      if (seps.includes(p) || !ORDER.test(rest[p].w)) continue;
      const c = cond(noOnly(rest.slice(0, p)));
      const clauses = c && reader.effects(rest.slice(p), ctx.targets, undefined, p);
      if (c && clauses) hit = { clauses, c: flip(ts[0].t, c) };
    }
  }
  // 2. the condition last: "E when C", also "E when C and make it required"
  if (!hit) {
    for (let m = 1; m < n - 1 && !hit; m++) {
      if (!MARK.has(ts[m].t)) continue;
      const clauses = (ts[m - 1].t === 'only' && m > 1 ? reader.effects(ts.slice(0, m - 1), ctx.targets) : null) || reader.effects(ts.slice(0, m), ctx.targets);
      if (!clauses) continue;
      const right = noOnly(ts.slice(m + 1));
      const c = cond(right);
      if (c) { hit = { clauses, c: flip(ts[m].t, c) }; break; }
      for (let p = right.length - 2; p > 0 && !hit; p--) {
        if (right[p].t !== 'AND' && right[p].t !== ',') continue;
        const more = reader.effects(right.slice(p + 1), clauses[clauses.length - 1].targets);
        if (!more) continue;
        const c2 = cond(right.slice(0, p));
        if (!c2 || ts[m].t === 'UNLESS') continue; // "X unless C, and Y": it is not clear when Y applies
        // "disabled until C, then enable it": what comes after holds once C is true
        hit = ts[m].t === 'UNTIL' ? { clauses, c: not(c2), then: { clauses: more, c: c2 } } : { clauses: [...clauses, ...more], c: c2 };
      }
    }
  }
  // 3. no "when" at all: "C -> E", "C: E", "C = E", "C then E", "E for C", "C E"
  if (!hit && !MARK.has(ts[0].t)) {
    const seps = ts.map((x, i) => (['THEN', ':', '=', ','].includes(x.t) ? i : -1)).filter((i) => i > 0);
    for (const p of seps) {
      const c = cond(ts.slice(0, p));
      if (!c) continue;
      const clauses = reader.effects(ts.slice(p + 1), ctx.targets, undefined, p);
      if (clauses) { hit = { clauses, c }; break; }
    }
    for (let p = 1; p < n - 1 && !hit; p++) {
      if (ts[p].t !== 'for') continue;
      const clauses = reader.effects(ts.slice(0, p), ctx.targets);
      const c = clauses && cond(noOnly(ts.slice(p + 1)));
      if (clauses && c) hit = { clauses, c };
    }
    for (let p = 1; p < n && !hit && !seps.length; p++) {
      if (!ORDER.test(ts[p].w)) continue;
      const c = cond(ts.slice(0, p));
      const clauses = c && reader.effects(ts.slice(p), ctx.targets, undefined, p);
      if (c && clauses) hit = { clauses, c };
    }
  }
  // 4. an effect alone that points back: "Also hide B in that case."
  if (!hit) {
    const clauses = reader.effects(ts, ctx.targets);
    if (clauses && thatCase && ctx.cond) hit = { clauses, c: ctx.cond };
    else if (question) return notRule();
    else if (clauses) return fail('no-condition', `I understood "${clauses.map((c) => `${c.effect} ${c.targets.map(show).join(', ')}`).join('; ')}", but not when. Add the condition, for example "… when <field> is <value>".`);
  }
  if (reader.fatal) return { rules: [], problems: [reader.fatal] };
  if (!hit) {
    if (question) return notRule();
    if (logic) return { rules: [], problems: [logic] };
    const best = [...reader.soft].sort((a, b) => b.weight - a.weight || b.at - a.at)[0];
    if (best) return { rules: [], problems: [{ kind: best.kind, text: best.text, message: best.message, ...(best.choices ? { choices: best.choices } : {}) }] };
    const bare = MARK.has(ts[0].t) ? ts.slice(1) : ts;
    if (reader.cond(noOnly(bare)).c) return fail('no-effect', 'I understood the condition, but not what should happen. Start with show, hide, require, make optional, lock, disable or enable and the field.');
    return fail('not-understood', `I did not understand this part: "${s}". A rule needs what happens to which field, and when.`, s);
  }

  // never / always
  const constant = truth(hit.c, reader.fields);
  if (constant !== null) return fail(constant ? 'always' : 'never', constant ? 'This condition is always true, so the rule would not depend on anything. Is that what you mean?' : 'This condition can never be true (for example a value that is two things at once, or a range that is upside down).');

  const everyClause = [...hit.clauses, ...(hit.then?.clauses || [])];
  for (const f of everyClause.flatMap((c) => c.targets)) for (const l of leavesOf(hit.c)) {
    const src = reader.fields.find((x) => x.key === l.field);
    if (src?.list && src.list !== f.list) return fail('out-of-reach', `"${show(src)}" sits in a list row, and a rule on "${show(f)}" cannot read it: a rule only sees the fields of its own row and the fields outside every list.`, show(src));
  }
  for (const cl of everyClause) for (const f of cl.targets) {
    if (NO_VALUE.has(f.type) && cl.effect !== 'show' && cl.effect !== 'hide') return fail('wrong-type', `"${show(f)}" is ${f.type === 'group' ? 'a group' : 'not a field that takes a value'}: it can be shown or hidden, but not made required, locked or disabled. Name the fields inside it.`, show(f));
  }
  const rules: ReadRule[] = [];
  const add = (effect: Effect, f: ReaderField, said: Cond) => { const [property, neg] = PROPERTY[effect]; rules.push({ target: f.key, effect, said, property, when: neg ? not(said) : said }); };
  for (const cl of hit.clauses) for (const f of cl.targets) add(cl.effect, f, hit.c);
  if (hit.then) for (const cl of hit.then.clauses) for (const f of cl.targets) add(cl.effect, f, hit.then.c);
  if (tail) {
    const main = hit.clauses.flatMap((c) => c.targets);
    const other = reader.effects(tail, main);
    if (!other) { problems.push({ kind: 'not-understood', text: say(tail), message: `I did not understand what should happen otherwise: "${say(tail)}".` }); return { rules: [], problems }; }
    for (const cl of other) for (const f of cl.targets) {
      const same = hit.clauses.find((c) => c.targets.includes(f) && OPPOSITE[c.effect] === cl.effect);
      if (!same) add(cl.effect, f, not(hit.c)); // the opposite on the same field is what the rule does anyway
    }
  }
  ctx.cond = hit.c;
  ctx.targets = hit.clauses.flatMap((c) => c.targets);
  ctx.clauses = hit.clauses;
  return { rules, problems };
}

/** A whole message: one or more sentences. A sentence that is not understood is reported; the others still count. */
export function readRequest(text: string, fields: ReaderField[]): Reading {
  const reader = new Reader(fields);
  const out: Reading = { rules: [], problems: [] };
  const ctx: Ctx = {};
  // a full stop between digits is a decimal point, not the end of a sentence
  const hide = (m: string) => m.replace(/[.!?;\n]/g, (c) => String.fromCharCode(0xe000 + c.charCodeAt(0)));
  const back = (p: string) => p.replace(/[\ue000-\ue0ff]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xe000));
  const parts = text.replace(/[“”]/g, '"').replace(/"[^"]*"/g, hide).replace(/\?\s+(then|so)\b/gi, ', then').replace(/(\d)\.(\d)/g, '$1\u0001$2').split(/(?:[.!?;]+(?:\s+|$)|\n+)/).map((p) => back(p.replace(/\u0001/g, '.')).trim()).filter(Boolean);
  for (const p of parts) {
    if (CHATTER.test(p.replace(/[,:!]/g, ' ').replace(/\s+/g, ' ').trim())) continue; // "Hi team, hope you are well", "Thanks a lot"
    const about = p.match(/^(?:look at|about|regarding|concerning|on|for)\s+(.+)$/i);
    const topic = about && reader.topicOf(about[1]);
    if (topic) { reader.topic = topic; continue; }
    const r = sentence(reader, p.replace(/^(?:and|also)\b[\s,]*/i, (m) => (/also/i.test(m) ? 'also ' : '')), ctx);
    for (const x of r.rules) if (!out.rules.some((y) => y.target === x.target && y.property === x.property && condToFeel(y.when, fields) === condToFeel(x.when, fields))) out.rules.push(x);
    out.problems.push(...r.problems);
  }
  if (!parts.length) out.problems.push({ kind: 'not-understood', text: '', message: 'Write what should happen to which field, and when.' });
  if (parts.length && !out.rules.length && !out.problems.length) out.problems.push({ kind: 'not-a-rule', text: text.trim(), message: 'There is no rule in this. A rule says what happens to a field and when, for example "show the comment when priority is critical".' });
  if (out.problems.length && out.rules.length) { out.partial = out.rules; out.rules = []; }
  return out;
}

// ---------- the tree as a value: evaluate, check, write ----------
const blank = (v: unknown) => v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length);
/** The condition tree in plain JavaScript (for a preview table, and for the never/always check). */
export function holds(c: Cond, data: Record<string, unknown>, now = Date.now()): boolean {
  if ('and' in c) return c.and.every((x) => holds(x, data, now));
  if ('or' in c) return c.or.some((x) => holds(x, data, now));
  if ('not' in c) return !holds(c.not, data, now);
  const x = data[c.field] as any;
  const time = (v: unknown) => new Date(String(v)).getTime();
  switch (c.op) {
    case 'eq': return x === c.value;
    case 'in': return (c.value as unknown[]).includes(x);
    case 'gt': return typeof x === 'number' && x > (c.value as number);
    case 'ge': return typeof x === 'number' && x >= (c.value as number);
    case 'lt': return typeof x === 'number' && x < (c.value as number);
    case 'le': return typeof x === 'number' && x <= (c.value as number);
    case 'empty': return blank(x);
    case 'filled': return !blank(x);
    case 'on': return x === true;
    case 'off': return x !== true;
    case 'has': return Array.isArray(x) && x.includes(c.value);
    case 'past': return !blank(x) && time(x) < now;
    case 'future': return !blank(x) && time(x) > now;
    case 'before': return !blank(x) && !blank(data[c.value as string]) && time(x) < time(data[c.value as string]);
    case 'after': return !blank(x) && !blank(data[c.value as string]) && time(x) > time(data[c.value as string]);
  }
}
export const leavesOf = (c: Cond): Leaf[] => ('and' in c ? c.and.flatMap(leavesOf) : 'or' in c ? c.or.flatMap(leavesOf) : 'not' in c ? leavesOf(c.not) : [c]);

/** Values worth trying for a field, given the tests on it. */
export function valuesToTry(f: ReaderField, tests: Leaf[]): unknown[] {
  const opts = (f.options || []).map((o) => o.value);
  if (f.type === 'checkbox') return [true, false];
  if (f.type === 'number') { const s = new Set<unknown>([null]); tests.forEach((l) => (Array.isArray(l.value) ? l.value : [l.value]).forEach((n) => typeof n === 'number' && [n - 1, n, n + 1].forEach((x) => s.add(x)))); if (s.size === 1) s.add(1); return [...s]; }
  if (f.type === 'datetime') return [null, '2001-01-01', '2002-02-02', '2998-01-01', '2999-02-02'];
  if (isList(f)) { const named = [...new Set(tests.map((l) => l.value).filter((v) => opts.includes(v)))]; return [[], ...named.map((v) => [v]), ...opts.slice(0, 6).map((v) => [v]), ...(named.length > 1 ? [named] : [])]; }
  if (opts.length) return [...new Set([...tests.flatMap((l) => (Array.isArray(l.value) ? l.value : [l.value])).filter((v) => opts.includes(v)), ...opts.slice(0, 8)]), null];
  return [null, 'text', ...new Set(tests.flatMap((l) => (Array.isArray(l.value) ? l.value : [l.value])).filter((v) => typeof v === 'string'))];
}
/** true / false when the condition has the same answer for every value tried, else null */
function truth(c: Cond, fields: ReaderField[]): boolean | null {
  const ls = leavesOf(c);
  const keys = [...new Set(ls.flatMap((l) => (l.op === 'before' || l.op === 'after' ? [l.field, String(l.value)] : [l.field])))];
  let rows: Record<string, unknown>[] = [{}];
  for (const k of keys) {
    const f = fields.find((x) => x.key === k);
    if (!f) return null;
    const vals = valuesToTry(f, ls.filter((l) => l.field === k));
    rows = rows.flatMap((r) => vals.map((v) => ({ ...r, [k]: v }))).slice(0, 4000);
  }
  const first = holds(c, rows[0]);
  return rows.every((r) => holds(c, r) === first) ? first : null;
}

/**
 * FEEL for a condition tree (without "="). Every test is guarded, so the result is always true or
 * false, never null: it means the same as a unary test (conditional.hide, readonly) and as a value.
 * `target`: the field the rule goes on; a field in the same list row is read as this.key.
 */
export function condToFeel(c: Cond, fields: ReaderField[], target?: string): string {
  const list = fields.find((f) => f.key === target)?.list;
  const name = (key: string) => { const f = fields.find((x) => x.key === key); return f?.list && f.list === list ? `this.${key}` : key; };
  const lit = (v: unknown) => (typeof v === 'number' || typeof v === 'boolean' ? String(v) : JSON.stringify(String(v)));
  const go = (x: Cond, top: boolean): string => {
    if ('and' in x) { const s = x.and.map((y) => go(y, false)).join(' and '); return top ? s : `(${s})`; }
    if ('or' in x) { const s = x.or.map((y) => go(y, false)).join(' or '); return top ? s : `(${s})`; }
    if ('not' in x) {
      const y = x.not;
      if (!('and' in y) && !('or' in y) && !('not' in y)) {
        if (y.op === 'eq') return `${name(y.field)} != ${lit(y.value)}`;
        if (y.op === 'empty') return go({ ...y, op: 'filled' }, top);
        if (y.op === 'filled') return go({ ...y, op: 'empty' }, top);
        if (y.op === 'on') return `${name(y.field)} != true`;
        if (y.op === 'off') return `${name(y.field)} = true`;
      }
      return `not(${go(y, true)})`;
    }
    const k = name(x.field);
    const f = fields.find((y) => y.key === x.field);
    const wrap = (s: string) => (top ? s : `(${s})`);
    const moment = (n: string) => `date and time(${n})`;
    switch (x.op) {
      case 'eq': return `${k} = ${lit(x.value)}`;
      case 'in': return `(${k} in (${(x.value as unknown[]).map(lit).join(', ')}))`;
      case 'gt': case 'ge': case 'lt': case 'le': return wrap(`${k} != null and ${k} ${{ gt: '>', ge: '>=', lt: '<', le: '<=' }[x.op]} ${lit(x.value)}`);
      case 'empty': return f && isList(f) ? wrap(`${k} = null or count(${k}) = 0`) : f && (f.type === 'number' || f.type === 'datetime') ? `${k} = null` : wrap(`${k} = null or ${k} = ""`);
      case 'filled': return f && isList(f) ? wrap(`${k} != null and count(${k}) > 0`) : f && (f.type === 'number' || f.type === 'datetime') ? `${k} != null` : wrap(`${k} != null and ${k} != ""`);
      case 'on': return `${k} = true`;
      case 'off': return `${k} != true`;
      case 'has': return wrap(`${k} != null and list contains(${k}, ${lit(x.value)})`);
      case 'past': return wrap(`${k} != null and ${moment(k)} < now()`);
      case 'future': return wrap(`${k} != null and ${moment(k)} > now()`);
      case 'before': case 'after': { const g = name(String(x.value)); return wrap(`${k} != null and ${g} != null and ${moment(k)} ${x.op === 'before' ? '<' : '>'} ${moment(g)}`); }
    }
  };
  return go(c, true);
}

/** The tree in the flat shape of src/assistant/formFile.ts (parts joined by and / or, "and" binds tighter), or null when it does not fit. */
export type FlatOp = 'is' | 'is not' | 'is one of' | 'is none of' | 'is empty' | 'is filled' | 'contains' | 'does not contain' | '>' | '>=' | '<' | '<=' | 'is checked' | 'is not checked' | 'is before now' | 'is after now' | 'is before' | 'is after';
export interface FlatPart { key: string; op: FlatOp; value?: unknown; join: 'and' | 'or' | null }
export function toParts(c: Cond): FlatPart[] | null {
  const POS: Record<LeafOp, FlatOp> = { eq: 'is', in: 'is one of', gt: '>', ge: '>=', lt: '<', le: '<=', empty: 'is empty', filled: 'is filled', on: 'is checked', off: 'is not checked', has: 'contains', past: 'is before now', future: 'is after now', before: 'is before', after: 'is after' };
  const NEG: Partial<Record<LeafOp, FlatOp>> = { eq: 'is not', in: 'is none of', empty: 'is filled', filled: 'is empty', on: 'is not checked', off: 'is checked', has: 'does not contain' };
  type P = Omit<FlatPart, 'join'>;
  // disjunctive normal form: a list of "and" groups
  const dnf = (x: Cond, neg: boolean): P[][] | null => {
    if ('not' in x) return dnf(x.not, !neg);
    if ('and' in x || 'or' in x) {
      const kids = ('and' in x ? x.and : x.or).map((y) => dnf(y, neg));
      if (kids.some((k) => !k)) return null;
      const isAnd = 'and' in x !== neg;
      if (!isAnd) return (kids as P[][][]).flat();
      return (kids as P[][][]).reduce<P[][]>((acc, k) => acc.flatMap((a) => k.map((b) => [...a, ...b])), [[]]);
    }
    const op = neg ? NEG[x.op] : POS[x.op];
    return op ? [[{ key: x.field, op, ...(x.value !== undefined ? { value: x.value } : {}) }]] : null;
  };
  const groups = dnf(c, false);
  if (!groups || groups.length > 6) return null;
  return groups.flatMap((g, gi) => g.map((p, i) => ({ ...p, join: i ? 'and' as const : gi ? 'or' as const : null })));
}

/** a label that can stand without quotes: plain words that mean nothing to the reader */
const PLAIN = /^(?!.*\b(?:and|or|not|no|is|are|if|when|then|only|by|in|on|at|of|for|to|has|have|under|over|above|below|before|after|between|than|set|given|filled|empty|selected|checked|one|both|either|neither|nor|else|otherwise|unless|until|i|this|that|it|me|my|you|need|show|hide|make|still|already|up|down|off|true|false|yes|a|an|the|none|other|sure|more|less|most|least|all|any|some|with|without|from|as|be)\b)[a-z][a-z0-9 ]*$/i;
/** The reading in words, to show before anything is written into the form. */
export function describeRule(r: ReadRule, fields: ReaderField[]): string {
  const f = (k: string) => { const x = fields.find((y) => y.key === k); return x?.label || k; };
  const o = (k: string, v: unknown) => fields.find((y) => y.key === k)?.options?.find((x) => x.value === v)?.label ?? String(v);
  const WORD: Record<LeafOp, string> = { eq: 'is', in: 'is one of', gt: 'is more than', ge: 'is at least', lt: 'is less than', le: 'is at most', empty: 'is empty', filled: 'is filled in', on: 'is checked', off: 'is not checked', has: 'includes', past: 'is in the past', future: 'is in the future', before: 'is before', after: 'is after' };
  const NOT_WORD: Record<LeafOp, string> = { eq: 'is not', in: 'is none of', gt: 'is not more than', ge: 'is not at least', lt: 'is not less than', le: 'is not at most', empty: 'is filled in', filled: 'is empty', on: 'is not checked', off: 'is checked', has: 'does not include', past: 'is not in the past', future: 'is not in the future', before: 'is not before', after: 'is not after' };
  const q = (label: string) => (PLAIN.test(label) ? label : `"${label}"`);
  // "not" goes to the single tests, the way people say it: "Kind is not New", "Kind is none of New, Old"
  const go = (c: Cond, top: boolean, neg = false): string => {
    if ('not' in c) return go(c.not, top, !neg);
    if ('and' in c || 'or' in c) { const and = 'and' in c !== neg; const s = ('and' in c ? c.and : c.or).map((x) => go(x, false, neg)).join(and ? ' and ' : ' or '); return top ? s : `(${s})`; }
    const listed = !!fields.find((y) => y.key === c.field)?.options?.length;
    const v = c.op === 'before' || c.op === 'after' ? q(f(String(c.value))) : Array.isArray(c.value) ? c.value.map((x) => (listed ? q(o(c.field, x)) : `"${x}"`)).join(', ') : c.value === undefined ? '' : typeof c.value === 'number' ? String(c.value) : fields.find((y) => y.key === c.field)?.options ? q(o(c.field, c.value)) : `"${c.value}"`;
    if (neg && (c.op === 'gt' || c.op === 'ge' || c.op === 'lt' || c.op === 'le')) { // not (x < 2) is also true while x is empty: say so
      const s = `${q(f(c.field))} is empty or ${q(f(c.field))} ${WORD[({ gt: 'le', ge: 'lt', lt: 'ge', le: 'gt' } as const)[c.op]]} ${v}`;
      return top ? s : `(${s})`;
    }
    return `${q(f(c.field))} ${(neg ? NOT_WORD : WORD)[c.op]} ${v}`.trim();
  };
  const verb: Record<Effect, string> = { show: 'Show', hide: 'Hide', require: 'Require', optional: 'Make', lock: 'Lock', unlock: 'Unlock', disable: 'Disable', enable: 'Enable' };
  const only = r.effect === 'show' || r.effect === 'enable' || r.effect === 'unlock' || r.effect === 'optional';
  return `${verb[r.effect]} "${f(r.target)}"${r.effect === 'optional' ? ' optional' : ''} ${only ? 'only when' : 'when'} ${go(r.said, true)}`;
}
