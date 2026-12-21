// Conformance: every FEEL truth-table case in the fixtures runs through runTruthTable, and
// every teaching example parses; the known "buggy" variants are caught by validateFeel.
import { describe, expect, it } from 'vitest';
import neutral from './fixtures/neutral-examples.tests.json';
import teaching from './fixtures/teaching-examples.json';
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
