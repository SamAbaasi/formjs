/**
 * What a Form.js field needs to know about a component: which property holds the value, which one reports a
 * change, what kind of value it is, and which simple properties can be settings. What the file does not say
 * stays open, and the page asks.
 */
/** "show": it shows something and takes no answer, like a card */
export type Kind = 'text' | 'number' | 'boolean' | 'date' | 'list' | 'other' | 'show';
export interface Setting { kind: 'text' | 'number' | 'boolean'; default?: string | number | boolean; options?: string[] }
export interface Prop { type?: string; default?: string | number | boolean;
  /** the component calls it as a function, or gives it to an event */
  called?: boolean }
export interface ReadFile {
  name: string; components: string[]; main: string; isDefault: boolean; exports: string[];
  /** packages it needs; files next to it; imports like "@/lib/utils" */
  npm: string[]; near: string[]; alias: string[];
  props: Record<string, Prop>;
  /** takes every other property too (`...props`), so an id and aria attributes reach the control */
  rest: boolean;
  /** what it writes beside `{...props}`: before it a first value, after it null, because nothing from outside gets there */
  written: Record<string, string | number | boolean | null | undefined>;
  /** what it is built on: "radix:Slider", "base:Switch", "native:input" */
  base: string;
}
export type Parts = 'select' | 'toggle-group' | 'radio-group' | 'input-otp' | 'calendar';
export interface Plan {
  value: string; change: string; kind: Kind | ''; event: boolean; array: boolean; disabled: string; aria: boolean;
  settings: Record<string, Setting>; parts?: Parts;
  /** the property that takes a list of { value, label } */
  choices: string;
  /** the parts of a component that only shows something: <CardHeader><CardTitle>, <CardContent>. An empty name: the text goes straight into it */
  inside?: { wrap?: string; title?: string; text?: string };
  /** what the file did not say: the page asks */
  open: ('value' | 'change' | 'kind')[];
  /** parts that the file has to export and does not */
  missing: string[];
}

/** Controls that take their value through `...props`, so the file itself does not name it. */
const KNOWN: Record<string, { value: string; change: string; kind: Kind; event?: boolean; array?: boolean; parts?: Parts; settings?: Record<string, Setting> }> = {
  'radix:Slider': { value: 'value', change: 'onValueChange', kind: 'number', array: true, settings: { min: { kind: 'number', default: 0 }, max: { kind: 'number', default: 100 }, step: { kind: 'number', default: 1 } } },
  'radix:Switch': { value: 'checked', change: 'onCheckedChange', kind: 'boolean' },
  'radix:Checkbox': { value: 'checked', change: 'onCheckedChange', kind: 'boolean' },
  'radix:Toggle': { value: 'pressed', change: 'onPressedChange', kind: 'boolean' },
  'radix:Select': { value: 'value', change: 'onValueChange', kind: 'text', parts: 'select', settings: { placeholder: { kind: 'text', default: 'Select' } } },
  'radix:RadioGroup': { value: 'value', change: 'onValueChange', kind: 'text', parts: 'radio-group' },
  'radix:ToggleGroup': { value: 'value', change: 'onValueChange', kind: 'text', parts: 'toggle-group' },
  'input-otp:OTPInput': { value: 'value', change: 'onChange', kind: 'text', parts: 'input-otp', settings: { maxLength: { kind: 'number', default: 6 } } },
  'react-day-picker:DayPicker': { value: 'selected', change: 'onSelect', kind: 'date', parts: 'calendar' },
  'native:textarea': { value: 'value', change: 'onChange', kind: 'text', event: true, settings: { placeholder: { kind: 'text', default: '' }, rows: { kind: 'number', default: 3 } } },
  'native:input': { value: 'value', change: 'onChange', kind: 'text', event: true, settings: { placeholder: { kind: 'text', default: '' } } }
};
export const PARTS: Record<Parts, string[]> = {
  select: ['SelectTrigger', 'SelectValue', 'SelectContent', 'SelectItem'], 'radio-group': ['RadioGroupItem'],
  'toggle-group': ['ToggleGroupItem'], 'input-otp': ['InputOTPGroup', 'InputOTPSlot'], calendar: []
};
/** controls of Base UI that take and give their value as the ones of Radix do */
const LIKE_RADIX = /^base:(?=(Switch|Checkbox|Toggle|Slider|RadioGroup)$)/;
/** elements that take no answer, so nothing can hide in `...props` */
const SHOWS = /^(native:(?!(input|textarea|select)$)|(radix|base):(Separator|Label|Avatar|Button|Progress)$)/;
const PAIRS = [['value', 'onValueChange'], ['value', 'onChange'], ['checked', 'onCheckedChange'], ['checked', 'onChange'], ['selected', 'onSelect'], ['pressed', 'onPressedChange']];
const VALUES = ['value', 'checked', 'selected', 'pressed', 'date', 'current'];
const NOT_A_SETTING = /^(className|containerClassName|children|id|style|disabled|readOnly|name|ref|key|asChild|defaultValue|defaultChecked|open|defaultOpen|aria.*|data|data-.*)$/;

const bare = (t = '') => t.replace(/\s*\|\s*(null|undefined)\b/g, '').replace(/^\s*\|\s*/, '').trim();
const choices = (t = '') => (/^(["'][^"']*["']\s*\|?\s*)+$/.test(bare(t)) ? [...t.matchAll(/["']([^"']*)["']/g)].map((m) => m[1]) : undefined);
function kindOf(t = '', def?: unknown): Kind | '' {
  const x = bare(t);
  if (x === 'boolean' && /\bnull\b/.test(t)) return 'other'; // three states: yes, no and not answered
  if (x === 'number' || x === 'boolean') return x;
  if (x === 'string' || choices(x)) return 'text';
  if (x === 'Date') return 'date';
  if (/\[\]$|^(Readonly)?Array</.test(x)) return 'list';
  if (!x && def !== undefined) return ({ number: 'number', string: 'text', boolean: 'boolean' } as const)[typeof def as 'number'] || '';
  return '';
}
/** the type of the first argument of `(value: number) => void` */
const given = (t = '') => /\(\s*\w+\??\s*:\s*([^,)]+)/.exec(t)?.[1] ?? /SetStateAction<([^>]+)>/.exec(t)?.[1] ?? '';

/** a function: it may be the one that reports a change */
export const reports = (name: string, prop: Prop) => !/^(children|render|format)/.test(name) && (!!prop.called || /=>/.test(prop.type || ''));

/** the simple properties that an author can set */
function simple(p: ReadFile['props'], not: string[] = []): Plan['settings'] {
  const settings: Plan['settings'] = {};
  for (const n of Object.keys(p)) {
    if (not.includes(n) || NOT_A_SETTING.test(n)) continue;
    const k = kindOf(p[n].type, p[n].default);
    if (k === 'text' || k === 'number' || k === 'boolean') settings[n] = { kind: k, ...(p[n].default !== undefined && { default: p[n].default }), ...(choices(p[n].type) && { options: choices(p[n].type) }) };
  }
  return settings;
}

/** A card, a notice, a badge: its text and its simple properties are settings, and the form gets nothing from it. */
function showing(file: ReadFile): Plan {
  const p = file.props, base = (re: RegExp) => re.test(file.base), part = (...ends: string[]) => ends.map((e) => file.main + e).find((n) => file.exports.includes(n));
  const holds = (file.rest || 'children' in p) && !('text' in p) && !/^(Separator|Skeleton|Spinner|Loader)/.test(file.main) && !base(/:(Separator|Progress|hr|img|svg)$/);
  const title = holds && !('title' in p) ? part('Title') : undefined, text = holds ? part('Content', 'Description', 'Fallback') : undefined, button = base(/:[Bb]utton$/);
  // what the field file adds: the component itself has no property of this name
  const settings: Plan['settings'] = {};
  if (title) settings.title = { kind: 'text', default: 'A title' };
  if (holds) settings.text = { kind: 'text', default: button ? 'Send' : text?.endsWith('Fallback') ? 'AB' : text || title || 'title' in p ? 'Write your text here.' : file.main };
  if (button && !('type' in p)) settings.type = { kind: 'text', default: 'submit', options: ['submit', 'reset', 'button'] };
  if (base(/:Progress$/)) settings.value = { kind: 'number', default: 40 };
  const own = simple(p, Object.keys(settings));
  // `title` without a type, or a ReactNode: an author writes a text there
  for (const n of Object.keys(p)) if (!own[n] && !settings[n] && /^(text|title|label|heading|subtitle|message|description|caption|hint|content)$/i.test(n) && !p[n].called && (!p[n].type || /ReactNode|ReactElement|JSX/.test(p[n].type!))) own[n] = { kind: 'text' };
  for (const n of ['title', 'text']) if (own[n] && own[n].default === undefined && !own[n].options) own[n] = { ...own[n], default: n === 'title' ? 'A title' : 'Write your text here.' };
  return {
    value: '', change: '', kind: 'show', event: false, array: false, choices: '', open: [], disabled: button ? 'disabled' : '', aria: false, missing: [],
    ...(holds && { inside: { title, wrap: title && part('Header'), text } }), settings: { ...settings, ...own }
  };
}

export function planFor(file: ReadFile, said: Partial<Pick<Plan, 'value' | 'change' | 'kind'>> = {}): Plan {
  const known = KNOWN[file.base.replace(LIKE_RADIX, 'radix:').replace(/^base:Input$/, 'native:input')], p = file.props, names = Object.keys(p), open: Plan['open'] = [];
  const pair = PAIRS.find(([v, c]) => v in p && c in p);
  const events = names.filter((n) => /^on[A-Z]/.test(n) && !/^on(Mouse|Key|Focus|Blur|Pointer|Touch|Click|Open)/.test(n) && !kindOf(p[n].type, p[n].default)); // "onLabel" is a text
  // a function that it calls or a "setRating" may report a change: then the page asks
  const maybe = names.some((n) => VALUES.includes(n) || /^set[A-Z]/.test(n) || (reports(n, p[n]) && !/^on[A-Z]/.test(n)));
  const shows = !pair && !known && !events.length && (file.base ? SHOWS.test(file.base) && (!maybe || /Progress$/.test(file.base)) : !file.rest && !maybe);
  if (said.kind ? said.kind === 'show' : shows && !said.value && !said.change) return showing(file);
  let value = pair?.[0] ?? (known && !names.some((n) => VALUES.includes(n)) ? known.value : names.find((n) => VALUES.includes(n))) ?? '';
  let change = pair?.[1] ?? (known && value === known.value ? known.change : events.length === 1 ? events[0] : events.find((n) => /Change|Select|Pick|Input/.test(n))) ?? '';
  if (!value) open.push('value');
  if (!change) open.push('change');
  value = said.value || value; change = said.change || change;
  const asKnown = !!known && value === known.value && change === known.change;
  const told = p[change]?.type || '';
  const event = /Event\b|EventHandler/.test(told) || (asKnown && !told && !!known.event);
  let kind: Kind | '' = kindOf(p[value]?.type, p[value]?.default) || (event ? 'text' : kindOf(given(told))) || (asKnown ? known.kind : '') || (/^(checked|pressed)$/.test(value) ? 'boolean' : '');
  if (!kind) { if (bare(p[value]?.type)) kind = 'other'; else open.push('kind'); }
  kind = said.kind || kind;

  const settings: Plan['settings'] = {};
  if (asKnown) for (const [n, s] of Object.entries(known.settings || {})) if (file.written[n] !== null) settings[n] = file.written[n] === undefined ? s : { ...s, default: file.written[n] };
  Object.assign(settings, simple(p, [value, change]));
  const parts = asKnown ? known.parts : undefined;
  return {
    value, change, kind, event, array: asKnown && !!known.array, settings, open, parts,
    choices: names.find((n) => p[n].type === 'Option[]') || '',
    disabled: 'disabled' in p || (asKnown && file.rest) ? 'disabled' : 'readOnly' in p ? 'readOnly' : '',
    aria: file.rest, missing: parts ? PARTS[parts].filter((n) => !file.exports.includes(n)) : []
  };
}
