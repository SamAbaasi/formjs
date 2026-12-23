/**
 * What a Form.js field needs to know about a component: which property holds the value, which one reports a
 * change, what kind of value it is, and which simple properties can be settings. What the file does not say
 * stays open, and the page asks.
 */
export type Kind = 'text' | 'number' | 'boolean' | 'date' | 'list' | 'other';
export interface Setting { kind: 'text' | 'number' | 'boolean'; default?: string | number | boolean; options?: string[] }
export interface Prop { type?: string; default?: string | number | boolean }
export interface ReadFile {
  name: string; components: string[]; main: string; isDefault: boolean; exports: string[];
  /** packages it needs; files next to it; imports like "@/lib/utils" */
  npm: string[]; near: string[]; alias: string[];
  props: Record<string, Prop>;
  /** takes every other property too (`...props`), so an id and aria attributes reach the control */
  rest: boolean;
  /** what it is built on: "radix:Slider", "native:input" */
  base: string;
}
export type Parts = 'select' | 'toggle-group' | 'radio-group' | 'input-otp' | 'calendar';
export interface Plan {
  value: string; change: string; kind: Kind | ''; event: boolean; array: boolean; disabled: string; aria: boolean;
  settings: Record<string, Setting>; parts?: Parts;
  /** the property that takes a list of { value, label } */
  choices: string;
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

export function planFor(file: ReadFile, said: Partial<Pick<Plan, 'value' | 'change' | 'kind'>> = {}): Plan {
  const known = KNOWN[file.base], p = file.props, names = Object.keys(p), open: Plan['open'] = [];
  const pair = PAIRS.find(([v, c]) => v in p && c in p);
  const events = names.filter((n) => /^on[A-Z]/.test(n) && !/^on(Mouse|Key|Focus|Blur|Pointer|Touch|Click|Open)/.test(n) && !kindOf(p[n].type, p[n].default)); // "onLabel" is a text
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

  const settings: Plan['settings'] = { ...(asKnown ? known.settings : {}) };
  for (const n of names) {
    if (n === value || n === change || NOT_A_SETTING.test(n)) continue;
    const k = kindOf(p[n].type, p[n].default);
    if (k === 'text' || k === 'number' || k === 'boolean') settings[n] = { kind: k, ...(p[n].default !== undefined && { default: p[n].default }), ...(choices(p[n].type) && { options: choices(p[n].type) }) };
  }
  const parts = asKnown ? known.parts : undefined;
  return {
    value, change, kind, event, array: asKnown && !!known.array, settings, open, parts,
    choices: names.find((n) => p[n].type === 'Option[]') || '',
    disabled: 'disabled' in p || (asKnown && file.rest) ? 'disabled' : 'readOnly' in p ? 'readOnly' : '',
    aria: file.rest, missing: parts ? PARTS[parts].filter((n) => !file.exports.includes(n)) : []
  };
}
