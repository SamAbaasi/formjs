/**
 * The rule reader for Persian: written, colloquial, and mixed with the English labels of a form.
 *
 *   normalise -> words -> items (keywords, fields, options, numbers) -> sentence layout
 *   (condition / effect, the verb comes last) -> { target, effect, condition tree } or a question back.
 *
 * Same output as readRequest in ruleReader.ts. Every word has to be accounted for; a word that is
 * not understood, or a name that fits twice, is asked back and never guessed.
 *
 * Ideas taken from (no code or data copied):
 *  - character folding and half-space rules as in Hazm (MIT) https://github.com/roshan-research/hazm,
 *    Parsivar (MIT) https://github.com/ICTRC/Parsivar and Virastar (MIT) https://github.com/brothersincode/virastar
 *  - "X را + bare noun + light verb" as the frame of an order: Samvelian & Faghiri, PersPred, https://aclanthology.org/L14-1679/
 */
import { holds, leavesOf, valuesToTry, readRequest, type ReaderField, type ReaderOption, type ReadRule, type Cond, type Leaf, type LeafOp, type Effect, type Property, type ProblemKind, type Reading } from './ruleReader';

// ---------- letters ----------
const FOLD: Record<string, string> = { 'ي': 'ی', 'ى': 'ی', 'ے': 'ی', 'ئ': 'ی', 'ك': 'ک', 'ة': 'ه', 'ۀ': 'ه', 'ہ': 'ه', 'ھ': 'ه', 'ؤ': 'و', 'أ': 'ا', 'إ': 'ا', 'ٱ': 'ا', 'آ': 'ا', '،': ',', '؛': ';', '؟': '?', '٫': '.', '٪': '%' };
/** One spelling for every letter and digit; half-space becomes a space (names are compared without spaces). */
export function normFa(s: string): string {
  return s.toLowerCase().replace(/(\p{L})\1{2,}/gu, '$1')
    .replace(/[\u064b-\u065f\u0670\u0640\u200e\u200f\u200d\ufeff]/g, '')
    .replace(/[\u06f0-\u06f9]/g, (d) => String(d.charCodeAt(0) - 0x06f0)).replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[يىےئكةۀہھؤأإٱآ،؛؟٫٪]/g, (c) => FOLD[c])
    .replace(/\u066c/g, '').replace(/(\d)[,٬](?=\d{3}(?!\d))/g, '$1')
    .replace(/[\u200c\u00a0]/g, ' ')
    .replace(/≥/g, '>=').replace(/≤/g, '<=').replace(/≠/g, '!=')
    .replace(/<-|->|=>|[←→⇒⇐➜➡⟵⟶]/g, ' → ');
}
const ARABIC = /[\u0600-\u06ff]/;
const QUOTED = /"[^"\n]*"|«[^»\n]*»|“[^”\n]*”|„[^“\n]*“/g;
/** Read it as Persian? Persian words outside quotes decide, so English labels inside a Persian sentence are fine. */
export const isPersian = (text: string): boolean => ARABIC.test(text.replace(QUOTED, ' ')) || (ARABIC.test(text) && !/[a-z]{2}/i.test(text.replace(QUOTED, ' ')));
/** letters that sound the same, for typing slips only */
const sound = (w: string) => w.replace(/[ذضظ]/g, 'ز').replace(/[صث]/g, 'س').replace(/ط/g, 'ت').replace(/ح/g, 'ه').replace(/غ/g, 'ق');
function distance(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 2) return 3;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i), before: number[] = [];
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], before[j - 2] + 1);
    }
    before = prev; prev = row;
  }
  return prev[b.length];
}

// ---------- words of the language ----------
const LEX_SRC = `IF:اگر|اگه|اگ|چنانچه|هرگاه|وقتی|وقتی که|هر وقت|هر وقت که|هر زمان|هر زمان که|هر موقع|زمانی که|هنگامی که|موقعی که|در صورتی که|در صورت|در حالتی که|به شرطی که|به شرط اینکه|به شرط انکه|به شرط|مشروط بر اینکه|مشروط به اینکه|مشروط بر انکه|پس از انکه|پس از اینکه|بعد از اینکه|بعد از انکه|به محض اینکه|همین که|تنها زمانی که|فقط زمانی که|فقط وقتی|فقط وقتی که|تنها وقتی که|تنها وقتی|فقط اگر|فقط اگه|فقط در صورتی که|تنها در صورتی که|صرفا در صورتی که|فقط هنگامی که|فقط موقعی که|تنها زمانی|فقط زمانی|زمانی|تنها در صورتی|فقط در صورتی|در صورتی|در شرایطی که|در مواردی که|در مواقعی که|if|when
UNLESS:به جز وقتی که|به جز وقتی|جز وقتی که|به جز زمانی که|مگر در شرایطی که|مگر در مواردی که|مگر وقتی|مگر وقتی که|مگر زمانی که|مگر اگر|مگر اگه|مگر اینکه|مگر انکه|مگر|مگه اینکه|مگه|الا اینکه|unless
WHILE:تا وقتی|تا وقتی که|تا زمانی که|تا زمانی|مادامی که|مادام که|تا موقعی که|تا هنگامی که
TA:تا
KE:که|ک
ONLY:فقط|تنها|صرفا|only
OTHER:وگرنه|و گرنه|در غیر این صورت|در غیر این حالت|در غیر ان صورت|و الا|والا|otherwise|else
THEN:انگاه|اونوقت|اون وقت|ان وقت|پس|then
THAT:در این صورت|در این حالت|در همین حالت|تو این حالت|تو همین حالت|در ان صورت|در چنین حالتی|در همین شرایط
ALSO:همچنین|همینطور|همین طور|همینجور|در ضمن|ضمنا|بعدش|علاوه بر این|هم چنین|also
AND:و|and|&|و همچنین|و نیز|ولی|اما
OR:یا|or|و یا
OR2:یا اینکه|یا انکه|و یا اینکه
HAM:هم|both
TOO:نیز
MUSTNOT:نباید|نبایستی
BOTH:هر دو|هردو|جفتشون|همزمان|هم زمان|در عین حال
NA:نه|و نه
RA:را|رو
FOR:برای|واسه|for
X:لطفا|لطفن|بی زحمت|اگه میشه|اگر میشه|اگر ممکنه|اگه ممکنه|اگر ممکن است|سلام|درود|وقت بخیر|ممنون|ممنونم|مرسی|تشکر|با تشکر|سپاس|متشکرم|خسته نباشید|خسته نباشی|میخوام|می خواهم|میخواهم|می خوام که|میخوام که|لطف کن|ببین|خب|اقا|دیگه|دیگر|هنوز|همچنان|الان|حتما|فیلد|فیلدهای|فیلدها|فیلدای|گزینه|گزینه ی|گزینه های|مقدار|مقدارش|بخش|قسمت|کاربر|طرف|متقاضی|بیمار|مراجع|مراجعان|مراجعانی|شخص|please|انان|انها|اونا|خودش|یک|یه|حالت|در حالت|جواب|پاسخ|قرار|وجود|ثبت|اعلام|فهرست|لیست|نگه دار|نگه داشته|اه|قربون دستت|زحمتی نیست|اگه زحمتی نیست|توسط|خود|برقرار|موارد|مورد|دستت درد نکنه|لطف کنید|لطف|ببخشید|مال|صورت|انجام|بهتره|خواهشمندم|روزتون بخیر|روز بخیر|امکانش هست|اگه امکانش هست|دیگ
PRON:اون|ان|این|اونو|اینو|همین|همون|همان|ش|انرا|اونم
MUST:باید|بایستی|می بایست
IN:در|تو|توی|توش|داخل|جزو|میان|از بین|از میان|در میان|داخلش
AZ:از
BA:با|به
EQ:برابر|برابر با|مساوی|مساوی با|معادل|=|==|روی|تنظیم|equals
NE:مخالف|مخالف با|غیر از|به جز|بجز|به غیر از|غیر|!=|<>|جز|فاقد|بدون|چیزی غیر از|چیزی جز|هر چیزی جز|هر چیزی غیر از
GT:بیشتر از|بیش از|بزرگتر از|بزرگ تر از|بالاتر از|بالای|بیشتر|بیش|بزرگتر|بالاتر|>|تجاوز|فراتر از|رد
LT:کمتر از|کوچکتر از|کوچک تر از|پایینتر از|پایین تر از|زیر|کمتر|کوچکتر|پایینتر|<
GE:حداقل|دست کم|لااقل|کمینه|>=
LE:حداکثر|نهایتا|فوقش|بیشینه|<=
PGE:یا بیشتر|به بالا|و بیشتر|یا بالاتر|به بعد
PLE:یا کمتر|به پایین|و کمتر|یا پایینتر
OR,GT:یا بیشتر از|یا بیش از|یا بالاتر از|یا بالای
OR,LT:یا کمتر از|یا زیر
AND,GT:و بیشتر از
AND,LT:و کمتر از
BTW:بین|مابین|ما بین|between|در بازه|در محدوده
ONEOF:یکی از|هر کدام از|هر یک از|یکی از گزینه های|جزو یکی از|یکی از این ها|یکی از اینها
NONEOF:هیچ کدام از|هیچکدام از|هیچ یک از|هیچیک از|هیچ کدوم از|هیچکدوم از|هیچ کدام|هیچکدام|هیچ کدوم|هیچکدوم|هیچ یک|هیچ گزینه ای|هیچی
EMPTY:خالی|empty|blank|بدون مقدار|تهی
FILL:پر|وارد|تکمیل|مشخص|نوشته|filled|پر کردن|وارد کردن|تعیین|درج
TICK:تیک|علامت|checked|ticked|تیکدار|تیک دار
SEL:انتخاب|selected
HAS:شامل|حاوی|includes|contains|دارای
PAST:سپری|گذشته|در گذشته|قبل از امروز|پیش از امروز|از امروز گذشته|قبل از الان|از زمان حال گذشته|از الان گذشته|past
FUT:اینده|در اینده|بعد از امروز|پس از امروز|بعد از الان|future
BEF:قبل از|پیش از|زودتر از|قبل|before
AFT:بعد از|پس از|دیرتر از|بعد|after
YES:بله|اره|yes|true
NO:خیر|false
S_SHOW:قابل نمایش|نشان|نشون|نمایش|نمایان|ظاهر|دیده|show|visible|shown|قابل مشاهده|قابل دیدن
S_HIDE:مخفی|پنهان|قایم|hide|hidden|ناپدید
S_REQ:اجباری|الزامی|ضروری|لازم|واجب|required|require|mandatory
S_OPT:اختیاری|optional|دلبخواه|غیراجباری|غیر اجباری|غیرالزامی|غیر الزامی|غیرضروری|غیر ضروری
S_LOCK:قفل|فقط خواندنی|فقط خوندنی|readonly|read only|read-only|غیرقابل ویرایش|غیر قابل ویرایش|غیرقابل تغییر|غیر قابل تغییر|lock|locked
S_UNL:قابل ویرایش|قابل تغییر|editable|unlock
S_DIS:غیرفعال|غیر فعال|disable|disabled|خاموش
S_EN:فعال|enable|enabled|روشن
NOTP:اینطور نباشد که|این طور نباشد که`;
const despace = (s: string) => s.replace(/ /g, '');
const LEX = new Map<string, string[]>();
const LEX_WORDS = new Set<string>();
for (const line of LEX_SRC.split('\n')) {
  const at = line.indexOf(':');
  for (const p of line.slice(at + 1).split('|')) { const n = normFa(p).trim(); LEX.set(despace(n), line.slice(0, at).split(',')); n.split(' ').forEach((w) => LEX_WORDS.add(w)); }
}
LEX.set(':', ['THEN']); LEX.set('→', ['THEN']);
const MAX_SPAN = 6;

/** Light verbs and copulas. `-` = a negative form. Checked after the keywords, so «نشون» is never a verb. */
const VERB = /^(ن|نمی|می|ب)?(بود|باش|هست|شد|شو|ش|کرد|کن|خورد|خور|زد|زن|داشت|دار|گرد|گردید|افتاد|موند|ماند|مون|پذیرفت|پذیر|گرفت|گیر|داد|ده|د|امد|اومد|یاد|گذاشت|ذاشت|رسید|رس)(ه|م|ی|د|ند|ن|یم|ید|ین)?$/;
const BARE = new Set(['کن', 'باش', 'شو', 'بود', 'شد', 'کرد', 'خورد', 'زد', 'داشت', 'هست', 'گردید', 'افتاد', 'داد', 'گرفت', 'رسید']);
const verb = (w: string): '+' | '-' | null => {
  if (w === 'است' || w === 'ه' || w === 'هستش' || w === 'ست') return '+';
  if (/^نیست(ش|ند|ن)?$/.test(w)) return '-';
  const m = w.match(VERB);
  if (!m) return null;
  const [, pre, stem, end] = m;
  if (!pre && !end && !BARE.has(stem)) return null;
  if ((stem === 'د' || stem === 'ده' || stem === 'ش' || stem === 'یاد') && !pre && !(stem === 'ش' && end === 'ه')) return null;
  return pre === 'ن' || pre === 'نمی' ? '-' : '+';
};

// number words; a class tells what may follow with «و»: hundreds, then tens, then ones
const NUMS: Record<string, [number, number]> = {};
'صفر یک دو سه چهار پنج شش هفت هشت نه ده یازده دوازده سیزده چهارده پانزده شانزده هفده هجده نوزده'.split(' ').forEach((w, i) => { NUMS[w] = [i, 1]; });
'بیست سی چهل پنجاه شصت هفتاد هشتاد نود'.split(' ').forEach((w, i) => { NUMS[w] = [(i + 2) * 10, 2]; });
'صد دویست سیصد چهارصد پانصد ششصد هفتصد هشتصد نهصد'.split(' ').forEach((w, i) => { NUMS[w] = [(i + 1) * 100, 3]; });
Object.entries({ 'یه': 'یک', 'شیش': 'شش', 'چار': 'چهار', 'هیفده': 'هفده', 'هیجده': 'هجده', 'هیژده': 'هجده', 'هژده': 'هجده', 'پونزده': 'پانزده', 'شونزده': 'شانزده', 'بیس': 'بیست', 'چل': 'چهل', 'پونصد': 'پانصد', 'شیشصد': 'ششصد', 'یکصد': 'صد' }).forEach(([a, b]) => { NUMS[a] = NUMS[b]; });
delete NUMS['نه']; // «نه» is "no / neither" far more often than nine
const isNum = (w: string | undefined) => !!w && (/^\d/.test(w) || w in NUMS);
const SCALE: Record<string, number> = { 'هزار': 1e3, 'میلیون': 1e6, 'ملیون': 1e6, 'میلیارد': 1e9 };
const UNITS = new Set(['روز', 'روزه', 'سال', 'ساله', 'سالگی', 'تا', 'عدد', 'تومان', 'تومن', 'ریال', 'نفر', 'درصد', 'ماه', 'ساعت', 'مورد', 'دونه', 'دانه', 'تایی']);
/** which field a bare "under 18 years" may be about */
const UNIT_HINT: Record<string, string[]> = { 'سال': ['سن', 'age'], 'ساله': ['سن', 'age'], 'سالگی': ['سن', 'age'], 'روز': ['روز', 'day', 'days'], 'روزه': ['روز', 'day', 'days'], 'نفر': ['نفر', 'guests', 'people'] };

/** Common form words in both languages, to find «اولویت» on a form that says "Priority". Hand-written. */
const GLOSS_SRC = 'نوع:type,kind;مرخصی:leave;روز:day,days;روزها:days;تعداد:number,quantity;اول:first;اخر:last;شروع:first,start;پایان:last,end;تاریخ:date;زمان:time;دلیل:reason,justification;علت:reason;توضیح:reason,description,comment,توضیحات;توضیحات:reason,description,comment;جایگزین:replacement,جانشین;جانشین:replacement;همکار:colleague;مدیر:manager;تایید:approved,approval;تلفن:phone;موبایل:mobile,همراه;ایمیل:email;پیامرسان:messenger;اضطراری:emergency;کاری:work;کار:work;سفر:travel,travelling;خارج:abroad;بله:yes;اره:yes;خیر:no;دستگاه:device;لپتاپ:laptop;گوشی:phone;پرینتر:printer;چاپگر:printer;صفحه:screen;نمایشگر:screen;باتری:battery;کیبورد:keyboard;صفحهکلید:keyboard;گارانتی:warranty;ضمانت:warranty;هزینه:cost;براورد:estimated;تخمینی:estimated;قیمت:price,cost;مبلغ:amount,total;کل:total;خرید:purchase;سریال:serial;شماره:number;مشکل:problem;شرح:description;فوریت:urgency;اولویت:priority,urgency;فوری:urgent;عادی:normal;معمولی:normal;کم:low;پایین:low;بالا:high;زیاد:high;متوسط:medium;مشتری:customer;تکنسین:technician;یادداشت:note;قطعه:part;قطعات:parts;مهمان:guests,guest;مهمانها:guests;دانشجو:student;دانشجویی:student;هتل:hotel;سازمان:organisation,organization;حساسیت:allergy;الرژی:allergy;سایز:size;اندازه:size;کوچک:small;بزرگ:large;دسته:category;دستهبندی:category;سختافزار:hardware;نرمافزار:software;مبلمان:furniture;بودجه:budget;تامینکننده:supplier,vendor;فروشنده:supplier,seller;ادرس:address,نشانی;نشانی:address;تحویل:delivery;ارسال:delivery;فاکتور:invoice,صورتحساب;صورتحساب:invoice,billing;نظر:comment,remark;کامنت:comment,نظر;تکراری:recurring;سن:age;بیمه:insurance;علایم:symptoms,علائم;تب:fever;سرفه:cough;سردرد:headache;درد:pain;سیگاری:smoker;دارو:medication,داروهای;داروها:medication,داروهای;خون:blood;خونی:blood;گروه:group;باردار:pregnant,بارداری;بارداری:pregnant;حامله:pregnant,بارداری;سرپرست:guardian;مراجعه:visit;ویزیت:visit;واکسن:vaccination;واکسیناسیون:vaccination,واکسن;اسیب:injury;مصدومیت:injury;پیگیری:follow-up;نام:name;اسم:name,نام;کد:code;تخفیف:discount;وضعیت:status;بسته:closed;باز:open;استعلاجی:sick;استحقاقی:vacation;تعطیلات:vacation;بدونحقوق:unpaid;زایمان:parental;تیم:team;لید:lead;دپارتمان:department;بازاریابی:marketing;تحقیقات:research,پژوهش;پژوهش:research;عملیات:operations;اصلی:original;اورجینال:original;سازگار:compatible;صبح:morning;عصر:afternoon;بعدازظهر:afternoon;شب:evening;گیاهخوار:vegetarian;گیاهخواری:vegetarian;وگان:vegan;خبر:news;اخبار:news;خبرنامه:news;ورود:arrival;خروج:departure;استاندارد:standard;ویایپی:vip;توجیه:justification;سطح:level;مراکز:centres;کارگاه:workshops;کارگاهها:workshops;غذایی:dietary;منزل:home,خانه;خانه:home,منزل;همراه:mobile;پرداخت:payment;هدیه:gift;کالا:item;رییس:head,director;قبول:accepted;پذیرش:accepted;مرکز:centres,centre;پیشفاکتور:quote;مدیرعامل:director';
const GLOSS = new Map<string, string[]>();
for (const e of GLOSS_SRC.split(';')) { const [a, b] = e.split(':'); const k = normFa(a); const v = b.split(',').map(normFa); GLOSS.set(k, [...(GLOSS.get(k) || []), ...v]); for (const x of v) GLOSS.set(x, [...(GLOSS.get(x) || []), k]); }
const STOPW = new Set(['of', 'the', 'a', 'an', 'to', 'for', 'in', 'on', 'at', 'i', 'my', 'me', 'you', 'your', 'is', 'از', 'به', 'در', 'با', 'و', 'ی']);

// ---------- words of the form ----------
interface Name<T> { x: T; dk: string; words: string[]; count?: number }
interface Found { one?: ReaderField; many?: ReaderField[]; tier: number }
interface OptHit { f: ReaderField; o?: ReaderOption; many?: ReaderOption[]; tier: number }
const NO_VALUE = new Set(['group', 'dynamiclist', 'text', 'html', 'image', 'spacer', 'separator', 'button', 'iframe', 'table', 'documentPreview']);
const WORD = /"[^"]*"|>=|<=|!=|<>|==|→|[=<>(),:;?&%]|\d+(?:\.\d+)?|[\p{L}\p{M}][\p{L}\p{M}\p{N}_'’-]*/gu;
const split = (s: string): string[] => (normFa(s).replace(/([a-z])(?=[\u0600-\u06ff])|([\u0600-\u06ff])(?=[a-z])|(\d)(?=[\p{L}])|([\u0600-\u06ff])(?=\d)/gu, '$1$2$3$4 ').match(WORD) || []);
const plain = (w: string) => w.replace(/['’]s$/, '').replace(/['’]/g, '');
const nameOf = <T,>(x: T, label: string): Name<T> => { const ws = split(label).map(plain); return { x, dk: ws.join(''), words: ws.filter((w) => !STOPW.has(w)), count: ws.length }; };
class Index {
  fields: ReaderField[]; names: Name<ReaderField>[] = []; opts = new Map<string, Name<ReaderOption>[]>(); words = new Set<string>(); near = new Map<string, string | null>();
  constructor(fields: ReaderField[]) {
    this.fields = fields;
    for (const f of fields) {
      if (f.label) this.names.push(nameOf(f, f.label));
      this.names.push({ x: f, dk: despace(normFa(f.key).replace(/_/g, '')), words: [] }, { x: f, dk: normFa(f.key), words: [] });
      if (f.options) this.opts.set(f.key, f.options.flatMap((o) => [nameOf(o, o.label), ...(typeof o.value === 'string' && o.value.length > 2 ? [{ x: o, dk: normFa(o.value), words: [] }] : [])]));
    }
    for (const n of [...this.names, ...[...this.opts.values()].flat()]) n.words.forEach((w) => this.words.add(w));
  }
  /** what a typed word may stand for among the words of the form */
  forms(w: string): string[] { const out = [w]; for (const g of GLOSS.get(w) || []) if (this.words.has(g)) out.push(g); return out; }
  knows(w: string) { return this.words.has(w) || (GLOSS.get(w) || []).some((g) => this.words.has(g)); }
  /** tier 3: the whole name; 2: all its words in any order; 1: some of its words */
  tier<T>(n: Name<T>, ws: string[], joined: string, keyword: boolean): number {
    if (joined === n.dk) return 3;
    if (keyword || !n.words.length) return 0;
    if (ws.length > 1 && ws.length === n.count && joined.length >= 8 && Math.abs(joined.length - n.dk.length) < 2 && ws.every((w) => /^\p{L}/u.test(w) && (n.words.includes(w) || !LEX_WORDS.has(w) && !verb(w))) && distance(joined, n.dk) === 1) return 2;
    const content = ws.filter((w) => !STOPW.has(w));
    if (!content.length || STOPW.has(ws[0]) || STOPW.has(ws[ws.length - 1])) return 0; // «گروه خونی A»: the A is not an article
    const used = new Set<string>();
    for (const w of content) { const hit = this.forms(w).find((x) => n.words.includes(x)); if (!hit) return 0; used.add(hit); }
    return used.size === new Set(n.words).size ? 2 : 1;
  }
}

// ---------- items ----------
interface It { t: string[]; w: string; n?: number; unit?: string; f?: Found; o?: OptHit[]; q?: string; c?: Cond; v?: '+' | '-'; unk?: boolean; range?: [number, number] }
const has = (x: It | undefined, ...tags: string[]) => !!x && tags.some((t) => x.t.includes(t));
const ent = (x: It) => !!(x.f || x.o);
/** a keyword and nothing else */
const kw = (x: It | undefined, ...tags: string[]) => !!x && !ent(x) && x.q === undefined && has(x, ...tags);

interface Soft { kind: ProblemKind; text: string; message: string; choices?: string[]; weight: number }
const show = (f: ReaderField) => f.label || f.key;
const q = (s: string) => `«${s}»`;
const isList = (f: ReaderField) => f.type === 'checklist' || f.type === 'taglist';
const isChoice = (f: ReaderField) => f.type === 'select' || f.type === 'radio';
const not = (c: Cond): Cond => ('not' in c ? c.not : { not: c });
/** the "yes" of a yes/no choice */
const yesOf = (f: ReaderField) => (isChoice(f) && f.options?.length === 2 ? f.options.find((o) => ['yes', 'بله', 'اره', 'true'].includes(normFa(o.label))) || null : null);
const TYPE_FA: Record<string, string> = { number: 'یک عدد', checkbox: 'یک تیک', datetime: 'یک تاریخ', select: 'یک فهرست انتخابی', radio: 'یک فهرست انتخابی', checklist: 'یک فهرست چندانتخابی', taglist: 'یک فهرست چندانتخابی' };
const PROPERTY: Record<Effect, [Property, boolean]> = { show: ['hide', true], hide: ['hide', false], require: ['required', false], optional: ['required', true], lock: ['readonly', false], unlock: ['readonly', true], disable: ['disabled', false], enable: ['disabled', true] };
const OPPOSITE: Record<Effect, Effect> = { show: 'hide', hide: 'show', require: 'optional', optional: 'require', lock: 'unlock', unlock: 'lock', disable: 'enable', enable: 'disable' };
const STATE: Record<string, Effect> = { S_SHOW: 'show', S_HIDE: 'hide', S_REQ: 'require', S_OPT: 'optional', S_LOCK: 'lock', S_UNL: 'unlock', S_DIS: 'disable', S_EN: 'enable' };
const stateOf = (x: It) => { const t = x.t.find((y) => STATE[y]); return t ? STATE[t] : null; };
interface Clause { effect: Effect; targets: ReaderField[] }

const MSG = {
  what: (s: string) => `این بخش را متوجه نشدم: ${q(s)}. بنویسید چه اتفاقی برای کدام فیلد بیفتد و چه وقت؛ مثلا «اگر نوع برابر الف بود، توضیحات را نشان بده».`,
  noCond: 'فهمیدم چه کاری باید بشود، ولی نگفتید چه وقت. شرط را هم بنویسید؛ مثلا «... وقتی فلان فیلد خالی بود».',
  noEffect: 'شرط را فهمیدم، ولی نگفتید چه اتفاقی بیفتد. بنویسید کدام فیلد نشان داده شود، مخفی، اجباری، اختیاری، قفل یا غیرفعال شود.',
  noTarget: 'نگفتید این کار روی کدام فیلد انجام شود. نام فیلد را هم بنویسید.',
  logic: '«و» و «یا» با هم آمده‌اند و این جمله دو جور خوانده می‌شود. با ویرگول یا پرانتز بگویید کدام‌ها با هم هستند.',
  two: 'این جمله دو جور خوانده می‌شود: معلوم نیست شرط کجا تمام می‌شود. بین شرط و کار یک ویرگول بگذارید.',
  never: 'این شرط هیچ‌وقت درست نمی‌شود (مثلا یک فیلد هم‌زمان دو مقدار داشته باشد، یا بازه‌ای که سر و ته آن جابه‌جاست).',
  always: 'این شرط همیشه درست است و قاعده به چیزی وابسته نمی‌شود. منظورتان همین است؟',
  self: (f: string) => `${q(f)} هم در شرط آمده و هم قاعده روی خودش است. یک فیلد نمی‌تواند به مقدار خودش وابسته باشد.`,
  clash: 'برای یک فیلد دو کار ضد هم خواسته شده است. کدام را می‌خواهید؟',
  question: 'این بیشتر شبیه سؤال یا گفت‌وگوست تا قاعده. قاعده می‌گوید برای یک فیلد چه اتفاقی بیفتد و چه وقت؛ مثلا «اگر اولویت زیاد بود، توضیحات را اجباری کن».',
  latin: 'فارسی با حروف انگلیسی را مطمئن نمی‌خوانم. لطفا با حروف فارسی یا به انگلیسی بنویسید.',
  until: 'معلوم نیست منظور «تا وقتی که این‌طور هست» است یا «تا وقتی که این‌طور بشود». با «وقتی» یا «مگر اینکه» بنویسید.',
  empty: 'بنویسید چه اتفاقی برای کدام فیلد بیفتد و چه وقت.',
  other: (s: string) => `نفهمیدم در غیر این صورت چه باید بشود: ${q(s)}.`,
  which: (w: string) => `${q(w)} به چند فیلد می‌خورد. کدام را می‌گویید؟`
};

type Unit = { c: Cond; join: string | null; comma: boolean; inner?: string };
class Fa {
  ix: Index; soft: Soft[] = []; memo = new Map<string, Cond | null>();
  constructor(fields: ReaderField[]) { this.ix = new Index(fields); }
  note(kind: ProblemKind, text: string, message: string, weight: number, choices?: string[]) { this.soft.push({ kind, text, message, weight, ...(choices ? { choices } : {}) }); }

  known(w: string) { return LEX.has(w) || LEX_WORDS.has(w) || this.ix.knows(w) || !!verb(w) || w in NUMS || w in SCALE || UNITS.has(w); }
  /** A word that is not known: a glued ending, two words typed as one, or a typing slip. */
  repair(w: string): string[] {
    if (this.known(w) || !/^[\p{L}]/u.test(w) || w.length < 3) return [w];
    for (const [suf, add] of [['هایی', ''], ['های', ''], ['ها', ''], ['شون', ''], ['ست', 'است'], ['رو', 'را'], ['را', 'را'], ['ی', ''], ['ش', ''], ['ه', 'است'], ['و', 'را'], ['م', ''], ['ا', ''], ['s', '']] as [string, string][]) {
      const stem = w.slice(0, -suf.length);
      if (w.endsWith(suf) && stem.length > 1 && this.known(stem) && !(add === 'است' && verb(stem))) return add ? [stem, add] : [stem];
    }
    for (let i = 2; i <= w.length - 2; i++) { const a = w.slice(0, i), b = w.slice(i); if (this.known(a) && this.known(b) && !(verb(a) && !LEX.has(a) && verb(b))) return [a, b]; }
    if (!this.ix.near.has(w)) {
      let best: string | null = null, bd = 9, tie = false;
      const starts = [...this.ix.words].filter((c) => c.length > w.length && c.startsWith(w));
      for (const c of [...this.ix.words, ...LEX_WORDS]) {
        if (c.length < 3 || Math.abs(c.length - w.length) > 2) continue;
        const d = distance(sound(w), sound(c));
        if (d < bd) { best = c; bd = d; tie = false; } else if (d === bd && c !== best) tie = true;
      }
      const ok = best && !tie && (bd === 0 || (bd === 1 && (w.length >= 5 || (w.length === 4 && best.length === 4 && best.slice(0, 3) === w.slice(0, 3)))) || (bd === 2 && w.length >= 9));
      this.ix.near.set(w, ok ? best : w.length >= 4 && starts.length === 1 ? starts[0] : null);
    }
    const n = this.ix.near.get(w);
    return n ? [n] : [w];
  }

  /** the field and option readings of some words */
  entity(ws: string[], exact: boolean): { f?: Found; o?: OptHit[] } {
    const joined = ws.join(''), ix = this.ix;
    const keyword = exact || ws.some((w) => LEX.has(w) && !ix.words.has(w)) || ws.every((w) => LEX.has(w) || !!verb(w) || /^\d/.test(w));
    const only = (t: number) => (exact && t < 3 ? 0 : t);
    const best = new Map<ReaderField, number>();
    for (const n of ix.names) { const t = only(ix.tier(n, ws, joined, keyword)); if (t > (best.get(n.x) || 0)) best.set(n.x, t); }
    const top = Math.max(0, ...best.values());
    const fs = [...best].filter(([, t]) => t === top).map(([f]) => f);
    const f: Found | undefined = top ? (fs.length === 1 ? { one: fs[0], tier: top } : { many: fs, tier: top }) : undefined;
    const o: OptHit[] = [];
    for (const [key, names] of ix.opts) {
      const tiers = names.map((n) => only(ix.tier(n, ws, joined, keyword)));
      const t = Math.max(0, ...tiers);
      if (!t) continue;
      const hit = [...new Set(names.filter((_, i) => tiers[i] === t).map((n) => n.x))];
      o.push({ f: ix.fields.find((x) => x.key === key)!, tier: t, ...(hit.length === 1 ? { o: hit[0] } : { many: hit }) });
    }
    return { ...(f ? { f } : {}), ...(o.length ? { o } : {}) };
  }

  items(text: string): It[] {
    // quoted text is kept as it was typed
    const quotes: string[] = [];
    const raw = text.replace(QUOTED, (m) => { quotes.push(m.slice(1, -1)); return ` "${quotes.length - 1}" `; });
    const ws: string[] = [];
    const typed = split(raw).map((w) => (w[0] === '"' ? w : plain(w)));
    for (let i = 0; i < typed.length; i++) {
      const w = typed[i], two = w + (typed[i + 1] || '');
      if (w[0] !== '"' && typed[i + 1] && (this.ix.words.has(two) || (GLOSS.has(two) && this.ix.knows(two))) && !(this.ix.words.has(w) && this.ix.words.has(typed[i + 1]))) { ws.push(two); i++; } else ws.push(...(w[0] === '"' ? [w] : this.repair(w)));
    }
    // numbers: words, «و» between falling classes, thousands
    const toks: It[] = [];
    for (let i = 0; i < ws.length; i++) {
      const w = ws[i];
      if (w[0] === '"') { const s = quotes[Number(w.slice(1, -1))] ?? ''; toks.push({ t: [], w: s, q: s, ...this.entity(split(s).map(plain), true) }); continue; }
      let n: number | null = /^\d/.test(w) ? Number(w) : null, j = i;
      const one = w === 'یک' || w === 'یه';
      if (n === null && w in NUMS && ws[i - 1] !== 'هر' && !one) {
        let cls = NUMS[w][1]; n = NUMS[w][0];
        while (ws[j + 1] === 'و' && ws[j + 2] in NUMS && NUMS[ws[j + 2]][1] < cls) { n += NUMS[ws[j + 2]][0]; cls = NUMS[ws[j + 2]][1]; j += 2; }
      } else if (n === null && one && (ws[i + 1] in SCALE || ['برابر', 'از', 'بین', 'حداقل', 'حداکثر', 'تا', 'با', 'مساوی', '=', '>', '<', '>=', '<='].includes(ws[i - 1]) || ['بود', 'باشد', 'باشه', 'است', 'تا', 'روز', 'یا', 'و', 'عدد', 'نفر'].includes(ws[i + 1]))) n = 1;
      else if (n === null && w in SCALE && toks[toks.length - 1]?.n === undefined) { n = 1; j = i - 1; }
      if (n !== null) {
        while (ws[j + 1] in SCALE) { n *= SCALE[ws[j + 1]]; j++; }
        const it: It = { t: ['#'], w: ws.slice(i, Math.max(i, j) + 1).join(' '), n };
        if (UNITS.has(ws[j + 1]) && !(ws[j + 1] === 'تا' && isNum(ws[j + 2]))) { it.unit = ws[j + 1]; j++; if (ws[j + 1] === 'تا' && !isNum(ws[j + 2])) j++; }
        toks.push(it); i = Math.max(i, j); continue;
      }
      toks.push({ t: [], w });
    }
    // the longest name or keyword at each place
    const out: It[] = [];
    for (let i = 0; i < toks.length;) {
      const x = toks[i];
      if (x.q !== undefined) { out.push(x); i++; continue; }
      let done = false;
      for (let n = Math.min(MAX_SPAN, toks.length - i); n > 0 && !done; n--) {
        const span = toks.slice(i, i + n);
        if (span.some((y) => y.q !== undefined || (y.n !== undefined && !/^\d+$/.test(y.w)) || (y.n !== undefined && y.unit && y !== span[n - 1]))) continue;
        if (n === 1 && x.n !== undefined) break;
        const words = span.map((y) => y.w);
        const k = span.every((y) => y.n === undefined) ? LEX.get(words.join('')) : undefined;
        const e = this.entity(words, false);
        const top = Math.max(e.f?.tier || 0, ...(e.o || []).map((o) => o.tier));
        if (!k && !top) continue;
        if (span.some((y) => y.n !== undefined) && top < 3) continue;
        const w = words.join(' ');
        if (k && top < 3) out.push(...(k.length > 1 ? k.map((t) => ({ t: [t], w })) : [{ t: k, w }]));
        else out.push({ t: k || [], w, ...e });
        i += n; done = true;
      }
      if (done) continue;
      const v = x.n === undefined ? verb(x.w) : null;
      out.push(x.n !== undefined ? x : v ? { t: ['V'], w: x.w, v } : /^[(),;?%]$/.test(x.w) ? { t: [x.w], w: x.w } : { t: [], w: x.w, unk: true });
      i++;
    }
    for (let i = 1; i + 1 < out.length; i++) if (kw(out[i - 1], '(') && kw(out[i + 1], ')') && out[i].f?.one) {
      const same = out[i - 2]?.f?.one === out[i].f!.one;
      out.splice(i - 1, 3, ...(same ? [] : [out[i]]));
    }
    // ranges: «بین ۲ و ۵», «از ۲ تا ۵», «۲ تا ۵»
    const res: It[] = [];
    for (let i = 0; i < out.length; i++) {
      const a = out[i], m = out[i + 1], b = out[i + 2];
      const btw = kw(res[res.length - 1], 'BTW');
      if (a.n !== undefined && !ent(a) && !a.range && kw(res[res.length - 1], 'ONEOF', 'NONEOF')) continue;
      if (a.n !== undefined && !ent(a) && b?.n !== undefined && m && (kw(m, 'TA') || (btw && kw(m, 'AND')))) {
        if (btw || kw(res[res.length - 1], 'AZ')) res.pop();
        res.push({ t: ['RANGE'], w: `${a.w} تا ${b.w}`, range: [a.n, b.n], unit: b.unit || a.unit }); i += 2; continue;
      }
      res.push(a);
    }
    return res;
  }

  // ----- conditions -----
  optionOf(x: It, f: ReaderField): OptHit | undefined { return x.o?.find((o) => o.f === f); }

  cond(its: It[], key?: string): Cond | null {
    if (key && this.memo.has(key)) return this.memo.get(key)!;
    const c = this.cond0(its);
    if (key) this.memo.set(key, c);
    return c;
  }
  cond0(input: It[]): Cond | null {
    let its = input.slice();
    while (its.length && kw(its[its.length - 1], ',', 'THEN', 'KE', 'X', 'THAT')) its.pop();
    while (its.length && kw(its[0], 'KE', 'X', 'ONLY', ',')) its.shift();
    if (!its.length) return null;
    // brackets first
    const flat: It[] = [];
    for (let i = 0; i < its.length; i++) {
      if (!kw(its[i], '(')) { if (kw(its[i], ')')) return null; flat.push(its[i]); continue; }
      let depth = 1, j = i + 1;
      for (; j < its.length && depth; j++) depth += kw(its[j], '(') ? 1 : kw(its[j], ')') ? -1 : 0;
      if (depth) return null;
      const inner = this.cond0(its.slice(i + 1, j - 1));
      if (!inner) return null;
      const neg = kw(flat[flat.length - 1], 'NOTP'); if (neg) flat.pop();
      flat.push({ t: ['GRP'], w: '(…)', c: neg ? not(inner) : inner }); i = j - 1;
    }
    its = flat;
    // cut into segments at و / یا / ، and at the second «هم» or «نه»
    type Seg = { its: It[]; join: string | null; comma: boolean };
    const segs: Seg[] = [{ its: [], join: null, comma: false }];
    const value = (x: It | undefined) => !!x && (ent(x) || x.q !== undefined || kw(x, 'TICK', 'EMPTY', 'FILL', 'SEL', 'ONEOF'));
    const hams = its.filter((x, i) => kw(x, 'HAM') && value(its[i + 1])).length, nas = its.filter((x) => kw(x, 'NA')).length;
    let seenHam = 0, seenNa = 0;
    for (let i = 0; i < its.length; i++) {
      let x = its[i];
      const cur = segs[segs.length - 1];
      let j = kw(x, 'OR2') ? 'OR2' : kw(x, 'OR') ? 'OR' : kw(x, 'AND') ? 'AND' : kw(x, ',') ? ',' : null;
      // «که» before a new field starts a new test: «برای سخت‌افزار که تعدادش ...»
      if (kw(x, 'KE') && cur.its.some(ent) && its[i + 1]?.f && !cur.its.some((y) => y.f?.one && this.optionOf(its[i + 1], y.f.one))) j = 'AND';
      if (j) {
        // a joiner between a field and its own option is only a pause: «نوع، الف نبود», «نوع یا الف باشد یا ب»
        const es = cur.its.filter(ent);
        const lone = es.length === 1 && es[0].f?.one && cur.its.every((y) => y === es[0] || kw(y, 'IN', 'X', 'AZ')) ? es[0].f.one : null;
        const nx = kw(its[i + 1], 'HAM', 'NA') ? its[i + 2] : its[i + 1];
        if (lone && (j === ',' || j === 'OR') && nx && this.optionOf(nx, lone) && !(nx.f && nx.f.tier >= 3)) continue;
        if (cur.its.length) segs.push({ its: [], join: j, comma: j === ',' });
        else if (cur.join === null) { if (j !== 'OR') return null; }
        else if (j !== ',' && cur.join === ',') cur.join = j;
        continue;
      }
      if (kw(x, 'HAM') && value(its[i + 1]) && hams > 1 && seenHam++ && cur.its.length) { segs.push({ its: [x], join: 'AND', comma: false }); continue; }
      if (kw(x, 'NA')) {
        if (nas < 2) x = { t: ['V', 'NAV'], w: x.w, v: '-' }; // «ولی تب نه»
        else if (seenNa++ && cur.its.some((y) => !kw(y, 'NA'))) { segs.push({ its: [x], join: 'AND', comma: false }); continue; }
      }
      cur.its.push(x);
    }
    if (!segs[segs.length - 1].its.length) return null;
    // a segment without a field of its own carries on with the one before, or waits for the one after
    const units: Unit[] = [];
    let subj: ReaderField | null = null;
    let wait: Seg[] = [];
    let last: { its: It[]; subj: ReaderField; valJoin: string | null; at: number } | null = null;
    const J = (j: string | null) => (j === 'OR2' ? 'OR' : j);
    const bad = (): null => { this.note('ambiguous-logic', '', MSG.logic, 6); return null; };
    const lone = (seg: Seg): ReaderField | null => { const es = seg.its.filter(ent); return es.length === 1 && es[0].f?.one && seg.its.every((x) => x === es[0] || kw(x, 'X', 'HAM', 'NA', 'PRON', 'TOO', 'IN', 'AZ')) ? es[0].f.one : null; };
    /** the same test on another field */
    const share = (c: Cond, from: ReaderField, g: ReaderField): Cond | null => {
      if ('and' in c || 'or' in c) return null;
      const inner = ('not' in c ? c.not : c) as Leaf;
      if ('and' in inner || 'or' in inner || 'not' in inner || g === from) return null;
      const state = inner.op === 'empty' || inner.op === 'filled';
      if (state ? g.type === 'checkbox' : g.type !== from.type || !(typeof inner.value === 'number' || inner.value === undefined)) return null;
      const l: Leaf = { ...inner, field: g.key };
      return 'not' in c ? { not: l } : l;
    };
    for (let s = 0; s < segs.length; s++) {
      const seg = segs[s];
      if (seg.its.length === 1 && seg.its[0].c) { if (wait.length) return null; units.push({ c: seg.its[0].c, join: seg.join, comma: seg.comma }); last = null; subj = null; continue; }
      const own = this.subject(seg.its, subj);
      if (own === false) return null;
      const values = seg.its.filter((x) => ent(x) || x.q !== undefined || x.n !== undefined || x.range);
      const fits = (f: ReaderField) => values.every((x) => (!ent(x) && (x.n !== undefined || x.range || x.q !== undefined)) || this.optionOf(x, f));
      const negd = seg.its.some((x) => x.v === '-');
      const onlyValues = !own && values.length > 0 && seg.its.every((x) => values.includes(x) || kw(x, 'V', 'X', 'NA', 'HAM', 'TOO', 'KE', 'RA', 'IN', 'PRON', 'ONEOF', 'NONEOF', 'TICK', 'SEL', 'BA'));
      const hasOp = seg.its.some((x) => kw(x, 'GT', 'LT', 'GE', 'LE', 'PGE', 'PLE', 'RANGE', 'BTW', 'EMPTY', 'PAST', 'FUT', 'NE'));
      if (!own && last && !wait.length && onlyValues && !hasOp && !(negd && last.its.some((x) => x.v)) && fits(last.subj)) {
        // «... برابر الف یا ب»: one more value for the same test
        const j = J(seg.join);
        if (last.valJoin && j !== ',' && last.valJoin !== ',' && last.valJoin !== j) return bad();
        const merged = [...last.its, ...seg.its]; last.valJoin = j === ',' ? last.valJoin || ',' : j;
        const c = this.leaf(merged, last.subj, last.valJoin);
        if (!c) return null;
        if (last.its.some((x) => x.v) && seg.its.some((x) => x.v) && j !== ',') units[last.at].inner = j!;
        last.its = merged; units[last.at].c = c; continue;
      }
      // values before their field: «نه الف نه ب در فهرست تیک نخورده»
      if (!own && !(last && fits(last.subj)) && onlyValues && s < segs.length - 1 && !seg.its.some((x) => x.v) && !wait.some(lone)) { wait.push(seg); continue; }
      const alone = own && lone(seg) === own && own.type !== 'checkbox' && !yesOf(own);
      // a field alone waits for the test that follows: «الف یا ب خالی بود»
      if (alone && s < segs.length - 1) { wait.push(seg); continue; }
      // a field alone after a test shares it: «هم الف پر بود هم ب»
      if (alone && own && last && !wait.length) { const c = share(units[last.at].c, last.subj, own); if (!c) return null; units.push({ c, join: seg.join, comma: seg.comma }); subj = own; last = null; continue; }
      let segIts = seg.its, valJoin: string | null = null, firstJoin = seg.join, firstComma = seg.comma;
      let f: ReaderField | null = own || (subj && fits(subj) ? subj : null);
      if (wait.length) {
        const wIts = wait.flatMap((w) => w.its);
        const js = [...new Set([...wait.slice(1).map((w) => J(w.join)), J(seg.join)].filter((j) => j !== ','))];
        const inner = [...new Set(wait.slice(1).map((w) => J(w.join)).filter((j) => j !== ','))];
        const fs = wait.map(lone);
        firstJoin = wait[0].join; firstComma = wait[0].comma;
        if (own && fs.every((g) => g) ) {
          // several fields, one test
          const c = this.leaf(seg.its, own, null);
          if (!c || js.length !== 1) return c ? bad() : null;
          const group = [...fs.map((g) => share(c, own, g!)), c];
          if (group.some((g) => !g)) return null;
          units.push({ c: js[0] === 'OR' ? { or: group as Cond[] } : { and: group as Cond[] }, join: firstJoin, comma: firstComma }); wait = []; subj = own; last = null; continue;
        }
        if (own && wIts.filter(ent).every((x) => this.optionOf(x, own))) { if (js.length > 1) return bad(); segIts = [...wIts, ...seg.its]; valJoin = js[0] || null; f = own; }
        else if (own && !fs.some((g) => g)) {
          // «برای الف و ب که تعداد ...»: the values name their own field
          const g = this.implied(wIts);
          if (!g || inner.length > 1) return null;
          const c = this.leaf(wIts, g, inner[0] === 'AND' && isChoice(g) ? 'OR' : inner[0] || null);
          if (!c) return null;
          units.push({ c, join: firstJoin, comma: firstComma }); firstJoin = seg.join === ',' ? 'AND' : seg.join; firstComma = false;
        } else if (!own && wait.length === 1 && fs[0] && fits(fs[0])) { segIts = [...wIts, ...seg.its]; f = fs[0]; }
        else return null;
        wait = [];
      }
      if (!f) { f = this.implied(segIts); if (!f) return null; }
      const c = this.leaf(segIts, f, valJoin);
      if (!c) return null;
      units.push({ c, join: firstJoin, comma: firstComma });
      last = { its: segIts, subj: f, valJoin, at: units.length - 1 }; subj = f;
    }
    if (wait.length || !units.length) return null;
    return this.join(units);
  }

  /** and / or between whole tests; a mix needs something that says what belongs together */
  join(units: Unit[]): Cond | null {
    const make = (us: Unit[]): Cond | null => {
      if (us.length === 1) return us[0].c;
      const real = [...new Set(us.slice(1).map((u) => u.join).filter((j) => j !== ','))];
      if (real.length !== 1 || us.some((u) => u.inner && u.inner !== real[0])) return null; // a mix, or only commas
      return real[0] === 'AND' ? { and: us.map((u) => u.c) } : { or: us.map((u) => u.c) };
    };
    if (units.length === 1) return units[0].c;
    const cut = (us: Unit[], at: (u: Unit) => boolean): Unit[][] => { const out = [[us[0]]]; us.slice(1).forEach((u) => (at(u) ? out.push([u]) : out[out.length - 1].push(u))); return out; };
    const bad = (): null => { this.note('ambiguous-logic', '', MSG.logic, 6); return null; };
    const parts: Cond[] = [];
    // «یا اینکه» splits widest
    for (const w of cut(units, (u) => u.join === 'OR2')) {
      let c = make(w);
      if (!c) {
        // a comma closes a group: «الف و ب، یا ج»
        const groups = cut(w, (u) => u.comma);
        const inner = groups.map(make);
        const between = [...new Set(groups.slice(1).map((g) => g[0].join).filter((j) => j !== ','))];
        if (groups.length < 2 || inner.some((x) => !x) || between.length !== 1) return bad();
        c = between[0] === 'AND' ? { and: inner as Cond[] } : { or: inner as Cond[] };
      }
      parts.push(c);
    }
    return parts.length === 1 ? parts[0] : { or: parts };
  }

  /** the field a segment is about: null = none of its own, false = something in it fits nothing */
  subject(its: It[], prev: ReaderField | null): ReaderField | null | false {
    const es = its.filter(ent);
    if (!es.length) return null;
    const cands = es.filter((x) => x.f).sort((a, b) => b.f!.tier - a.f!.tier);
    for (const x of cands) {
      const f = x.f!.one; if (!f) continue;
      if (prev && es.every((y) => { const o = this.optionOf(y, prev); return o && (!y.f || o.tier >= y.f.tier); })) continue;
      const rest = es.filter((y) => y !== x && y.f?.one !== f && !(f.type === 'checkbox' && !y.f && has(y, 'YES', 'NO')));
      const dates = rest.filter((y) => !this.optionOf(y, f));
      if (dates.length > 1 || (dates.length === 1 && !(f.type === 'datetime' && dates[0].f?.one?.type === 'datetime'))) continue;
      if (dates.length && es.indexOf(x) > es.indexOf(dates[0])) continue; // the first date is the subject
      return f;
    }
    if (prev && es.every((y) => this.optionOf(y, prev))) return null;
    const amb = cands.find((x) => x.f!.many);
    if (amb && !amb.o && !es.some((y) => y.o && !y.f)) { this.note('ambiguous-field', amb.w, MSG.which(amb.w), 5, amb.f!.many!.map(show)); return false; }
    const first = cands.find((x) => x.f!.one);
    if (first) {
      const f = first.f!.one!;
      const bad = es.find((y) => y.f?.one !== f && !this.optionOf(y, f));
      if (bad && f.options) this.note('unknown-option', bad.w, `${q(bad.w)} بین گزینه‌های ${q(show(f))} نیست.`, 4, f.options.map((o) => o.label));
      return false;
    }
    return null;
  }
  /** no field was named: «وقتی فوری شد» (an option of one field only), «زیر ۱۸ سال» */
  implied(its: It[]): ReaderField | null {
    const es = its.filter(ent);
    if (es.length) {
      const fs = this.ix.fields.filter((f) => es.every((x) => { const o = this.optionOf(x, f); return o && o.tier >= 2; }));
      if (fs.length === 1 && !es.some((x) => x.f && x.f.tier >= 2)) return fs[0];
      if (fs.length > 1) this.note('ambiguous-field', es[0].w, `${q(es[0].w)} گزینه‌ی چند فیلد است. نام فیلد را هم بنویسید.`, 5, fs.map(show));
      else if (es[0].f?.many) this.note('ambiguous-field', es[0].w, MSG.which(es[0].w), 5, es[0].f.many.map(show));
      return null;
    }
    const unit = its.find((x) => x.unit)?.unit;
    const hint = unit && UNIT_HINT[unit];
    if (!hint) return null;
    const fs = this.ix.fields.filter((f) => f.type === 'number' && this.ix.names.some((n) => n.x === f && n.words.some((w) => hint.includes(w))));
    return fs.length === 1 ? fs[0] : null;
  }

  /** one test on one field */
  leaf(its: It[], f: ReaderField, valJoin: string | null): Cond | null {
    const T = (...tags: string[]) => its.some((x) => kw(x, ...tags) || (f.type === 'checkbox' && !x.f && x.q === undefined && has(x, 'YES', 'NO') && has(x, ...tags)));
    for (const x of its) if (!ent(x) && x.q === undefined && (x.unk || !has(x, 'V', 'X', 'IN', 'AZ', 'BA', 'KE', 'RA', 'PRON', 'HAM', 'NA', 'ONLY', 'FOR', 'TA', 'EQ', 'NE', 'GT', 'LT', 'GE', 'LE', 'PGE', 'PLE', 'BTW', 'ONEOF', 'NONEOF', 'EMPTY', 'FILL', 'TICK', 'SEL', 'HAS', 'PAST', 'FUT', 'BEF', 'AFT', 'YES', 'NO', 'S_EN', 'S_DIS', '#', 'RANGE', 'TOO', 'BOTH'))) return null;
    let neg = its.filter((x) => x.v === '-').length % 2 === 1;
    const na = T('NA'), ham = its.filter((x) => kw(x, 'HAM')).length > 1 || T('BOTH');
    if (na) neg = true; // «نه ... نبود»: said twice, meant once
    const wrong = (): null => { this.note('wrong-type', show(f), `${q(show(f))} ${TYPE_FA[f.type] || 'یک متن'} است و این شرط به آن نمی‌خورد.`, 4); return null; };
    const out = (c: Cond, n = neg) => (n ? not(c) : c);
    const L = (op: LeafOp, value?: unknown): Leaf => ({ field: f.key, op, ...(value !== undefined ? { value } : {}) });
    if (NO_VALUE.has(f.type)) return wrong();
    // the things that are named
    let seenSubject = false, other: ReaderField | null = null;
    const opts: ReaderOption[] = []; const lits: string[] = [];
    for (const x of its) {
      if (!ent(x)) { if (x.q !== undefined) lits.push(x.q); continue; }
      const o = this.optionOf(x, f);
      if (x.f?.one === f && !(o && o.tier > x.f.tier)) { seenSubject = true; continue; }
      if (o) {
        if (o.many) { this.note('ambiguous-option', x.w, `${q(x.w)} به چند گزینه‌ی ${q(show(f))} می‌خورد. کدام؟`, 5, o.many.map((y) => y.label)); return null; }
        if (!opts.includes(o.o!)) opts.push(o.o!); continue;
      }
      if (f.type === 'checkbox' && !x.f && has(x, 'YES', 'NO')) continue;
      if (x.f?.one && !other) { other = x.f.one; continue; }
      if (x.q !== undefined && !isChoice(f) && !isList(f)) { lits.push(x.q); continue; }
      return null;
    }
    const nums = its.filter((x) => x.n !== undefined && !ent(x)).map((x) => x.n!);
    const ranges = its.filter((x) => x.range).map((x) => x.range!);
    if (T('BTW') && nums.length) return null;
    const cmp = T('GT', 'LT', 'GE', 'LE', 'PGE', 'PLE', 'RANGE');
    const state = T('EMPTY') ? 'empty' : T('FILL') ? 'filled' : null;
    if (f.type === 'checkbox') {
      if (opts.length || other || lits.length || nums.length || cmp || T('PAST', 'FUT', 'BEF', 'AFT', 'FILL', 'ONEOF', 'NONEOF')) return wrong();
      return out(L(T('NO', 'S_DIS', 'EMPTY') !== T('NE') ? 'off' : 'on'));
    }
    if (T('TICK', 'YES', 'NO', 'S_EN', 'S_DIS') && !opts.length) {
      // a yes/no choice said like a tick box
      const yes = yesOf(f);
      if (!yes || nums.length || cmp || other) return wrong();
      const no = f.options!.find((o) => o !== yes)!;
      return T('NAV') ? L('eq', no.value) : out(L('eq', (T('NO', 'S_DIS') ? no : yes).value));
    }
    if (f.type === 'number') {
      if (opts.length || other || lits.length || T('PAST', 'FUT', 'SEL', 'HAS')) return wrong();
      if (ranges.length) { if (ranges.length > 1 || nums.length) return null; return out({ and: [L('ge', ranges[0][0]), L('le', ranges[0][1])] }); }
      if (!nums.length) return state && !cmp ? out(L(state)) : null;
      const ops = (['GT', 'LT', 'GE', 'LE', 'PGE', 'PLE'] as const).filter((t) => T(t));
      if (ops.length > 1 || T('BTW') || state) return null;
      if (!ops.length) {
        if (nums.length === 1 && T('TA')) return out(L('le', nums[0]));
        if (nums.length === 1) return out(L('eq', nums[0]), neg !== T('NE'));
        if (valJoin === 'AND' && !T('NE') && !neg && !na) return { and: nums.map((n) => L('eq', n)) };
        return out(L('in', nums), neg !== (T('NE') || na || T('NONEOF')));
      }
      if (nums.length > 1 || T('NE')) return null;
      return out(L(({ GT: 'gt', LT: 'lt', GE: 'ge', LE: 'le', PGE: 'ge', PLE: 'le' } as const)[ops[0]], nums[0]));
    }
    if (nums.length || ranges.length || T('GE', 'LE', 'PGE', 'PLE') || (cmp && f.type !== 'datetime')) return wrong();
    if (f.type === 'datetime') {
      if (opts.length || lits.length || T('HAS', 'SEL', 'ONEOF')) return wrong();
      if (other) { const op = T('BEF', 'LT') ? 'before' : T('AFT', 'GT') ? 'after' : null; return op && !T('PAST', 'FUT') ? out(L(op, other.key)) : null; }
      if (T('PAST') !== T('FUT')) return out(L(T('PAST') ? 'past' : 'future'));
      return state && !T('BEF', 'AFT', 'GT', 'LT', 'BTW') ? out(L(state)) : null;
    }
    if (other || T('PAST', 'FUT', 'BEF', 'AFT')) return other ? null : wrong();
    const none = T('NONEOF') || na;
    if (none) neg = false; // «هیچ‌کدام ... نباشد», «نه ... نه ... نبود»: said twice, meant once
    const flip = neg !== (T('NE') || none);
    if (isList(f)) {
      if (lits.length || T('ONLY')) return null;
      if (!opts.length && T('NONEOF')) return T('SEL', 'TICK') ? L('empty') : null;
      if (!opts.length) return T('ONEOF') ? null : state ? out(L(state)) : T('SEL') ? out(L('filled')) : null;
      const hs = opts.map((o) => L('has', o.value) as Cond);
      if (hs.length === 1) return out(hs[0], flip);
      if (none || (T('NE') && !neg)) return { and: hs.map(not) };
      const any = valJoin === 'OR' || T('ONEOF');
      if (!any && valJoin !== 'AND' && !ham) return null;
      return out(any ? { or: hs } : { and: hs });
    }
    if (isChoice(f)) {
      if (lits.length) return null;
      if (!opts.length) { const yes = yesOf(f); return T('ONEOF', 'HAS', 'EQ', 'NE') ? null : state ? out(L(state)) : T('SEL') ? out(L('filled')) : yes && seenSubject && its.some((x) => x.v) ? (T('NAV') ? L('eq', f.options!.find((y) => y !== yes)!.value) : out(L('eq', yes.value))) : null; }
      if (opts.length === 1) return out(L('eq', opts[0].value), flip);
      if (flip) return not(L('in', opts.map((o) => o.value)));
      if ((valJoin === 'AND' || ham) && !T('ONEOF')) return { and: opts.map((o) => L('eq', o.value)) }; // two options at once: never
      return L('in', opts.map((o) => o.value));
    }
    // text
    if (opts.length) return null;
    if (lits.length === 1 && T('EQ', 'NE') && !state) return out(L('eq', lits[0]), neg !== T('NE'));
    if (lits.length || (T('HAS', 'ONEOF', 'SEL') && !state)) return null;
    return state ? out(L(state)) : null;
  }

  // ----- what should happen -----
  effects(input: It[], back?: ReaderField[]): Clause[] | null {
    const its = input.slice();
    while (its.length && kw(its[0], 'THEN', ',', 'KE', 'THAT', 'X', 'ALSO')) its.shift();
    while (its.length && kw(its[its.length - 1], ',', 'THEN', 'X', 'THAT', 'KE')) its.pop();
    if (!its.length) return null;
    const out: Clause[] = [];
    type Cur = { targets: ReaderField[]; state: Effect | null; neg: boolean; must: boolean; mustNot: boolean; fill: boolean; empty: boolean; same: boolean; any: boolean };
    const fresh = (same = false): Cur => ({ targets: [], state: null, neg: false, must: false, mustNot: false, fill: false, empty: false, same, any: false });
    let cur = fresh();
    // «باید پر بشه», «نباید خالی بمونه»: required
    const full = () => !!cur.state || (cur.must && cur.fill) || (cur.mustNot && cur.empty);
    const close = (same = false): boolean => {
      let effect = cur.state;
      if (!effect && full()) effect = 'require';
      if (!effect && cur.same && out.length && cur.targets.length) effect = out[out.length - 1].effect;
      if (!effect) return false;
      if (cur.neg) effect = OPPOSITE[effect];
      const targets = cur.targets.length ? cur.targets : out.length ? out[out.length - 1].targets : back && back.length ? back : null;
      if (!targets) { this.note('no-effect', '', MSG.noTarget, 3); return false; }
      out.push({ effect, targets }); cur = fresh(same); return true;
    };
    for (const x of its) {
      const st = !x.f || x.f.tier < 3 ? stateOf(x) : null;
      if (ent(x) && !st) {
        // «اجباری کن توضیحات رو»: the field after the verb
        const late = full() && !cur.targets.length && !out.length;
        if (full() && !late && !close()) return null;
        if (!x.f) { this.note('unknown-field', x.w, `${q(x.w)} یک گزینه است، نه یک فیلد. قاعده روی کدام فیلد باشد؟`, 4, [...new Set((x.o || []).map((o) => show(o.f)))]); return null; }
        if (x.f.many) { this.note('ambiguous-field', x.w, MSG.which(x.w), 5, x.f.many.map(show)); return null; }
        cur.targets.push(x.f.one!); cur.any = true; continue;
      }
      if (x.q !== undefined) return null;
      if (st) { if (cur.state) { const t = cur.targets; if (!close()) return null; cur.targets = t.length ? t : out[out.length - 1].targets; } cur.state = st; cur.any = true; continue; }
      if (x.v) {
        if (!full() && !cur.fill && !cur.empty) return null;
        if (x.v === '-') {
          // «مخفی نکن» says what not to do, not what to do
          if (!full() || (/^نکن/.test(x.w) && (cur.state === 'hide' || cur.state === 'lock' || cur.state === 'disable'))) return null;
          cur.neg = !cur.neg;
        }
        continue;
      }
      if (has(x, 'OR', 'OR2')) return null;
      if (has(x, 'AND', ',')) { if (full() && !close()) return null; continue; }
      if (has(x, 'ALSO')) { if (full()) { if (!close(true)) return null; } else cur.same = true; continue; }
      if (has(x, 'HAM', 'TOO')) { if (!full()) cur.same = true; continue; }
      if (has(x, 'MUST')) { cur.must = true; continue; }
      if (has(x, 'MUSTNOT')) { cur.mustNot = true; continue; }
      if (has(x, 'FILL')) { if (cur.targets.length && !cur.must) return null; cur.fill = true; continue; }
      if (has(x, 'EMPTY')) { if (!cur.mustNot) return null; cur.empty = true; continue; }
      if (has(x, 'SEL') && !cur.targets.length) continue;
      if (has(x, 'RA', 'X', 'ONLY', 'THAT', 'PRON', 'BOTH')) continue;
      return null;
    }
    if ((cur.any || cur.must || cur.fill || cur.mustNot) && !close()) return null;
    return out.length ? out : null;
  }
}

// ---------- a sentence ----------
interface Ctx { cond?: Cond; targets?: ReaderField[]; clauses?: Clause[]; open?: Cond; also?: boolean }
const QUESTION = /^(?:ایا|چرا|چطور|چطوری|چجوری|چه جوری|چگونه|کدام|کدوم|چی|چه|کجا|میشه|می شه|می شود|میتونی|می تونی|میتوانی)(?:\s|$)|(?:چیه|چیست|یعنی چی|چی هست|کدومه|کجاست)\s*\??$/;

/** every mix of the options a condition names, and one it does not name */
export function listValues(f: ReaderField, tests: Leaf[]): unknown[] {
  const opts = (f.options || []).map((o) => o.value);
  const named = [...new Set(tests.map((l) => l.value).filter((v) => opts.includes(v)))].slice(0, 4);
  const other = opts.find((v) => !named.includes(v));
  let sets: unknown[][] = [[]];
  for (const v of named) sets = sets.flatMap((x) => [x, [...x, v]]);
  return other === undefined ? sets : [...sets, ...sets.slice(0, 2).map((x) => [...x, other])];
}
function truth(c: Cond, fields: ReaderField[]): boolean | null {
  const ls = leavesOf(c);
  const keys = [...new Set(ls.flatMap((l) => (l.op === 'before' || l.op === 'after' ? [l.field, String(l.value)] : [l.field])))];
  let rows: Record<string, unknown>[] = [{}];
  for (const k of keys) {
    const f = fields.find((x) => x.key === k);
    if (!f) return null;
    const mine = ls.filter((l) => l.field === k);
    const vals = isList(f) ? listValues(f, mine) : valuesToTry(f, mine);
    rows = rows.flatMap((r) => vals.map((v) => ({ ...r, [k]: v }))).slice(0, 4000);
  }
  const tests = (rs: Record<string, unknown>[]) => { const first = holds(c, rs[0]); return rs.every((r) => holds(c, r) === first) ? first : null; };
  const all = tests(rows);
  if (all !== null || ls.some((l) => l.op === 'empty' || l.op === 'filled')) return all;
  const given = rows.filter((r) => keys.every((k) => r[k] !== null || fields.find((x) => x.key === k)?.type !== 'number'));
  return given.length && given.length < rows.length ? tests(given) : null;
}

function sentence(fa: Fa, text: string, ctx: Ctx): Reading {
  const fail = (kind: ProblemKind, message: string, t = text, choices?: string[]): Reading => ({ rules: [], problems: [{ kind, text: t.trim(), message, ...(choices ? { choices } : {}) }] });
  fa.soft = []; fa.memo.clear();
  let its = fa.items(text);
  const asked = /[?؟]\s*$/.test(text) || QUESTION.test(normFa(text).trim());
  its = its.filter((x) => !kw(x, '?', '%'));
  let also = false;
  while (its.length && kw(its[0], 'X', 'AND', ',', 'ALSO')) { if (kw(its[0], 'ALSO')) also = true; its.shift(); }
  while (its.length && kw(its[its.length - 1], 'X', ',')) its.pop();
  if (!its.length) return { rules: [], problems: [] };
  also = also || its.some((x) => kw(x, 'THAT', 'ALSO'));

  // «...، وگرنه مخفی کن»
  let tail: It[] | null = null;
  const o = its.findIndex((x) => kw(x, 'OTHER'));
  if (o > 0 && o < its.length - 1) { tail = its.slice(o + 1); its = its.slice(0, o); if (tail.every((x) => kw(x, 'NA', 'X'))) tail = null; }
  else if (o === 0 && ctx.cond && ctx.clauses) {
    const other = fa.effects(its.slice(1), ctx.targets);
    if (!other) return fail('not-understood', MSG.other(text));
    const rules: ReadRule[] = [];
    for (const cl of other) for (const f of cl.targets) {
      if (ctx.clauses.some((c) => c.targets.includes(f) && OPPOSITE[c.effect] === cl.effect)) continue;
      const [property, neg] = PROPERTY[cl.effect]; const said = not(ctx.cond);
      rules.push({ target: f.key, effect: cl.effect, said, property, when: neg ? not(said) : said });
    }
    return { rules, problems: [] };
  }
  const n = its.length;
  type Hit = { clauses: Clause[]; c: Cond; sep?: boolean };
  const hits: Hit[] = [];
  let m = its.findIndex((x) => kw(x, 'IF', 'UNLESS', 'WHILE'));
  // «تا» alone and «برای ...» also begin a condition
  if (m < 0 && kw(its[0], 'TA', 'FOR')) { its[0] = { t: [kw(its[0], 'TA') ? 'WHILE' : 'IF'], w: its[0].w }; m = 0; }
  if (m < 0) { const t = its.findIndex((x, i) => i > 0 && (kw(x, 'FOR') || (kw(x, 'TA') && its[i - 1].n === undefined))); if (t > 0) { its[t] = { t: [kw(its[t], 'TA') ? 'WHILE' : 'IF'], w: its[t].w }; m = t; } }
  // «فقط برای وقتی که»
  while (m > 0 && kw(its[m - 1], 'FOR', 'ONLY')) { its.splice(m - 1, 1); m--; }
  const idx = new Map(its.map((x, i) => [x, i]));
  const key = (xs: It[]) => (xs.length && xs.every((x, i) => idx.get(x) === idx.get(xs[0])! + i) ? `${idx.get(xs[0])}-${xs.length}` : undefined);
  let until = false;
  const cond = (xs: It[], mark?: It): Cond | null => {
    const c = fa.cond(xs, key(xs));
    if (!c) return null;
    if (mark && has(mark, 'WHILE')) {
      // «تا وقتی تیک نخورده»: while. «تا وقتی تیک بخورد»: until. Only the first is safe.
      const last = [...xs].reverse().find((x) => x.v);
      if (!xs.some((x) => x.v === '-') && last && /^(ب|شو|شه$|گرد)/.test(last.w)) { until = true; return null; }
    }
    return mark && has(mark, 'UNLESS') ? not(c) : c;
  };
  const push = (c: Cond | null, clauses: Clause[] | null, sep = false) => { if (c && clauses) hits.push({ c, clauses, sep }); };
  const orders = (xs: It[]) => xs.some((x) => !(x.f && x.f.tier >= 3) && (stateOf(x) || has(x, 'MUST', 'MUSTNOT', 'ALSO')));
  const says = (xs: It[]) => xs.some((x) => x.v || x.range || kw(x, 'EQ', 'NE', 'GT', 'LT', 'GE', 'LE', 'PGE', 'PLE', 'EMPTY', 'FILL', 'TICK', 'SEL', 'HAS', 'PAST', 'FUT', 'BEF', 'AFT'));
  const tryFront = (xs: It[], mark?: It) => {
    for (let p = 1; p < xs.length; p++) {
      if (kw(xs[p], 'AND', 'OR', 'OR2') || (!mark && !says(xs.slice(0, p)))) continue;
      if (xs[p].v || kw(xs[p - 1], 'RA') || !orders(xs.slice(p))) continue; // a verb left over belongs to the condition
      const c = cond(xs.slice(0, p), mark);
      if (c && !kw(xs[p], ',', 'THEN') && orders(xs.slice(p + 1)) && fa.cond(xs.slice(0, p + 1), key(xs.slice(0, p + 1)))) continue;
      if (c) push(c, fa.effects(xs.slice(p), ctx.targets), kw(xs[p], ',', 'THEN') || kw(xs[p - 1], ',', 'THEN'));
    }
  };
  if (m === 0) tryFront(its.slice(1), its[0]);
  else if (m > 0) {
    const pre = its.slice(0, m), post = its.slice(m + 1), mark = its[m];
    const eff = fa.effects(pre, ctx.targets);
    if (eff) push(cond(post, mark), eff, true);
    // «X را فقط وقتی نشان بده که ...»
    post.forEach((x, k) => { if (kw(x, 'KE') && k > 0 && k < post.length - 1) { const e = fa.effects([...pre, ...post.slice(0, k)], ctx.targets); if (e) push(cond(post.slice(k + 1), mark), e, true); } });
    // «X را وقتی ... مخفی کن»: the field first, the verb last
    for (let p = 1; p < post.length; p++) { if (post[p].v || kw(post[p], 'AND', 'OR', 'OR2') || !orders(post.slice(p))) continue; const c = cond(post.slice(0, p), mark); if (c && !kw(post[p], ',', 'THEN') && orders(post.slice(p + 1)) && fa.cond(post.slice(0, p + 1), key(post.slice(0, p + 1)))) continue; if (c) push(c, fa.effects([...pre, ...post.slice(p)], ctx.targets)); }
    // «مبلغ اگه بالای ۱۰۰ بود ...»: the condition began before «اگه»
    tryFront([...pre, ...post], mark);
  } else {
    const seps = its.map((x, i) => (kw(x, 'THEN', ',') ? i : -1)).filter((i) => i > 0 && i < n - 1);
    for (const p of seps) if (says(its.slice(0, p)) || kw(its[p], 'THEN')) push(cond(its.slice(0, p)), fa.effects(its.slice(p + 1), ctx.targets), true);
    // no marker at all: «زیر ۱۸ سال نام سرپرست اجباریه»
    tryFront(its);
  }
  // a rule on a field that its own condition reads is not a reading
  const selfOf = (h: Hit) => h.clauses.flatMap((c) => c.targets).find((f) => leavesOf(h.c).some((l) => l.field === f.key || ((l.op === 'before' || l.op === 'after') && l.value === f.key)));
  const sound2 = hits.filter((h) => !selfOf(h));
  if (hits.length && !sound2.length) { const f = selfOf(hits[0])!; return fail('not-understood', MSG.self(show(f)), show(f)); }
  hits.splice(0, hits.length, ...sound2);
  const sig = (h: Hit) => JSON.stringify([h.c, h.clauses.map((c) => [c.effect, c.targets.map((f) => f.key)])]);
  let kinds = [...new Set(hits.map(sig))];
  // a comma or «آنگاه» between the two parts settles it
  if (kinds.length > 1) { const marked = hits.filter((h) => h.sep); if (new Set(marked.map(sig)).size === 1) { hits.splice(0, hits.length, ...marked); kinds = [sig(marked[0])]; } }
  if (kinds.length > 1) return fail('ambiguous-logic', MSG.two);
  let hit: Hit | null = hits[0] || null;
  if (!hit) {
    const clauses = m < 0 ? fa.effects(its, ctx.targets) : null;
    if (clauses && ctx.open) hit = { clauses, c: ctx.open };
    else if (clauses && also && ctx.cond) hit = { clauses, c: ctx.cond };
    else if (asked) return fail('not-a-rule', MSG.question);
    else if (until) return fail('ambiguous-logic', MSG.until);
    else if (clauses) return fail('no-condition', MSG.noCond);
  }
  ctx.open = undefined;
  if (!hit) {
    const unk = its.filter((x) => x.unk).map((x) => x.w).join(' ');
    if (unk && !asked) return fail('not-understood', MSG.what(unk), unk);
    if (asked) return fail('not-a-rule', MSG.question);
    const best = [...fa.soft].sort((a, b) => b.weight - a.weight)[0];
    if (best && best.weight > 3) return fail(best.kind, best.message, best.text, best.choices);
    const c = m <= 0 && !tail ? fa.cond(m === 0 ? its.slice(1) : its) : null;
    if (c) { ctx.open = kw(its[0], 'UNLESS') ? not(c) : c; return fail('no-effect', MSG.noEffect); }
    if (best) return fail(best.kind, best.message, best.text, best.choices);
    return fail('not-understood', MSG.what(text.trim()), text);
  }
  const constant = truth(hit.c, fa.ix.fields);
  if (constant !== null) return fail(constant ? 'always' : 'never', constant ? MSG.always : MSG.never);
  const all = hit.clauses.flatMap((c) => c.targets);
  for (const f of all) for (const l of leavesOf(hit.c)) {
    if (l.field === f.key || ((l.op === 'before' || l.op === 'after') && l.value === f.key)) return fail('not-understood', MSG.self(show(f)), show(f));
    const src = fa.ix.fields.find((x) => x.key === l.field);
    if (src?.list && src.list !== f.list) return fail('out-of-reach', `${q(show(src))} در یک ردیف فهرست است و قاعده‌ای که روی ${q(show(f))} باشد آن را نمی‌بیند.`, show(src));
  }
  const rules: ReadRule[] = [];
  const add = (effect: Effect, f: ReaderField, said: Cond) => { const [property, neg] = PROPERTY[effect]; rules.push({ target: f.key, effect, said, property, when: neg ? not(said) : said }); };
  for (const cl of hit.clauses) for (const f of cl.targets) {
    if (hit.clauses.some((c) => c !== cl && c.targets.includes(f) && OPPOSITE[c.effect] === cl.effect)) return fail('never', MSG.clash, show(f));
    add(cl.effect, f, hit.c);
  }
  if (tail) {
    const other = fa.effects(tail, all);
    if (!other) return fail('not-understood', MSG.other(tail.map((x) => x.w).join(' ')));
    for (const cl of other) for (const f of cl.targets) if (!hit.clauses.some((c) => c.targets.includes(f) && OPPOSITE[c.effect] === cl.effect)) add(cl.effect, f, not(hit.c));
  }
  ctx.cond = hit.c; ctx.targets = all; ctx.clauses = hit.clauses;
  return { rules, problems: [] };
}

const FINGLISH = /\b(?:age|agar|vaghti|vaqti|bood|bud|bashe|basheh|kon|bokon|neshun|neshoon|neshan|makhfi|ejbari|khali|bede|beshe|nabashe|faghat|magar|ya|va|ro|ra|baraye|bishtar|kamtar)\b/gi;
/** A whole message in Persian: one or more sentences. Same result shape as readRequest. */
export function readRequestFa(text: string, fields: ReaderField[]): Reading {
  if (!ARABIC.test(text)) {
    if ((text.match(FINGLISH) || []).length >= 2 && !/\b(?:when|if|is|show|hide|unless|then|the)\b/i.test(text)) return { rules: [], problems: [{ kind: 'not-understood', text: text.trim(), message: MSG.latin }] };
    return readRequest(text, fields);
  }
  const fa = new Fa(fields);
  const out: Reading = { rules: [], problems: [] };
  const ctx: Ctx = {};
  // sentence ends inside quotes and decimal points do not split
  const table: string[] = [];
  const safe = text.replace(QUOTED, (s) => s.replace(/[.!?؟;؛\n]/g, (c) => { table.push(c); return String.fromCharCode(0xe000 + table.length - 1); }));
  const parts = safe.replace(/([\d۰-۹٠-٩])[.٫](?=[\d۰-۹٠-٩])/g, '$1\u0001').replace(/(^|\n)\s*(?:[-*•–]|[\d۰-۹٠-٩]{1,2}\s*[.)\-:])\s+/g, '$1')
    .split(/(?:[.!;؛]+(?:\s+|$)|[?؟]+|\n+)/).map((p) => p.replace(/\u0001/g, '.').replace(/[\ue000-\uefff]/g, (c) => table[c.charCodeAt(0) - 0xe000] ?? c).trim()).filter(Boolean);
  const asked = /[?؟]\s*$/.test(text.trim());
  for (let i = 0; i < parts.length; i++) {
    const r = sentence(fa, parts[i] + (asked && i === parts.length - 1 ? '؟' : ''), ctx);
    // a condition alone waits for the next sentence: «مبلغ بالای ۵۰۰ بود؟ پس ...»
    if (ctx.open && i < parts.length - 1) continue;
    for (const x of r.rules) if (!out.rules.some((y) => y.target === x.target && y.property === x.property && (JSON.stringify(y.when) === JSON.stringify(x.when) || truth({ or: [not(x.when), y.when] }, fields) === true))) out.rules.push(x);
    out.problems.push(...r.problems);
  }
  if (!parts.length) out.problems.push({ kind: 'not-understood', text: '', message: MSG.empty });
  return out;
}

// ---------- saying it back ----------
/** The rule in simple Persian, with the labels of the form as they are. readRequestFa reads it back to the same condition. */
export function describeRuleFa(r: ReadRule, fields: ReaderField[]): string {
  const f = (k: string) => q(fields.find((y) => y.key === k)?.label || k);
  const o = (k: string, v: unknown) => { const l = fields.find((y) => y.key === k)?.options?.find((y) => y.value === v)?.label; return l !== undefined ? q(l) : typeof v === 'number' ? String(v) : `"${String(v)}"`; };
  const leaf = (c: Leaf, neg: boolean): string => {
    const be = neg ? 'نباشد' : 'باشد';
    const F = f(c.field);
    switch (c.op) {
      case 'eq': return `${F} برابر ${o(c.field, c.value)} ${be}`;
      case 'in': return `${F} ${neg ? 'هیچ‌کدام از' : 'یکی از'} ${(c.value as unknown[]).map((v) => o(c.field, v)).join('، ')} ${be}`;
      case 'gt': return `${F} بیشتر از ${c.value} ${be}`;
      case 'ge': return `${F} حداقل ${c.value} ${be}`;
      case 'lt': return `${F} کمتر از ${c.value} ${be}`;
      case 'le': return `${F} حداکثر ${c.value} ${be}`;
      case 'empty': return `${F} خالی ${be}`;
      case 'filled': return `${F} پر ${be}`;
      case 'on': return `${F} ${neg ? 'تیک نخورده' : 'تیک خورده'} باشد`;
      case 'off': return `${F} ${neg ? 'تیک خورده' : 'تیک نخورده'} باشد`;
      case 'has': return `${F} شامل ${o(c.field, c.value)} ${be}`;
      case 'past': return `${F} در گذشته ${be}`;
      case 'future': return `${F} در آینده ${be}`;
      case 'before': return `${F} قبل از ${f(String(c.value))} ${be}`;
      case 'after': return `${F} بعد از ${f(String(c.value))} ${be}`;
    }
  };
  const go = (c: Cond, top: boolean): string => {
    if ('and' in c || 'or' in c) { const s = ('and' in c ? c.and : c.or).map((x) => go(x, false)).join('and' in c ? ' و ' : ' یا '); return top ? s : `(${s})`; }
    if ('not' in c) return 'and' in c.not || 'or' in c.not || 'not' in c.not ? `این‌طور نباشد که (${go(c.not, true)})` : leaf(c.not, true);
    return leaf(c, false);
  };
  const verbs: Record<Effect, string> = { show: 'را نشان بده فقط وقتی که', hide: 'را مخفی کن وقتی که', require: 'را اجباری کن وقتی که', optional: 'را اختیاری کن وقتی که', lock: 'را قفل کن وقتی که', unlock: 'را قابل ویرایش کن فقط وقتی که', disable: 'را غیرفعال کن وقتی که', enable: 'را فعال کن فقط وقتی که' };
  return `${f(r.target)} ${verbs[r.effect]} ${go(r.said, true)}`;
}

// ---------- guided typing ----------
export type SuggestionKind = 'effect' | 'field' | 'when' | 'test' | 'value' | 'join' | 'number' | 'done';
export interface Suggestion { kind: SuggestionKind; label: string; insert: string; replace: number }
export interface Guide { complete: boolean; suggestions: Suggestion[]; hint: string }
type Wants = 'none' | 'option' | 'options' | 'number' | 'range' | 'date';
const TESTS_FA: Record<string, [string, Wants][]> = {
  choice: [['برابر با', 'option'], ['مخالف', 'option'], ['یکی از', 'options'], ['خالی است', 'none'], ['پر است', 'none']],
  number: [['بیشتر از', 'number'], ['حداقل', 'number'], ['کمتر از', 'number'], ['حداکثر', 'number'], ['بین', 'range'], ['برابر با', 'number'], ['خالی است', 'none'], ['پر است', 'none']],
  checkbox: [['تیک خورده است', 'none'], ['تیک نخورده است', 'none']],
  list: [['شامل', 'option'], ['فاقد', 'option'], ['خالی است', 'none'], ['پر است', 'none']],
  date: [['در گذشته است', 'none'], ['در آینده است', 'none'], ['قبل از', 'date'], ['بعد از', 'date'], ['خالی است', 'none'], ['پر است', 'none']],
  text: [['خالی است', 'none'], ['پر است', 'none']]
};
const EFFECTS_FA = ['را نشان بده', 'را مخفی کن', 'را اجباری کن', 'را اختیاری کن', 'را قفل کن', 'را غیرفعال کن', 'را فعال کن'];
const WHENS_FA = ['اگر', 'وقتی', 'مگر اینکه'];
const kindOf = (f: ReaderField) => (isChoice(f) ? 'choice' : isList(f) ? 'list' : f.type === 'datetime' ? 'date' : f.type === 'number' || f.type === 'checkbox' ? f.type : 'text');
/** the same length as the text, so a count of typed characters stays right */
const light = (s: string) => s.replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/[\u06f0-\u06f9]/g, (d) => String(d.charCodeAt(0) - 0x06f0)).replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[“”„]/g, '"').replace(/,/g, '،').toLowerCase();
const tidy = (text: string) => text.replace(/\s+/g, ' ').replace(/^ /, '');

/**
 * What may come next while typing, in the order of a Persian sentence:
 *   اگر «field» TEST [value] ((و|یا) «field» TEST [value])* ، «field» را EFFECT
 * A sentence put together from these suggestions is one the reader understands.
 */
export function nextWordsFa(text: string, fields: ReaderField[]): Guide {
  const named = fields.filter((f) => f.label);
  const lower = light(tidy(text));
  let at = 0;
  const rest = () => lower.slice(at);
  const take = <T,>(items: T[], say: (x: T) => string[]): T | null => {
    let best: { x: T; n: number } | null = null;
    for (const x of items) for (const s of say(x)) { const w = light(s) + ' '; if (rest().startsWith(w) && (!best || w.length > best.n)) best = { x, n: w.length }; }
    if (best) at += best.n;
    return best ? best.x : null;
  };
  const offer = (kind: SuggestionKind, labels: [string, string][], hint: string): Guide => {
    const typed = rest();
    const bare = typed.replace(/^[«"]/, '');
    const fits = labels.filter(([label, insert]) => light(insert).startsWith(typed) || light(label).startsWith(bare) || (bare.length > 1 && light(label).split(' ').some((w) => w.startsWith(bare))));
    return { complete: false, hint, suggestions: fits.map(([label, insert]) => ({ kind, label, insert: insert + ' ', replace: typed.length })) };
  };
  const fieldSay = (f: ReaderField) => [q(f.label!), `"${f.label}"`];
  const fieldList = (fs: ReaderField[]): [string, string][] => fs.map((f) => [f.label!, q(f.label!)]);
  const optionSay = (o: { label: string }) => [q(o.label), `"${o.label}"`];
  const optionList = (os: ReaderOption[]): [string, string][] => os.map((o) => [o.label, q(o.label)]);

  if (!take(WHENS_FA, (w) => [w, w === 'اگر' ? 'اگه' : w])) return offer('when', WHENS_FA.map((w) => [w, w]), 'با شرط شروع کنید.');
  const sources = named.filter((f) => !NO_VALUE.has(f.type) && !f.list);
  const used: ReaderField[] = [];
  let joined: string | null = null;
  for (;;) {
    const f = take(sources, fieldSay);
    if (!f) return offer('field', fieldList(sources), 'کدام فیلد تعیین می‌کند؟');
    used.push(f);
    const dates = sources.filter((x) => x.type === 'datetime' && x !== f);
    const tests = TESTS_FA[kindOf(f)].filter((t) => t[1] !== 'date' || dates.length);
    const test = take(tests, (t) => [t[0]]);
    if (!test) return offer('test', tests.map((t) => [t[0], t[0]]), `${q(f.label!)} چطور باشد؟`);
    const wants = test[1];
    const options = f.options || [];
    if (wants === 'option' || wants === 'options') {
      if (!take(options, optionSay)) return offer('value', optionList(options), 'کدام گزینه؟');
    } else if (wants === 'number' || wants === 'range') {
      const num = () => { const mm = rest().match(/^-?\d+(?:\.\d+)? /); if (mm) at += mm[0].length; return !!mm; };
      const ask = (hint: string): Guide => ({ complete: false, hint, suggestions: /^-?[\d.]*$/.test(rest()) ? [{ kind: 'number', label: 'یک عدد', insert: '', replace: 0 }] : [] });
      if (!num()) return ask('یک عدد بنویسید.');
      if (wants === 'range') { if (!take(['تا'], (x) => [x])) return offer('join', [['تا', 'تا']], 'تا چه عددی؟'); if (!num()) return ask('عدد بالایی را بنویسید.'); }
    } else if (wants === 'date') {
      const d = take(dates, fieldSay);
      if (!d) return offer('field', fieldList(dates), 'نسبت به کدام تاریخ؟');
      used.push(d);
    }
    if (wants === 'options') {
      // more options with «یا», then on with «و» or the comma
      while (take(['یا'], (x) => [x])) if (!take(options, optionSay)) return offer('value', optionList(options), 'کدام گزینه؟');
    }
    // after a list of options «یا» is one more option; «و» would mix with an earlier «یا»
    const joins: string[] = wants === 'options' ? (joined === 'یا' ? ['یا', '،'] : ['یا', 'و', '،']) : joined ? [joined, '،'] : ['و', 'یا', '،'];
    const j = take(wants === 'options' ? joins.slice(1) : joins, (x) => [x]);
    if (!j) return offer('join', joins.map((x) => [x === '،' ? '، (حالا چه بشود)' : x === 'یا' && wants === 'options' ? 'یا (گزینه‌ی دیگر)' : x, x]), 'شرط دیگری هم هست؟ اگر نه، ویرگول بگذارید و بگویید چه بشود.');
    if (j === '،') break;
    joined = j; // «و» and «یا» are not mixed: the reader would have to ask which belong together
  }
  const targets = named.filter((f) => !used.includes(f));
  if (!take(targets, fieldSay)) return offer('field', fieldList(targets), 'برای کدام فیلد؟');
  const typed = rest();
  if (EFFECTS_FA.some((x) => typed === light(x) || typed === light(x) + ' ')) return { complete: true, hint: 'این یک قاعده‌ی کامل است.', suggestions: [{ kind: 'done', label: 'تمام', insert: '', replace: 0 }] };
  return offer('effect', EFFECTS_FA.map((x) => [x.replace(/^را /, ''), x]), 'چه اتفاقی بیفتد؟');
}
/** The text after a suggestion was picked. */
export const applySuggestionFa = (text: string, s: Suggestion) => { const t = tidy(text); return (s.replace ? t.slice(0, t.length - s.replace) : t.length && !t.endsWith(' ') ? t + ' ' : t) + s.insert; };
/** For tests: how a sentence was cut into items. */
export const itemsFa = (text: string, fields: ReaderField[]) => new Fa(fields).items(text).map((x) => `${x.w}[${[...x.t, x.f ? 'F' + x.f.tier + (x.f.many ? '*' : ':' + x.f.one!.key) : '', x.o ? 'O:' + x.o.map((o) => o.f.key + o.tier).join('/') : '', x.n !== undefined ? '#' + x.n : '', x.v || '', x.unk ? '?' : ''].filter(Boolean).join(',')}]`).join(' ');
