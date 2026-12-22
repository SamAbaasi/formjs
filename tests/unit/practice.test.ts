import { describe, expect, it } from 'vitest';
import { CHALLENGES, asExample, explainCase, grade } from '../../src/feel/practice';
import { validateFeel } from '../../src/formjs/tools';

describe('FEEL practice tasks', () => {
  for (const c of CHALLENGES) {
    it(`${c.id} ${c.title}: the solution passes and is clean; shortcuts do not pass`, () => {
      expect(grade(c, c.solution).done).toBe(true);
      const check = validateFeel('=' + c.solution, c.fields);
      expect([...check.errors, ...check.warnings]).toEqual([]);
      for (const cheat of ['', 'true', 'false', 'null', ...(c.start ? [c.start] : [])]) expect(grade(c, cheat).done, cheat || 'empty').toBe(false);
      expect(asExample(c).cases.every((x) => x.expected !== undefined)).toBe(true);
    });
  }
  it('accepts another expression that behaves the same', () => {
    const byId = (id: string) => CHALLENGES.find((c) => c.id === id)!;
    expect(grade(byId('P02'), 'not(needs_access = "Yes")').done).toBe(true);
    expect(grade(byId('P05'), 'change_type != "Relocation" and change_type != "Upgrade"').done).toBe(true);
    expect(grade(byId('P12'), 'end_date < start_date').done).toBe(true);
  });
  it('explains a failing case in words', () => {
    const c = CHALLENGES.find((x) => x.id === 'P02')!;
    const g = grade(c, 'needs_access = "No"');
    expect(g.passed).toBe(2);
    expect(explainCase(c, g.cases.find((x) => !x.pass)!)).toBe('When needs_access is null, the field must be hidden; with yours it is shown.');
  });
});
