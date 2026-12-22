/**
 * The Persian side of the conversation: the second sentence («یا وقتی ...», «همین برای ... هم», «برگردان»),
 * small talk, and questions about the opened form. Same shapes as talk.ts and about.ts.
 * No model behind it: a short list of ways to go on, and the Persian reader for everything inside them.
 * When a message fits none of them the answer is null; when it fits two, it asks.
 */
import { componentAt, nameIn, nameOf, rulesIn, sourcesFor, type FormField, type OpenForm } from './formFile';
import { feelToCond } from './feelToCond';
import { wordsOf } from './formSentence';
import { leavesOf, readRequest, type Cond, type Effect, type Leaf, type ReadRule, type ReaderField, type Reading } from './ruleReader';
import { describeRuleFa, isPersian, normFa, readRequestFa } from './ruleReaderFa';
import { makeRule, type Follow, type Open, type Talk } from './talk';
import { plain, unguarded } from './about';

const OPPOSITE: Record<Effect, Effect> = { show: 'hide', hide: 'show', require: 'optional', optional: 'require', lock: 'unlock', unlock: 'lock', disable: 'enable', enable: 'disable' };
const not = (c: Cond): Cond => ('not' in c ? c.not : { not: c });
const both = (kind: 'and' | 'or', a: Cond, b: Cond): Cond => {
  const parts = [a, b].flatMap((c) => (kind === 'and' ? ('and' in c ? c.and : [c]) : 'or' in c ? c.or : [c]));
  return kind === 'and' ? { and: parts } : { or: parts };
};
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
// two fields that are not on the form, to read half a sentence with
const TARGET: ReaderField = { key: 'zz_target', label: 'Zzfield', type: 'textfield' };
const SOURCE: ReaderField = { key: 'zz_source', label: 'Zzswitch', type: 'checkbox' };
const q = (s?: string) => `«${s}»`;
const name = (f?: ReaderField) => q(f?.label || f?.key);

/** one spelling, no end marks; patterns below are written in this spelling (ا for آ, no half-space) */
const tidy = (s: string) => normFa(s).replace(/\s+/g, ' ').trim().replace(/[.!…,;]+$/, '').trim();
const OPENING = /^(?:(?:خب|باشه|اوکی|ok|عالی|عالیه|خوبه|ممنون|مرسی|لطفا|حالا|پس|اها)(?: |,|$)+)+/;
const NO = /^(?:نه|نخیر|اشتباه شد|اشتباهه|ببخشید|صبر کن)(?: |,|$)+/;
const IT = /(?:^| )(?:اونو|اینو|اون رو|اون را|ان را|این رو|این را|همین فیلد رو|همین فیلد را|همون رو|اون|این)(?= |$)/;

/** «اضافه کن», «هر دو بماند», «جایگزین قبلی شود», «برگردان»: what to do with the last rule. */
export function orderOfFa(message: string): { kind: 'add'; existing?: 'both' | 'replace' } | { kind: 'undo' } | null {
  const full = tidy(message), text = full.replace(OPENING, '').trim() || full;
  const yes = '(?:(?:بله|اره|باشه|اوکی|حتما|درسته|خوبه|ok)[ ,]*)?';
  if (new RegExp(`^${yes}(?:هر ?دو(?: ?تا)?(?: (?:رو|را))?(?: (?:بماند|بمونه|بمونن|بمانند|باشه|باشد|نگه دار))?|قبلی (?:رو |را )?(?:هم )?(?:نگه دار|بمونه|بماند)|جفتش(?:ون)?(?: بمونه)?)$`).test(text)) return { kind: 'add', existing: 'both' };
  if (new RegExp(`^${yes}(?:جایگزین(?:ش)? (?:قبلی )?(?:کن|شود|بشه|شه)|جایگزین قبلی(?: (?:کن|شود|بشه))?|قبلی (?:رو|را) (?:عوض|پاک|حذف) کن|به جای قبلی(?: (?:بذار|بگذار))?|عوضش کن)$`).test(text)) return { kind: 'add', existing: 'replace' };
  if (/^(?:نه[ ,]*)?(?:برگردان|برگردون|برش گردون|برگردونش|پاکش کن|حذفش کن|پاک کن|حذف کن|لغو|لغوش کن|لغو کن|ولش کن|بیخیال|بی خیال|نمیخوام|نمی خوام|نمیخواهم|undo)$/.test(text)) return { kind: 'undo' };
  if (new RegExp(`^(?:${yes}(?:(?:اضافه|اضاف)(?:ش)? کن(?:ش)?|بذارش|بگذارش|بزارش|بذار|بگذار|اعمالش کن|اعمال کن|ثبتش کن|ثبت کن|ذخیره(?:ش)? کن|همین خوبه|همین درسته|همینه|همینو بذار|برو|انجامش بده)(?: (?:به|تو|توی|در) فرم)?|بله|اره|درسته|همینه)$`).test(text)) return { kind: 'add' };
  return null;
}

const read = (text: string, fields: ReaderField[]): Reading => (isPersian(text) ? readRequestFa(text, fields) : readRequest(text, fields));
const whole = (r: Reading) => r.rules.length > 0 && !r.problems.length;

export function followFa(message: string, talk: Talk, fields: ReaderField[]): Follow {
  const full = tidy(message);
  if (!full) return null;
  if (talk.open) { const f = answerOpen(full, talk.open, fields); if (f) return f; }
  const order = orderOfFa(message);
  if (order?.kind === 'undo') return order;
  if (order && (talk.rules.length || talk.value)) return order;
  if (!talk.rules.length) return null;
  const text = full.replace(OPENING, '').trim() || full;

  // a whole request of its own is not a follow-up
  if (whole(readRequestFa(text, fields))) return null;

  const last = talk.rules[talk.rules.length - 1];
  const field = (key: string) => fields.find((f) => f.key === key);
  const say = (rules: ReadRule[]) => rules.map((r) => describeRuleFa(r, fields)).join('. ');
  const changed = (rules: ReadRule[], note: string): Follow => {
    const own = rules.find((r) => leavesOf(r.when).some((l) => l.field === r.target));
    if (own) return { kind: 'say', text: `${name(field(own.target))} نمی‌تواند درباره‌ی خودش تصمیم بگیرد. فیلد دیگری را نام ببرید.` };
    return { kind: 'rules', rules, note };
  };
  const all = [...fields, TARGET, SOURCE];
  const IF = `اگر ${name(SOURCE)} تیک خورده بود،`;
  const found: Follow[] = [];

  // --- the other way round
  if (/^(?:نه[ ,]*)?(?:برعکس(?:ش)?(?: کن)?|برعکس این|وارونه(?:ش)? کن|عکسش(?: کن)?|منظورم برعکس(?:ش)? بود)$/.test(text)) return changed(talk.rules.map((r) => makeRule(r.target, OPPOSITE[r.effect], r.said)), 'برعکس:');

  // --- the same for another field
  const more = text.match(/^(?:و )?(?:همین|همینو|همون|همونو)(?: (?:قاعده|شرط|کار|قانون))?(?: (?:رو|را))? (?:برای|واسه|روی|رو) (.+?)(?: هم)?(?: (?:بذار|بگذار|انجام بده|اعمال کن|بکن|باشه|باشد))?$/)
    || text.match(/^(?:و )?(.+?) هم (?:همینطور|همین طور|همین|همینجور|همونطور)$/) || text.match(/^(?:و )?(.+?) (?:هم|نیز)$/);
  if (more) {
    const t = readRequestFa(`${IF} ${more[1]} را مخفی کن`, [...fields, SOURCE]);
    if (whole(t)) return changed(t.rules.flatMap((x) => talk.rules.filter((r, i) => talk.rules.findIndex((y) => same([y.effect, y.said], [r.effect, r.said])) === i).map((r) => makeRule(x.target, r.effect, r.said))), 'با همان شرط:');
    const many = t.problems.find((p) => (p.choices?.length || 0) > 1);
    if (many) return { kind: 'choose', message: many.message, picks: many.choices!.map((c) => ({ label: c, say: `همین برای ${q(c)} هم` })) };
  }

  // --- another effect on the same field: «به جاش اجباریش کن», «مخفیش نکن، قفلش کن»
  {
    let bare = text.replace(NO, '').replace(/^(?:به جاش|به جای اون|به جای ان|در عوض|بجاش)[ ,]*/, '').replace(/[ ,]+(?:به جاش|در عوض|بجاش)$/, '');
    const swap = bare.match(/^.+? (?:نکن|نشه|نشود|نباشه|نباشد)[ ,]+(?:بلکه |فقط )?(.+)$/);
    if (swap) bare = swap[1];
    const also = /(?:^| )(?:هم|همچنین|نیز)(?= |$)/.test(bare);
    bare = bare.replace(IT, ' ').replace(/(?:^| )(?:هم|همچنین|نیز)(?= |$)/g, ' ').trim();
    const e = bare ? readRequestFa(`${IF} ${name(TARGET)} ${bare}`, all) : null;
    if (e && whole(e) && e.rules.every((r) => r.target === TARGET.key && same(r.said, { field: SOURCE.key, op: 'on' }))) {
      found.push(changed(talk.rules.flatMap((r) => e.rules.map((x) => makeRule(r.target, x.effect, r.said))), also ? 'یک قانون دیگر با همان شرط:' : 'عوض شد:'));
    }
  }

  // --- one more condition
  const joined = joinOf(text);
  if (joined && !found.length) {
    const c = conditionOf(joined.rest, last, fields);
    if (c.cond) {
      const make = (how: 'and' | 'or' | 'not') => talk.rules.map((r) => makeRule(r.target, r.effect, how === 'or' ? both('or', r.said, c.cond!) : both('and', r.said, how === 'not' ? not(c.cond!) : c.cond!)));
      if (joined.how !== 'ask') return changed(make(joined.how), { and: 'حالا هر دو باید درست باشند:', or: 'حالا یکی کافی است:', not: 'با این استثنا:' }[joined.how]);
      return { kind: 'choose', message: 'هر دو باید درست باشند، یا یکی کافی است؟', picks: [{ label: 'هر دو باید درست باشند', say: say(make('and')) }, { label: 'یکی کافی است', say: say(make('or')) }] };
    }
    const many = c.reading.problems.find((p) => (p.choices?.length || 0) > 1);
    if (many) return { kind: 'choose', message: many.message, picks: many.choices!.map((x) => ({ label: x, say: `${joined.lead} ${q(x)} ${joined.rest.replace(normFa(many.text), '').trim()}`.trim() })) };
    if (c.reading.problems[0]) return { kind: 'say', text: c.reading.problems[0].message };
  }

  // --- a correction: «نه، با قطار», «منظورم ... بود», «۲ رو بکن ۳», «به جای الف، ب»
  const fix = correctionOf(text);
  if (fix && !found.length) {
    // «نه، وقتی ...»: the condition is another one
    const when = fix.sure ? fix.to.match(/^(?:وقتی که|وقتی|اگر|اگه|هر وقت|در صورتی که) (.+)$/) : null;
    const other = when ? conditionOf(when[1], last, fields).cond : null;
    if (other) return changed(talk.rules.map((r) => makeRule(r.target, r.effect, other)), 'اصلاح شد:');
    const again = readRequestFa(fix.to, fields);
    if (whole(again)) return changed(again.rules, 'اصلاح شد:');
    const list = candidates(fix, talk, fields);
    if (list.length === 1) return changed(list[0], 'اصلاح شد:');
    if (list.length > 1) return { kind: 'choose', message: 'کدام را عوض کنم؟', picks: list.slice(0, 5).map((rules) => ({ label: say(rules), say: say(rules) })) };
    if (fix.sure) return { kind: 'say', text: `${q(fix.to)} را در این فرم پیدا نکردم. نام یک فیلد یا یک گزینه را بنویسید، یا کل قانون را دوباره بگویید.` };
  }
  if (found.length === 1) return found[0];
  return null;
}

type How = 'and' | 'or' | 'not' | 'ask';
function joinOf(text: string): { how: How; rest: string; lead: string } | null {
  const tries: [RegExp, How][] = [
    [/^((?:ولی |اما |البته )?(?:فقط (?:اگر|اگه|وقتی که|وقتی|در صورتی که|زمانی که)|به شرطی که|به شرط اینکه|مشروط بر اینکه)) (.+)$/, 'and'],
    [/^((?:ولی |اما )?(?:مگر اینکه|مگر وقتی که|مگر وقتی|مگر|به جز وقتی که|جز وقتی که)) (.+)$/, 'not'],
    [/^(یا (?:اگر|اگه|وقتی که|وقتی)|(?:و )?(?:همچنین|همینطور|همین طور) (?:اگر|اگه|وقتی که|وقتی)|یا) (.+)$/, 'or'],
    [/^(و (?:اگر|اگه|وقتی که|وقتی)|و) (.+)$/, 'ask']
  ];
  for (const [re, how] of tries) { const m = text.match(re); if (m) return { how, rest: m[2].replace(/ هم$/, ''), lead: m[1] }; }
  const also = text.match(/^((?:اگر|اگه|وقتی که|وقتی)) (.+?) هم$/);
  return also ? { how: 'or', rest: also[2], lead: 'یا ' + also[1] } : null;
}

/** What the words after «یا وقتی» say; «یا با قطار» borrows the field of the condition before. */
function conditionOf(phrase: string, last: ReadRule, fields: ReaderField[]): { cond?: Cond; reading: Reading } {
  const all = [...fields.filter((f) => f.key !== TARGET.key), TARGET];
  const ask = (p: string) => readRequestFa(`${name(TARGET)} را مخفی کن وقتی که ${p}`, all);
  const ok = (r: Reading) => r.rules.length === 1 && !r.problems.length && r.rules[0].target === TARGET.key;
  const reading = ask(phrase);
  if (ok(reading)) return { cond: reading.rules[0].said, reading };
  for (const l of [...leavesOf(last.said)].reverse()) {
    const f = fields.find((x) => x.key === l.field);
    if (!f) continue;
    const r = ask(`${name(f)} ${phrase}${/(?:بود|باشد|باشه|است|هست|شد|نبود|نباشد|نباشه|نیست)$/.test(phrase) ? '' : ' باشد'}`);
    if (ok(r) && leavesOf(r.rules[0].said).every((x) => x.field === f.key)) return { cond: r.rules[0].said, reading: r };
  }
  return { reading };
}

interface Fix { from?: string; to: string; /** said as a correction, not only shaped like one */ sure?: boolean }
function correctionOf(text: string): Fix | null {
  let m: RegExpMatchArray | null;
  const no = NO.test(text), rest = text.replace(NO, '').trim();
  if ((m = rest.match(/^(?:منظورم|منظور من) (.+?) (?:بود|است|ه|هست)$/))) return { to: m[1], sure: true };
  if ((m = rest.match(/^(.+?) (?:رو|را) (?:بکن|کن|عوض کن به|تغییر بده به|بذار) (.+)$/)) || (m = rest.match(/^به جای (.+?)[ ,]+(.+?)(?: (?:بذار|بگذار|باشه|باشد))?$/)) || (m = rest.match(/^(.+?) نه[ ,]+(.+)$/))) return { from: m[1], to: m[2] };
  if ((m = rest.match(/^(.+?) (?:رو|را) (.+?) کن$/))) return { from: m[1], to: m[2] };
  return no && rest ? { to: rest, sure: true } : null;
}
const num = (s: string): number | null => { const r = readRequestFa(`${name(TARGET)} را مخفی کن وقتی که «Zznumber» برابر ${s} باشد`, [TARGET, { key: 'zz_number', label: 'Zznumber', type: 'number' }]); const l = r.rules[0]?.said as Leaf | undefined; return r.rules.length === 1 && !r.problems.length && l && typeof l.value === 'number' ? l.value : null; };

/** Every way the last rules can take the corrected word: a number, an option, another field. */
function candidates(fix: Fix, talk: Talk, fields: ReaderField[]): ReadRule[][] {
  const out: ReadRule[][] = [];
  const push = (rules: ReadRule[]) => { if (!out.some((x) => same(x, rules)) && !same(rules, talk.rules)) out.push(rules); };
  const swap = (c: Cond, at: Leaf, to: Leaf): Cond => ('and' in c ? { and: c.and.map((x) => swap(x, at, to)) } : 'or' in c ? { or: c.or.map((x) => swap(x, at, to)) } : 'not' in c ? { not: swap(c.not, at, to) } : c === at ? to : c);
  const leaves = [...new Set(talk.rules.flatMap((r) => leavesOf(r.said)))];
  const remake = (at: Leaf, to: Leaf) => talk.rules.map((r) => makeRule(r.target, r.effect, swap(r.said, at, to)));
  const n = num(fix.to), from = fix.from !== undefined ? num(fix.from) : null;
  if (n !== null) {
    for (const l of leaves) if (typeof l.value === 'number' && (fix.from === undefined || l.value === from)) push(remake(l, { ...l, value: n }));
    return out;
  }
  for (const l of leaves) {
    const f = fields.find((x) => x.key === l.field);
    if (!f?.options || !(l.op === 'eq' || l.op === 'has')) continue;
    const value = (word: string) => { const r = readRequestFa(`${name(TARGET)} را مخفی کن وقتی که ${name(f)} ${f.type === 'checklist' || f.type === 'taglist' ? 'شامل' : 'برابر'} ${word} باشد`, [f, TARGET]); const x = r.rules[0]?.said as Leaf | undefined; return r.rules.length === 1 && !r.problems.length && x && (x.op === 'eq' || x.op === 'has') ? x.value : undefined; };
    const v = value(fix.to);
    if (v === undefined || v === l.value) continue;
    if (fix.from !== undefined && value(fix.from) !== l.value) continue;
    push(remake(l, { ...l, value: v }));
  }
  // another field: as the field of the rule, or as the field a test reads
  const t = readRequestFa(`اگر ${name(SOURCE)} تیک خورده بود، ${fix.to} را مخفی کن`, [...fields, SOURCE]);
  const g = t.rules.length === 1 && !t.problems.length ? fields.find((f) => f.key === t.rules[0].target) : null;
  const fromField = fix.from !== undefined ? readRequestFa(`اگر ${name(SOURCE)} تیک خورده بود، ${fix.from} را مخفی کن`, [...fields, SOURCE]).rules[0]?.target : undefined;
  if (g && !out.length) {
    if (fromField === undefined || talk.rules.some((r) => r.target === fromField)) push(talk.rules.map((r) => (fromField === undefined || r.target === fromField ? makeRule(g.key, r.effect, r.said) : r)));
    for (const l of leaves) { const f = fields.find((x) => x.key === l.field); if (f && f !== g && f.type === g.type && !f.options && !g.options && (fromField === undefined || fromField === f.key)) push(remake(l, { ...l, field: g.key })); }
  }
  return out;
}

const NTH: [RegExp, number][] = [[/^(?:اولی|اول|1|یک|یکی|شماره 1|گزینه 1|اولیه)$/, 0], [/^(?:دومی|دوم|2|دو|شماره 2|گزینه 2)$/, 1], [/^(?:سومی|سوم|3|سه|شماره 3|گزینه 3)$/, 2], [/^(?:چهارمی|چهارم|4|چهار)$/, 3], [/^(?:اخری|اخر)$/, -1]];
/** the answer to a question back: «اولی», «همون تلفن کار», the label itself */
function answerOpen(text: string, open: Open, fields: ReaderField[]): Follow {
  const t = text.replace(OPENING, '').replace(/^(?:منظورم|همون|همان|همین|اون|ان)[ ,]+/, '').replace(/ (?:بود|رو میگم|را می گویم|رو می گم|منظورمه)$/, '').replace(/^["«]|["»]$/g, '').trim();
  const words = (s: string) => normFa(s).replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  // the reader names the unclear words in its own spelling, so the sentence is put into that spelling too
  const put = (c: string) => { const s = normFa(open.sentence).replace(/ +/g, ' '), w = normFa(open.text).replace(/ +/g, ' '), at = s.indexOf(w); return at < 0 || !w ? null : `${s.slice(0, at)}«${c}»${s.slice(at + w.length)}`; };
  const readAll = (list: string[]): Follow => {
    const all = list.map(put);
    if (all.some((s) => !s)) return null;
    const r = all.map((s) => read(s!, fields));
    return r.every(whole) ? { kind: 'rules', rules: r.flatMap((x) => x.rules), note: '' } : null;
  };
  if (/^(?:هر ?دو|هر ?دوتا|همه|همشون|همه شون|جفتشون)$/.test(t)) return readAll(open.choices);
  if (/^(?:هیچ ?کدام|هیچ ?کدوم|هیچ ?یک|چیز دیگه|یکی دیگه)$/.test(t)) return { kind: 'say', text: 'پس قانون را دوباره بگویید و نام را همان‌طور که در فرم نوشته شده بنویسید.' };
  const exact = open.choices.filter((c) => words(c) === words(t));
  const part = exact.length ? exact : open.choices.filter((c) => ` ${words(c)} `.includes(` ${words(t)} `) && words(t));
  if (part.length === 1) return readAll(part);
  const own = words(t).split(' ').filter((w) => open.choices.filter((c) => ` ${words(c)} `.includes(` ${w} `)).length === 1);
  const by = [...new Set(own.map((w) => open.choices.find((c) => ` ${words(c)} `.includes(` ${w} `))!))];
  if (by.length === 1 && words(t).split(' ').length <= 5) return readAll(by);
  for (const [re, n] of NTH) if (re.test(t)) { const c = open.choices.at(n); return c ? readAll([c]) : null; }
  return null;
}

// ---------- the few words that belong to any conversation ----------
const SMALL: [RegExp, string][] = [
  [/^(?:سلام|سلام علیکم|درود|سلام وقت بخیر|وقت بخیر|سلام خوبی|سلام خسته نباشید|صبح بخیر|عصر بخیر|شب بخیر|hi|hello|salam)$/, 'سلام! بگویید یک فیلد چه کاری بکند و چه وقت؛ مثلا «اگر اولویت زیاد بود، تلفن را اجباری کن». درباره‌ی Form.js هم می‌توانید بپرسید.'],
  [/^(?:ممنون|ممنونم|مرسی|خیلی ممنون|متشکرم|سپاس|دستت درد نکنه|دمت گرم|تشکر|عالی بود ممنون|خیلی ممنونم|thanks|thank you)$/, 'خواهش می‌کنم. هر وقت آماده بودید قانون بعدی را بگویید.'],
  [/^(?:(?:تو|شما) (?:هوش مصنوعی|ربات|ادم|انسان|مدل زبانی|chatgpt|ai|چت جی پی تی)(?: هستی| هستید|ی| ای)?|هوش مصنوعی (?:هستی|هستید|ای)|ربات (?:هستی|هستید|ی)|(?:تو|شما) (?:کی|چی) (?:هستی|هستید)|کی هستی|چی هستی|این (?:هوش مصنوعی|ai)(?: ه| است|ه)?|ادمی یا ربات)$/, 'من یک برنامه‌ی کوچک داخل همین صفحه هستم، نه یک مدل زبانی و نه هوش مصنوعی. فیلدهای فرم شما، FEEL و این راهنما را می‌شناسم. چیزی که می‌نویسید به جایی فرستاده نمی‌شود.'],
  [/^(?:کمک|راهنما|راهنمایی|چه کار(?:هایی)? (?:میتونی|می تونی|میتوانی|می توانی) (?:بکنی|انجام بدی|انجام دهی)|چی (?:میتونم|می تونم) (?:بگم|بپرسم)|چطور(?:ی)? کار (?:میکنه|می کنه|می کند|میکنی|می کنی)|چجوری کار (?:میکنه|می کنه)|حالا چی|چی بگم)$/, 'یک قانون بگویید: «وقتی وضعیت بسته بود، توضیحات را نشان بده». بعد ادامه بدهید: «یا وقتی ...»، «همین برای نظر هم»، «به جاش اجباریش کن»، «برگردان». درباره‌ی فرم بپرسید: «چه قانون‌هایی هست؟»، «کی توضیحات مخفی می‌شود؟».']
];
/** A greeting, thanks, "are you an AI", help. Honest about what it is. */
export const smallTalkFa = (text: string): string | null => { const t = tidy(text).replace(/[?]+$/, '').trim(); return SMALL.find(([re]) => re.test(t))?.[1] ?? null; };

// ---------- questions about the opened form ----------
const EFFECT: Record<string, Effect> = { 'conditional.hide': 'hide', requiredExpression: 'require', readonly: 'lock', readonlyExpression: 'lock', disabledExpression: 'disable' };
const DOES: Record<string, string> = { hide: 'مخفی', require: 'اجباری', lock: 'فقط خواندنی', disable: 'غیرفعال' };
const code = (s: string) => `\`${s.replace(/`/g, "'").replace(/\s+/g, ' ')}\``;
function rulesInWords(form: OpenForm) {
  const { fields, at } = wordsOf(form);
  const keyOf = new Map([...at].map(([k, v]) => [v, k]));
  return rulesIn(form).map((r) => {
    const effect = EFFECT[r.key];
    const sources = sourcesFor(form, r.field);
    const reader = (n: string): ReaderField | null => { const s = sources.find((x) => nameIn(x, r.field) === n); return s ? fields.find((f) => f.key === keyOf.get(s.at)) || null : null; };
    const c = effect ? feelToCond(r.expression, reader) : { skip: '' };
    const said = effect && !('skip' in c) ? describeRuleFa(makeRule(keyOf.get(r.field.at)!, effect, unguarded(c)), fields) : null;
    const reads = sources.filter((s) => { const n = nameIn(s, r.field)!; return new RegExp(`(^|[^\\w.])${n.replace(/[.$]/g, '\\$&')}(?![\\w])`).test(r.expression); });
    return { ...r, effect, said, reads };
  });
}
function fieldIn(phrase: string, form: OpenForm): FormField | null {
  const { fields, at } = wordsOf(form);
  const p = phrase.trim();
  if (!p) return null;
  const r = readRequestFa(`اگر ${name(SOURCE)} تیک خورده بود، ${p} را مخفی کن`, [...fields, SOURCE]);
  return r.rules.length === 1 && !r.problems.length ? form.fields.find((f) => f.at === at.get(r.rules[0].target)) || null : null;
}
const whyAskedFa = (t: string) => {
  return t.match(/^(?:کی|چه وقت|چه وقتی|چه موقع|چه زمانی|چرا|در چه صورتی|در چه شرایطی|در چه حالتی) (.+?) (مخفی|پنهان|دیده|نشون داده|نشان داده|نمایش داده|ظاهر|اجباری|الزامی|اختیاری|قفل|فقط خواندنی|فقط خوندنی|غیرفعال|غیر فعال|فعال)ه?(?: (?:می ?شه|می ?شود|نمی ?شه|نمی ?شود|هست|است|ه|نیست|شده))?$/)
    || t.match(/^(?:چی|چه چیزی) (?:روی )?(.+?) (?:رو |را )?()(?:تعیین می ?کنه|تعیین می ?کند|عوض می ?کنه|تغییر می ?دهد|اثر داره|اثر دارد|مخفی می ?کنه|قفل می ?کنه)$/);
};
/** The field of the opened form that "why is it hidden" is about. */
export function askedFieldFa(text: string, form: OpenForm): string | undefined {
  const asked = whyAskedFa(tidy(text).replace(/[?]+$/, '').trim());
  return asked ? fieldIn(asked[1].replace(/^(?:فیلد) /, ''), form)?.at : undefined;
}

const LIMIT = 12;
/** An answer in Persian about the opened form, or null when the question is about something else. */
export function aboutFormFa(text: string, form: OpenForm | null): string | null {
  if (!form || !isPersian(text)) return null;
  const t = tidy(text).replace(/[?]+$/, '').trim();
  const title = `**${plain(form.name)}**`;
  const label = (f: FormField) => plain(nameOf(form, f));
  const cond = /(?:^| )(?:وقتی|اگر|اگه)(?: |$)/.test(t);
  if (!cond && /(?:چه|کدام|کدوم|چند(?: تا)?) فیلد|فیلد(?:ها|های فرم)? (?:رو |را )?(?:بگو|نشون بده|نشان بده|لیست کن|چیا هستن|چی هستن|کدامند)|لیست فیلد/.test(t)) {
    const list = form.fields.filter((f) => f.key);
    return `${title} ${list.length} فیلد دارد: ${list.slice(0, 25).map(label).join('، ')}${list.length > 25 ? ` و ${list.length - 25} فیلد دیگر` : ''}.`;
  }
  const rules = rulesInWords(form);
  const words = (r: (typeof rules)[number]) => (r.said ? plain(r.said) : `${label(r.field)}: ${code(r.expression)}`);
  const RULE = '(?:قاعده|قاعده ها|قاعده هایی|قانون|قانون ها|قانون هایی|قوانین|قواعد|شرط|شرط ها|شرط هایی|شرطی|لاجیک|منطق)';
  if (!cond && (new RegExp(`(?:چه|کدام|کدوم|چند(?: تا)?) ${RULE}|${RULE}(?: فرم)? (?:رو |را )?(?:بگو|نشون بده|نشان بده|لیست کن|چیا هستن|چیه|چیست)|لیست ${RULE}`).test(t) || /^(?:این )?فرم (?:رو|را) توضیح بده$/.test(t))) {
    const on = t.match(/(?:برای|روی|درباره|درباره ی|واسه|مربوط به) (.+?)(?: (?:هست|است|داریم|داره|دارد|وجود دارد|وجود داره|گذاشته شده|هستن|تعریف شده))?$/);
    const about = on ? fieldIn(on[1].replace(/^(?:فیلد) /, ''), form) : null;
    const some = about ? rules.filter((r) => r.field.at === about.at || r.reads.includes(about)) : rules;
    if (!some.length) return about ? `هیچ قانونی ${label(about)} را عوض نمی‌کند و هیچ قانونی هم آن را نمی‌خواند.` : `${title} هنوز قانونی ندارد. اولین قانون را بگویید.`;
    return `${about ? `${some.length} قانون به ${label(about)} مربوط است` : `${title} فعلاً ${some.length} قانون دارد`}:\n\n${some.slice(0, LIMIT).map((r) => `- ${words(r)}`).join('\n')}${some.length > LIMIT ? `\n- و ${some.length - LIMIT} قاعده‌ی دیگر، در صفحهٔ Check` : ''}`;
  }
  const asked = whyAskedFa(t);
  if (!asked) return null;
  const f = fieldIn(asked[1].replace(/^(?:فیلد) /, ''), form);
  if (!f) return null;
  const word = asked[2] || '';
  const kind: Effect | null = /مخفی|پنهان|دیده|نشون|نشان|نمایش|ظاهر/.test(word) ? 'hide' : /اجباری|الزامی|اختیاری/.test(word) ? 'require' : /قفل|خواندنی|خوندنی/.test(word) ? 'lock' : /فعال/.test(word) ? 'disable' : null;
  const own = rules.filter((r) => r.field.at === f.at && (!kind || r.effect === kind || (kind === 'lock' && r.effect === 'disable')));
  if (own.length) return own.map(words).join('\n\n');
  const c = componentAt(form.schema, f.at);
  const always = kind === 'require' ? c?.validate?.required === true : kind === 'lock' ? c?.readonly === true || c?.disabled === true : kind === 'disable' ? c?.disabled === true : false;
  return always ? `${label(f)} همیشه ${DOES[kind!]} است: این یک تنظیم خود فرم است، نه یک قانون.` : `هیچ قانونی این کار را با ${label(f)} نمی‌کند. می‌خواهید یکی بسازید؟ بگویید؛ مثلا «${plain(f.label)} را ${kind === 'require' ? 'اجباری کن' : kind === 'lock' ? 'قفل کن' : 'مخفی کن'} وقتی ...».`;
}
