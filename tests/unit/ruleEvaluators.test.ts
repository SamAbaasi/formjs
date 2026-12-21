// The six boolean rule evaluators and the scheduler that runs them.
// Sources: extention/FeelRuntimeEvaluator/{Disabled,Readonly,Required,Hide,Persistent,ShowLatestValue}Evaluator.js
import { describe, expect, it, vi } from 'vitest';
import { toBoolean } from '../../src/formjs/feel/engine';
import { createRuntime } from './helpers';

const field = (key: string, extra: Record<string, unknown> = {}) => ({ id: `f_${key}`, key, type: 'textfield', label: key, ...extra });

describe('toBoolean (one truthiness rule for every evaluator)', () => {
  it('accepts true, "true" in any case and non-zero numbers', () => {
    expect([true, 'true', 'TRUE', ' True ', 1, -2].map(toBoolean)).toEqual([true, true, true, true, true, true]);
    expect([false, 'false', 'yes', '', 0, NaN, null, undefined, [], {}].map(toBoolean).every((v) => v === false)).toBe(true);
  });
});

describe('DisabledEvaluator', () => {
  it('follows the expression, and reports static and rule separately', () => {
    const rt = createRuntime({ components: [field('status'), field('note', { disabledExpression: '=status = "closed"' }), field('other', { disabled: true })] }, { status: 'open' });
    expect(rt.disabledEvaluator.isFieldDisabled('note')).toBe(false);
    expect(rt.disabledEvaluator.isFieldDisabled('other')).toBe(true);
    rt.setValue('status', 'closed');
    expect(rt.disabledEvaluator.isFieldDisabled('note')).toBe(true);
    expect(rt.disabledEvaluator.getState('note')).toMatchObject({ static: false, expression: '=status = "closed"', result: true, value: true });
  });

  it('counts a failing expression as off and keeps the error', () => {
    const rt = createRuntime({ components: [field('note', { disabledExpression: '=status +' })] });
    const state = rt.disabledEvaluator.getState('note');
    expect(state.value).toBe(false);
    expect(state.error).toBeTruthy();
  });

  it('names keyless components by id', () => {
    const rt = createRuntime({ components: [{ id: 'g1', type: 'group', disabledExpression: '=true', components: [] }] });
    expect(rt.disabledEvaluator.isFieldDisabled('g1')).toBe(true);
  });
});

describe('ReadonlyEvaluator', () => {
  it('reads readonlyExpression and the legacy "=..." string in readonly', () => {
    const rt = createRuntime({ components: [field('a', { readonlyExpression: '=x > 1' }), field('b', { readonly: '=x > 1' }), field('x', { type: 'number' })] }, { x: 2 });
    expect(rt.readonlyEvaluator.isFieldReadonly('a')).toBe(true);
    expect(rt.readonlyEvaluator.isFieldReadonly('b')).toBe(true);
  });

  it('accepts an expression saved without "="', () => {
    const rt = createRuntime({ components: [field('a', { readonlyExpression: 'true' })] });
    expect(rt.readonlyEvaluator.isFieldReadonly('a')).toBe(true);
  });
});

describe('RequiredEvaluator', () => {
  const schema = { components: [
    { id: 'f_priority', key: 'priority', type: 'radio', values: [{ label: 'Low', value: 'low' }, { label: 'Critical', value: 'critical' }] },
    field('resolution', { type: 'textarea', requiredExpression: '=priority = "critical"' })
  ] };

  it('writes the result into the runtime schema copy form-js validates', () => {
    const rt = createRuntime(schema, { priority: 'critical' });
    const runtimeField = rt.schema().components[1];
    expect(rt.requiredEvaluator.isFieldRequired('resolution')).toBe(true);
    expect(runtimeField.validate.required).toBe(true);
    rt.setValue('priority', 'low');
    expect(rt.requiredEvaluator.isFieldRequired('resolution')).toBe(false);
    expect(rt.schema().components[1].validate.required).toBeUndefined();
    // the schema passed in is never changed
    expect((schema.components[1] as any).validate).toBeUndefined();
  });

  it('keeps a custom required message when the rule switches it on', () => {
    const rt = createRuntime({ components: [field('a', { validate: { required: 'Please fill this' }, requiredExpression: '=on' }), field('on', { type: 'checkbox' })] }, { on: false });
    expect(rt.schema().components[0].validate.required).toBeUndefined();
    rt.setValue('on', true);
    expect(rt.schema().components[0].validate.required).toBe('Please fill this');
  });

  it('uses the static flag when there is no rule', () => {
    const rt = createRuntime({ components: [field('a', { validate: { required: true } })] });
    expect(rt.requiredEvaluator.getState('a')).toMatchObject({ static: true, expression: null, value: true });
  });

  it('a field hidden by a rule is not required', () => {
    const rt = createRuntime({ components: [field('a', { requiredExpression: '=true', conditional: { hide: '=true' } })] });
    expect(rt.hideEvaluator.isFieldHidden('a')).toBe(true);
    expect(rt.requiredEvaluator.getState('a')).toMatchObject({ value: false, note: 'hidden by a rule' });
  });

  it('validates again when a field stops being required and shows an error', () => {
    const updateFieldValidation = vi.fn();
    const rt = createRuntime(schema, { priority: 'critical' }, { viewerCommands: { updateFieldValidation } });
    rt.form._setState({ errors: { f_resolution: ['Field is required.'] } });
    rt.setValue('priority', 'low');
    expect(updateFieldValidation).toHaveBeenCalledTimes(1);
    expect(updateFieldValidation.mock.calls[0][0].key).toBe('resolution');
  });
});

describe('HideEvaluator', () => {
  it('evaluates conditional.hide with the full context, host keys included', () => {
    const rt = createRuntime({ components: [field('a', { conditional: { hide: '=record_status = "closed"' } }), field('b')] }, {}, { record: { record: { record_status: 'closed' } } });
    expect(rt.hideEvaluator.isFieldHidden('a')).toBe(true);
    expect(rt.hideEvaluator.getState('b')).toBeUndefined();
  });
});

describe('PersistentEvaluator and ShowLatestValueEvaluator', () => {
  it('report static or rule values', () => {
    const rt = createRuntime({ components: [
      field('a', { persistent: true }), field('b', { persistentExpression: '=x = 1' }),
      field('c', { showLatestValue: true }), field('d', { showLatestValueExpression: '=x = 2' }), field('x', { type: 'number' })
    ] }, { x: 1 });
    expect(rt.persistentEvaluator.getPersistentStates()).toMatchObject({ a: true, b: true });
    expect(rt.showLatestValueEvaluator.getShowLatestValueStates()).toMatchObject({ c: true, d: false });
  });

  it('show latest value only looks at keyed fields', () => {
    const rt = createRuntime({ components: [{ id: 'g', type: 'group', showLatestValue: true, components: [] }] });
    expect(rt.showLatestValueEvaluator.getState('g')).toBeUndefined();
  });
});

describe('FormLogicsRuntime', () => {
  it('fires a state event only when a state changed', () => {
    const rt = createRuntime({ components: [field('s'), field('a', { disabledExpression: '=s = "x"' })] }, { s: '' });
    const before = rt.eventBus.fired.filter((e: string) => e === 'disabled.states.changed').length;
    rt.setValue('s', 'y');
    expect(rt.eventBus.fired.filter((e: string) => e === 'disabled.states.changed').length).toBe(before);
    rt.setValue('s', 'x');
    expect(rt.eventBus.fired.filter((e: string) => e === 'disabled.states.changed').length).toBe(before + 1);
  });

  it('runs value writers before rules, so rules see bound values', () => {
    const rt = createRuntime({ components: [
      field('total', { type: 'number', feelExpression: '=a + b' }), field('a', { type: 'number' }), field('b', { type: 'number' }),
      field('approval', { requiredExpression: '=total > 100' })
    ] }, { a: 60, b: 50 });
    expect(rt.data().total).toBe(110);
    expect(rt.requiredEvaluator.isFieldRequired('approval')).toBe(true);
  });

  it('fires formLogics.evaluated once per change', () => {
    const rt = createRuntime({ components: [field('a')] });
    const count = () => rt.eventBus.fired.filter((e: string) => e === 'formLogics.evaluated').length;
    const before = count();
    rt.setValue('a', 'x');
    expect(count()).toBe(before + 1);
  });

  it('stops a binding loop after a few rounds', () => {
    const rt = createRuntime({ components: [field('n', { type: 'number', feelExpression: '=n + 1' })] }, { n: 0 });
    expect(typeof rt.data().n).toBe('number');
    expect(rt.data().n).toBeLessThan(20);
  });
});
