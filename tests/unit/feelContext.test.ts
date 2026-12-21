// Ported from extention/FeelContextProvider.test.ts (names made neutral: ticket -> record),
// plus the coercion and ordering rules of feel/context.ts.
import { describe, expect, it } from 'vitest';
import { date, evaluate as plainEvaluate } from 'feelin';
import { evaluateFeel } from '../../src/formjs/feel/engine';
import { FeelContextProvider, buildFeelContext, coerceFormValue, legacyCoerce, normalizeHostContext } from '../../src/formjs/feel/context';
import { createEventBus, createRuntime } from './helpers';

const feel = (expr: string, ctx: Record<string, unknown>) => {
  const out = evaluateFeel(expr, ctx);
  return out.ok ? out.value : `error: ${out.error}`;
};

function createProvider() {
  const bus = createEventBus();
  const provider = new FeelContextProvider(bus);
  return { provider, setRecordContext: (context: Record<string, unknown>) => bus.fire('record.context.set', { context }) };
}

describe('FeelContextProvider', () => {
  it('exposes normalised record information to FEEL expressions', () => {
    const { provider, setRecordContext } = createProvider();
    setRecordContext({ record_number: 'REC-100', record_status: 'ACTIVE', current_phases: 'Approval', assignees: 'agent_a, agent_b', creator: 'agent_c' });
    const context: any = provider.buildContext({ amount: '10' });

    expect(feel('record_status = "ACTIVE"', context)).toBe(true);
    expect(feel('record_phases = "Approval"', context)).toBe(true);
    expect(feel('list contains(assigned_groups, "agent_b")', context)).toBe(true);
    expect(feel('list contains(assignees, "agent_b")', context)).toBe(true);
    expect(feel('amount = "10"', context)).toBe(true); // no number field: text stays text
    expect(context.record.record_number).toBe('REC-100');
  });

  it('accepts a flat payload, like the source event', () => {
    const bus = createEventBus();
    const provider = new FeelContextProvider(bus);
    bus.fire('record.context.set', { record_status: 'open' });
    expect(provider.getHostContext().record_status).toBe('open');
    expect(provider.getHostContext().type).toBeUndefined();
  });

  it('lets form values override a colliding record key', () => {
    const { provider, setRecordContext } = createProvider();
    setRecordContext({ record_status: 'ACTIVE' });
    expect(provider.buildContext({ record_status: 'COMPLETED' }).record_status).toBe('COMPLETED');
    expect(provider.buildContext({ record_status: null }).record_status).toBeNull();
  });

  it('keeps record keys nested when a form field uses the same key', () => {
    const { provider, setRecordContext } = createProvider();
    setRecordContext({ record_status: 'ACTIVE' });
    const context: any = provider.buildContext({}, { schema: { components: [{ key: 'record_status', type: 'textfield' }] } });
    expect(context.record_status).toBeUndefined();
    expect(context.record.record_status).toBe('ACTIVE');
  });

  it('merges nested record data from the form into `record`', () => {
    const { provider, setRecordContext } = createProvider();
    setRecordContext({ record_status: 'ACTIVE' });
    const context: any = provider.buildContext({ record: { custom_api_field: 'available' } });
    expect(context.record.record_status).toBe('ACTIVE');
    expect(context.record.custom_api_field).toBe('available');
  });

  it('exposes create time as a comparable FEEL temporal', () => {
    const { provider, setRecordContext } = createProvider();
    setRecordContext({ create_time: '2020-01-01T10:00:00.000Z' });
    expect(feel('create_time <= now()', provider.buildContext())).toBe(true);
  });

  it('compares FEEL dates without treating them as strings', () => {
    expect(feel('value <= now()', { value: date('2026-07-25'), now: () => date('2026-07-26') })).toBe(true);
  });

  it('gives datetime fields FEEL temporals', () => {
    const schema = { components: [{ key: 'start_date', type: 'datetime', subtype: 'datetime' }, { key: 'end_date', type: 'datetime', subtype: 'datetime' }] };
    const ctx = buildFeelContext({ start_date: '2020-01-01 00:00:00', end_date: '2020-01-02T08:30' }, { schema });
    expect(feel('start_date <= end_date', ctx)).toBe(true);
    expect(feel('end_date <= now()', ctx)).toBe(true);
    expect(feel('string(end_date - start_date)', ctx)).toBe('P1DT8H30M');
  });

  it('makes record keys available to every rule evaluator', () => {
    const rt = createRuntime({ components: [] }, {}, { record: { record: { record_status: 'ACTIVE' } } });
    for (const name of ['requiredEvaluator', 'hideEvaluator', 'disabledEvaluator', 'readonlyEvaluator', 'persistentEvaluator', 'showLatestValueEvaluator']) {
      expect(rt[name].evaluate('=record_status = "ACTIVE"', {})).toBe(true);
    }
    expect(rt.bindingEvaluator.evaluateFeel('=record_status = "ACTIVE"', {})).toBe(true);
  });
});

describe('context order and coercion', () => {
  it('keeps ids as text; only number fields give numbers (blueprint §10)', () => {
    expect(coerceFormValue('007', { type: 'textfield' })).toBe('007');
    expect(coerceFormValue('+100', { type: 'textfield' })).toBe('+100');
    expect(coerceFormValue('10', { type: 'number' })).toBe(10);
    expect(coerceFormValue(' ', { type: 'number' })).toBe(' ');
    expect(coerceFormValue('', { type: 'textfield' })).toBe('');
    expect(coerceFormValue(undefined)).toBeNull();
  });

  it('legacyCoerce keeps the source rule for the before/after lesson', () => {
    expect(legacyCoerce('007', { type: 'textfield' })).toBe(7);
    expect(legacyCoerce('+100', { type: 'textfield' })).toBe(100);
    expect(legacyCoerce(' ', { type: 'textfield' })).toBe(0);
  });

  it('puts now() and today() last, so a field cannot replace them', () => {
    const ctx: any = buildFeelContext({ now: 'not a function' });
    expect(typeof ctx.now).toBe('function');
    expect(typeof ctx.today).toBe('function');
  });

  it('fills every record key with null when the host sends nothing', () => {
    const host = normalizeHostContext({});
    expect(host.record_status).toBeNull();
    expect(host.assigned_groups).toBeNull();
    expect(feel('record_status = null', buildFeelContext({}, { host }))).toBe(true);
  });

  it('keeps extra host keys, readable through `record`', () => {
    const ctx: any = buildFeelContext({}, { host: normalizeHostContext({ region: 'north' }) });
    expect(feel('record.region = "north"', ctx)).toBe(true);
    expect(ctx.record_info.region).toBe('north');
  });

  it('puts every schema key in the context as null for Binding', () => {
    const ctx: any = buildFeelContext({}, { schema: { components: [{ key: 'a', type: 'textfield' }] }, includeSchemaFields: true });
    expect(ctx).toHaveProperty('a', null);
  });
});

describe('date and time() on a datetime field (E15)', () => {
  const fields = [
    { key: 'resolved_at', type: 'datetime', subtype: 'datetime' },
    { key: 'incident_started_at', type: 'datetime', subtype: 'datetime' }
  ];
  const run = (expr: string, data: Record<string, unknown>) => {
    const ctx = buildFeelContext(data, { schema: { components: fields } } as any);
    return evaluateFeel(expr, ctx);
  };

  it('works when the fields are already FEEL date-times (Extended)', () => {
    const e15 = '=date and time(resolved_at) > date and time(incident_started_at)';
    expect(run(e15, { resolved_at: '2026-01-01T18:00', incident_started_at: '2026-01-01T08:00' })).toEqual({ ok: true, value: true });
    expect(run(e15, { resolved_at: '2026-01-01T07:00', incident_started_at: '2026-01-01T08:00' })).toEqual({ ok: true, value: false });
    const minutes = '=floor((date and time(resolved_at) - date and time(incident_started_at)) / duration("PT1M"))';
    expect(run(minutes, { resolved_at: '2026-01-01T09:30', incident_started_at: '2026-01-01T08:00' })).toEqual({ ok: true, value: 90 });
  });

  it('still works on text (Standard) and keeps the two-argument and null forms', () => {
    expect(evaluateFeel('=date and time("2026-01-01T18:00") > date and time("2026-01-01T08:00")')).toEqual({ ok: true, value: true });
    const two = 'string(date and time(date("2026-01-01"), time("10:30")))';
    expect(evaluateFeel(two)).toEqual({ ok: true, value: plainEvaluate(two, {}) });
    expect(evaluateFeel('=date and time(x)', { x: null })).toEqual({ ok: true, value: null });
    expect(evaluateFeel('=date and time("not a date")')).toEqual({ ok: true, value: null });
  });
});
