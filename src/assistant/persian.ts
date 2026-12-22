/** What the panel needs to know about Persian before the Persian reader is loaded. */
const QUOTED = /"[^"\n]*"|«[^»\n]*»|“[^”\n]*”/g;
/** Persian words outside quotes decide, so an English sentence about a Persian label stays English. */
export const isPersian = (text: string) => /[\u0600-\u06ff]/.test(text.replace(QUOTED, ' '));

/** The words around an answer. */
export const TEXT = {
  en: {
    put: 'Put this on', of: 'of', read: 'I read:', negative: ' Hide is negative logic: the rule is true when the field must be hidden.',
    when: 'When', field: 'The field', gets: 'The field gets', feel: 'Try it on the FEEL page', toForm: 'Put it in my form', added: 'Added to', see: 'Try it and download the form', undo: 'Undo', undoSay: 'undo', toCheck: 'Open the Check page', check: { mistakes: 'See and repair them', why: 'See it on my form', tests: 'See the test cases', plain: 'See what is different' },
    changes: (n: number) => (n === 1 ? 'That is one change so far.' : `That is ${n} changes so far.`),
    attempt: 'Try:', closest: 'Closest pages:', also: 'Also:', maybe: 'I am not sure which page it is. It may be one of these:',
    reported: 'Reported to the form-js project:', open: 'still open', closed: 'closed', declined: 'closed, not planned', fixed: 'fixed in', since: 'added in', own: 'Ask your own ChatGPT or Claude, and check it here', prompt: 'Copy as a prompt for your own AI', docs: '', unchecked: 'A reader reported this. Nobody else has checked it yet.'
  },
  fa: {
    put: 'این را بگذارید روی', of: 'از', read: 'این‌طور فهمیدم:', negative: ' در Hide منطق برعکس است: وقتی نتیجه true باشد، فیلد مخفی می‌شود.',
    when: 'وقتی', field: 'فیلد', gets: 'مقدار فیلد', feel: 'امتحان در صفحهٔ FEEL', toForm: 'در فرم من بگذار', added: 'اضافه شد به', see: 'امتحان و دریافت فرم', undo: 'برگردان', undoSay: 'برگردان', toCheck: 'باز کردن صفحهٔ Check', check: { mistakes: 'دیدن و درست کردن همه', why: 'روی فرم خودم ببینم', tests: 'دیدن حالت‌های تست', plain: 'دیدن تفاوت‌ها' },
    changes: (n: number) => `تا الان ${n.toLocaleString('fa-IR')} تغییر.`,
    attempt: 'مثلاً:', closest: 'نزدیک‌ترین صفحه‌ها:', also: 'همچنین:', maybe: 'مطمئن نیستم کدام صفحه است. شاید یکی از این‌ها باشد:',
    reported: 'گزارش‌شده به پروژهٔ form-js:', open: 'هنوز باز', closed: 'بسته', declined: 'بسته، در برنامه نیست', fixed: 'رفع‌شده در', since: 'اضافه‌شده در', own: 'از ChatGPT یا Claude خودتان بپرسید و جواب را اینجا بسنجید', prompt: 'کپی به شکل متن آماده برای هوش مصنوعی خودتان', docs: 'متن‌های راهنما به انگلیسی است. این بخش به سؤال شما نزدیک‌تر است:', unchecked: 'این را یکی از خواننده‌ها گزارش کرده و هنوز کس دیگری بررسی‌اش نکرده است.'
  }
};
