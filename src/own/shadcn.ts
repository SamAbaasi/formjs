/**
 * The shadcn/ui inputs that can be taken without a file: the command brings the component from shadcn, the
 * field file comes from here. What is written here about them is compared with the real files in tests/unit/own.test.ts.
 */
import { PARTS, planFor, type ReadFile } from './plan';
import { labelOf, makeFiles, registryItem, typeOf, type Choice } from './write';
import { iconFor } from './icons';

const TAKES: Record<string, { main: string; base: string; label?: string }> = {
  slider: { main: 'Slider', base: 'radix:Slider' },
  switch: { main: 'Switch', base: 'radix:Switch' },
  select: { main: 'Select', base: 'radix:Select' },
  'toggle-group': { main: 'ToggleGroup', base: 'radix:ToggleGroup' },
  calendar: { main: 'Calendar', base: 'react-day-picker:DayPicker' },
  checkbox: { main: 'Checkbox', base: 'radix:Checkbox' },
  'input-otp': { main: 'InputOTP', base: 'input-otp:OTPInput', label: 'One-time code' },
  textarea: { main: 'Textarea', base: 'native:textarea' }
};
export const SHADCN = Object.keys(TAKES);

export function shadcnFile(name: string): ReadFile {
  const { main, base } = TAKES[name];
  const file: ReadFile = { name: `${name}.tsx`, components: [main], main, isDefault: false, exports: [main], npm: [], near: [], alias: [], props: {}, rest: true, base, written: {} };
  file.exports.push(...(PARTS[planFor(file).parts!] || []));
  return file;
}
export const firstChoice = (file: ReadFile): Choice => ({ type: typeOf(file.main), label: Object.values(TAKES).find((t) => t.label && t.main === file.main)?.label || labelOf(file.main), icon: iconFor(file.main), settings: Object.keys(planFor(file).settings) });

/** /r/shadcn/<name>.json, so that one command is enough */
export function shadcnItem(name: string): string {
  const file = shadcnFile(name), choice = firstChoice(file);
  return registryItem(choice, makeFiles(file, planFor(file), choice, { shadcn: name }), [], name);
}
