// Binding and Latest Binding.
// Ported from extention/BindingEvaluator.date.test.ts, extention/LatestBindingEvaluator.test.ts
// and the binding cases of extention/FeelContextProvider.test.ts, with neutral names.
// Expected values are adapted: dates are now written in form-js formats ("2026-01-05T11:00"),
// and JavaScript in an expression is no longer run (FEEL only).
import { describe, expect, it } from 'vitest';
import { createRuntime } from './helpers';

const dt = (key: string, extra: Record<string, unknown> = {}) => ({ key, type: 'datetime', subtype: 'datetime', ...extra });

describe('BindingEvaluator', () => {
  it('writes datetime FEEL results as form-js datetime strings', () => {
    const rt = createRuntime({ components: [
      dt('resolved_time'), dt('recovery_time'),
      dt('last_recovery_time', { feelExpression: '=if action = "Resolved" then resolved_time else if action = "Recovery" then recovery_time else null' }),
      { key: 'action', type: 'radio' }
    ] }, { action: 'Resolved', resolved_time: '2026-01-01 12:30:00', recovery_time: null, last_recovery_time: null });
    expect(rt.data().last_recovery_time).toBe('2026-01-01T12:30');
  });

  it('writes a successful FEEL null (else null clears the field)', () => {
    const rt = createRuntime({ components: [
      dt('last_recovery_time', { feelExpression: '=if action = "Resolved" then resolved_time else null' }),
      { key: 'action', type: 'radio' }, dt('resolved_time')
    ] }, { action: 'Update', resolved_time: null, last_recovery_time: '2026-01-01T12:30' });
    expect(rt.data().last_recovery_time).toBeNull();
  });

  it('does not run JavaScript in an expression, and writes nothing for it', () => {
    const iife = '=(() => { const d1 = new Date(start_time); return "ran"; })()';
    const rt = createRuntime({ components: [dt('start_time'), { key: 'interruption', type: 'textfield', feelExpression: iife }] },
      { start_time: '2026-01-01 10:00:00', interruption: '' });
    expect(rt.data().interruption).toBe('');
    expect(rt.bindingEvaluator.evaluateFeel(iife)).toBeUndefined();
  });

  it('computes a duration in FEEL instead (the replacement for that JavaScript)', () => {
    const rt = createRuntime({ components: [
      dt('start_time'), dt('end_time'),
      { key: 'interruption', type: 'textfield', feelExpression: '=if start_time = null or end_time = null then "" else string(end_time - start_time)' },
      { key: 'minutes', type: 'number', feelExpression: '=if start_time = null or end_time = null then null else floor((end_time - start_time) / duration("PT1M"))' }
    ] }, { start_time: '2026-01-01 10:00:00', end_time: '2026-01-02 11:30:00' });
    expect(rt.data().interruption).toBe('P1DT1H30M');
    expect(rt.data().minutes).toBe(1530);
  });

  it('writes nothing on a read-only form (a completed step keeps what it submitted)', () => {
    const schema = { components: [{ key: 'qty', type: 'number' }, { key: 'total', type: 'number', feelExpression: '=qty * 2' }] };
    expect(createRuntime(schema, { qty: 3, total: 4 }).data().total).toBe(6);
    expect(createRuntime(schema, { qty: 3, total: 4 }, { properties: { readOnly: true } }).data().total).toBe(4);
  });

  it('still evaluates parenthesised FEEL', () => {
    const rt = createRuntime({ components: [] });
    expect(rt.bindingEvaluator.evaluateFeel('=(action = "Update")', { action: 'Update' })).toBe(true);
  });

  it('skips fields owned by Latest Binding', () => {
    const rt = createRuntime({ components: [
      { key: 'last_value', type: 'textfield', feelExpression: '=null', latestBindingExpression: '=if action = "Resolved" then x else null' },
      { key: 'other', type: 'textfield', feelExpression: '="bound"' }
    ] }, { last_value: 'keep-me', other: '', action: 'Update' });
    expect(rt.data().last_value).toBe('keep-me');
    expect(rt.data().other).toBe('bound');
  });

  it('does not write when the evaluation fails', () => {
    const rt = createRuntime({ components: [{ key: 'a', type: 'textfield', feelExpression: '=b +' }] }, { a: 'kept' });
    expect(rt.data().a).toBe('kept');
  });
});

const LATEST = `if action = "Resolved" then resolved_time
else if action = "Recovery" then recovery_time
else null`;

describe('LatestBindingEvaluator', () => {
  const schema = { components: [
    dt('last_recovery_time', { latestBindingExpression: LATEST }),
    { key: 'action', type: 'select' }, dt('recovery_time'), dt('resolved_time')
  ] };

  it('reads empty fields from the record history and never clears on else null', () => {
    const rt = createRuntime(schema, { action: 'Recovery', recovery_time: '', resolved_time: '', last_recovery_time: '2026-01-01T08:00' }, {
      record: { history: [{ name: 'recovery_time', history: [{ value: '2026-01-05 11:00:00', time: '2026-01-05T11:00:00Z' }] }] }
    });
    expect(rt.data().last_recovery_time).toBe('2026-01-05T11:00');
    rt.setValue('action', 'Update');
    expect(rt.data().last_recovery_time).toBe('2026-01-05T11:00');
  });

  it('keeps a user edit until a live key changes', () => {
    const rt = createRuntime(schema, { action: 'Resolved', resolved_time: '2026-02-01T09:00', last_recovery_time: '' });
    expect(rt.data().last_recovery_time).toBe('2026-02-01T09:00');
    rt.setValue('last_recovery_time', '2026-03-03T03:03');
    rt.setValue('resolved_time', '2026-02-02T09:00');
    expect(rt.data().last_recovery_time).toBe('2026-03-03T03:03');
    rt.setValue('action', 'Recovery');
    rt.setValue('action', 'Resolved');
    expect(rt.data().last_recovery_time).toBe('2026-02-02T09:00');
  });

  it('fills an empty field with the newest history value of the keys it names', () => {
    const rt = createRuntime(schema, { action: 'Update', last_recovery_time: '' }, {
      record: { history: [
        { name: 'resolved_time', history: [{ value: '2026-04-01 10:00:00', time: '2026-04-01T10:00:00Z' }] },
        { name: 'recovery_time', history: [{ value: '2026-04-02 10:00:00', time: '2026-04-02T10:00:00Z' }] }
      ] }
    });
    expect(rt.data().last_recovery_time).toBe('2026-04-02T10:00');
  });
});

// A completed step is shown read-only: Latest Binding must keep the value it submitted,
// not recompute it from history written by later steps.
const STEP_EXPR = [
  'if action = "Resolved"',
  '   and isSet("resolved_time")',
  '   and resolved_time != latestOf("resolved_time")',
  '  then resolved_time',
  'else if action = "Recovery"',
  '   and isSet("recovery_time")',
  '   and recovery_time != latestOf("recovery_time")',
  '  then recovery_time',
  'else if latestOf("action", ["Resolved", "Recovery"]) = "Resolved"',
  '  then latestOf("resolved_time")',
  '  else latestOf("recovery_time")'
].join('\n');

const stepSchema = { components: [
  dt('last_recovery_time', { latestBindingExpression: STEP_EXPR }),
  { key: 'action', type: 'radio' }, dt('recovery_time'), dt('resolved_time')
] };

describe('LatestBindingEvaluator on a completed Resolved step', () => {
  const history = [
    { name: 'action', history: [
      { value: 'Recovery', time: '2026-08-19T11:12:45Z' }, { value: 'Resolved', time: '2026-08-19T11:13:07Z' },
      { value: 'Reject', time: '2026-08-19T11:13:13Z' }, { value: 'Resolved', time: '2026-08-19T11:13:30Z' },
      { value: 'Reject', time: '2026-08-19T11:13:35Z' }, { value: 'Recovery', time: '2026-08-19T11:13:48Z' }
    ] },
    { name: 'recovery_time', history: [
      { value: '2026-08-29 00:00:00', time: '2026-08-19T11:12:45Z' }, { value: '2026-08-29 00:00:00', time: '2026-08-19T11:13:30Z' },
      { value: '2026-08-15 00:00:00', time: '2026-08-19T11:13:48Z' }
    ] },
    { name: 'resolved_time', history: [
      { value: '2026-08-01 00:00:00', time: '2026-08-19T11:13:07Z' }, { value: '2026-08-02 00:00:00', time: '2026-08-19T11:13:30Z' },
      { value: '2026-08-02 00:00:00', time: '2026-08-19T11:13:48Z' }
    ] }
  ];
  const snapshot = { action: 'Resolved', resolved_time: '2026-08-02 00:00:00', recovery_time: '2026-08-29 00:00:00', last_recovery_time: '2026-08-02 00:00:00' };

  it('keeps the submitted value when the form is read-only', () => {
    const rt = createRuntime(stepSchema, snapshot, { properties: { readOnly: true }, record: { history } });
    expect(rt.data().last_recovery_time).toBe('2026-08-02 00:00:00');
  });

  it('without the read-only guard it would show the later value', () => {
    const rt = createRuntime(stepSchema, snapshot, { record: { history } });
    expect(rt.data().last_recovery_time).toBe('2026-08-15T00:00');
  });
});

describe('LatestBindingEvaluator on a completed Recovery step', () => {
  const history = [
    { name: 'action', history: [
      { value: 'Resolved', time: '2026-08-19T11:24:09Z' }, { value: 'Reject', time: '2026-08-19T11:24:14Z' },
      { value: 'Recovery', time: '2026-08-19T11:24:33Z' }, { value: 'Resolved', time: '2026-08-19T11:24:49Z' },
      { value: 'Reject', time: '2026-08-19T11:24:53Z' }
    ] },
    { name: 'recovery_time', history: [
      { value: '2026-08-19 00:00:00', time: '2026-08-19T11:24:33Z' }, { value: '2026-08-19 00:00:00', time: '2026-08-19T11:24:49Z' }
    ] },
    { name: 'resolved_time', history: [
      { value: '2026-08-01 00:00:00', time: '2026-08-19T11:24:09Z' }, { value: '2026-08-01 00:00:00', time: '2026-08-19T11:24:33Z' },
      { value: '2026-08-02 00:00:00', time: '2026-08-19T11:24:49Z' }
    ] }
  ];
  const snapshot = { action: 'Recovery', recovery_time: '2026-08-19 00:00:00', resolved_time: '2026-08-01 00:00:00', last_recovery_time: '2026-08-19 00:00:00' };

  it('keeps the value the step submitted', () => {
    const rt = createRuntime(stepSchema, snapshot, { properties: { readOnly: true }, record: { history } });
    expect(rt.data().last_recovery_time).toBe('2026-08-19 00:00:00');
  });

  it('without the guard it would show the later Resolved value', () => {
    const rt = createRuntime(stepSchema, snapshot, { record: { history } });
    expect(rt.data().last_recovery_time).toBe('2026-08-02T00:00');
  });
});

describe('toFormValue', () => {
  it('writes dates and durations into text fields as FEEL text', () => {
    const rt = createRuntime({ components: [
      { key: 'due', type: 'textfield', feelExpression: '=date("2026-01-01") + duration("P1D")' },
      { key: 'span', type: 'textfield', feelExpression: '=duration("PT90M")' }
    ] });
    expect(rt.data()).toMatchObject({ due: '2026-01-02', span: 'PT1H30M' });
  });
});
