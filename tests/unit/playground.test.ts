// The FEEL playground logic, rule builder and AI prompt (src/feel/playground.ts).
import { describe, expect, it } from 'vitest';
import {
  FEEL_EXAMPLES, autoCases, buildPrompt, buildRule, conditionToFeel, effectSentence, feelType, playgroundContext, runPlayground, steps, useForProperty
} from '../../src/feel/playground';
import { evaluateFeel } from '../../src/formjs/feel/engine';
import { validateFeel } from '../../src/formjs/tools';

const fields = [
  { key: 'priority', type: 'radio', options: ['low', 'high', 'critical'] },
  { key: 'tags', type: 'taglist', options: ['a', 'b'] },
  { key: 'minutes', type: 'number' },
  { key: 'started', type: 'datetime', subtype: 'datetime' },
  { key: 'record_number', type: 'textfield', host: true }
];

describe('every runnable example', () => {
  for (const ex of FEEL_EXAMPLES.filter((e) => e.runnable !== false && e.expression)) {
    it(`${ex.id}: its cases pass in the playground context`, () => {
      for (const c of ex.cases.filter((c) => c.expected !== undefined && c.expected !== 'error-or-null')) {
        const ctx = playgroundContext(c.data, ex.fields);
        const r = runPlayground(ex.expression!, ctx, ex.fields);
        expect(r.error).toBeUndefined();
        const got = JSON.parse(JSON.stringify(r.value ?? null));
        if (typeof c.expected === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(c.expected)) expect(new Date(got).getTime()).toBe(new Date(c.expected).getTime());
        else expect(got).toEqual(c.expected);
      }
    });
  }
});

describe('context and types', () => {
  it('types values by field and marks where they come from', () => {
    const ctx = playgroundContext({ priority: 'low', minutes: 3, started: '2026-01-01T08:00', record_number: '00123' }, fields as any);
    expect(feelType(ctx.priority)).toBe('string');
    expect(feelType(ctx.started)).toBe('date and time');
    expect(ctx.record_number).toBe('00123'); // ids stay text
    expect(typeof ctx.now).toBe('function');
  });
});

describe('run, steps and effect', () => {
  it('breaks an or-chain into its parts', () => {
    const s = steps('=priority != "critical" or minutes < 2', { priority: 'critical', minutes: 5 });
    expect(s.map((x) => x.value)).toEqual(['false', 'false', 'false']);
  });
  it('says what the result does', () => {
    expect(effectSentence('hide', { ok: true, value: false })).toMatch(/shown/);
    expect(effectSentence('required', { ok: true, value: 'true' })).toMatch(/the field is required \(.*true.* counts as true\)/);
    expect(effectSentence('binding', { ok: true, value: 'x' })).toMatch(/value "x"/);
  });
  it('reports errors and lint warnings', () => {
    const r = runPlayground('=priority not in ("low")', { priority: 'low' }, fields as any);
    expect(r.check.errors.length + r.check.warnings.length).toBeGreaterThan(0);
  });
});

describe('rule builder', () => {
  it('writes trap-free FEEL that the linter accepts', () => {
    const rule = buildRule([
      { key: 'priority', op: 'is none of', value: ['low', 'high'] },
      { key: 'tags', op: 'contains', value: 'a' },
      { key: 'minutes', op: '>', value: '5' },
      { key: 'started', op: 'is filled' }
    ], 'and', fields as any);
    expect(rule).toBe('=not(priority in ("low", "high")) and (tags != null and list contains(tags, "a")) and minutes > 5 and started != null');
    expect(validateFeel(rule, fields as any).errors).toEqual([]);
    expect(validateFeel(rule, fields as any).warnings).toEqual([]);
  });
  it('a joined "is one of" gets brackets, also with one value', () => {
    const rule = buildRule([{ key: 'priority', op: 'is one of', value: ['low'] }, { key: 'minutes', op: '>', value: '5' }], 'or', fields as any);
    expect(rule).toBe('=(priority in ("low")) or minutes > 5');
    expect(evaluateFeel(rule, { priority: 'low', minutes: 1 })).toEqual({ ok: true, value: true });
    expect(validateFeel(rule, fields as any).warnings).toEqual([]);
  });
  it('a Hide rule guards an empty number, because null hides', () => {
    const more = [{ key: 'minutes', op: '>', value: '5' }] as any;
    expect(buildRule(more, 'and', fields as any, 'match', 'hide')).toBe('=minutes != null and minutes > 5');
    expect(buildRule(more, 'and', fields as any, 'show', 'hide')).toBe('=not(minutes != null and minutes > 5)');
    expect(buildRule(more, 'and', fields as any, 'match', 'required')).toBe('=minutes > 5');
    const effect = (rule: string, minutes: unknown) => effectSentence('hide', runPlayground(rule, playgroundContext({ minutes }, fields as any), fields as any));
    expect(effect('=minutes > 5', null)).toMatch(/is hidden \(a null result hides too/);
    expect(effect('=minutes != null and minutes > 5', null)).toMatch(/the field is shown/);
    expect(effect('=not(minutes != null and minutes > 5)', null)).toMatch(/the field is hidden/);
  });
  it('"show when" wraps the rule for Hide', () => {
    const rule = buildRule([{ key: 'priority', op: 'is', value: 'critical' }], 'and', fields as any, 'show');
    expect(rule).toBe('=not(priority = "critical")');
    expect(evaluateFeel(rule, { priority: 'critical' })).toEqual({ ok: true, value: false });
    expect(evaluateFeel(rule, { priority: null })).toEqual({ ok: true, value: true });
  });
  it('empty means null or "" (text) and null or [] (lists)', () => {
    expect(conditionToFeel({ key: 'priority', op: 'is empty' }, fields[0] as any)).toBe('(priority = null or priority = "")');
    const empty = conditionToFeel({ key: 'tags', op: 'is empty' }, fields[1] as any);
    expect(evaluateFeel(empty, { tags: [] })).toEqual({ ok: true, value: true });
    expect(evaluateFeel(empty, { tags: null })).toEqual({ ok: true, value: true });
  });
});

describe('truth table cases and prompt', () => {
  it('generates combinations of the fields the rule reads', () => {
    const cases = autoCases('=priority = "critical" and minutes > 1', fields as any);
    expect(cases.length).toBeGreaterThan(4);
    expect(Object.keys(cases[0].data).sort()).toEqual(['minutes', 'priority']);
  });
  it('the prompt lists keys, types, options and the trap rules', () => {
    const p = buildPrompt({ fields: fields as any, use: 'hide', target: 'resolution', sentence: 'show it only when critical' });
    expect(p).toContain('- priority (radio) options: "low", "high", "critical"');
    expect(p).toContain('Hide is negative logic');
    expect(p).toContain('not(x in (...))');
    expect(useForProperty('requiredExpression (custom)')).toBe('required');
  });
});
