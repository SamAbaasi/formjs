import { describe, expect, it } from 'vitest';
import { findComponent, getPath, runCheck, sameValue, stepsDone, type Step } from '../../src/book/checks';
import { runPlayground, playgroundContext } from '../../src/feel/playground';

const schema = { components: [
  { id: 'f_a', key: 'a', type: 'textfield', label: 'A', validate: { required: true } },
  { id: 'g', type: 'group', components: [{ id: 'f_b', key: 'b', type: 'number', label: 'B' }] }
] };

const feel = (expression: string) => {
  const fields = [{ key: 'x', type: 'number' }];
  return { expression, run: runPlayground(expression, playgroundContext({ x: 5 }, fields, {}), fields) };
};

describe('lesson checks', () => {
  it('finds components inside groups and reads dot paths', () => {
    expect(findComponent(schema, 'b')?.id).toBe('f_b');
    expect(findComponent(schema, 'g')?.type).toBe('group');
    expect(getPath({ validate: { required: true } }, 'validate.required')).toBe(true);
    expect(getPath({ values: [{ label: 'x' }] }, 'values.0.label')).toBe('x');
    expect(getPath(undefined, 'a.b')).toBeUndefined();
  });

  it('schema: equals, present, absent', () => {
    expect(runCheck({ kind: 'schema', field: 'a', path: 'validate.required', equals: true }, { schema })).toBe(true);
    expect(runCheck({ kind: 'schema', field: 'b', path: 'validate.required', present: true }, { schema })).toBe(false);
    expect(runCheck({ kind: 'schema', field: 'b', path: 'validate.required', absent: true }, { schema })).toBe(true);
    expect(runCheck({ kind: 'schema', field: 'a', path: 'label', equals: 'A' }, { schema })).toBe(true);
  });

  it('selected and data', () => {
    expect(runCheck({ kind: 'selected', field: 'a' }, { selectedKey: 'a' })).toBe(true);
    expect(runCheck({ kind: 'selected', field: 'a' }, { selectedKey: null })).toBe(false);
    expect(runCheck({ kind: 'data', field: 'a', equals: 'x' }, { data: { a: 'x' } })).toBe(true);
    expect(runCheck({ kind: 'data', field: 'addr.city', equals: 'Oslo' }, { data: { addr: { city: 'Oslo' } } })).toBe(true);
    expect(sameValue({ b: 1, a: [2] }, { a: [2], b: 1 })).toBe(true);
  });

  it('submitErrors maps a field key to the error id, and waits for a submit', () => {
    const lastSubmit = { errors: { f_a: ['Field is required.'] } };
    expect(runCheck({ kind: 'submitErrors', includes: 'a' }, { schema, lastSubmit })).toBe(true);
    expect(runCheck({ kind: 'submitErrors', excludes: 'b' }, { schema, lastSubmit })).toBe(true);
    expect(runCheck({ kind: 'submitErrors', excludes: 'a' }, { schema, lastSubmit })).toBe(false);
    expect(runCheck({ kind: 'submitErrors', excludes: 'a' }, { schema, lastSubmit: null })).toBe(false);
  });

  it('state asks the lab', () => {
    const state = (f: string, p: string) => f === 'a' && p === 'required';
    expect(runCheck({ kind: 'state', field: 'a', property: 'required', equals: true }, { state })).toBe(true);
    expect(runCheck({ kind: 'state', field: 'b', property: 'required', equals: true }, { state })).toBe(false);
    expect(runCheck({ kind: 'state', field: 'a', property: 'required', equals: true }, {})).toBe(false);
  });

  it('feel checks: result, expression (spaces ignored), clean', () => {
    expect(runCheck({ kind: 'feelResult', equals: true }, { feel: feel('=x > 3') })).toBe(true);
    expect(runCheck({ kind: 'feelResult', equals: true }, { feel: feel('=x >') })).toBe(false);
    expect(runCheck({ kind: 'feelExpression', includes: 'x>3' }, { feel: feel('=x > 3') })).toBe(true);
    expect(runCheck({ kind: 'feelClean' }, { feel: feel('=x > 3') })).toBe(true);
    expect(runCheck({ kind: 'feelClean' }, { feel: feel('=x not in (1, 2)') })).toBe(false);
    expect(runCheck({ kind: 'feelClean' }, { feel: feel('=') })).toBe(false);
  });

  it('steps pass in order; reading steps before a passed step count as read; kept steps stay', () => {
    const steps: Step[] = [
      { title: 'read' },
      { title: 'one', check: { kind: 'selected', field: 'a' } },
      { title: 'two', check: { kind: 'data', field: 'a', equals: 'x' } },
      { title: 'read again' }
    ];
    expect([...stepsDone(steps, { data: { a: 'x' } }, new Set())]).toEqual([]);
    expect([...stepsDone(steps, { selectedKey: 'a', data: { a: 'x' } }, new Set())].sort()).toEqual([0, 1, 2]);
    expect([...stepsDone(steps, {}, new Set([1, 3]))].sort()).toEqual([0, 1, 3]);
  });
});
