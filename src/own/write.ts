/**
 * Writes the folder for a component: the component as it came, one short field file with its settings,
 * and the two shared files. The same files go into a zip or into one file for the shadcn command.
 */
import fieldKit from './kit/react-field.js?raw';
import panelKit from './kit/react-panel.js?raw';
import { PARTS, type Plan, type ReadFile, type Setting } from './plan';
import { drawing } from './icons';

export interface Choice { type: string; label: string; icon: string; settings: string[];
  /** first values that the visitor changed */
  first?: Record<string, string | number | boolean>;
  options?: string[] }
export interface Made { path: string; text: string; own?: boolean }
/** where the component comes from: files that go into the folder, or a place in the project */
export type Source = { files: { name: string; text: string }[] } | { shadcn: string };

/** Types that Form.js has already: a field with the same name would replace them. */
export const BUILT_IN = ['button', 'checkbox', 'checklist', 'datetime', 'default', 'documentPreview', 'dynamiclist', 'expression', 'filepicker', 'group', 'html', 'iframe', 'image', 'number', 'radio', 'select', 'separator', 'spacer', 'table', 'taglist', 'text', 'textarea', 'textfield'];
const dashed = (s: string) => s.replace(/([a-z0-9])([A-Z])/g, '$1-$2').replace(/([A-Z])([A-Z][a-z])/g, '$1-$2').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
export const typeOf = (name: string) => { const t = dashed(name); return !t ? 'my-field' : BUILT_IN.includes(t) || /^\d/.test(t) ? `my-${t}` : t; };
export const labelOf = (name: string) => { const w = dashed(name).replace(/-/g, ' '); return w.charAt(0).toUpperCase() + w.slice(1); };
export const SITE = 'https://samabaasi.github.io/formjs';
export const pascal = (s: string) => s.replace(/(^|-)(\w)/g, (_, __, c) => c.toUpperCase());
/** a string in the code, with single quotes */
const q = (s: string) => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n')}'`;
const lit = (v: unknown) => (typeof v === 'string' ? q(v) : String(v));
const key = (n: string) => (/^[A-Za-z_$][\w$]*$/.test(n) ? n : q(n));
const setting = (s: Setting) => `{ ${[`kind: ${q(s.kind)}`, s.default !== undefined && `default: ${lit(s.default)}`, s.options && `options: [${s.options.map(q).join(', ')}]`].filter(Boolean).join(', ')} }`;

/** the settings that were chosen, with their first values */
export const settingsOf = (plan: Plan, choice: Choice): Record<string, Setting> => Object.fromEntries(Object.entries(plan.settings).filter(([n]) => choice.settings.includes(n)).map(([n, s]) => [n, choice.first && n in choice.first ? { ...s, default: choice.first[n] } : s]));

/** Controls made of several parts: how they are put together. */
const RENDER: Record<string, (c: string) => string> = {
  select: (c) => `({ placeholder, ...props }, { values = [] }) => (
    <${c} {...props}>
      <SelectTrigger id={props.id} aria-labelledby={props['aria-labelledby']}><SelectValue placeholder={placeholder} /></SelectTrigger>
      <SelectContent>{values.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
    </${c}>
  )`,
  'toggle-group': (c) => `(props, { values = [] }) => (
    <${c} type="single" {...props}>
      {values.map((o) => <ToggleGroupItem key={o.value} value={o.value}>{o.label}</ToggleGroupItem>)}
    </${c}>
  )`,
  'radio-group': (c) => `(props, { values = [] }) => (
    <${c} {...props}>
      {values.map((o) => <label key={o.value} style={{ display: 'flex', gap: 8 }}><RadioGroupItem value={o.value} />{o.label}</label>)}
    </${c}>
  )`,
  'input-otp': (c) => `(props) => (
    <${c} {...props}>
      <InputOTPGroup>{Array.from({ length: props.maxLength }, (_, i) => <InputOTPSlot key={i} index={i} />)}</InputOTPGroup>
    </${c}>
  )`,
  calendar: (c) => `(props) => <${c} mode="single" defaultMonth={props.selected} {...props} />`
};
export const hasOptions = (plan: Plan) => !!plan.choices || (!!plan.parts && ['select', 'toggle-group', 'radio-group'].includes(plan.parts));

/** a component that only shows something, with its title and its text in their places */
function showIt(c: string, inside: NonNullable<Plan['inside']>): string {
  const { wrap, title, text } = inside, head = title && `<${title}>{title}</${title}>`;
  if (!title && !text) return `({ text, ...props }) => <${c} {...props}>{text}</${c}>`;
  return `({ ${title ? 'title, ' : ''}text, ...props }) => (
    <${c} {...props}>
${[head && `      {title && ${wrap ? `<${wrap}>${head}</${wrap}>` : head}}`, `      ${text ? `{text && <${text}>{text}</${text}>}` : '{text}'}`].filter(Boolean).join('\n')}
    </${c}>
  )`;
}

function fieldFile(file: ReadFile, plan: Plan, choice: Choice, from: string): string {
  const c = file.main, show = plan.kind === 'show', inside = plan.inside, parts = plan.parts ? PARTS[plan.parts] : [inside?.wrap, inside?.title, inside?.text].filter((n): n is string => !!n);
  const names = [...(file.isDefault ? [] : [c]), ...parts];
  const give = plan.array ? `(value, { min }) => [value ?? min]` : '', take = plan.array ? '(next) => (Array.isArray(next) ? next[0] : next)' : plan.event ? '(event) => event.target.value' : '';
  const settings = Object.entries(settingsOf(plan, choice)).map(([n, s]) => `    ${key(n)}: ${setting(s)}`);
  const lines = [
    `type: ${q(choice.type)}, // the name in the form's JSON`,
    `label: ${q(choice.label)}, // the name in the palette`,
    plan.parts || inside ? '' : `component: ${c},`,
    !show && `value: ${q(plan.value)}, // the property that holds the value`,
    !show && `change: ${q(plan.change)}, // the property that reports a change`,
    `kind: ${q(plan.kind)}, // ${show ? 'it shows something and writes nothing into the data' : 'text, number, boolean, date, list or other'}`,
    plan.disabled && `disabled: ${q(plan.disabled)},`,
    plan.aria && 'aria: true, // it takes an id and aria attributes',
    give && `give: ${plan.settings.min && choice.settings.includes('min') ? give : '(value) => [value ?? 0]'},`,
    take && `take: ${take},`,
    plan.choices && `choices: ${q(plan.choices)}, // the property that takes the options`,
    hasOptions(plan) && `options: [${(choice.options || ['One', 'Two', 'Three']).map(q).join(', ')}], // the first options, changed in the panel`,
    plan.parts && `render: ${RENDER[plan.parts](c)},`,
    inside && `render: ${showIt(c, inside)},`,
    settings.length ? `settings: { // shown in the Properties Panel\n${settings.join(',\n')}\n  },` : '',
    `icon: ${q(drawing(choice.icon))}`
  ].filter(Boolean);
  return `import { reactField } from '../react-field';
import ${[file.isDefault && c, names.length && `{ ${names.join(', ')} }`].filter(Boolean).join(', ')} from ${q(from)};

export const ${pascal(choice.type)}Field = reactField({
${lines.map((l) => `  ${l}`).join('\n')}
});
`;
}

export function makeFiles(file: ReadFile, plan: Plan, choice: Choice, source: Source): Made[] {
  const typed = 'shadcn' in source || /\.tsx?$/.test(file.name), dir = `src/formjs/${choice.type}`;
  const from = 'shadcn' in source ? `@/components/ui/${source.shadcn}` : `./${file.name.replace(/\.\w+$/, '')}`;
  // the plain code is the same in both; TypeScript and ESLint are told to take it as it is
  const kit = (text: string) => (typed ? `/* eslint-disable */\n// @ts-nocheck\n${text}` : text);
  // a field file with small functions in it is for the kit, not for the type checker
  const field = fieldFile(file, plan, choice, from), own = /=> /.test(field) ? kit(field) : field;
  return [
    { path: `${dir}/${choice.type}-field.${plan.parts || plan.inside ? (typed ? 'tsx' : 'jsx') : typed ? 'ts' : 'js'}`, text: own },
    ...('shadcn' in source ? [] : source.files.map((f) => ({ path: `${dir}/${f.name}`, text: f.text, own: true }))),
    { path: `src/formjs/react-field.${typed ? 'ts' : 'js'}`, text: kit(fieldKit) },
    { path: `src/formjs/react-panel.${typed ? 'ts' : 'js'}`, text: kit(panelKit) }
  ];
}

/** The Preact that Form.js 2.3.0 asks for: without the version the newest one comes, and it does not fit. */
const PREACT = 'preact@^10.29.5';
export const packagesOf = (npm: string[]) => [PREACT, ...npm.filter((n) => !['react', 'react-dom', 'preact'].includes(n))];

/** One file that `npx shadcn@latest add` understands. */
export function registryItem(choice: Pick<Choice, 'type' | 'label'>, files: Made[], npm: string[], shadcn?: string): string {
  return JSON.stringify({
    $schema: 'https://ui.shadcn.com/schema/registry-item.json', name: choice.type, type: 'registry:item', title: choice.label,
    dependencies: packagesOf(npm), ...(shadcn && { registryDependencies: [shadcn] }),
    files: files.map((f) => ({ path: f.path, type: 'registry:file', target: `~/${f.path}`, content: f.text }))
  }, null, 2) + '\n';
}

/** The lines that load the field into the form and the editor. */
export const useIt = (type: string) => `import { ReactFieldPanel } from './formjs/react-panel';
import { ${pascal(type)}Field } from './formjs/${type}/${type}-field';

new Form({ container, additionalModules: [${pascal(type)}Field] });
new FormEditor({ container, additionalModules: [${pascal(type)}Field, ReactFieldPanel] });
`;
