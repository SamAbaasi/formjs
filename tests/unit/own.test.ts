// @vitest-environment jsdom
// "Use your own React component": what is read from real files, and the written field in the real viewer.
// @ts-ignore node types are not installed
import { readdirSync, readFileSync } from 'node:fs';
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { parse } from '@babel/parser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Form } from '@bpmn-io/form-js-viewer';
import { readComponent } from '../../src/own/read';
import { planFor } from '../../src/own/plan';
import { labelOf, makeFiles, registryItem, typeOf, packagesOf } from '../../src/own/write';
import { SHADCN, firstChoice, shadcnFile, shadcnItem } from '../../src/own/shadcn';
import { GROUPS, READY, readyChoice, readyComponent, readyFiles } from '../../src/own/ready';
import { readyItem } from '../../src/own/hosted';
import { ICONS, drawing, iconFor, ownIcon } from '../../src/own/icons';
import { reactField } from '../../src/own/kit/react-field.js';

const DIR = 'tests/unit/fixtures/own/';
const text = (name: string) => readFileSync(`${DIR}${name}.txt`, 'utf8');
const read = (name: string, want?: string) => readComponent(name, text(name), want);
const parses = (code: string) => parse(code, { sourceType: 'module', plugins: ['jsx', 'typescript'] });

describe('reads a component file', () => {
  it.each([
    ['slider.tsx', 'Slider', 'value', 'onValueChange', 'number'], ['switch.tsx', 'Switch', 'checked', 'onCheckedChange', 'boolean'],
    ['old-switch.tsx', 'Switch', 'checked', 'onCheckedChange', 'boolean'], ['checkbox.tsx', 'Checkbox', 'checked', 'onCheckedChange', 'boolean'],
    ['select.tsx', 'Select', 'value', 'onValueChange', 'text'], ['toggle-group.tsx', 'ToggleGroup', 'value', 'onValueChange', 'text'],
    ['radio-group.tsx', 'RadioGroup', 'value', 'onValueChange', 'text'], ['input-otp.tsx', 'InputOTP', 'value', 'onChange', 'text'],
    ['calendar.tsx', 'Calendar', 'selected', 'onSelect', 'date'], ['textarea.tsx', 'Textarea', 'value', 'onChange', 'text'],
    ['StarRating.tsx', 'StarRating', 'value', 'onChange', 'number'], ['base-switch.tsx', 'Switch', 'checked', 'onCheckedChange', 'boolean'],
    // these show something and take no answer
    ['card.tsx', 'Card', '', '', 'show'], ['alert.tsx', 'Alert', '', '', 'show'], ['badge.tsx', 'Badge', '', '', 'show'],
    ['button.tsx', 'Button', '', '', 'show'], ['progress.tsx', 'Progress', '', '', 'show']
  ])('%s', (name, main, value, change, kind) => {
    const file = read(name), plan = planFor(file);
    expect({ main: file.main, value: plan.value, change: plan.change, kind: plan.kind, open: plan.open, missing: plan.missing }).toEqual({ main, value, change, kind, open: [], missing: [] });
    for (const f of makeFiles(file, plan, { type: typeOf(file.main), label: labelOf(file.main), icon: iconFor(file.main), settings: Object.keys(plan.settings) }, { files: [{ name, text: text(name) }] })) parses(f.text);
  });

  it('every file of the folder is tested', () => { expect(readdirSync(DIR).filter((f: string) => f.endsWith('.txt'))).toHaveLength(18); });

  it('asks for what the file does not say, and takes the answer', () => {
    const file = read('ColorSwatches.jsx');
    expect(planFor(file)).toMatchObject({ value: 'selected', change: 'onPick', kind: '', open: ['kind'] });
    expect(planFor(file, { kind: 'text' })).toMatchObject({ kind: 'text', settings: { showName: { kind: 'boolean', default: false } } });
  });

  it('settings come from the types and the first values', () => {
    expect(planFor(read('StarRating.tsx')).settings).toEqual({ max: { kind: 'number', default: 5 }, size: { kind: 'text', default: 'sm', options: ['sm', 'lg'] } });
  });

  it('a component that only shows something: its title, its text and its looks are settings', () => {
    const made = (name: string, want?: string) => { const file = read(name, want), plan = planFor(file); return { plan, code: makeFiles(file, plan, { type: typeOf(file.main), label: labelOf(file.main), icon: 'box', settings: Object.keys(plan.settings) }, { files: [{ name, text: text(name) }] })[0] }; };
    const card = made('card.tsx');
    expect(card.plan).toMatchObject({ inside: { wrap: 'CardHeader', title: 'CardTitle', text: 'CardContent' }, open: [] });
    expect(card.code.path).toBe('src/formjs/card/card-field.tsx');
    expect(card.code.text).toContain("import { Card, CardHeader, CardTitle, CardContent } from './card';");
    expect(card.code.text).toContain('{title && <CardHeader><CardTitle>{title}</CardTitle></CardHeader>}');
    expect(card.code.text).not.toMatch(/value:|change:/);
    expect(made('alert.tsx').plan.settings).toMatchObject({ title: { kind: 'text' }, text: { kind: 'text' }, variant: { default: 'default', options: ['default', 'destructive'] } });
    expect(made('badge.tsx').code.text).toContain('render: ({ text, ...props }) => <Badge {...props}>{text}</Badge>');
    expect(made('button.tsx').plan).toMatchObject({ disabled: 'disabled', settings: { type: { default: 'submit' }, size: { default: 'default' } } });
    expect(made('progress.tsx').plan.settings).toEqual({ value: { kind: 'number', default: 40 } });
    expect(made('card.tsx', 'CardTitle').code.text).toContain('<CardTitle {...props}>{text}</CardTitle>');
  });

  it('a placeholder that nothing from outside can change is not a setting', () => {
    const plan = (inside: string) => planFor(readComponent('X.tsx', `export function X({ value, onChange, ...rest }: ComponentProps<'input'>) { return <input ${inside} value={value} onChange={onChange} /> }`)).settings;
    expect(plan('{...rest}')).toEqual({ placeholder: { kind: 'text', default: '' } });
    expect(plan('{...rest} placeholder="DE89"')).toEqual({});
    expect(plan('placeholder="Search" {...rest}')).toEqual({ placeholder: { kind: 'text', default: 'Search' } });
    expect(plan('{...rest} type="range"')).toEqual({});
  });

  it('its own text, title and type stay its own', () => {
    const plan = (code: string) => planFor(readComponent('x.tsx', code));
    const notice = plan('export function Notice({ text, tone = "info" }: { text: string; tone?: "info" | "bad" }) { return null }');
    expect(notice.settings).toEqual({ text: { kind: 'text', default: 'Write your text here.' }, tone: { kind: 'text', default: 'info', options: ['info', 'bad'] } });
    expect(notice.inside).toBeUndefined();
    const banner = readComponent('Banner.jsx', 'export function Banner({ title, type = "info", children }) { return null }'), made = planFor(banner);
    expect(made.settings).toEqual({ text: { kind: 'text', default: 'Write your text here.' }, title: { kind: 'text', default: 'A title' }, type: { kind: 'text', default: 'info' } });
    expect(makeFiles(banner, made, { type: 'banner', label: 'Banner', icon: 'box', settings: Object.keys(made.settings) }, { files: [] })[0].text).toContain('({ text, ...props }) => <Banner {...props}>{text}</Banner>');
  });

  it('a component that may report a change is asked about, not taken as one that shows something', () => {
    const plan = (code: string) => planFor(readComponent('x.tsx', code));
    expect(plan('export function X({ rating, setRating }) { return null }').open).toContain('value');
    expect(plan('export function X({ rating, update }: { rating: number; update: (n: number) => void }) { return null }').open).toContain('change');
    expect(plan('export function X({ rating, onRate }) { return null }').open).toContain('value');
    // plain JavaScript: only the body says that it is a function
    expect(plan('export const X = ({ rating, update, max = 5 }) => <button onClick={() => update(rating + 1)}>{max}</button>').open).toContain('change');
    expect(plan('export function X(props) { return <button onClick={props.handle}>{props.count}</button> }').open).toContain('change');
    expect(plan('export function X({ level, emit }) { const fire = emit; return <button onClick={() => fire(level + 1)}>+</button> }').open).toContain('change');
    expect(plan('export const X = ({ label, onClick }) => <button onClick={onClick}>{label}</button>')).toMatchObject({ kind: 'show', settings: { label: { kind: 'text' } } });
    expect(plan('export function Logo() { return null }')).toMatchObject({ kind: 'show', settings: {} });
    expect(planFor(read('card.tsx'), { kind: 'text' }).open).toEqual(['value', 'change', 'kind']);
    expect(planFor(readComponent('x.tsx', 'export function X({ rating, setRating }) { return null }'), { kind: 'show' })).toMatchObject({ kind: 'show', open: [] });
  });

  it('names packages, files next to it and places in the project', () => {
    const file = read('calendar.tsx');
    expect(file.npm).toEqual(expect.arrayContaining(['react', 'lucide-react', 'react-day-picker']));
    expect(file.alias).toEqual(expect.arrayContaining(['@/lib/utils', '@/components/ui/button']));
    expect(read('StarRating.tsx').near).toEqual(['./star-rating.css']);
    expect(packagesOf(file.npm)).toEqual(['preact@^10.29.5', 'lucide-react', 'react-day-picker']);
  });

  it('a file without a component, and a file that is not JavaScript', () => {
    expect(readComponent('a.ts', 'export const sum = (a: number) => a;').main).toBe('');
    expect(() => readComponent('a.tsx', 'export function (')).toThrow();
  });

  it('takes the component that was asked for when a file has several', () => {
    const two = 'export function One({ value, onChange }) { return null }\nexport function Two({ checked, onChange }) { return null }';
    expect(readComponent('x.jsx', two).main).toBe('One');
    expect(readComponent('x.jsx', two, 'Two').main).toBe('Two');
  });
});

describe('the components from shadcn/ui', () => {
  it.each(SHADCN)('%s: what is written here fits the real file', (name) => {
    const real = read(`${name}.tsx`), here = shadcnFile(name);
    expect({ main: here.main, base: here.base }).toEqual({ main: real.main, base: real.base });
    expect(planFor(here)).toMatchObject({ ...planFor(real), settings: planFor(here).settings });
    const item = JSON.parse(shadcnItem(name));
    expect(item).toMatchObject({ type: 'registry:item', dependencies: ['preact@^10.29.5'], registryDependencies: [name] });
    for (const f of item.files) { expect(f.target).toMatch(/^~\/src\/formjs\//); parses(f.content); }
    expect(item.files[0].content).toContain(`from '@/components/ui/${name}'`);
  });
});

describe('writes the folder', () => {
  const EXAMPLE_FILES = [{ name: 'StarRating.tsx', text: text('StarRating.tsx') }, { name: 'star-rating.css', text: '.on { color: gold }' }];
  const file = read('StarRating.tsx'), plan = planFor(file), choice = firstChoice(file);
  const files = makeFiles(file, plan, choice, { files: EXAMPLE_FILES });

  it('the component stays as it came', () => {
    expect(files.map((f) => f.path)).toEqual(['star-rating/star-rating-field.ts', 'star-rating/StarRating.tsx', 'star-rating/star-rating.css', 'react-field.ts', 'react-panel.ts'].map((p) => `src/formjs/${p}`));
    expect(files[1].text).toBe(EXAMPLE_FILES[0].text);
    expect(JSON.parse(registryItem(choice, files, file.npm)).files.map((f: any) => f.content)).toEqual(files.map((f) => f.text));
  });
  it('a JavaScript component gets JavaScript files', () => {
    const js = read('ColorSwatches.jsx');
    const made = makeFiles(js, planFor(js, { kind: 'text' }), firstChoice(js), { files: [{ name: js.name, text: text(js.name) }] });
    expect(made.map((f) => f.path.split('.').pop())).toEqual(['js', 'jsx', 'js', 'js']);
    expect(made[0].text).toContain("import ColorSwatches from './ColorSwatches';");
    expect(made.some((f) => f.text.includes('@ts-nocheck'))).toBe(false);
  });
  it('a name that Form.js has already gets another one, and quotes are safe', () => {
    expect([typeOf('Select'), typeOf('StarRating'), typeOf('InputOTP')]).toEqual(['my-select', 'star-rating', 'input-otp']);
    const [field] = makeFiles(file, plan, { ...choice, label: "Editor's \\ choice" }, { files: EXAMPLE_FILES });
    parses(field.text);
    expect(field.text).toContain("label: 'Editor\\'s \\\\ choice'");
  });
});

describe('icons', () => {
  it('a drawing for every name, and the one that fits', () => {
    for (const s of Object.values(ICONS)) expect(new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg">${s}</svg>`, 'image/svg+xml').querySelector('parsererror')).toBeNull();
    expect(['DatePicker', 'StarRating', 'PhoneInput', 'ToggleGroup', 'Toggle', 'Something'].map(iconFor)).toEqual(['calendar', 'star', 'phone', 'buttons', 'switch', 'box']);
    expect(drawing('no such icon')).toBe(ICONS.box);
  });
  it('an own .svg file keeps its shapes and nothing else', () => {
    const made = ownIcon('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" onload="alert(1)"><script>alert(1)</script><style>*{}</style><a href="x"><path d="M0 0"/></a><g><circle cx="1" cy="2" r="3" onclick="alert(1)" fill="url(#a)"/></g><image href="x.png"/></svg>');
    expect(made).toBe('<svg x="14" y="14" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><g><circle cx="1" cy="2" r="3"/></g></svg>');
    expect(ownIcon('<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"><path d="M1 1h4"/></svg>')).toContain('viewBox="0 0 16 16" fill="currentColor" stroke="none"');
    for (const bad of ['', 'hello', '<html/>', '<svg xmlns="http://www.w3.org/2000/svg"/>', '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 0 0"><path d="M0 0"/></svg>']) expect(ownIcon(bad)).toBeNull();
  });
});

describe('the ready components', () => {
  HTMLCanvasElement.prototype.getContext = (() => null) as any; // jsdom cannot draw
  it('each has a name of its own, an icon, a group and a sentence', () => {
    expect(new Set(READY.map((r) => r.name)).size).toBe(READY.length);
    for (const r of READY) { expect(ICONS[r.icon], r.name).toBeTruthy(); expect(GROUPS).toContain(r.group); expect(r.say).toMatch(/\.$/); expect(typeOf(r.name)).toBe(r.name); }
  });
  it.each(READY.map((r) => [r.name, r] as const))('%s: needs no question and no package, and runs in a form', async (name, r) => {
    const files = await readyFiles(name), file = readComponent(files[0].name, files[0].text), plan = planFor(file), choice = readyChoice(r, Object.keys(plan.settings));
    expect(files.map((f) => f.name.split('.').pop())).toEqual(['tsx', 'css']);
    expect({ open: plan.open, disabled: plan.disabled, aria: plan.aria, npm: packagesOf(file.npm), near: file.near, choices: plan.choices }).toEqual({ open: [], disabled: 'disabled', aria: true, npm: ['preact@^10.29.5'], near: [`./${name}.css`], choices: r.options ? 'options' : '' });
    // every property is the value, the change, a setting, the options or the lock: nothing is forgotten
    expect(Object.keys(file.props).filter((p) => !['value', 'onChange', 'options', 'disabled', ...Object.keys(plan.settings)].includes(p))).toEqual([]);
    for (const s of Object.values(plan.settings)) expect(s.default).not.toBeUndefined();
    const item = JSON.parse(await readyItem(r));
    expect(item).toMatchObject({ name, dependencies: ['preact@^10.29.5'] });
    for (const f of item.files) if (!f.target.endsWith('.css')) parses(f.content);

    const field = reactField({ type: name, label: r.label, component: await readyComponent(name), value: plan.value, change: plan.change, kind: plan.kind, disabled: plan.disabled, aria: true, choices: plan.choices, options: r.options, settings: plan.settings, icon: '' });
    const box = document.createElement('div'); document.body.append(box);
    const form: any = new Form({ container: box, additionalModules: [field] }), create = form.get('formFields').get(name).config.create;
    await form.importSchema({ type: 'default', components: [create({ type: name, id: 'F', key: 'v', label: r.label }), create({ type: name, id: 'G', key: 'empty', label: r.label })] }, { v: r.demo });
    await new Promise((done) => setTimeout(done, 20));
    // a value from outside stays as it is, and an empty field sends nothing strange
    expect(form.submit().data.v).toEqual(r.demo);
    expect([null, '', false, []]).toContainEqual(form.submit().data.empty);
    expect(box.querySelectorAll('.fjs-form-field > div:not([class])')[0].children.length).toBe(1);
    form.setProperty('readOnly', true);
    await vi.waitFor(() => expect([...box.querySelectorAll<HTMLInputElement>('.fjs-form-field input, .fjs-form-field select, .fjs-form-field textarea')].filter((e) => !e.disabled && !e.getAttribute('aria-label')?.startsWith('Pull between'))).toEqual([]), { timeout: 4000 }); // looking stays possible
    form.destroy(); box.remove();
  });
});

describe('the field in the real viewer', () => {
  let form: any, box: HTMLElement;
  const tick = () => new Promise((r) => setTimeout(r, 30));
  afterEach(async () => { form?.destroy(); await tick(); box?.remove(); });
  const Stars = ({ value, onChange, max, disabled }: any) => createElement('div', null, Array.from({ length: max }, (_, i) => createElement('button', { key: i, disabled, className: i < (value ?? 0) ? 'on' : '', onClick: () => onChange(i + 1) }, '★')));
  const field = reactField({ type: 'stars', label: 'Stars', component: Stars, value: 'value', change: 'onChange', kind: 'number', disabled: 'disabled', settings: { max: { kind: 'number', default: 5 } }, icon: ICONS.star });
  const mount = async (more: any = {}, data = {}) => {
    box = document.createElement('div'); document.body.append(box);
    form = new Form({ container: box, additionalModules: [field] });
    await form.importSchema({ type: 'default', components: [{ type: 'stars', id: 'S', key: 'stars', label: 'Rating', validate: { required: true }, ...more }] }, data);
    await tick();
  };
  const stars = () => [...box.querySelectorAll('button')] as HTMLButtonElement[], on = () => box.querySelectorAll('button.on').length;

  it('shows the value, writes it, and is empty again after a reset', async () => {
    await mount({ props: { max: 7 } }, { stars: 2 });
    expect([stars().length, on()]).toEqual([7, 2]);
    stars()[4].click(); await tick();
    expect([form.submit().data, on()]).toEqual([{ stars: 5 }, 5]);
    form.reset(); await tick();
    expect(on()).toBe(2);
  });
  it('a reset also takes what is typed and not yet a value', async () => {
    const r = READY.find((x) => x.name === 'iban-input')!, files = readyFiles('iban-input'), iban = planFor(readComponent((await files)[0].name, (await files)[0].text));
    const f = reactField({ type: 'iban', label: r.label, component: await readyComponent('iban-input'), value: iban.value, change: iban.change, kind: iban.kind, disabled: iban.disabled, aria: iban.aria, icon: ICONS.box });
    box = document.createElement('div'); document.body.append(box);
    form = new Form({ container: box, additionalModules: [f] });
    await form.importSchema({ type: 'default', components: [{ type: 'iban', id: 'I', key: 'iban', label: 'IBAN' }] }, {});
    await tick();
    const input = () => box.querySelector('input') as HTMLInputElement;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input(), 'DE89 37');
    input().dispatchEvent(new Event('input', { bubbles: true })); await tick();
    expect([input().value, form._getState().data.iban || '']).toEqual(['DE89 37', '']);
    form.reset(); await tick();
    expect(input().value).toBe('');
  });
  it('a file that is still on its way does not count when the field is gone', async () => {
    const Upload: any = await readyComponent('file-upload'), got = vi.fn();
    box = document.createElement('div'); document.body.append(box);
    const root = createRoot(box);
    const choose = async () => {
      const input = box.querySelector('input[type=file]') as HTMLInputElement;
      Object.defineProperty(input, 'files', { value: [new File(['x'], 'a.txt', { type: 'text/plain' })], configurable: true });
      input.dispatchEvent(new Event('change', { bubbles: true }));
    };
    root.render(createElement(Upload, { value: [], onChange: got })); await tick();
    await choose(); await tick(); await tick();
    expect(got.mock.calls.map(([v]) => v.map((x: any) => x.name))).toEqual([['a.txt']]);
    await choose(); root.unmount(); await tick(); await tick();
    expect(got).toHaveBeenCalledTimes(1);
  });
  it('a component that only shows something: nothing in the data, no label, and its settings reach it', async () => {
    const Card = ({ tone, text, disabled }: any) => createElement('button', { className: tone, disabled }, text);
    const shown = reactField({ type: 'my-card', label: 'Card', component: Card, kind: 'show', disabled: 'disabled', settings: { text: { kind: 'text', default: 'Hello' }, tone: { kind: 'text', default: 'calm' } }, icon: ICONS.box });
    box = document.createElement('div'); document.body.append(box);
    form = new Form({ container: box, additionalModules: [shown] });
    const { config } = form.get('formFields').get('my-card');
    expect([config.keyed, config.group]).toEqual([false, 'presentation']);
    await form.importSchema({ type: 'default', components: [{ ...config.create({}), type: 'my-card', id: 'C', props: { tone: 'loud' } }] }, {});
    let sent = 0; form.on('submit', () => sent++);
    await tick();
    const button = box.querySelector('.fjs-form-field-my-card button') as HTMLButtonElement;
    expect([button.className, button.textContent, box.querySelector('label')]).toEqual(['loud', 'Hello', null]);
    button.click();
    expect([sent, form._getState().data]).toEqual([1, {}]);
    form.setProperty('readOnly', true); await tick();
    expect(button.disabled).toBe(true);
  });
  it('required, a wrong value from outside, and a locked field', async () => {
    await mount({}, { stars: 'many' });
    expect(on()).toBe(0);
    expect(Object.keys(form.submit().errors)).toEqual(['S']);
    await tick();
    expect(box.querySelector('.fjs-has-errors')).toBeTruthy();
    form.setProperty('readOnly', true); await tick();
    stars()[1].click(); await tick();
    expect(form._getState().data.stars ?? null).toBe(null);
  });
});
