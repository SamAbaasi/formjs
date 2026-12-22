import { describe, expect, it } from 'vitest';
// @ts-expect-error no Node types in this project
import { readFileSync } from 'node:fs';
// @ts-expect-error no Node types in this project
import { fileURLToPath } from 'node:url';
import { describeRuleFa, isPersian, nextWordsFa, applySuggestionFa, readRequestFa } from '../../src/assistant/ruleReaderFa';
import { ALL_FORMS, formById } from './fixtures/fa/formsFa';
import { GENERATED } from './fixtures/fa/genFa';
import { differ, judge, parseWant, toFields, type Case } from './fixtures/fa/judge';

const load = (name: string): Case[] => JSON.parse(readFileSync(fileURLToPath(new URL(`./fixtures/fa/written-${name}.json`, import.meta.url)), 'utf8'));
/** right / refused / wrong, compared by meaning: both conditions over value combinations */
function score(cases: Case[]) {
  const t = { right: 0, refused: 0, wrong: 0, bad: [] as string[] };
  for (const c of cases) { const v = judge(formById(c.form), parseWant(c.want), readRequestFa(c.text, toFields(formById(c.form)))); t[v.verdict]++; if (v.verdict === 'wrong') t.bad.push(`${c.text} => ${v.why}`); }
  return t;
}

describe('the Persian reader: a wrong rule is worse than a question back', () => {
  it('generated sentences: none wrong, nearly all read', () => { const t = score(GENERATED); expect(t.bad).toEqual([]); expect(GENERATED.length).toBeGreaterThanOrEqual(1500); expect(t.right / GENERATED.length).toBeGreaterThan(0.99); }, 60000);
  // floors a little under today's numbers (239/250, 221/250, 95/120), so a refusal more does not break the build but a slide does
  for (const [name, floor] of [['tuning', 0.92], ['heldout', 0.85], ['fresh', 0.75]] as const) it(`sentences written by people who had not seen the reader (${name}): none wrong`, () => { const cases = load(name); const t = score(cases); expect(t.bad).toEqual([]); expect(t.right / cases.length).toBeGreaterThan(floor); }, 60000);
});

describe('say it back and read it again', () => {
  it('every rule read from the generated sentences comes back the same', () => {
    let n = 0; const bad: string[] = [];
    for (const c of GENERATED) { const fields = toFields(formById(c.form)); for (const rule of readRequestFa(c.text, fields).rules) { n++; const said = describeRuleFa(rule, fields); const r = readRequestFa(said, fields); if (!(r.rules.length === 1 && !r.problems.length && r.rules[0].target === rule.target && r.rules[0].effect === rule.effect && differ(r.rules[0].said, rule.said, fields) === null)) bad.push(said); } }
    expect(bad).toEqual([]); expect(n).toBeGreaterThan(1500);
  }, 60000);
});

describe('guided typing in Persian', () => {
  it('a sentence put together from the suggestions is one rule', () => {
    let seed = 7; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; const pick = <T,>(xs: T[]): T => xs[Math.floor(rnd() * xs.length)];
    const bad: string[] = []; let whole = 0;
    for (const form of ALL_FORMS) for (let i = 0; i < 25; i++) {
      const fields = toFields(form); let text = '';
      for (let step = 0; step < 40; step++) {
        const g = nextWordsFa(text, fields);
        if (g.complete) { whole++; const r = readRequestFa(text, fields); if ((r.rules.length !== 1 || r.problems.length) && !['never', 'always'].includes(r.problems[0]?.kind)) bad.push(text); break; }
        if (!g.suggestions.length) { bad.push('stuck: ' + text); break; }
        let s = pick(g.suggestions); if (step > 14) s = g.suggestions.find((x) => x.insert.startsWith('،')) || s;
        text = s.kind === 'number' ? text + pick(['3', '10', '250']) + ' ' : applySuggestionFa(text, s);
      }
    }
    expect(bad).toEqual([]); expect(whole).toBe(ALL_FORMS.length * 25);
  }, 60000);
});

describe('a few sentences, to read in the test itself', () => {
  const F = toFields(formById('morakhasi'));
  const feel = (s: string) => readRequestFa(s, F).rules.map((r) => describeRuleFa(r, F));
  it('colloquial, verb last', () => expect(feel('اگه نوع مرخصی استعلاجی بود شماره گواهی پزشک رو نشون بده')).toEqual(['«شماره گواهی پزشک» را نشان بده فقط وقتی که «نوع مرخصی» برابر «استعلاجی» باشد']));
  it('Arabic letters, Persian digits, no half-space', () => expect(feel('اگر تعداد روز بيشتر از ۳ بود و نيم روز تيک نخورده بود، جانشين اجباري شود')).toEqual(['«جانشین» را اجباری کن وقتی که «تعداد روز» بیشتر از 3 باشد و «نیم‌روز» تیک نخورده باشد']));
  it('number words and a range', () => expect(feel('توضیحات را قفل کن وقتی تعداد روز بین دو و بیست و پنج باشد')).toEqual(['«توضیحات» را قفل کن وقتی که «تعداد روز» حداقل 2 باشد و «تعداد روز» حداکثر 25 باشد']));
  it('asks which phone', () => { const p = readRequestFa('اگه نیم‌روز تیک خورده بود تلفن رو مخفی کن', F).problems[0]; expect(p.kind).toBe('ambiguous-field'); expect(p.choices).toEqual(['تلفن اضطراری', 'تلفن محل کار']); });
  it('and / or mixed: asks', () => expect(readRequestFa('اگه نیم‌روز تیک خورده بود و جانشین خالی بود یا تعداد روز ۳ بود توضیحات رو اجباری کن', F).problems[0].kind).toBe('ambiguous-logic'));
  it('Persian in Latin letters is refused politely', () => { const r = readRequestFa('age noe morakhasi estelaji bood tozihat ro neshun bede', F); expect(r.rules).toEqual([]); expect(r.problems[0].message).toContain('حروف فارسی'); });
  it('isPersian', () => { expect(isPersian('فیلد comment رو وقتی status برابر closed بود مخفی کن')).toBe(true); expect(isPersian('show "توضیحات" when it is empty')).toBe(false); expect(isPersian('Show Reason when it is empty')).toBe(false); });
});
