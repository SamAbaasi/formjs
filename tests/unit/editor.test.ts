// @vitest-environment jsdom
// The Form Logics group in the real form-js editor and its properties panel.
import { afterEach, describe, expect, it } from 'vitest';
import { FormEditor } from '@bpmn-io/form-js-editor';
import { FormLogicsEditorModule } from '../../src/formjs/editor/FormLogicsPropertiesProvider';
import { FX_PROPERTIES, fxPatch } from '../../src/formjs/editor/fxProperties';

const schema = {
  type: 'default', id: 'form', components: [
    { type: 'radio', id: 'f_priority', key: 'priority', label: 'Priority', values: [{ label: 'Low', value: 'low' }, { label: 'Critical', value: 'critical' }] },
    { type: 'textarea', id: 'f_resolution', key: 'resolution', label: 'Resolution', requiredExpression: '=priority = "critical"' },
    { type: 'textfield', id: 'f_note', key: 'note', label: 'Note', disabled: true }
  ]
};

// jsdom has no layout observers; the panel only uses them for sticky headers.
class NoopObserver { observe() {} unobserve() {} disconnect() {} }
(globalThis as any).IntersectionObserver ??= NoopObserver;
(globalThis as any).ResizeObserver ??= NoopObserver;

let editor: any;
let root: HTMLElement;
afterEach(() => { editor?.destroy(); root?.remove(); });

async function mount(modules: any[] = [FormLogicsEditorModule]) {
  root = document.createElement('div');
  const canvas = document.createElement('div');
  const panel = document.createElement('div');
  root.append(canvas, panel);
  document.body.append(root);
  editor = new FormEditor({ container: canvas, propertiesPanel: { parent: panel }, additionalModules: modules });
  await editor.importSchema(schema);
  return { panel };
}

const field = (key: string) => editor.get('formFieldRegistry').getAll().find((f: any) => f.key === key);
const tick = () => new Promise((r) => setTimeout(r, 30));
/** Wait until the panel has drawn an element (the panel renders after selection, timing varies). */
async function waitFor<T extends Element>(find: () => T | null, ms = 2000): Promise<T> {
  const end = Date.now() + ms;
  for (;;) {
    const el = find();
    if (el) return el;
    if (Date.now() > end) throw new Error('timed out waiting for the panel');
    await new Promise((r) => setTimeout(r, 15));
  }
}

describe('Form Logics properties group', () => {
  it('adds the group after General and removes the entries it replaces', async () => {
    const { panel } = await mount();
    editor.get('selection').set(field('resolution'));
    await tick();
    const groups = [...panel.querySelectorAll('.bio-properties-panel-group-header-title')].map((e) => e.textContent);
    expect(groups.slice(0, 2)).toEqual(['General', 'Form Logics']);
    expect(groups).not.toContain('Condition');
    const ids = [...panel.querySelectorAll('[data-entry-id]')].map((e) => e.getAttribute('data-entry-id'));
    expect(ids).toContain('requiredExpression-f_resolution');
    expect(ids).toContain('hideIfExpression-f_resolution');
    expect(ids).not.toContain('required');
    expect(ids).not.toContain('disabled');
    expect(panel.querySelector('[data-testid=fl-entry-required]')).not.toBeNull();
  });

  it('Standard mode keeps the upstream entries', async () => {
    const { panel } = await mount([]);
    editor.get('selection').set(field('resolution'));
    await tick();
    const groups = [...panel.querySelectorAll('.bio-properties-panel-group-header-title')].map((e) => e.textContent);
    expect(groups).not.toContain('Form Logics');
  });
});

describe('fx switch in the editor', () => {
  it('is ONE undoable command (fix 1)', async () => {
    await mount();
    const note = field('note');
    const stack = editor.get('commandStack');
    const spec = FX_PROPERTIES.find((p) => p.id === 'disabled')!;
    editor.get('modeling').editFormField(note, fxPatch(note, spec, '=priority = "low"'));
    expect(note.disabled).toBeUndefined();
    expect(note.disabledExpression).toBe('=priority = "low"');
    stack.undo();
    expect(note.disabled).toBe(true);
    expect(note.disabledExpression).toBeUndefined();
    expect(stack.canUndo()).toBe(false);
  });

  it('clicking fx on and off in the panel leaves a static false, not true (fix 2)', async () => {
    const { panel } = await mount();
    const note = field('note');
    const spec = FX_PROPERTIES.find((p) => p.id === 'readonly')!;
    editor.get('modeling').editFormField(note, fxPatch(note, spec, '=false'));
    editor.get('selection').set(note);
    await tick();
    const entry = await waitFor(() => panel.querySelector('[data-entry-id="readonlyExpression-f_note"]'));
    expect(entry).not.toBeNull();
    const icon = entry.querySelector('.bio-properties-panel-feel-icon') as HTMLElement;
    icon.click();
    await tick();
    expect(note.readonlyExpression).toBeUndefined();
    expect(note.readonly).toBeUndefined();
  });

  it('clicking fx on a static switch makes an expression in one command', async () => {
    const { panel } = await mount();
    const note = field('note');
    editor.get('selection').set(note);
    await tick();
    const entry = await waitFor(() => panel.querySelector('[data-entry-id="disabledExpression-f_note"]'));
    const stack = editor.get('commandStack');
    const before = stack._stackIdx;
    (entry.querySelector('.bio-properties-panel-feel-icon') as HTMLElement).click();
    await tick();
    expect(note.disabledExpression).toBe('=true');
    expect(note.disabled).toBeUndefined();
    expect(stack._stackIdx).toBe(before + 1);
  });
});
