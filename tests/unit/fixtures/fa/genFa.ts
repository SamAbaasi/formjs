/** Generated Persian requests over the invented forms, with the expected rules in the notation of judge.ts. */
import { ALL_FORMS } from './formsFa';
import type { TField, TForm } from './forms';
import type { Case } from './judge';

function mulberry(seed: number) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const PER_FORM = 215;
const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹', AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const WORDS: Record<number, string> = { 2: 'دو', 3: 'سه', 4: 'چهار', 5: 'پنج', 7: 'هفت', 10: 'ده', 12: 'دوازده', 15: 'پانزده', 18: 'هجده', 20: 'بیست', 25: 'بیست و پنج', 30: 'سی', 50: 'پنجاه', 100: 'صد', 120: 'صد و بیست', 500: 'پانصد', 1000: 'هزار', 2000: 'دو هزار' };
const NUMBERS = Object.keys(WORDS).map(Number);

/** Persian words for English labels and options: the glossary cases. */
const FA_FIELD: Record<string, [string, string][]> = {
  leave: [['نوع مرخصی', 'leave_kind'], ['تعداد روز', 'days_off'], ['دلیل', 'why'], ['همکار جایگزین', 'stand_in'], ['تلفن اضطراری', 'emg_phone'], ['تایید مدیر', 'lead_ok']],
  repair: [['فوریت', 'urgency'], ['دستگاه', 'device_type'], ['هزینه تخمینی', 'est_cost'], ['شماره سریال', 'serial_no'], ['یادداشت مشتری', 'cust_note'], ['تاریخ خرید', 'bought_on']],
  event: [['تعداد مهمان', 'guests'], ['سازمان', 'org'], ['تاریخ ورود', 'arrive_on'], ['سایز', 'shirt']],
  buy: [['دسته‌بندی', 'category'], ['مبلغ کل', 'amount'], ['تعداد', 'qty'], ['توجیه', 'justify'], ['آدرس تحویل', 'ship_to'], ['آدرس فاکتور', 'bill_to']],
  clinic: [['سن', 'age'], ['گروه خونی', 'blood'], ['سیگاری', 'smoker'], ['علائم', 'symptoms'], ['نام سرپرست', 'guardian'], ['تلفن منزل', 'home_phone']]
};
const FA_OPTION: Record<string, Record<string, string>> = {
  'leave.leave_kind': { sick: 'استعلاجی', unpaid: 'بدون حقوق', vac: 'استحقاقی' }, 'leave.travel_abroad': { y: 'بله', n: 'خیر' }, 'leave.reach_by': { tel: 'تلفن', mail: 'ایمیل' },
  'repair.device_type': { lap: 'لپ‌تاپ', prn: 'پرینتر' }, 'repair.urgency': { urg: 'فوری', norm: 'عادی', lo: 'کم' }, 'repair.fault_area': { bat: 'باتری', kbd: 'کیبورد' },
  'event.pass': { stu: 'دانشجویی', std: 'استاندارد' }, 'event.shirt': { s: 'کوچک', l: 'بزرگ' },
  'buy.category': { hw: 'سخت‌افزار', sw: 'نرم‌افزار', trv: 'سفر' }, 'buy.known_vendor': { y: 'بله', n: 'خیر' }, 'buy.centres': { mk: 'بازاریابی', rd: 'پژوهش' },
  'clinic.symptoms': { fever: 'تب', cough: 'سرفه' }, 'clinic.expecting': { y: 'بله', n: 'خیر' }
};

export const GENERATED: Case[] = [];
for (const form of ALL_FORMS) build(form);

function build(form: TForm) {
  const rnd = mulberry(form.id.split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 7));
  const pick = <T,>(xs: T[]): T => xs[Math.floor(rnd() * xs.length)];
  const chance = (p: number) => rnd() < p;
  const english = /[a-z]/i.test(form.fields[0].label);
  const top = form.fields.filter((f) => !f.list);
  const kind = (f: TField) => (f.type === 'select' || f.type === 'radio' ? 'choice' : f.type === 'checklist' || f.type === 'taglist' ? 'list' : f.type === 'datetime' ? 'date' : f.type === 'number' || f.type === 'checkbox' ? f.type : 'text');
  let gloss = false, banned: TField | null = null;
  const num = (n: number, plain = false) => { const r = plain ? 0 : rnd(); const s = String(n); return r < 0.4 ? s : r < 0.65 ? s.replace(/\d/g, (d) => FA_DIGITS[+d]) : r < 0.75 ? s.replace(/\d/g, (d) => AR_DIGITS[+d]) : WORDS[n]; };
  /** how a field is written */
  const F = (f: TField) => {
    const alt = gloss ? (FA_FIELD[form.id] || []).find(([, k]) => k === f.key) : null;
    if (alt) return alt[0];
    const r = rnd();
    return r < 0.55 ? f.label : r < 0.7 ? `«${f.label}»` : r < 0.8 ? `"${f.label}"` : r < 0.9 ? `فیلد ${f.label}` : english ? f.label.toLowerCase() : f.label;
  };
  const O = (f: TField, value: string) => {
    const alt = gloss ? FA_OPTION[`${form.id}.${f.key}`]?.[value] : null;
    if (alt) return alt;
    const label = f.options!.find((o) => o.value === value)!.label;
    const r = rnd();
    return r < 0.7 ? label : r < 0.85 ? `«${label}»` : english && label.length > 2 ? label.toLowerCase() : label;
  };
  const was = () => pick(['بود', 'باشد', 'باشه', 'است', 'هست']);
  const wasNot = () => pick(['نبود', 'نباشد', 'نباشه', 'نیست']);
  type P = [string, string]; // phrase, notation
  /** one test on a field */
  const leaf = (f: TField): P => {
    const k = f.key, N = F(f);
    switch (kind(f)) {
      case 'choice': {
        const vs = f.options!.map((o) => o.value);
        const a = pick(vs), b = pick(vs.filter((v) => v !== a));
        const yesNo = vs.length === 2;
        return pick<() => P>([
          () => [pick([`${N} ${O(f, a)} ${was()}`, `${N} برابر ${O(f, a)} ${was()}`, `${N} روی ${O(f, a)} ${was()}`, `${N} = ${O(f, a)}`, `${N} برابر با ${O(f, a)} ${was()}`]), `${k}=${a}`],
          () => [pick([`${N} ${O(f, a)} ${wasNot()}`, `${N} مخالف ${O(f, a)} ${was()}`, `${N} غیر از ${O(f, a)} ${was()}`, `${N} برابر ${O(f, a)} ${wasNot()}`]), `${k}!=${a}`],
          () => (yesNo ? [`${N} ${O(f, a)} ${was()}`, `${k}=${a}`] : [pick([`${N} ${O(f, a)} یا ${O(f, b)} ${was()}`, `${N} یکی از ${O(f, a)}، ${O(f, b)} ${was()}`, `${N} یکی از ${O(f, a)} یا ${O(f, b)} ${was()}`]), `${k} in ${a}/${b}`]),
          () => (yesNo ? [`${N} ${O(f, a)} ${wasNot()}`, `${k}!=${a}`] : [pick([`${N} نه ${O(f, a)} بود نه ${O(f, b)}`, `${N} هیچ‌کدام از ${O(f, a)} و ${O(f, b)} ${wasNot()}`, `${N} به جز ${O(f, a)} و ${O(f, b)} ${was()}`]), `!(${k} in ${a}/${b})`]),
          () => [pick([`${N} خالی ${was()}`, `${N} انتخاب نشده ${was()}`]), `${k} empty`],
          () => [pick([`${N} خالی ${wasNot()}`, `${N} انتخاب شده ${was()}`]), `${k} filled`]
        ])();
      }
      case 'number': {
        const n = pick(NUMBERS), m = pick(NUMBERS.filter((x) => x > n).concat(n + 1000));
        const unit = chance(0.2) ? ' تا' : '';
        return pick<() => P>([
          () => [pick([`${N} بیشتر از ${num(n)}${unit} ${was()}`, `${N} از ${num(n)} بیشتر ${was()}`, `${N} بالای ${num(n)} ${was()}`, `${N} > ${num(n, true)}`, `${N} بیش از ${num(n)} ${was()}`]), `${k}>${n}`],
          () => [pick([`${N} حداقل ${num(n)}${unit} ${was()}`, `${N} ${num(n)} یا بیشتر ${was()}`, `${N} >= ${num(n, true)}`, `${N} دست‌کم ${num(n)} ${was()}`, `${N} از ${num(n)} به بالا ${was()}`]), `${k}>=${n}`],
          () => [pick([`${N} کمتر از ${num(n)}${unit} ${was()}`, `${N} از ${num(n)} کمتر ${was()}`, `${N} زیر ${num(n)} ${was()}`, `${N} < ${num(n, true)}`]), `${k}<${n}`],
          () => [pick([`${N} حداکثر ${num(n)} ${was()}`, `${N} ${num(n)} یا کمتر ${was()}`, `${N} <= ${num(n, true)}`]), `${k}<=${n}`],
          () => [pick([`${N} بین ${num(n)} و ${num(m, true)} ${was()}`, `${N} از ${num(n, true)} تا ${num(m, true)} ${was()}`, `${N} بین ${num(n, true)} تا ${num(m, true)} ${was()}`]), `${k}>=${n} & ${k}<=${m}`],
          () => [pick([`${N} ${num(n, true)} ${was()}`, `${N} برابر ${num(n)} ${was()}`, `${N} = ${num(n, true)}`]), `${k}=${n}`],
          () => [`${N} خالی ${was()}`, `${k} empty`],
          () => [pick([`${N} بیشتر از ${num(n)} ${wasNot()}`]), `!(${k}>${n})`]
        ])();
      }
      case 'checkbox': return pick<() => P>([
        () => [pick([`${N} تیک خورده ${was()}`, `${N} تیک خورد`, `${N} تیک خورده`, `${N} فعال ${was()}`, `${N} انتخاب شده ${was()}`, `${N} تیک داشت`, `تیک ${N} خورده ${was()}`]), `${k} on`],
        () => [pick([`${N} تیک نخورده ${was()}`, `${N} تیک نخورده`, `${N} تیک نداشت`, `${N} انتخاب نشده ${was()}`, `${N} فعال ${wasNot()}`]), `${k} off`]
      ])();
      case 'list': {
        const vs = f.options!.map((o) => o.value);
        const a = pick(vs), b = pick(vs.filter((v) => v !== a));
        return pick<() => P>([
          () => [pick([`${N} شامل ${O(f, a)} ${was()}`, `${O(f, a)} توی ${N} تیک خورده ${was()}`, `در ${N} گزینه ${O(f, a)} انتخاب شده ${was()}`, `${O(f, a)} جزو ${N} ${was()}`, `${N} ${O(f, a)} داشت`]), `${k} has ${a}`],
          () => [pick([`${N} شامل ${O(f, a)} ${wasNot()}`, `${O(f, a)} توی ${N} تیک نخورده ${was()}`, `${N} ${O(f, a)} نداشت`]), `!(${k} has ${a})`],
          () => [pick([`${N} هم ${O(f, a)} داشت هم ${O(f, b)}`, `در ${N} هم ${O(f, a)} و هم ${O(f, b)} انتخاب شده ${was()}`]), `${k} has ${a} & ${k} has ${b}`],
          () => [pick([`${N} شامل ${O(f, a)} یا ${O(f, b)} ${was()}`, `${O(f, a)} یا ${O(f, b)} توی ${N} تیک خورده ${was()}`]), `${k} has ${a} | ${k} has ${b}`],
          () => [`${N} خالی ${was()}`, `${k} empty`]
        ])();
      }
      case 'date': {
        const others = top.filter((g) => g.type === 'datetime' && g !== f && g !== banned);
        const g = others.length ? pick(others) : null;
        return pick<() => P>([
          () => [pick([`${N} در گذشته ${was()}`, `${N} گذشته ${was()}`, `${N} قبل از امروز ${was()}`]), `${k} past`],
          () => [pick([`${N} در آینده ${was()}`, `${N} بعد از امروز ${was()}`]), `${k} future`],
          () => (g ? [pick([`${N} قبل از ${F(g)} ${was()}`, `${N} پیش از ${F(g)} ${was()}`, `${N} زودتر از ${F(g)} ${was()}`]), `${k} before ${g.key}`] : [`${N} خالی ${was()}`, `${k} empty`]),
          () => (g ? [pick([`${N} بعد از ${F(g)} ${was()}`, `${N} پس از ${F(g)} ${was()}`]), `${k} after ${g.key}`] : [`${N} پر ${was()}`, `${k} filled`]),
          () => [pick([`${N} خالی ${was()}`, `${N} وارد نشده ${was()}`]), `${k} empty`]
        ])();
      }
      default: return pick<() => P>([
        () => [pick([`${N} خالی ${was()}`, `${N} وارد نشده ${was()}`, `${N} پر نشده ${was()}`, `${N} پر ${wasNot()}`]), `${k} empty`],
        () => [pick([`${N} پر ${was()}`, `${N} خالی ${wasNot()}`, `${N} وارد شده ${was()}`, `${N} پر شده ${was()}`]), `${k} filled`]
      ])();
    }
  };
  type Eff = 'show' | 'hide' | 'required' | 'optional' | 'readonly' | 'disabled' | 'enable';
  const EFFECT: Record<Eff, string[]> = {
    show: ['رو نشون بده', 'را نشان بده', 'نمایش داده شود', 'نشون داده بشه', 'دیده بشه', 'رو show کن', 'را نمایش بده'],
    hide: ['رو مخفی کن', 'را مخفی کن', 'را پنهان کن', 'رو قایم کن', 'رو نشون نده', 'مخفی بشه', 'پنهان شود', 'رو hide کن'],
    required: ['رو اجباری کن', 'را اجباری کن', 'اجباری بشه', 'الزامی شود', 'باید پر بشه', 'اجباریه', 'اجباری باشد', 'required بشه', 'الزامی است'],
    optional: ['اختیاری باشه', 'را اختیاری کن', 'اجباری نباشه', 'دیگه لازم نباشه', 'اختیاری شود'],
    readonly: ['رو قفل کن', 'را قفل کن', 'فقط خواندنی بشه', 'قابل ویرایش نباشه', 'قفل شود', 'غیرقابل ویرایش باشد'],
    disabled: ['رو غیرفعال کن', 'را غیرفعال کن', 'غیرفعال بشه', 'غیرفعال شود', 'رو disable کن'],
    enable: ['رو فعال کن', 'فعال باشه', 'فعال شود']
  };
  const OPP: Record<Eff, Eff | null> = { show: 'hide', hide: 'show', required: 'optional', optional: 'required', readonly: null, disabled: 'enable', enable: 'disabled' };
  const effs = Object.keys(EFFECT) as Eff[];
  const IFS = ['اگر', 'اگه', 'وقتی', 'هر وقت', 'در صورتی که', 'چنانچه', 'وقتی که', 'هرگاه', 'به شرطی که'];
  const noise = (s: string) => { const r = rnd(); return r < 0.25 ? s.replace(/ی/g, 'ي').replace(/ک/g, 'ك') : r < 0.5 ? s.replace(/\u200c/g, ' ') : r < 0.7 ? s.replace(/\u200c/g, '') : r < 0.85 ? 'لطفا ' + s + ' ممنون' : 'سلام، ' + s + '.'; };
  let n = 0;
  const add = (cat: string, text: string, want: string) => { GENERATED.push({ id: `gen-${form.id}-${n++}`, set: english ? 'generated-en-labels' : 'generated-fa-labels', cat, form: form.id, text, want }); };

  for (let i = 0; i < PER_FORM; i++) {
    const r = i % 43;
    gloss = english && r >= 36 && r < 40 && !!FA_FIELD[form.id];
    const pool = gloss ? top.filter((f) => FA_FIELD[form.id].some(([, k]) => k === f.key)) : top;
    const target = pick(pool); banned = target;
    const sources = top.filter((f) => f !== target);
    const e = pick(effs);
    const T = F(target);
    const E = `${T} ${pick(EFFECT[e])}`;
    const a = pick(gloss ? sources.filter((f) => FA_FIELD[form.id].some(([, k]) => k === f.key)) : sources);
    const [ca, wa] = leaf(a);
    const b = pick(sources.filter((f) => f !== a));
    const [cb, wb] = leaf(b);
    const IF = pick(IFS);
    if (r < 8) add('condition first', chance(0.5) ? `${IF} ${ca}، ${E}` : `${IF} ${ca} ${E}`, `${e} ${target.key} : ${wa}`);
    else if (r < 13) add('effect first', `${E} ${IF} ${ca}`, `${e} ${target.key} : ${wa}`);
    else if (r < 16) { const [st, ...vb] = pick(EFFECT[e].filter((x) => /^(رو|را) /.test(x))).split(' '); add('field first, verb last', `${T} ${st} ${IF} ${ca} ${vb.join(' ')}`, `${e} ${target.key} : ${wa}`); }
    else if (r < 20) add('and', `${IF} ${ca} و ${cb}، ${E}`, `${e} ${target.key} : (${wa}) & (${wb})`);
    else if (r < 23) add('or', `${IF} ${ca} یا ${cb}، ${E}`, `${e} ${target.key} : (${wa}) | (${wb})`);
    else if (r < 25) { const c = pick(sources.filter((f) => f !== a && f !== b)); const [cc, wc] = leaf(c); const j = chance(0.5); add('three tests', `${IF} ${ca} ${j ? 'و' : 'یا'} ${cb} ${j ? 'و' : 'یا'} ${cc}، ${E}`, `${e} ${target.key} : (${wa}) ${j ? '&' : '|'} (${wb}) ${j ? '&' : '|'} (${wc})`); }
    else if (r < 27) add('unless', `${E} ${pick(['مگر اینکه', 'مگر'])} ${ca}`, `${e} ${target.key} : !(${wa})`);
    else if (r < 29) { const opp = OPP[e]; if (opp) add('otherwise, the opposite', `${IF} ${ca}، ${E}، ${pick(['وگرنه', 'در غیر این صورت'])} ${pick(EFFECT[opp]).replace(/^(رو|را) /, '')}`, `${e} ${target.key} : ${wa}`); else add('arrow', `${ca} → ${E}`, `${e} ${target.key} : ${wa}`); }
    else if (r < 31) { const t2 = pick(sources.filter((f) => f !== a)); const verb = pick(EFFECT[e].filter((x) => /^(رو|را) /.test(x))); add('two fields', `${IF} ${ca}، ${T} و ${F(t2)} ${verb}`, `${e} ${target.key} : ${wa} ; ${e} ${t2.key} : ${wa}`); }
    else if (r < 33) { const t2 = pick(sources.filter((f) => f !== b)); const e2 = pick(effs); add('two rules', `${IF} ${ca}، ${E}. ${pick(IFS)} ${cb}، ${F(t2)} ${pick(EFFECT[e2])}`, t2 === target && (e2 === e || OPP[e2] === e) ? '?' : `${e} ${target.key} : ${wa} ; ${e2} ${t2.key} : ${wb}`); }
    else if (r < 36) add('typing noise', noise(`${IF} ${ca}، ${E}`), `${e} ${target.key} : ${wa}`);
    else if (r < 40) add(gloss ? 'persian words for english labels' : 'condition first', `${IF} ${ca}، ${E}`, `${e} ${target.key} : ${wa}`);
    else if (r === 40) add('must refuse: no condition', E, '?');
    else if (r === 41) {
      const bad = kind(a) === 'checkbox' ? `${F(a)} بیشتر از ${num(5)} ${was()}` : kind(a) === 'number' ? `${F(a)} تیک خورده ${was()}` : kind(a) === 'choice' && a.options!.length > 2 ? `${F(a)} هم ${O(a, a.options![0].value)} ${was()} هم ${O(a, a.options![1].value)}` : `${F(a)} بیشتر از ${num(3)} ${was()}`;
      add('must refuse: wrong type or never', `${IF} ${bad}، ${E}`, kind(a) === 'number' && /بیشتر/.test(bad) ? `${e} ${target.key} : ${a.key}>3` : '?');
    } else {
      const which = i % 4;
      if (which === 0) add('must refuse: unknown field', `${IF} ${pick(['رنگ جلد', 'کد ملی', 'zipcode', 'وزن بسته'])} خالی ${was()}، ${E}`, '?');
      else if (which === 1) add('must refuse: and/or mixed', `${IF} ${ca} و ${cb} یا ${leaf(pick(sources.filter((f) => f !== a && f !== b)))[0]} ${E}`, '?');
      else if (which === 2) add('must refuse: a question', pick([`${T} چیه؟`, `چرا ${T} دیده نمیشه؟`, `آیا ${T} اجباریه؟`, 'سلام خوبی؟', 'ممنون']), '?');
      else add('must refuse: the field reads itself', `${IF} ${leaf(target)[0]}، ${E}`, '?');
    }
  }
}
