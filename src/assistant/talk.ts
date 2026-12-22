/**
 * The second sentence of a conversation: "also when …", "the same for …", "no, the other one", "undo".
 * It changes the rule that was read before; a request that stands on its own is left to the reader.
 * There is no model behind it: a short list of ways to go on, and the reader for everything inside them.
 */
import type { PropertyId } from './roundTrip';
import { NO_VALUE, describeRule, leavesOf, readRequest, type Cond, type Effect, type Leaf, type Problem, type Property, type ReadRule, type ReaderField, type Reading } from './ruleReader';

export interface Open { sentence: string; text: string; choices: string[] }
export interface Talk { /** the rules of the last answer */ rules: ReadRule[]; /** a question that is still open */ open?: Open;
  /** a rule that gives a value or options, on a field of the opened form */ value?: { at: string; property: PropertyId; expression: string; say: string } }
export interface Pick { label: string; /** the message this choice stands for */ say: string }
export type Follow =
  | { kind: 'rules'; rules: ReadRule[]; note: string }
  | { kind: 'choose'; message: string; picks: Pick[] }
  | { kind: 'add'; existing?: 'both' | 'replace' } | { kind: 'undo' }
  | { kind: 'say'; text: string }
  | null;

const PROPERTY: Record<Effect, [Property, boolean]> = { show: ['hide', true], hide: ['hide', false], require: ['required', false], optional: ['required', true], lock: ['readonly', false], unlock: ['readonly', true], disable: ['disabled', false], enable: ['disabled', true] };
const OPPOSITE: Record<Effect, Effect> = { show: 'hide', hide: 'show', require: 'optional', optional: 'require', lock: 'unlock', unlock: 'lock', disable: 'enable', enable: 'disable' };
const not = (c: Cond): Cond => ('not' in c ? c.not : { not: c });
export function makeRule(target: string, effect: Effect, said: Cond): ReadRule {
  const [property, turned] = PROPERTY[effect];
  return { target, effect, said, property, when: turned ? not(said) : said };
}
const both = (kind: 'and' | 'or', a: Cond, b: Cond): Cond => {
  const parts = [a, b].flatMap((c) => (kind === 'and' ? ('and' in c ? c.and : [c]) : 'or' in c ? c.or : [c]));
  return kind === 'and' ? { and: parts } : { or: parts };
};
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

// two fields that are not on the form, to read half a sentence with
const TARGET: ReaderField = { key: 'zz_target', label: 'Zzfield', type: 'textfield' };
const SOURCE: ReaderField = { key: 'zz_source', label: 'Zzswitch', type: 'checkbox' };
const quoted = (f?: ReaderField) => `"${f?.label || f?.key}"`;

export const clean = (s: string) => s.replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/\s+/g, ' ').trim().replace(/[.!…]+$/, '').trim();
const OPENING = /^(?:(?:ok|okay|well|hm+|oh|ah|so|now|then|please|great|good|nice|cool|thanks|thank you|right|alright)\b[ ,.!]*)+/i;
const NO = /^(?:no|nope|nah|wait|sorry|oops|actually|hold on|not quite|wrong)\b[ ,.!-]*/i;

/** "add it", "replace the old rule", "undo": what to do with the last rule. */
export function orderOf(full: string, text = full.replace(OPENING, '').trim() || full): { kind: 'add'; existing?: 'both' | 'replace' } | { kind: 'undo' } | null {
  if (/^(?:yes,? )?(?:add (?:it|them) and )?(?:keep both|keep the old (?:one|rule)|both(?: rules)?)$/i.test(full)) return { kind: 'add', existing: 'both' };
  if (/^(?:yes,? )?(?:add (?:it|them) and )?replace (?:it|the old (?:one|rule))$/i.test(full)) return { kind: 'add', existing: 'replace' };
  if (/^(?:yes|yep|yeah|ok|okay|sure|perfect|great)?[ ,]*(?:(?:please )?(?:do|add|use|apply|take|keep|save|insert) (?:it|that|this|them|both|the rule|the rules)|put (?:it|that|them) (?:in|on|into)\b.*|go ahead|looks (?:good|right|fine)|that'?s (?:it|right|correct|good))(?: (?:to|in|on) (?:my|the|this) form)?(?: please)?$/i.test(full) || /^(?:yes|yep|yeah|perfect|correct|exactly)(?:,? please)?$/i.test(full)) return { kind: 'add' };
  if (/^(?:no[, ]+)?(?:undo|take (?:it|that) back|(?:remove|delete|drop|forget|cancel|discard|scrap) (?:it|that|this|them|the last (?:one|rule)|the rule)|never ?mind|cancel)$/i.test(text)) return { kind: 'undo' };
  return null;
}

export function follow(message: string, talk: Talk, fields: ReaderField[]): Follow {
  const full = clean(message);
  if (!full) return null;
  if (talk.open) { const f = answerOpen(full, talk.open, fields); if (f) return f; }
  if (/^(?:no[, ]+)?(?:undo|take (?:it|that) back)(?: please)?$/i.test(full)) return { kind: 'undo' };
  if (!talk.rules.length) return null;
  let text = full.replace(OPENING, '').trim() || full;

  const order = orderOf(full, text);
  if (order) return order;

  // a whole request of its own is not a follow-up
  const alone = readRequest(text, fields);
  if (alone.rules.length && !alone.problems.length) return null;

  const last = talk.rules[talk.rules.length - 1];
  const labels = talk.rules.map((r) => quoted(fields.find((f) => f.key === r.target)));
  const targets = [...new Set(labels)].join(' and ');
  const changed = (rules: ReadRule[], note: string): Follow => {
    const own = rules.find((r) => leavesOf(r.when).some((l) => l.field === r.target));
    if (own) return { kind: 'say', text: `${quoted(fields.find((f) => f.key === own.target))} cannot decide about itself. Name another field.` };
    return { kind: 'rules', rules, note };
  };

  // --- the other way round
  if (/^(?:no[, ]+)?(?:i (?:mean|meant) |make it |do )?(?:it'?s )?(?:exactly )?(?:the )?(?:opposite|other way (?:a)?round|reverse|contrary)(?: of that)?$/i.test(text) || /^(?:reverse|invert|flip|turn) (?:it|that)(?: (?:a)?round)?$/i.test(text)) {
    return changed(talk.rules.map((r) => makeRule(r.target, OPPOSITE[r.effect], r.said)), 'The other way round:');
  }

  // --- the same for another field
  const more = text.match(/^(?:and |also |now )*(?:do |apply |use |i want |we need )?(?:exactly )?(?:the )?same (?:thing |rule |condition |goes |again )*(?:for|with|to|on|applies to) (.+?)(?: too| as well| also| please)*$/i)
    || text.match(/^(?:and |also |so )*(.+?),? (?:too|as well|also)$/i) || text.match(/^(?:and|also|plus|as well as) (?!when\b|if\b|only\b|unless\b)(.+)$/i) || text.match(/^(?:and )?what about (.+?)\??$/i);
  if (more) {
    const t = targetsOf(more[1], fields);
    if (t.rules.length) return changed(t.rules.flatMap((x) => talk.rules.filter((r, i) => talk.rules.findIndex((y) => same([y.effect, y.said], [r.effect, r.said])) === i).map((r) => makeRule(x.target, r.effect, r.said))), 'The same condition:');
    const many = ambiguous(t, more[1]);
    if (many) return { kind: 'choose', message: many.message, picks: many.choices!.map((c) => ({ label: c, say: `the same for "${c}"` })) };
  }

  // --- another effect, or the same field in a new rule: "make it required instead", "lock it when …"
  const it = /\b(?:it|them|that field|this field|that one|those|these)\b/i;
  if (it.test(text)) {
    const named = readRequest(text.replace(NO, '').replace(it, targets), fields);
    if (named.rules.length && !named.problems.length) return changed(named.rules, 'For the same field:');
    const bare = text.replace(NO, '').replace(/^(?:and|also|rather|just|instead)\b[ ,]*/i, '').replace(/[ ,]+(?:instead|rather|too|as well|also|then)$/i, '');
    const e = readRequest(`${bare.replace(it, quoted(TARGET))} when ${quoted(SOURCE)} is checked`, [...fields, TARGET, SOURCE]);
    if (e.rules.length && !e.problems.length && e.rules.every((r) => r.target === TARGET.key)) {
      return changed(talk.rules.flatMap((r) => e.rules.map((x) => makeRule(r.target, x.effect, r.said))), /\b(?:also|too|as well)\b|^and\b/i.test(text) ? 'One more rule, with the same condition:' : 'Changed:');
    }
  }

  // --- one more condition
  const joined = joinOf(text);
  if (joined) {
    const c = conditionOf(joined.rest, last, fields);
    if (c.cond) {
      const make = (how: 'and' | 'or' | 'not') => talk.rules.map((r) => makeRule(r.target, r.effect, how === 'or' ? both('or', r.said, c.cond!) : both('and', r.said, how === 'not' ? not(c.cond!) : c.cond!)));
      if (joined.how !== 'ask') return changed(make(joined.how), { and: 'Now both must be true:', or: 'Now either one is enough:', not: 'With that exception:' }[joined.how]);
      const [a, o] = [make('and'), make('or')];
      return { kind: 'choose', message: 'Must both be true, or is one of them enough?', picks: [{ label: 'Both must be true', say: a.map((r) => describeRule(r, fields)).join('. ') }, { label: 'One is enough', say: o.map((r) => describeRule(r, fields)).join('. ') }] };
    }
    const many = ambiguous(c.reading);
    if (many) return { kind: 'choose', message: many.message, picks: many.choices!.map((x) => ({ label: x, say: text.replace(new RegExp(escape(many.text.replace(/^(?:the|a|an|my) /i, '')), 'i'), `"${x}"`) })) };
    if (c.reading.problems[0]) return { kind: 'say', text: c.reading.problems[0].message };
  }

  // --- a correction: "no, when …", "I meant …", "not X but Y", "Y instead of X", "change X to Y"
  const fix = correctionOf(text);
  if (fix) {
    const whole = readRequest(fix.to, fields);
    if (whole.rules.length && !whole.problems.length) return changed(whole.rules, 'Corrected:');
    const found = candidates(fix, talk, fields);
    if (found.length === 1) return changed(found[0], 'Corrected:');
    if (found.length > 1) return { kind: 'choose', message: 'What should change?', picks: found.slice(0, 5).map((rules) => { const say = rules.map((r) => describeRule(r, fields)).join('. '); return { label: say, say }; }) };
    return { kind: 'say', text: `I did not find "${fix.to}" on this form. Use the name of a field or an option, or say the whole rule again.` };
  }
  return null;
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const ambiguous = (r: Reading, _of?: string): Problem | undefined => r.problems.find((p) => (p.choices?.length || 0) > 1);
const targetsOf = (phrase: string, fields: ReaderField[]) => {
  const r = readRequest(`hide ${phrase} when ${quoted(SOURCE)} is checked`, [...fields, SOURCE]);
  return r.problems.length ? { rules: [], problems: r.problems } : r;
};

/** What the words after "also when" say; "or closed" borrows the field of the condition before. */
function conditionOf(phrase: string, last: ReadRule, fields: ReaderField[]): { cond?: Cond; reading: Reading } {
  const all = [...fields.filter((f) => f.key !== TARGET.key), TARGET];
  const read = (p: string) => readRequest(`hide ${quoted(TARGET)} when ${p}`, all);
  const ok = (r: Reading) => r.rules.length === 1 && !r.problems.length && r.rules[0].target === TARGET.key;
  const reading = read(phrase);
  if (ok(reading)) return { cond: reading.rules[0].said, reading };
  const short = phrase.replace(/^(?:it|that|this)(?:'s| is| has| was)?\s+/i, '').replace(/^(?:is|=)\s+/i, '');
  for (const l of [...leavesOf(last.said)].reverse()) {
    const f = fields.find((x) => x.key === l.field);
    if (!f || NO_VALUE.has(f.type)) continue;
    const r = read(`${quoted(f)} is ${short}`);
    if (ok(r) && leavesOf(r.rules[0].said).every((x) => x.field === f.key)) return { cond: r.rules[0].said, reading: r };
  }
  return { reading };
}

type How = 'and' | 'or' | 'not' | 'ask';
/** How a further condition is tied to the first one. "also when" adds a case, "but only when" narrows it. */
function joinOf(text: string): { how: How; rest: string } | null {
  const T: [RegExp, How][] = [
    [/^(?:and |but |also )*(?:not (?:when|if)|unless|except (?:when|if)|excluding when|but not (?:when|if)) (.+)$/i, 'not'],
    [/^(?:and |but |also )*(?:only (?:when|if)|provided(?: that)?|as long as|it must also be that) (.+)$/i, 'and'],
    [/^(?:and|but) (?:only|just) (?:when|if) (.+)$/i, 'and'],
    [/^(?:or|or else|or also|or even)(?: (?:when|if))? (.+)$/i, 'or'],
    [/^(?:and )?(?:also|too|as well|additionally|in addition|likewise)[, ]*(?:when|if) (.+)$/i, 'or'],
    [/^(?:and|plus) (?:when|if) (.+)$/i, 'ask'],
    [/^(?:and|also|plus|but) (.+)$/i, 'and']
  ];
  for (const [re, how] of T) { const m = text.match(re); if (m) return { how, rest: m[1].replace(/ (?:too|as well|also)$/i, '') }; }
  return null;
}

interface Fix { to: string; from?: string }
function correctionOf(text: string): Fix | null {
  const strip = (s: string) => s.replace(/^(?:the|a|an|to|for|with)\s+/i, '').replace(/^["']|["']$/g, '').trim();
  const no = NO.test(text);
  const t = text.replace(NO, '').replace(/^(?:i (?:meant|mean|said|wanted|want)|it (?:should|must) (?:be|say)|make (?:it|that)|should be|rather|use|take|try)\s+/i, '').trim();
  let m = t.match(/^(?:change|replace|swap|switch) (.+?) (?:to|with|by|for|into) (.+)$/i);
  if (m) return { from: strip(m[1]), to: strip(m[2]) };
  m = t.match(/^(.+?),? (?:instead of|rather than|and not|not) (.+)$/i);
  if (m) return { to: strip(m[1]), from: strip(m[2]) };
  m = text.replace(/^(?:no|nope|sorry|wait|actually)\b[ ,]*/i, '').match(/^not (.+?)(?:,| but| -|;) ?(?:but )?(.+)$/i);
  if (m) return { from: strip(m[1]), to: strip(m[2]) };
  m = t.match(/^(.+?),? instead$/i);
  if (m) return { to: strip(m[1]) };
  if ((no || t !== text) && t) return { to: strip(t) };
  return null;
}

const words = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const near = (a: string | undefined, b: string) => { const x = words(a || ''), y = words(b); return !!x && !!y && (x === y || ` ${x} `.includes(` ${y} `) || ` ${y} `.includes(` ${x} `)); };

/** Every place in the last rules where the corrected word could go. */
function candidates(fix: Fix, talk: Talk, fields: ReaderField[]): ReadRule[][] {
  const out: ReadRule[][] = [];
  const push = (rules: ReadRule[]) => { if (!same(rules, talk.rules) && !out.some((o) => same(o, rules)) && !rules.some((r) => leavesOf(r.when).some((l) => l.field === r.target))) out.push(rules); };
  const label = (key: string) => fields.find((f) => f.key === key)?.label || key;
  const optionLabel = (key: string, v: unknown) => fields.find((f) => f.key === key)?.options?.find((o) => o.value === v)?.label ?? String(v);
  const swap = (from: Leaf, to: Cond) => { const go = (c: Cond): Cond => ('and' in c ? { and: c.and.map(go) } : 'or' in c ? { or: c.or.map(go) } : 'not' in c ? { not: go(c.not) } : c === from ? to : c); return go; };
  const whole = conditionOf(fix.to.replace(/^(?:only )?(?:when|if) /i, ''), talk.rules[talk.rules.length - 1], fields);
  const leaves = [...new Map(talk.rules.flatMap((r) => leavesOf(r.said)).map((l) => [JSON.stringify(l), l])).values()];

  // a whole new condition: "no, when days is more than 5"
  if (/^(?:only )?(?:when|if) /i.test(fix.to) && whole.cond) { push(talk.rules.map((r) => makeRule(r.target, r.effect, whole.cond!))); return out; }

  for (const l of leaves) {
    const f = fields.find((x) => x.key === l.field);
    if (!f) continue;
    const put = (to: Cond) => push(talk.rules.map((r) => makeRule(r.target, r.effect, swap(leavesOf(r.said).find((x) => same(x, l)) || l, to)(r.said))));
    // another value of the same field
    const values = Array.isArray(l.value) ? l.value : [l.value];
    const old = fix.from ? values.filter((v) => near(optionLabel(l.field, v), fix.from!) || String(v) === fix.from) : values;
    if (l.value !== undefined && old.length) {
      const r = conditionOf(fix.to, { ...talk.rules[0], said: l }, fields).cond;
      if (r && 'op' in r && r.field === l.field && r.op === 'eq' && ['eq', 'in', 'has'].includes(l.op)) put(l.op === 'in' ? { ...l, value: old.length < values.length ? values.map((v) => (old.includes(v) ? r.value : v)) : [r.value] } : { ...l, value: r.value });
      const n = fix.to.match(/^-?\d+(?:\.\d+)?$/);
      if (n && typeof l.value === 'number') put({ ...l, value: Number(n[0]) });
    }
    // the same test on another field
    if (!fix.from || near(label(l.field), fix.from)) {
      for (const x of targetsOf(fix.to, fields).rules) {
        const g = fields.find((y) => y.key === x.target)!;
        if (g.key === l.field || NO_VALUE.has(g.type)) continue;
        const value = Array.isArray(l.value) ? l.value.map((v) => optionLabel(l.field, v)).join(', ') : l.value === undefined ? '' : optionLabel(l.field, l.value);
        const WORD: Partial<Record<Leaf['op'], string>> = { eq: 'is', in: 'is one of', gt: 'is more than', ge: 'is at least', lt: 'is less than', le: 'is at most', empty: 'is empty', filled: 'is filled in', on: 'is checked', off: 'is not checked', has: 'contains' };
        const c = WORD[l.op] ? conditionOf(`${quoted(g)} ${WORD[l.op]} ${value}`.trim(), talk.rules[0], fields).cond : undefined;
        if (c && leavesOf(c).every((y) => y.field === g.key)) put(c);
      }
    }
  }
  // another field to change
  for (const r of talk.rules) {
    if (fix.from && !near(label(r.target), fix.from)) continue;
    const t = targetsOf(fix.to, fields).rules;
    if (t.length) push(talk.rules.flatMap((y) => (y === r ? t.map((x) => makeRule(x.target, y.effect, y.said)) : [y])));
  }
  return out;
}

const NTH: [RegExp, number][] = [[/\b(?:first|1st)\b|^(?:number |option )?(?:1|one)$/i, 0], [/\b(?:second|2nd)\b|^(?:number |option )?(?:2|two)$/i, 1], [/\b(?:third|3rd)\b|^(?:number |option )?(?:3|three)$/i, 2], [/\b(?:fourth|4th)\b|^(?:number |option )?(?:4|four)$/i, 3], [/\blast\b/i, -1]];
/** The reply to "Did you mean A or B?" */
function answerOpen(text: string, open: Open, fields: ReaderField[]): Follow {
  const t = text.replace(OPENING, '').replace(/^(?:i mean[t]?|it'?s|use|take|the one|yes)[ ,]+/i, '').replace(/^the\s+/i, '').trim();
  const put = (c: string) => { const at = open.sentence.toLowerCase().indexOf(open.text.toLowerCase()); return at < 0 || !open.text ? null : `${open.sentence.slice(0, at)}"${c}"${open.sentence.slice(at + open.text.length)}`; };
  const read = (list: string[]): Follow => {
    const all = list.map(put);
    if (all.some((s) => !s)) return null;
    const r = all.map((s) => readRequest(s!, fields));
    return r.every((x) => x.rules.length && !x.problems.length) ? { kind: 'rules', rules: r.flatMap((x) => x.rules), note: '' } : null;
  };
  if (/^(?:both|all|all of them|every one|each)$/i.test(t)) return read(open.choices);
  if (/^(?:neither|none|none of them|something else)$/i.test(t)) return { kind: 'say', text: 'Then say the rule again, with the name as it is written on the form.' };
  const exact = open.choices.filter((c) => words(c) === words(t));
  const part = exact.length ? exact : open.choices.filter((c) => near(c, t));
  if (part.length === 1) return read(part);
  // words that only one of the choices has: "the home one"
  const own = words(t).split(' ').filter((w) => open.choices.filter((c) => ` ${words(c)} `.includes(` ${w} `)).length === 1);
  const by = [...new Set(own.map((w) => open.choices.find((c) => ` ${words(c)} `.includes(` ${w} `))!))];
  if (by.length === 1 && words(t).split(' ').length <= 5) return read(by);
  if (words(t).split(' ').length <= 4) for (const [re, n] of NTH) if (re.test(t)) { const c = open.choices.at(n); return c ? read([c]) : null; }
  return null;
}
