/** Three invented forms with Persian labels and options, next to the five English ones. */
import { FORMS, type TForm, type TField, type TOption } from './forms';
const o = (...p: string[]): TOption[] => p.map((x) => { const [label, value] = x.split('='); return { label, value: value ?? label }; });
const f = (key: string, label: string, type: string, extra: Partial<TField> = {}): TField => ({ key, label, type, ...extra });

export const FORMS_FA: TForm[] = [
  { id: 'morakhasi', title: 'درخواست مرخصی', fields: [
    f('leave_kind', 'نوع مرخصی', 'select', { options: o('استحقاقی=vac', 'استعلاجی=sick', 'بدون حقوق=unpaid', 'ساعتی=hourly') }),
    f('days_off', 'تعداد روز', 'number'),
    f('start_on', 'تاریخ شروع', 'datetime', { subtype: 'date' }),
    f('end_on', 'تاریخ پایان', 'datetime', { subtype: 'date' }),
    f('doc_ref', 'شماره گواهی پزشک', 'textfield'),
    f('stand_in', 'جانشین', 'textfield'),
    f('half_day', 'نیم‌روز', 'checkbox'),
    f('lead_ok', 'تأیید مدیر', 'checkbox'),
    f('why', 'توضیحات', 'textarea'),
    f('reach_by', 'راه تماس', 'checklist', { options: o('تلفن=tel', 'ایمیل=mail', 'پیام‌رسان=chat') }),
    f('emg_phone', 'تلفن اضطراری', 'textfield'),
    f('work_phone', 'تلفن محل کار', 'textfield'),
    f('abroad', 'سفر خارج از کشور', 'radio', { options: o('بله=y', 'خیر=n') })
  ] },
  { id: 'kharid', title: 'سفارش خرید', fields: [
    f('category', 'دسته‌بندی', 'select', { options: o('سخت‌افزار=hw', 'نرم‌افزار=sw', 'لوازم اداری=office', 'سفر=trv') }),
    f('amount', 'مبلغ کل', 'number'),
    f('qty', 'تعداد', 'number'),
    f('pay', 'روش پرداخت', 'radio', { options: o('نقدی=cash', 'کارت=card', 'اقساطی=inst') }),
    f('needed_by', 'تاریخ نیاز', 'datetime', { subtype: 'date' }),
    f('rush', 'فوری', 'checkbox'),
    f('gift', 'بسته‌بندی هدیه', 'checkbox'),
    f('justify', 'دلیل خرید', 'textarea'),
    f('centres', 'واحدها', 'checklist', { options: o('فروش=sales', 'پژوهش=rd', 'پشتیبانی=sup') }),
    f('ship_to', 'نشانی تحویل', 'textarea'),
    f('bill_to', 'نشانی صورت‌حساب', 'textarea'),
    f('approver_remark', 'نظر تأییدکننده', 'textarea'),
    f('discount_code', 'کد تخفیف', 'textfield'),
    f('item_kind', 'نوع کالا', 'select', { list: 'items', options: o('نو=new', 'دست دوم=used') }),
    f('item_price', 'قیمت کالا', 'number', { list: 'items' }),
    f('seller', 'فروشنده', 'textfield', { list: 'items' })
  ] },
  { id: 'darmangah', title: 'پذیرش درمانگاه', fields: [
    f('visit_reason', 'علت مراجعه', 'select', { options: o('معاینه=check', 'آسیب‌دیدگی=inj', 'پیگیری=fu', 'واکسن=vax') }),
    f('age', 'سن', 'number'),
    f('insured', 'بیمه دارم', 'checkbox'),
    f('insurer', 'نام بیمه', 'textfield'),
    f('symptoms', 'علائم', 'checklist', { options: o('تب=fever', 'سرفه=cough', 'سردرد=head', 'حساسیت پوستی=rash') }),
    f('pain', 'میزان درد', 'number'),
    f('last_seen', 'تاریخ آخرین مراجعه', 'datetime', { subtype: 'date' }),
    f('expecting', 'بارداری', 'radio', { options: o('بله=y', 'خیر=n', 'مطمئن نیستم=u') }),
    f('guardian', 'نام سرپرست', 'textfield'),
    f('smoker', 'سیگاری', 'checkbox'),
    f('meds', 'داروهای فعلی', 'textarea'),
    f('home_phone', 'تلفن منزل', 'textfield'),
    f('mobile_phone', 'تلفن همراه', 'textfield'),
    f('blood', 'گروه خونی', 'select', { options: o('A=a', 'B=b', 'AB=ab', 'O=o') }),
    f('urgency', 'اولویت', 'select', { options: o('کم=lo', 'متوسط=mid', 'زیاد=hi') })
  ] }
];
export const ALL_FORMS: TForm[] = [...FORMS, ...FORMS_FA];
export const formById = (id: string) => ALL_FORMS.find((x) => x.id === id)!;
