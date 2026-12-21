// The toggle-or-FEEL ("fx") switch: one undoable command, and no "=false" -> true.
// Source: extention/{Disabled,Readonly,Required,Persistent,ShowLatestValue}Entry/*Entry.js
import { describe, expect, it } from 'vitest';
import { FEEL_ONLY_PROPERTIES, FX_PROPERTIES, feelOnlyPatch, fxPatch, readFx, staticBoolean } from '../../src/formjs/editor/fxProperties';

const spec = (id: string) => FX_PROPERTIES.find((p) => p.id === id)!;
const feelOnly = (id: string) => FEEL_ONLY_PROPERTIES.find((p) => p.id === id)!;

describe('fxPatch', () => {
  it('static -> fx writes the expression and clears the static key in ONE patch', () => {
    expect(fxPatch({ disabled: true }, spec('disabled'), '=status = "closed"')).toEqual({ disabled: undefined, disabledExpression: '=status = "closed"' });
  });

  it('fx -> static writes the static key and removes the expression in ONE patch', () => {
    expect(fxPatch({ disabledExpression: '=a' }, spec('disabled'), true)).toEqual({ disabled: true, disabledExpression: undefined });
    expect(fxPatch({ disabledExpression: '=a' }, spec('disabled'), false)).toEqual({ disabled: undefined, disabledExpression: undefined });
  });

  it('leaving fx with a leftover "=false" gives false, not true (fix 2)', () => {
    // The panel commits the FEEL body ("false") when fx is switched off.
    expect(fxPatch({ readonlyExpression: '=false' }, spec('readonly'), 'false')).toEqual({ readonly: undefined, readonlyExpression: undefined });
    expect(fxPatch({ readonlyExpression: '=true' }, spec('readonly'), 'true')).toEqual({ readonly: true, readonlyExpression: undefined });
    expect(fxPatch({ readonlyExpression: '=a > 1' }, spec('readonly'), 'a > 1').readonly).toBeUndefined();
  });

  it('required rewrites the whole validate object and keeps other rules', () => {
    const field = { validate: { required: true, minLength: 3 } };
    expect(fxPatch(field, spec('required'), '=priority = "critical"')).toEqual({ validate: { minLength: 3 }, requiredExpression: '=priority = "critical"' });
    expect(fxPatch({ validate: { minLength: 3 } }, spec('required'), true)).toEqual({ validate: { minLength: 3, required: true }, requiredExpression: undefined });
    expect(fxPatch({}, spec('required'), false)).toEqual({ validate: undefined, requiredExpression: undefined });
  });

  it('an empty expression ("=") counts as switching fx off', () => {
    expect(fxPatch({}, spec('persistent'), '=')).toEqual({ persistent: undefined, persistentExpression: undefined });
  });
});

describe('staticBoolean and readFx', () => {
  it('only a literal true is true', () => {
    expect(['true', '=true', ' TRUE ', true].map(staticBoolean)).toEqual([true, true, true, true]);
    expect(['false', '=false', 'a > 1', '', null, 1].map(staticBoolean)).toEqual([false, false, false, false, false, false]);
  });

  it('shows the expression first, then the static flag', () => {
    expect(readFx({ disabledExpression: 'a' }, spec('disabled'))).toBe('=a');
    expect(readFx({ disabled: true }, spec('disabled'))).toBe(true);
    expect(readFx({ readonly: '=legacy' }, spec('readonly'))).toBe('=legacy');
    expect(readFx({ validate: { required: 'Message' } }, spec('required'))).toBe(true);
    expect(readFx({}, spec('showLatestValue'))).toBe(false);
  });
});

describe('feelOnlyPatch', () => {
  it('Hide writes form-js conditional.hide and keeps other conditional keys', () => {
    expect(feelOnlyPatch({}, feelOnly('hide'), '=a = 1')).toEqual({ conditional: { hide: '=a = 1' } });
    expect(feelOnlyPatch({ conditional: { hide: '=x', other: 1 } }, feelOnly('hide'), '')).toEqual({ conditional: { other: 1 } });
    expect(feelOnlyPatch({ conditional: { hide: '=x' } }, feelOnly('hide'), '=')).toEqual({ conditional: undefined });
  });

  it('Binding and Latest binding write a trimmed value or remove the key', () => {
    expect(feelOnlyPatch({}, feelOnly('binding'), ' =a + b ')).toEqual({ feelExpression: '=a + b' });
    expect(feelOnlyPatch({}, feelOnly('latestBinding'), '')).toEqual({ latestBindingExpression: undefined });
  });
});
