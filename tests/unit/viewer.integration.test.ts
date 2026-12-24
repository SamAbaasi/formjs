// @vitest-environment jsdom
// The real form-js viewer with the Form Logics modules, on the starter sample.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Form } from '@bpmn-io/form-js-viewer';
import starter from '../../src/samples/starter-service-request.form.json';
import { viewerModules } from '../../src/formjs';
import { collectLogicRows } from '../../src/formjs/explain';

let form: any;
let container: HTMLElement;
afterEach(() => { form?.destroy(); container?.remove(); });

async function mount(data: Record<string, unknown> = {}, extended = true, schema: any = starter) {
  container = document.createElement('div');
  document.body.append(container);
  form = new Form({ container, additionalModules: extended ? viewerModules : [] });
  await form.importSchema(schema, data);
  await tick();
  return form;
}

const tick = () => new Promise((r) => setTimeout(r, 20));
const input = (key: string) => container.querySelector(`[id$="-f_${key}"], [name="${key}"]`) as HTMLInputElement;
const label = (text: string) => [...container.querySelectorAll('label')].find((l) => l.textContent?.startsWith(text))!;
const asterisk = (text: string) => label(text).textContent!.includes('*');
const setPriority = async (optionLabel: string) => {
  const radio = [...container.querySelectorAll('input[type=radio]')].find((r) => r.closest('label, .fjs-inline-label, div')?.textContent?.trim() === optionLabel
    || container.querySelector(`label[for="${r.id}"]`)?.textContent?.trim() === optionLabel) as HTMLInputElement;
  radio.click();
  await tick();
};

describe('Extended mode (starter sample)', () => {
  it('Resolution is required while priority is critical, not when low', async () => {
    await mount();
    expect(form._getState().data.priority).toBe('critical');
    expect(asterisk('Resolution details')).toBe(true);
    expect(Object.keys(form.validate())).toContain('f_resolution');
    await setPriority('Low');
    expect(asterisk('Resolution details')).toBe(false);
    expect(Object.keys(form.validate())).not.toContain('f_resolution');
  });

  it('Approver note is read-only when status is closed', async () => {
    await mount({ status: 'closed' });
    const note = container.querySelector('input[type=text]') as HTMLInputElement;
    expect(label('Approver note')).toBeTruthy();
    expect(note.readOnly).toBe(true);
    await form.importSchema(starter, { status: 'open' });
    await tick();
    expect((container.querySelector('input[type=text]') as HTMLInputElement).readOnly).toBe(false);
  });

  it('a read-only form makes every field read-only and none disabled', async () => {
    await mount({ status: 'open' });
    form.setProperty('readOnly', true);
    await tick();
    const rows = collectLogicRows((name) => form.get(name, false), { properties: ['readonly', 'disabled'] });
    expect(rows.filter((r) => r.property === 'readonly').every((r) => r.effectiveText === 'read-only (form)')).toBe(true);
    expect(rows.some((r) => r.property === 'disabled' && r.effective)).toBe(false);
  });

  it('a Hide rule can read host keys, and the field is replaced by a hidden marker', async () => {
    const schema = structuredClone(starter) as any;
    schema.components[5].conditional = { hide: '=record_status = "closed"' };
    await mount({}, true, schema);
    form.get('recordHistory').load({ record: { record_status: 'closed' } });
    await tick();
    expect(container.querySelector('[data-rule-hidden="minutes_spent"]')).not.toBeNull();
    form.get('recordHistory').load({ record: { record_status: 'open' } });
    await tick();
    expect(container.querySelector('[data-rule-hidden="minutes_spent"]')).toBeNull();
  });

  it('explains why a field is locked', async () => {
    await mount({ status: 'closed' });
    const row = collectLogicRows((name) => form.get(name, false)).find((r) => r.id === 'approver_note' && r.property === 'readonly')!;
    expect(row).toMatchObject({ static: false, expression: '=status = "closed"', result: true, effective: true, effectiveText: 'read-only' });
    expect(row.why).toContain('gives true');
  });
});

describe('Standard mode ignores Form Logics keys', () => {
  it('Resolution is not required and Approver note stays editable', async () => {
    await mount({ status: 'closed' }, false);
    expect(asterisk('Resolution details')).toBe(false);
    expect((container.querySelector('input[type=text]') as HTMLInputElement).readOnly).toBe(false);
    expect(Object.keys(form.validate())).not.toContain('f_resolution');
  });
});

describe('a hide rule that reads its row (dynamic list)', () => {
  const schema = { type: 'default', components: [{
    type: 'dynamiclist', id: 'f_rows', path: 'rows', isRepeating: true, allowAddRemove: true, label: 'Rows',
    components: [
      { type: 'select', id: 'f_action', key: 'action', label: 'Action', values: [{ label: 'Check', value: 'check' }, { label: 'Replace', value: 'replace' }] },
      { type: 'textfield', id: 'f_serial', key: 'serial', label: 'Serial', conditional: { hide: '=this.action != "replace"' }, validate: { required: true } }
    ]
  }] };
  const serials = () => [...container.querySelectorAll('label')].filter((l) => l.textContent?.startsWith('Serial')).length;

  it('shows the field in the rows that match, like form-js does', async () => {
    await mount({ rows: [{ action: 'check' }, { action: 'replace' }] }, true, schema);
    expect(serials()).toBe(1);
    await mount({ rows: [{ action: 'check' }, { action: 'replace' }] }, false, schema);
    expect(serials()).toBe(1);
  });

  it('keeps it required in the row where it shows', async () => {
    await mount({ rows: [{ action: 'check' }, { action: 'replace' }] }, true, schema);
    expect(Object.keys(form.validate()).some((k) => k.includes('f_serial'))).toBe(true);
  });
});

describe('a computed value that is not one of the options', () => {
  const list = (extra: Record<string, unknown>) => ({ type: 'default', id: 'loop', components: [
    { type: 'textfield', id: 'f_note', key: 'note', label: 'Note' },
    { type: 'select', id: 'f_kind', key: 'kind', label: 'Kind', ...extra },
    { type: 'textfield', id: 'f_copy', key: 'copy', label: 'Copy', feelExpression: '=kind' }
  ] });
  const values = [{ label: 'One', value: 'one' }, { label: 'Two', value: 'two' }];
  const write = async (key: string, value: string) => {
    const el = input(key); el.value = value; el.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 450)); // form-js waits 300 ms after typing
  };

  for (const type of ['select', 'radio', 'checklist', 'taglist']) {
    it(`${type}: is tried, then left alone; the form goes on`, async () => {
      const many = type === 'checklist' || type === 'taglist';
      await mount({}, true, list({ type, values, feelExpression: many ? '=if note = "2" then ["two"] else ["one", "none"]' : '=if note = "2" then "two" else "none"' }));
      await write('note', 'x');
      const runs = form.get('formLogics').runs;
      await new Promise((r) => setTimeout(r, 250));
      expect(form.get('formLogics').runs - runs).toBeLessThan(2);
      expect(form._getState().data.kind).toEqual(many ? ['one'] : null);
      await write('note', '2');
      expect(form._getState().data.kind).toEqual(many ? ['two'] : 'two');
    });
  }

  it('also with Latest Binding, and with options from the data', async () => {
    await mount({ kinds: ['one', 'two'] }, true, list({ valuesKey: 'kinds', latestBindingExpression: '=if note = "2" then "two" else "none"' }));
    await write('note', 'x');
    const runs = form.get('formLogics').runs;
    await new Promise((r) => setTimeout(r, 250));
    expect(form.get('formLogics').runs - runs).toBeLessThan(2);
    await write('note', '2');
    expect(form._getState().data).toMatchObject({ kind: 'two', copy: 'two' });
  });

  it('a value that is an option comes back, however often it is taken out by hand', async () => {
    await mount({}, true, list({ values, feelExpression: '="two"' }));
    const now = vi.spyOn(Date, 'now');
    for (let i = 1; i < 6; i++) {
      now.mockReturnValue(1e12 + i * 2000); // the reader is slower than the field
      form._setState({ data: { ...form._getState().data, kind: null } });
      await new Promise((r) => setTimeout(r, 60));
      expect(form._getState().data.kind).toBe('two');
    }
    now.mockRestore();
  });

  it('the missing option is added: the value is written again', async () => {
    const schema = list({ values: values.slice(0, 1), feelExpression: '="two"' });
    await mount({}, true, schema);
    await new Promise((r) => setTimeout(r, 200));
    expect(form._getState().data.kind).toBe(null);
    await form.importSchema(list({ values, feelExpression: '="two"' }), {});
    await new Promise((r) => setTimeout(r, 200));
    expect(form._getState().data).toMatchObject({ kind: 'two', copy: 'two' });
  });
});
