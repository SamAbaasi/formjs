// Pure tools: getFormFields, validateFeel, runTruthTable, applyExpression.
import { describe, expect, it } from 'vitest';
import starter from '../../src/samples/starter-service-request.form.json';
import { applyExpression, getFormFields, runTruthTable, validateFeel, type FieldInfo } from '../../src/formjs/tools';
import { evaluateFeel } from '../../src/formjs/feel/engine';

const codes = (expr: string, fields: FieldInfo[] = []) => validateFeel(expr, fields).warnings.map((w) => w.code);

describe('getFormFields', () => {
  it('lists keyed fields, nested ones included, with option values', () => {
    const fields = getFormFields(starter);
    expect(fields.map((f) => f.key)).toEqual(['request_type', 'priority', 'status', 'resolution', 'approver_note', 'minutes_spent']);
    expect(fields.find((f) => f.key === 'priority')).toEqual({ key: 'priority', type: 'radio', label: 'Priority', options: ['low', 'high', 'critical'], optionLabels: ['Low', 'High', 'Critical'] });
  });

  it('records the datetime subtype', () => {
    expect(getFormFields({ components: [{ key: 'd', type: 'datetime' }] })[0].subtype).toBe('datetime');
    expect(getFormFields(null)).toEqual([]);
  });
});

describe('validateFeel', () => {
  const fields = getFormFields(starter);

  it('accepts a good rule with or without "="', () => {
    expect(validateFeel('=priority = "critical"', fields)).toEqual({ ok: true, errors: [], warnings: [] });
    expect(validateFeel('priority = "critical"', fields).ok).toBe(true);
  });

  it('reports syntax errors, empty input and a double "="', () => {
    expect(validateFeel('=priority = "critical', fields).errors[0].code).toBe('syntax');
    expect(validateFeel('=a +').ok).toBe(false);
    expect(validateFeel('').errors[0].code).toBe('empty');
    expect(validateFeel('==priority', fields).errors[0].code).toBe('double-equals');
  });

  it('warns about names that are neither fields nor context keys', () => {
    expect(codes('=priorty = "low"', fields)).toEqual(['unknown-name']);
    expect(codes('=record_status = "open" and record.region = "north" and today() > date("2020-01-01")', fields)).toEqual([]);
  });

  it('does not flag names bound by for/some/every or function parameters, or path properties', () => {
    const list: FieldInfo[] = [{ key: 'groups', type: 'taglist' }];
    expect(codes('=some g in groups satisfies starts with(g, "A_")', list)).toEqual([]);
    expect(codes('=for x in [1,2] return x + 1')).toEqual([]);
    expect(codes('=record.anything.deeper = 1')).toEqual([]);
  });

  it('catches `x not in (...)`', () => {
    expect(codes('=priority not in ("low", "high")', fields)).toContain('not-in');
  });

  it('catches `x in [...] and y`: the rest is read as part of the test', () => {
    for (const rule of ['priority in ["low", "high"] and minutes_spent > 5', 'priority in ("low") or minutes_spent > 5']) {
      expect(codes(`=${rule}`, fields)).toEqual(['in-swallows']);
      expect((evaluateFeel(`=${rule}`, { priority: 'low', minutes_spent: 9 }) as any).value).not.toBe(true);
    }
    for (const rule of ['(priority in ["low", "high"]) and minutes_spent > 5', 'priority in ("low", "high") and minutes_spent > 5', 'minutes_spent > 5 and priority in ("low")']) {
      expect(codes(`=${rule}`, fields)).toEqual([]);
      expect(evaluateFeel(`=${rule}`, { priority: 'low', minutes_spent: 9 })).toEqual({ ok: true, value: true });
    }
  });

  it('catches `not contains(...)`', () => {
    expect(codes('=not contains(request_type, "x")', fields)).toContain('not-function');
  });

  it('catches list equality and `in` on multi-selects', () => {
    const list: FieldInfo[] = [{ key: 'tags', type: 'checklist', options: ['a', 'b'] }];
    expect(codes('=tags = ["a"]', list)).toContain('list-equality');
    expect(codes('=tags = "a"', list)).toContain('list-equality');
    expect(codes('=tags in ["a", "b"]', list)).toContain('list-in');
    expect(codes('=contains(tags, "a")', list)).toContain('string-fn-on-list');
    expect(codes('=list contains(tags, "a")', list)).toEqual([]);
  });

  it('catches date() dropping the time; date and time() on a datetime field is fine', () => {
    const dt: FieldInfo[] = [{ key: 'start', type: 'datetime', subtype: 'datetime' }, { key: 'day', type: 'datetime', subtype: 'date' }];
    expect(codes('=date(start) > today()', dt)).toContain('date-drops-time');
    expect(codes('=date(day) > today()', dt)).toEqual([]);
    expect(codes('=date and time(start) > now()', dt)).toEqual([]);
  });

  it('catches option literals that match no option, case included', () => {
    expect(codes('=priority = "Critical"', fields)).toEqual(['option-case']);
    expect(codes('=priority = "urgent"', fields)).toEqual(['option-unknown']);
    expect(codes('=priority in ["low", "Urgent"]', fields)).toEqual(['option-unknown']);
    expect(codes('="high" = priority', fields)).toEqual([]);
  });
});

describe('runTruthTable', () => {
  it('evaluates each case and checks the expected value', () => {
    const rows = runTruthTable('=priority = "critical"', [[{ priority: 'critical' }, true], [{ priority: 'low' }, false], [{}, false]]);
    expect(rows.map((r) => r.result)).toEqual([true, false, false]);
    expect(rows.every((r) => r.pass)).toBe(true);
  });

  it('accepts object cases and rows without an expected value', () => {
    const [row] = runTruthTable('a + 1', [{ data: { a: 1 } }]);
    expect(row).toEqual({ data: { a: 1 }, result: 2 });
  });

  it('reports errors; "error-or-null" accepts an error or null', () => {
    const rows = runTruthTable('=a +', [[{ a: 1 }, 'error-or-null'], [{ a: 1 }, 2]]);
    expect(rows[0].error).toBeTruthy();
    expect(rows[0].pass).toBe(true);
    expect(rows[1].pass).toBe(false);
  });

  it('plain mode compares raw strings; runtime mode types values like the form', () => {
    const fields: FieldInfo[] = [{ key: 'code', type: 'textfield' }, { key: 'count', type: 'number' }];
    expect(runTruthTable('=code = "007"', [[{ code: '007' }, true]])[0].pass).toBe(true);
    expect(runTruthTable('=code = "007" and count = 7', [[{ code: '007', count: '7' }, true]], { mode: 'runtime', fields })[0].pass).toBe(true);
  });

  it('runtime mode adds host keys and turns date fields into temporals', () => {
    const fields: FieldInfo[] = [{ key: 'start', type: 'datetime', subtype: 'datetime' }];
    const rows = runTruthTable('=record_status = "open" and start < now()', [[{ start: '2020-01-01T10:00' }, true]], { mode: 'runtime', fields, host: { record_status: 'open' } });
    expect(rows[0].pass).toBe(true);
  });

  it('returns dates and durations as FEEL text', () => {
    expect(runTruthTable('=date("2026-01-01") + duration("P1D")', [[{}]])[0].result).toBe('2026-01-02');
    expect(runTruthTable('=duration("PT90M")', [[{}]])[0].result).toBe('PT1H30M');
  });
});

describe('applyExpression', () => {
  it('sets an fx expression with the same keys as the editor', () => {
    const next = applyExpression(starter, 'approver_note', 'disabled', '=status = "closed"');
    const note = next.components[4].components[0];
    expect(note.disabledExpression).toBe('=status = "closed"');
    expect('disabled' in note).toBe(false);
    // the input schema is unchanged
    expect((starter as any).components[4].components[0].disabledExpression).toBeUndefined();
  });

  it('sets and clears static flags and required inside validate', () => {
    let next = applyExpression(starter, 'minutes_spent', 'required', true);
    expect(next.components[5].validate).toEqual({ min: 0, required: true });
    next = applyExpression(next, 'minutes_spent', 'required', null);
    expect(next.components[5].validate).toEqual({ min: 0 });
    next = applyExpression(starter, 'resolution', 'required', false);
    expect(next.components[3].requiredExpression).toBeUndefined();
  });

  it('sets FEEL-only properties and accepts aliases and ids', () => {
    let next = applyExpression(starter, 'resolution', 'hide', 'request_type = "question"');
    expect(next.components[3].conditional).toEqual({ hide: '=request_type = "question"' });
    next = applyExpression(next, 'f_resolution', 'conditional.hide', null);
    expect(next.components[3].conditional).toBeUndefined();
    next = applyExpression(starter, 'minutes_spent', 'feelExpression', '=1 + 1');
    expect(next.components[5].feelExpression).toBe('=1 + 1');
  });

  it('rejects unknown fields, unknown properties and booleans for FEEL-only properties', () => {
    expect(() => applyExpression(starter, 'nope', 'disabled', true)).toThrow(/No field/);
    expect(() => applyExpression(starter, 'resolution', 'colour', true)).toThrow(/Unknown property/);
    expect(() => applyExpression(starter, 'resolution', 'hide', true)).toThrow(/only takes a FEEL/);
  });
});

describe('validateFeel: JavaScript equality', () => {
  it('warns on ==, === and !==, not on = and !=', () => {
    for (const e of ['status == "open"', 'n === 1', 'status !== "closed"']) {
      const w = validateFeel(e).warnings.find((x) => x.code === 'js-equality');
      expect(w, e).toBeTruthy();
    }
    expect(validateFeel('status == "open"').warnings.find((x) => x.code === 'js-equality')!.message).toContain('"=="');
    expect(validateFeel('status !== "closed"').warnings.find((x) => x.code === 'js-equality')!.message).toContain('always true');
    for (const e of ['status = "open"', 'status != "closed"', 'n >= 1']) expect(codes(e)).not.toContain('js-equality');
  });
});
