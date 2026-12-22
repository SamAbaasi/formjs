/** "Add it" and "undo" in Persian: the same changes, said in Persian. */
import type { Answer, Said } from './ask';
import { wordsOf } from './formSentence';
import { describeRuleFa } from './ruleReaderFa';
import type { Talk } from './talk';
import { addRules, openedForm, undoLast } from './work';
import { plain } from './about';

export function actFa({ a, talk }: Said, before: Talk): { a: Answer; talk?: Talk; fa: true } {
  const say = (md: string, t: Talk | undefined = talk) => ({ a: { kind: 'say' as const, md }, talk: t, fa: true as const });
  if (a.kind === 'undo') {
    if (undoLast()) return say('آخرین تغییر برگردانده شد.');
    return before.rules.length ? say('فراموشش کردم. قانون بعدی را بگو.', { rules: [] }) : say('چیزی برای برگرداندن نیست.', { rules: [] });
  }
  if (a.kind !== 'add') return { a, talk, fa: true };
  const form = openedForm();
  const did = form ? before.rules.map((r) => describeRuleFa(r, wordsOf(form).fields)) : [];
  const done = addRules(before.rules, a.existing);
  if (done.ok) return { a: { kind: 'added', did, form: done.form, steps: done.steps }, talk, fa: true };
  if (!form) return say('اول فرمت را باز کن («Rules for my form» همین بالا). بعد قانون را در آن می‌گذارم و می‌توانی فرم را بگیری.');
  if ('why' in done) return say(`این قانون را نمی‌شود اضافه کرد: ${plain(done.why)}`);
  return { a: { kind: 'choose', message: `«${done.field}» از قبل قانونی برای این دارد: ${done.existing}`, picks: [{ label: 'هر دو بماند', say: 'هر دو بماند' }, { label: 'جایگزین قبلی شود', say: 'جایگزین قبلی شود' }] }, talk, fa: true };
}
