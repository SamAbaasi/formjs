/** Questions that the check of the opened form answers: "why can't I submit?", "check my form", "write test cases". */
import type { OpenForm } from './formFile';
import { plain } from './about';

export type CheckTab = 'mistakes' | 'why' | 'tests' | 'plain';
/** where the check opens; `at` is the field to explain */
export interface CheckStart { tab: CheckTab; at?: string; /** nothing was found, so there is nothing to see or repair */ clean?: true }

const MY = '(?:my|this|the|our|a|whole|entire|opened|uploaded)';
const PATTERNS: [CheckTab, RegExp][] = [
  // before "check the form": such a question is often one sentence with it
  ['why', /\b(?:why|what|how come|tell me)\b.*\b(?:submit|submitted|send|sent|sending)\b.*|\bsubmit(?: button)? (?:is|does|stays?|keeps?|remains?)(?:n't| not)? .*\b(?:work|disabled|grey|gray|locked|nothing)\b/i],
  ['tests', /\b(?:write|make|create|generate|give|suggest|show|need|want)\b.*\btests?(?:[ -](?:cases?|files?|scenarios?|data))?\b|\bhow (?:can|do) i test\b.*\b(?:form|rules?)\b/i],
  ['plain', /\b(?:run|runs|work|works|compatible|compatibility|usable)\b.*\b(?:plain|standard|stock|vanilla|without the extension|camunda)\b.*|\bneeds? (?:the|an|your|any) extension\b/i],
  ['mistakes', new RegExp(`^(?:please |can you |could you )?(?:check|review|lint|validate|analy[sz]e|inspect|debug|test|verify)\\b(?: ${MY})* (?:form|rules|logic)\\b|\\b(?:mistakes?|errors?|problems?|conflicts?|issues?|bugs?|wrong)\\b.*\\b${MY} (?:form|rules|logic)\\b|\\b(?:rules|logic)\\b.*\\bconflicts?\\b`, 'i')]
];
/** English and Persian. A sentence with "my form" in it may still be a rule: that was looked at before. */
const PERSIAN: [CheckTab, RegExp][] = [
  ['why', /(?:چرا|چی|چه چیزی).*(?:ارسال|سابمیت|submit|فرستاد|می ?فرست)/i],
  ['tests', /(?:تست|آزمون|سناریو).*(?:بنویس|بساز|بده|درست کن)/],
  ['plain', /(?:بدون افزونه|فرم معمولی|کاموندا|camunda).*(?:کار|اجرا)/i],
  ['mistakes', /(?:فرم|قانون).*(?:چک|بررسی|تحلیل)|(?:مشکل|خطا|اشکال|ایراد|تضاد).*(?:فرم|قانون)|فرم.*(?:مشکل|خطا|اشکال|ایراد)/]
];
export function checkTopic(q: string, fa = false): CheckTab | null {
  // about any form, or about this one? "How do I submit a form?" is for the docs
  if (!fa && /^(?:how|where|when|can|does|do|is there)\b/i.test(q) && !/\b(?:my|this|our) (?:form|rules)\b/i.test(q)) return null;
  return (fa ? PERSIAN : PATTERNS).find(([, re]) => re.test(q))?.[0] ?? null;
}

/** The same questions while no form is open. Only a plain request: "an error in my form: …" is a question for the docs. */
export function wantsCheck(q: string, fa = false): CheckTab | null {
  const topic = q.length <= 70 ? checkTopic(q, fa) : null;
  if (topic === 'tests') return fa || /\b(?:my|this|our)\b/i.test(q) ? topic : null;
  if (topic !== 'mistakes') return null;
  return (fa ? /(?:چک|بررسی)/ : /^(?:please |can you |could you )?(?:check|review|lint|validate|analy[sz]e|inspect|debug)\b.*\b(?:my|this|our)\b/i).test(q) ? topic : null;
}
export const askToOpen = (topic: CheckTab, fa = false) => ({
  md: fa ? 'فرمتان را در صفحهٔ Check باز کنید. اشتباه‌هایش را نشان می‌دهد و بیشترشان با یک کلیک درست می‌شوند. فایل در مرورگر شما می‌ماند.'
    : `Open your form on the Check page. ${topic === 'tests' ? 'It makes test cases for its rules, to run or to download.' : 'It shows the mistakes, most of them with a repair of one click.'} The file stays in your browser.`,
  check: { tab: topic } as CheckStart
});

const clean = (yes: boolean) => (yes ? { clean: true as const } : {});
const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
/** The answer in short, and where to see it whole. */
export async function answerCheck(topic: CheckTab, form: OpenForm, fa = false): Promise<{ md: string; check: CheckStart }> {
  const { checkForm, makeTests, needsOf, whyNotSent, usesExtension } = await import('./formCheck');
  const name = `**${plain(form.name)}**`;
  if (topic === 'why') {
    const stops = whyNotSent(form, { extended: usesExtension(form) });
    const at = form.fields.find((f) => f.type === 'button')?.at;
    const list = stops.slice(0, 5).map((s) => `- ${s.field ? plain(s.field) : name}: ${plain(s.message)}`).join('\n') + (stops.length > 5 ? `\n- …` : '');
    if (fa) return { md: `Form.js دکمهٔ Submit را به‌خاطر خطا قفل نمی‌کند؛ بعد از کلیک، مقدارها را رد می‌کند.\n\n${stops.length ? `در فرم خالی این‌ها جلوی ارسال را می‌گیرند:\n\n${list}` : 'در فرم خالی چیزی جلوی ارسال را نمی‌گیرد.'}\n\nمقدارهای خودتان را وارد کنید تا دلیلش را ببینید.`, check: { tab: 'why', at } };
    return { md: `Form.js does not lock a Submit button because of errors: it refuses the values after the click. Only a rule, the switch "Disabled", or a form that is read only or disabled as a whole can lock the button.\n\n${stops.length ? `While ${name} is empty, this stops it:\n\n${list}` : `Nothing stops ${name} while it is empty.`}\n\nPut in the values your user had, and see what stops it then.`, check: { tab: 'why', at } };
  }
  if (topic === 'tests') {
    const n = makeTests(form, { ms: 1500 }).tests.length;
    if (fa) return { md: n ? `برای قانون‌های ${name} تعداد ${n} حالت تست ساختم.` : `${name} قانونی برای تست ندارد.`, check: { tab: 'tests', ...clean(!n) } };
    return { md: n ? `I made ${count(n, 'test case')} for the rules of ${name}. You can run each one in the form, or download them as a test file.` : `${name} has no rule to test yet.`, check: { tab: 'tests', ...clean(!n) } };
  }
  if (topic === 'plain') {
    const what = [...new Set(needsOf(form).map((n) => n.what))];
    if (fa) return { md: what.length ? `${name} چیزهایی دارد که Form.js معمولی نمی‌شناسد: ${plain(what.slice(0, 5).join('، '))}.` : `${name} به افزونه نیاز ندارد و در Form.js معمولی کار می‌کند.`, check: { tab: 'plain', ...clean(!what.length) } };
    return { md: what.length ? `Not everything: plain Form.js does not know these parts of ${name}:\n\n${what.slice(0, 6).map((w) => `- ${plain(w)}`).join('\n')}${what.length > 6 ? '\n- …' : ''}` : `Yes: everything in ${name} is known to plain Form.js 2.3.0.`, check: { tab: 'plain', ...clean(!what.length) } };
  }
  const { findings } = checkForm(form, { ms: 1500 });
  const of = (l: string) => findings.filter((x) => x.level === l).length;
  if (fa) return { md: findings.length ? `در ${name} این‌ها را پیدا کردم: ${of('error')} خطا، ${of('warning')} هشدار و ${of('note')} نکته. متن هر کدام به انگلیسی است.` : `در ${name} مشکلی پیدا نکردم.`, check: { tab: 'mistakes', ...clean(!findings.length) } };
  return {
    md: findings.length ? `In ${name} I found ${count(of('error'), 'error')}, ${count(of('warning'), 'warning')} and ${count(of('note'), 'note')}.\n\n${findings.slice(0, 3).map((x) => `- ${x.field ? `**${plain(x.field)}**: ` : ''}${plain(x.message)}`).join('\n')}${findings.length > 3 ? `\n- and ${findings.length - 3} more` : ''}` : `I found no mistake in ${name}, and no rules that work against each other.`,
    check: { tab: 'mistakes', ...clean(!findings.length) }
  };
}
