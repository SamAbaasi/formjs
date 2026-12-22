/** One message in Persian. Same answers as in English; loaded when the first Persian message is typed. */
import type { FormContext } from './bridge';
import { fromDocs, readerField, showRules, type Answer, type Said, type ShownRule } from './ask';
import type { OpenForm } from './formFile';
import { withChoice, wordsOf } from './formSentence';
import { aboutFormFa, askedFieldFa, followFa, smallTalkFa } from './followFa';
import { answerCheck, askToOpen, checkTopic, wantsCheck } from './askCheck';
import { leavesOf, type ReaderField, type ReadRule } from './ruleReader';
import { describeRuleFa, readRequestFa } from './ruleReaderFa';
import type { Talk } from './talk';
import { plain } from './about';

const RESULTS: Record<string, string> = {
  'is hidden': 'مخفی است', 'is shown': 'دیده می‌شود', 'is required': 'اجباری است', 'is not required': 'اجباری نیست',
  'is read-only': 'فقط خواندنی است', 'can be edited': 'قابل ویرایش است', 'is disabled': 'غیرفعال است', 'is enabled': 'فعال است'
};
/** Words of a question about Form.js, for the search in the English pages. */
const TOPICS: [RegExp, string][] = [
  [/مخفی|پنهان|نمایش|دیده/, 'hide'], [/اجباری|الزامی/, 'required'], [/فقط[ \u200c]?خواندنی|قفل/, 'read only'], [/غیر[ \u200c]?فعال/, 'disabled'], [/لیست|فهرست/, 'list'], [/تاریخ|زمان/, 'date'],
  [/خطا|ارور/, 'error'], [/گزینه/, 'options'], [/نصب|راه[ \u200c]?انداز/, 'install'], [/جدول/, 'table'], [/عکس|تصویر/, 'image'], [/پیوست|فایل|آپلود/, 'attachment'], [/اعتبار[ \u200c]?سنجی/, 'validation'],
  [/کامپوننت|فیلد سفارشی/, 'write a custom component'], [/شرط|منطق|لاجیک/, 'logic'], [/استایل|ظاهر|رنگ/, 'styling'], [/داده|مقدار/, 'value'], [/گروه/, 'group'], [/ریکت|react/i, 'react'], [/ویرایشگر|ادیتور/, 'editor'], [/تست|آزمون/, 'test'], [/ناوبری|پنل/, 'properties panel']
];

const shown = (rules: ReadRule[], fields: ReaderField[], form: FormContext, lead?: string): ShownRule => {
  const turn = (a: ShownRule, r: ReadRule): ShownRule => ({ ...a, say: describeRuleFa(r, fields), rule: { ...a.rule, read: [describeRuleFa(r, fields)] }, rows: a.rows.map((x) => ({ ...x, result: RESULTS[x.result] || x.result })) });
  const all = showRules(rules, fields, form, [], lead);
  return { ...turn(all, rules[0]), ...(all.next ? { next: all.next.map((n, i) => turn(n, rules[i + 1])) } : {}) };
};

export async function replyFa(q: string, form: FormContext | null, talk: Talk, opened: OpenForm | null): Promise<Said | null> {
  const say = (md: string, t: Talk = talk): Said => ({ a: { kind: 'say', md }, talk: t, fa: true });
  const small = smallTalkFa(q);
  if (small) return say(small);
  const persian = /[\u0600-\u06ff]/.test(q);
  const fields = form?.fields.length ? (opened ? wordsOf(opened).fields : form.fields.map(readerField)) : [];
  if (form && fields.length) {
    const known = talk.rules.every((r) => [r.target, ...leavesOf(r.when).map((l) => l.field)].every((k) => fields.some((f) => f.key === k)));
    const f = followFa(q, known ? talk : { rules: [] }, fields);
    if (f?.kind === 'add' || f?.kind === 'undo' || f?.kind === 'choose') return { a: f, talk, fa: true };
    if (f?.kind === 'rules') return { a: shown(f.rules, fields, form, f.note), talk: { rules: f.rules }, fa: true };
    if (f?.kind === 'say') return say(plain(f.text));
  }
  // an English word in a Persian conversation that answers nothing: read it as English
  if (!persian) return null;
  const about = aboutFormFa(q, opened);
  if (about) { const at = askedFieldFa(q, opened!); return { a: { kind: 'say', md: about, ...(at !== undefined ? { check: { tab: 'why' as const, at } } : {}) }, talk, fa: true }; }
  const topic = opened ? checkTopic(q, true) : wantsCheck(q, true);
  if (topic) return { a: { kind: 'say', ...(opened ? await answerCheck(topic, opened, true) : askToOpen(topic, true)) }, talk, fa: true };
  const topics = [...(q.match(/[a-z][a-z0-9.()-]+/gi) || []), ...TOPICS.filter(([re]) => re.test(q)).map(([, w]) => w)].join(' ');
  const asks = /[?؟]\s*$|^(چطور|چجوری|چگونه|چرا|چیست|چیه|آیا|کجا|کدام)/.test(q.trim());
  if (form && fields.length) {
    const r = readRequestFa(q, fields);
    if (r.rules.length && !r.problems.length) return { a: shown(r.rules, fields, form), talk: { rules: r.rules }, fa: true };
    const asked = r.problems.find((p) => (p.choices?.length || 0) > 1 && withChoice(q, p.text, p.choices![0]));
    if (asked) return { a: { kind: 'choose', message: asked.message, picks: asked.choices!.map((c) => ({ label: c, say: withChoice(q, asked.text, c)! })) }, talk: { rules: talk.rules, open: { sentence: q, text: asked.text, choices: asked.choices! } }, fa: true };
    if (!asks || !topics) return { a: { kind: 'unknown', why: r.problems.map((p) => p.message).join(' '), more: [] }, talk, fa: true };
  } else if (!asks) return say('اول فرمتان را باز کنید («Add a rule» همین بالا)، بعد بگویید کدام فیلد چه بشود و چه وقت. مثلاً: «توضیح را نشان بده وقتی وضعیت بسته باشد».');
  if (!topics) return say('جواب این را ندارم. من فقط Form.js، زبان FEEL و همین راهنما را می‌شناسم.');
  const a = await fromDocs(topics, null);
  const none: Answer = { kind: 'unknown', why: 'صفحه‌ای دربارهٔ این پیدا نکردم. متن‌های راهنما به انگلیسی است؛ با کلمه‌های انگلیسی هم امتحان کنید.', more: [], ...(a.kind === 'unknown' ? { reports: a.reports } : {}) };
  return { a: a.kind === 'unknown' ? none : a, talk, fa: true };
}
