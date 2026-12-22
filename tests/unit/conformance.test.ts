// Conformance: every FEEL truth-table case in the fixtures runs through runTruthTable, and
// every teaching example parses; the known "buggy" variants are caught by validateFeel.
import { describe, expect, it } from 'vitest';
import neutral from './fixtures/neutral-examples.tests.json';
import teaching from './fixtures/teaching-examples.json';
import { evaluate as formJsEvaluate, unaryTest as formJsUnaryTest } from '@bpmn-io/feelin';
import { evaluateFeel, hides } from '../../src/formjs/feel/engine';
import { runTruthTable, validateFeel, type FieldInfo } from '../../src/formjs/tools';

type NeutralCase = { id: string; expr: string; cases: [Record<string, unknown>, unknown][] };

describe('neutral examples: truth tables', () => {
  const examples = neutral as unknown as NeutralCase[];
  it('has examples', () => expect(examples.length).toBeGreaterThan(20));
  for (const ex of examples) {
    it(`${ex.id}: ${ex.expr.slice(0, 60)}`, () => {
      const rows = runTruthTable(`=${ex.expr}`, ex.cases);
      const failed = rows.filter((r) => !r.pass).map((r) => ({ data: r.data, expected: r.expected, got: r.result, error: r.error }));
      expect(failed).toEqual([]);
    });
  }
});

// Form.js evaluates its own properties (conditional.hide, expression, …) with @bpmn-io/feelin,
// the Form Logics evaluators use feelin. The docs name the cases where the two differ.
describe('the engine inside form-js-viewer', () => {
  const inFormJs = (expr: string, data: Record<string, unknown>) => (formJsEvaluate(expr, data as any) as any).value;
  it('gives the same results, except for the two date cases the docs name', () => {
    const plain = (v: unknown) => JSON.parse(JSON.stringify(v ?? null));
    const different = (neutral as unknown as NeutralCase[]).filter((ex) => ex.cases.some(([data]) => {
      const own = evaluateFeel(`=${ex.expr}`, data as any);
      return own.ok && JSON.stringify(plain(own.value)) !== JSON.stringify(plain(inFormJs(ex.expr, data)));
    }));
    expect(different.map((ex) => ex.id)).toEqual(['E14-minutes', 'E15-original']);
  });
  it('a Hide rule gives the same answer as in Form.js, also when the result is null', () => {
    const rules = ['n > 5', 'n != null and n > 5', 'not(n > 5)', 'not(n != null and n > 5)', 't = "a"', 't != "a"', 't in ("a", "b")', 't = "a" and n > 5', 'missing > 5', 'list contains(l, "a")'];
    for (const rule of rules) for (const data of [{}, { n: null, t: null, l: null }, { n: 1, t: 'a', l: ['a'] }, { n: 9, t: 'c', l: [] }]) {
      expect([rule, data, hides(`=${rule}`, data)]).toEqual([rule, data, (formJsUnaryTest(rule, data as any) as any).value === true]);
    }
    expect(hides('=n > 5', { n: null })).toBe(true);
    expect(hides('=n >', { n: null })).toBe(false);
  });
  it('the minutes formula and the day comparison of the issue page work on both', () => {
    const minutes = '{ d: date and time(b) - date and time(a), m: if d / duration("PT1M") != null then floor(d / duration("PT1M")) else d.days * 1440 + d.hours * 60 + d.minutes }.m';
    const day = 'date(date and time(b)) > date(date and time(a))';
    for (const [a, b, m, later] of [['2026-01-01T08:00:00Z', '2026-01-02T09:30:00Z', 1530, true], ['2026-01-01T08:00:00Z', '2026-01-01T10:30:00Z', 150, false], ['2026-01-01T08:00', '2026-03-01T09:30', 85050, true]] as const) {
      expect(evaluateFeel(`=${minutes}`, { a, b })).toEqual({ ok: true, value: m });
      expect(inFormJs(minutes, { a, b })).toBe(m);
      expect(evaluateFeel(`=${day}`, { a, b })).toEqual({ ok: true, value: later });
      expect(inFormJs(day, { a, b })).toBe(later);
    }
  });
});

/** Every FEEL string inside a teaching example's `expression` (string, list or object). */
function expressions(value: unknown): string[] {
  if (typeof value === 'string') return value.trim().startsWith('=') ? [value] : [];
  if (Array.isArray(value)) return value.flatMap(expressions);
  if (value && typeof value === 'object') return Object.values(value).flatMap(expressions);
  return [];
}

describe('teaching examples', () => {
  const examples = teaching as any[];
  for (const ex of examples) {
    it(`${ex.id} parses without syntax errors`, () => {
      const list = expressions(ex.expression);
      expect(list.length).toBeGreaterThan(0);
      for (const expr of list) expect(validateFeel(expr).errors).toEqual([]);
    });
  }

  // The fields each buggy variant reads, as the sample forms define them.
  const traps: { id: string; fields: FieldInfo[]; code: string }[] = [
    { id: 'E09', fields: [{ key: 'decline_reasons', type: 'checklist', options: ['other', 'busy'] }], code: 'list-equality' },
    { id: 'E10', fields: [{ key: 'current_processors', type: 'taglist' }], code: 'string-fn-on-list' },
    { id: 'E15', fields: [{ key: 'resolved_at', type: 'datetime', subtype: 'datetime' }, { key: 'incident_started_at', type: 'datetime', subtype: 'datetime' }], code: 'date-drops-time' },
    { id: 'E16', fields: [{ key: 'areas', type: 'taglist' }], code: 'list-in' },
    { id: 'E19', fields: [{ key: 'request_type', type: 'select', options: ['Modify Access', 'New Account', 'Other'] }], code: 'not-in' },
    { id: 'E20', fields: [{ key: 'needs_monitoring_check', type: 'select', options: ['No', 'Yes'] }], code: 'option-case' }
  ];
  for (const trap of traps) {
    it(`${trap.id}: the buggy variant gets a "${trap.code}" warning`, () => {
      const ex = examples.find((e) => e.id === trap.id);
      const buggy = [ex.buggy].flat();
      expect(buggy.length).toBeGreaterThan(0);
      for (const expr of buggy) {
        const codes = validateFeel(expr, trap.fields).warnings.map((w) => w.code);
        expect(codes).toContain(trap.code);
      }
    });
  }
});
