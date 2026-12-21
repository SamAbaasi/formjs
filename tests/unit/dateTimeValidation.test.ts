// @vitest-environment jsdom
// Date and time validation rules in the real form-js viewer (port of extention/Validation/*).
import { afterEach, describe, expect, it } from 'vitest';
import { Form } from '@bpmn-io/form-js-viewer';
import { viewerModules } from '../../src/formjs';

const schema = {
  type: 'default',
  id: 'dt_rules',
  components: [
    { id: 'f_kind', key: 'kind', type: 'textfield', label: 'Kind' },
    { id: 'f_started', key: 'started_at', type: 'datetime', subtype: 'datetime', dateLabel: 'Started date', timeLabel: 'Started time', timeSerializingFormat: 'no_timezone' },
    {
      id: 'f_resolved', key: 'resolved_at', type: 'datetime', subtype: 'datetime', dateLabel: 'Resolved date', timeLabel: 'Resolved time', timeSerializingFormat: 'no_timezone',
      validation_rules: [
        { expression: '=value > date and time(started_at)', message: 'Resolved must be after the start' },
        { expression: '=value <= now()', message: 'Resolved cannot be in the future' }
      ]
    },
    {
      id: 'f_due', key: 'due', type: 'datetime', subtype: 'date', dateLabel: 'Due',
      validation_rules: [{ expression: '=kind = "backlog" or value >= today()', message: 'Due date is in the past' }]
    },
    { id: 'f_bad', key: 'bad', type: 'datetime', subtype: 'date', dateLabel: 'Bad', validation_rules: [{ expression: '=value >', message: 'Broken rule' }] }
  ]
};

let form: any;
let container: HTMLElement;
afterEach(() => { form?.destroy(); container?.remove(); });

const tick = () => new Promise((r) => setTimeout(r, 20));

async function mount(data: Record<string, unknown> = {}, extended = true) {
  container = document.createElement('div');
  document.body.append(container);
  form = new Form({ container, additionalModules: extended ? viewerModules : [] });
  await form.importSchema(schema, data);
  await tick();
}

/** What a field component does on input: form._update with its instance (form-js internal). */
async function change(id: string, value: unknown) {
  const instance = form.get('formFieldInstanceRegistry').getAllKeyed().find((i: any) => i.id === id);
  form._update({ fieldInstance: instance, value });
  await tick();
}

const errorsOf = (id: string) => form._getState().errors[id] || [];

describe('date and time validation rules', () => {
  it('shows the rule message live and on submit, and clears it when fixed', async () => {
    await mount({ started_at: '2026-01-01T08:00' });
    await change('f_resolved', '2026-01-01T07:00');
    expect(errorsOf('f_resolved')).toEqual(['Resolved must be after the start']);
    expect(form.submit().errors.f_resolved).toEqual(['Resolved must be after the start']);
    await change('f_resolved', '2026-01-01T09:00');
    expect(errorsOf('f_resolved')).toEqual([]);
    expect(form.submit().errors.f_resolved).toBeUndefined();
  });

  it('re-checks a rule when the OTHER field changes (cross-field)', async () => {
    await mount({ started_at: '2026-01-01T08:00', resolved_at: '2026-01-01T09:00' });
    expect(errorsOf('f_resolved')).toEqual([]);
    await change('f_started', '2026-01-01T10:00');
    expect(errorsOf('f_resolved')).toEqual(['Resolved must be after the start']);
    await change('f_started', '2026-01-01T06:00');
    expect(errorsOf('f_resolved')).toEqual([]);
  });

  it('first failing rule wins; an empty field is not checked; rules read other fields', async () => {
    await mount({ started_at: '2026-01-01T08:00' });
    await change('f_resolved', '2099-01-01T09:00');
    expect(errorsOf('f_resolved')).toEqual(['Resolved cannot be in the future']);
    await change('f_resolved', null);
    expect(errorsOf('f_resolved')).toEqual([]);
    await change('f_due', '2020-01-01');
    expect(errorsOf('f_due')).toEqual(['Due date is in the past']);
    await change('f_kind', 'backlog');
    expect(errorsOf('f_due')).toEqual([]);
  });

  it('a rule that cannot run shows its message', async () => {
    await mount();
    await change('f_bad', '2026-01-01');
    expect(errorsOf('f_bad')).toEqual(['Broken rule']);
  });

  it('keeps form-js errors next to rule errors', async () => {
    const required = structuredClone(schema);
    (required.components[2] as any).validate = { required: true };
    container = document.createElement('div');
    document.body.append(container);
    form = new Form({ container, additionalModules: viewerModules });
    await form.importSchema(required, { started_at: '2026-01-01T08:00' });
    await tick();
    expect(form.submit().errors.f_resolved).toEqual(['Field is required.']);
    await change('f_resolved', '2026-01-01T07:00');
    expect(form.submit().errors.f_resolved).toEqual(['Resolved must be after the start']);
  });

  it('Standard mode ignores validation_rules', async () => {
    await mount({ started_at: '2026-01-01T08:00' }, false);
    await change('f_resolved', '2026-01-01T07:00');
    expect(errorsOf('f_resolved')).toEqual([]);
  });
});
