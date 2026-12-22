import { describe, expect, it } from 'vitest';
import { followFa, orderOfFa, smallTalkFa, aboutFormFa } from '../../src/assistant/followFa';
import { describeRuleFa, readRequestFa } from '../../src/assistant/ruleReaderFa';
import { openForm } from '../../src/assistant/formFile';
import type { Talk } from '../../src/assistant/talk';
import type { ReadRule, ReaderField } from '../../src/assistant/ruleReader';

const F: ReaderField[] = [
  { key: 'kind', label: 'نوع سفر', type: 'select', options: [{ label: 'با هواپیما', value: 'air' }, { label: 'با قطار', value: 'rail' }, { label: 'با ماشین', value: 'road' }] },
  { key: 'days', label: 'تعداد روز', type: 'number' }, { key: 'visa', label: 'ویزا لازم است', type: 'checkbox' },
  { key: 'reason', label: 'دلیل', type: 'textfield' }, { key: 'hotel', label: 'نام هتل', type: 'textfield' },
  { key: 'work_phone', label: 'تلفن کار', type: 'textfield' }, { key: 'home_phone', label: 'تلفن خانه', type: 'textfield' },
  { key: 'status', label: 'Status', type: 'radio', options: [{ label: 'Open', value: 'open' }, { label: 'Closed', value: 'closed' }, { label: 'On hold', value: 'hold' }] }
];
const say = (r: ReadRule) => describeRuleFa(r, F);
/** Says the sentences one after the other, the way the panel does. */
function talkOf(...said: string[]) {
  let talk: Talk = { rules: [] };
  let out: string[] = [];
  for (const s of said) {
    const f = followFa(s, talk, F);
    if (f?.kind === 'rules') { talk = { rules: f.rules }; out = f.rules.map(say); continue; }
    if (f) { out = [f.kind === 'choose' ? `? ${f.picks.map((p) => p.label).join(' | ')}` : f.kind === 'say' ? `! ${f.text}` : f.kind === 'add' ? `add${f.existing ? ' ' + f.existing : ''}` : f.kind]; continue; }
    const r = readRequestFa(s, F);
    const p = r.problems[0];
    talk = r.rules.length ? { rules: r.rules } : { rules: talk.rules, ...(p?.choices?.length ? { open: { sentence: s, text: p.text, choices: p.choices } } : {}) };
    out = r.rules.length ? r.rules.map(say) : [`new ${p?.kind}`];
  }
  return out;
}
const FIRST = 'اگه نوع سفر با هواپیما بود دلیل رو نشون بده';
const PLANE = '«نوع سفر» برابر «با هواپیما» باشد';

describe('a conversation in Persian about one rule', () => {
  const cases: [string, string[], string[]][] = [
    ['one more case', [FIRST, 'یا وقتی تعداد روز بیشتر از ۵ بود'], [`«دلیل» را نشان بده فقط وقتی که ${PLANE} یا «تعداد روز» بیشتر از 5 باشد`]],
    ['one more case, written', [FIRST, 'همچنین اگر تعداد روز بیشتر از 5 باشد.'], [`«دلیل» را نشان بده فقط وقتی که ${PLANE} یا «تعداد روز» بیشتر از 5 باشد`]],
    ['a narrower rule', [FIRST, 'ولی فقط اگه ویزا لازم است تیک خورده باشه'], [`«دلیل» را نشان بده فقط وقتی که ${PLANE} و «ویزا لازم است» تیک خورده باشد`]],
    ['a narrower rule, formal', [FIRST, 'به شرطی که Status برابر Open باشد'], [`«دلیل» را نشان بده فقط وقتی که ${PLANE} و «Status» برابر «Open» باشد`]],
    ['another option, without its field', [FIRST, 'یا با قطار'], [`«دلیل» را نشان بده فقط وقتی که ${PLANE} یا «نوع سفر» برابر «با قطار» باشد`]],
    ['an exception', [FIRST, 'مگر اینکه Status روی Closed باشه'], [`«دلیل» را نشان بده فقط وقتی که ${PLANE} و «Status» برابر «Closed» نباشد`]],
    ['and when: asks which one', [FIRST, 'و وقتی ویزا لازم است تیک خورده بود'], ['? هر دو باید درست باشند | یکی کافی است']],
    ['the same for another field', [FIRST, 'همین برای نام هتل هم'], [`«نام هتل» را نشان بده فقط وقتی که ${PLANE}`]],
    ['the same, the other way to say it', [FIRST, 'نام هتل هم همینطور'], [`«نام هتل» را نشان بده فقط وقتی که ${PLANE}`]],
    ['the same for two', [FIRST, 'همین رو برای نام هتل و تلفن خانه هم بذار'], [`«نام هتل» را نشان بده فقط وقتی که ${PLANE}`, `«تلفن خانه» را نشان بده فقط وقتی که ${PLANE}`]],
    ['asks which phone', [FIRST, 'همین برای تلفن هم'], ['? تلفن کار | تلفن خانه']],
    ['another effect', [FIRST, 'نه، به جاش اجباریش کن'], [`«دلیل» را اجباری کن وقتی که ${PLANE}`]],
    ['another effect, not this but that', [FIRST, 'مخفیش نکن قفلش کن'], [`«دلیل» را قفل کن وقتی که ${PLANE}`]],
    ['another effect, no half-space', [FIRST, 'به جاش غیر فعالش کن'], [`«دلیل» را غیرفعال کن وقتی که ${PLANE}`]],
    ['the opposite', [FIRST, 'برعکسش کن'], [`«دلیل» را مخفی کن وقتی که ${PLANE}`]],
    ['a wrong value', [FIRST, 'نه، با قطار'], ['«دلیل» را نشان بده فقط وقتی که «نوع سفر» برابر «با قطار» باشد']],
    ['a wrong value, meant', [FIRST, 'نه منظورم با ماشین بود'], ['«دلیل» را نشان بده فقط وقتی که «نوع سفر» برابر «با ماشین» باشد']],
    ['a wrong number', ['اگه تعداد روز کمتر از ۲ بود نام هتل رو مخفی کن', '۲ رو بکن ۳'], ['«نام هتل» را مخفی کن وقتی که «تعداد روز» کمتر از 3 باشد']],
    ['a wrong number, Latin digits and a word', ['اگه تعداد روز کمتر از 2 بود نام هتل رو مخفی کن', 'دو رو بکن 3'], ['«نام هتل» را مخفی کن وقتی که «تعداد روز» کمتر از 3 باشد']],
    ['a wrong field', [FIRST, 'به جای دلیل، نام هتل'], [`«نام هتل» را نشان بده فقط وقتی که ${PLANE}`]],
    ['a new condition', [FIRST, 'نه، وقتی تعداد روز بیشتر از ۵ بود'], ['«دلیل» را نشان بده فقط وقتی که «تعداد روز» بیشتر از 5 باشد']],
    ['three steps', [FIRST, 'یا با قطار', 'همین برای نام هتل هم', 'به جاش اجباریش کن'], [`«نام هتل» را اجباری کن وقتی که ${PLANE} یا «نوع سفر» برابر «با قطار» باشد`]],
    ['add', [FIRST, 'آره بذارش'], ['add']], ['add, plain', [FIRST, 'اضافه کن'], ['add']], ['add, yes', [FIRST, 'بله'], ['add']],
    ['keep both (button)', [FIRST, 'هر دو بماند'], ['add both']], ['replace (button)', [FIRST, 'جایگزین قبلی شود'], ['add replace']],
    ['take back (button)', [FIRST, 'برگردان'], ['undo']], ['take back, spoken', [FIRST, 'نه پاکش کن'], ['undo']], ['take back', [FIRST, 'برگردون'], ['undo']],
    ['a field cannot decide about itself', [FIRST, 'یا وقتی دلیل خالی بود'], ['! «دلیل» نمی‌تواند درباره‌ی خودش تصمیم بگیرد. فیلد دیگری را نام ببرید.']],
    ['a new request is not a follow-up', [FIRST, 'اگه Status روی On hold بود نام هتل رو قفل کن'], ['«نام هتل» را قفل کن وقتی که «Status» برابر «On hold» باشد']]
  ];
  for (const [name, said, want] of cases) it(name, () => expect(talkOf(...said)).toEqual(want));
});

describe('the answer to a question back, in Persian', () => {
  const ASK = 'اگه Status روی Closed بود تلفن رو مخفی کن';
  const end = 'را مخفی کن وقتی که «Status» برابر «Closed» باشد';
  const cases: [string, string[]][] = [
    ['تلفن خانه', [`«تلفن خانه» ${end}`]], ['دومی', [`«تلفن خانه» ${end}`]], ['اولی', [`«تلفن کار» ${end}`]], ['همون کار', [`«تلفن کار» ${end}`]],
    ['هر دو', [`«تلفن کار» ${end}`, `«تلفن خانه» ${end}`]], ['هیچ‌کدام', ['! پس قانون را دوباره بگویید و نام را همان‌طور که در فرم نوشته شده بنویسید.']]
  ];
  for (const [text, want] of cases) it(text, () => expect(talkOf(ASK, text)).toEqual(want));
});

describe('what it does not take for a follow-up', () => {
  for (const s of ['FEEL چیه؟', 'چطور یه فیلد رو مخفی کنم؟', 'یه شعر بگو', 'نمی‌دونم', 'هوا چطوره', 'توضیحات رو اجباری کن', 'فردا می‌بینمت', 'سه تا چای لطفا'])
    it(s, () => { const [out] = talkOf(FIRST, s); expect(out.startsWith('new') || out.startsWith('!'), out).toBe(true); });
  it('nothing to go on from', () => { for (const s of ['یا با قطار', 'برعکسش کن', 'همین برای نام هتل هم', 'اضافه کن']) expect(followFa(s, { rules: [] }, F)).toBeNull(); });
  it('undo and add work on a value rule alone', () => {
    const talk = { rules: [], value: { at: '0', property: 'x' as never, expression: '=1', say: '' } } as Talk;
    expect(followFa('اضافه کن', talk, F)).toEqual({ kind: 'add' });
    expect(followFa('برگردان', talk, F)).toEqual({ kind: 'undo' });
    expect(followFa('برگردان', { rules: [] }, F)).toEqual({ kind: 'undo' });
  });
  it('the three buttons', () => { expect(orderOfFa('برگردان')).toEqual({ kind: 'undo' }); expect(orderOfFa('هر دو بماند')).toEqual({ kind: 'add', existing: 'both' }); expect(orderOfFa('جایگزین قبلی شود')).toEqual({ kind: 'add', existing: 'replace' }); });
});

describe('small talk in Persian', () => {
  it('greets, thanks, helps', () => { for (const s of ['سلام', 'سلام!', 'درود', 'ممنون', 'مرسی', 'دستت درد نکنه', 'کمک', 'چه کارهایی می‌تونی بکنی؟', 'چطوری کار می‌کنه؟']) expect(smallTalkFa(s), s).toBeTruthy(); });
  it('is honest about what it is', () => { for (const s of ['تو هوش مصنوعی هستی؟', 'تو رباتی؟', 'شما هوش مصنوعی هستید', 'کی هستی؟', 'تو chatgpt هستی؟']) { const a = smallTalkFa(s); expect(a, s).toContain('نه یک مدل زبانی'); expect(a).toContain('فرستاده نمی‌شود'); } });
  it('says nothing to a rule or a question about forms', () => { for (const s of [FIRST, 'FEEL چیه؟', 'سلام، اگه نوع سفر با قطار بود دلیل رو نشون بده', 'hello there friend']) expect(smallTalkFa(s), s).toBeNull(); });
});

describe('questions about the opened form, in Persian', () => {
  const open = (components: unknown[]) => { const r = openForm(JSON.stringify({ type: 'default', id: 'trip', components }), 'trip.form'); if (!r.ok) throw new Error(r.why); return r.form; };
  const form = open([
    { type: 'select', key: 'kind', label: 'نوع سفر', values: [{ label: 'با هواپیما', value: 'air' }, { label: 'با قطار', value: 'rail' }] },
    { type: 'textfield', key: 'reason', label: 'دلیل مهم', conditional: { hide: '=kind != "air"' } },
    { type: 'textfield', key: 'hotel', label: 'نام هتل', validate: { required: true } },
    { type: 'number', key: 'days', label: 'تعداد روز' }
  ]);
  it('which fields', () => { const a = aboutFormFa('این فرم چه فیلدهایی داره؟', form)!; expect(a).toContain('4 فیلد'); expect(a).toContain('نوع سفر'); expect(a).toContain('دلیل مهم'); });
  it('which rules', () => { const a = aboutFormFa('چه قاعده‌هایی هست؟', form)!; expect(a).toContain('1 قانون'); expect(a).toContain('نوع سفر'); });
  it('rules about one field', () => { expect(aboutFormFa('چه قاعده‌ای برای نوع سفر هست؟', form)).toContain('1 قانون به نوع سفر مربوط است'); expect(aboutFormFa('چه قاعده‌ای برای تعداد روز هست؟', form)).toContain('هیچ قانونی'); });
  it('when is it hidden', () => { expect(aboutFormFa('کی دلیل مهم مخفی میشه؟', form)).toContain('با هواپیما'); });
  it('always required is a switch, not a rule', () => { expect(aboutFormFa('چرا نام هتل اجباریه؟', form)).toContain('همیشه اجباری'); });
  it('no rule yet: offers one', () => { expect(aboutFormFa('کی تعداد روز مخفی می‌شود؟', form)).toContain('می‌خواهید یکی بسازید'); });
  it('other questions are not about the form', () => { for (const s of ['FEEL چیه؟', FIRST, 'when is the reason hidden?', 'کی فلان مخفی میشه؟']) expect(aboutFormFa(s, form), s).toBeNull(); expect(aboutFormFa('چه قاعده‌هایی هست؟', null)).toBeNull(); });
});
