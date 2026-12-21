// @vitest-environment jsdom
// Ported from extention/FieldLock/FieldLock.test.ts, plus the wrapper and the input guard.
import { describe, expect, it } from 'vitest';
import { FieldLock, isLockable, resolveFieldLock } from '../../src/formjs/runtime/FieldLock';

describe('resolveFieldLock', () => {
  it('leaves a field open without a reason to lock it', () => {
    expect(resolveFieldLock({})).toEqual({ readonly: false, disabled: false });
  });

  it('locks on the flag of the field or on its rule', () => {
    expect(resolveFieldLock({ readonly: true }).readonly).toBe(true);
    expect(resolveFieldLock({ ruleReadonly: true }).readonly).toBe(true);
    expect(resolveFieldLock({ disabled: true }).disabled).toBe(true);
    expect(resolveFieldLock({ ruleDisabled: true }).disabled).toBe(true);
  });

  it('a rule that is off never opens a locked field', () => {
    expect(resolveFieldLock({ readonly: true, ruleReadonly: false }).readonly).toBe(true);
    expect(resolveFieldLock({ disabled: true, ruleDisabled: false }).disabled).toBe(true);
  });

  it('a read-only form is read-only and never disabled', () => {
    expect(resolveFieldLock({ formReadonly: true, ruleReadonly: false, ruleDisabled: true })).toEqual({ readonly: true, disabled: false });
  });
});

describe('isLockable', () => {
  it('locks inputs and dynamic lists, not presentation or containers', () => {
    expect(isLockable('textfield', { keyed: true })).toBe(true);
    expect(isLockable('dynamiclist', { group: 'container' })).toBe(true);
    expect(isLockable('text', { group: 'presentation' })).toBe(false);
    expect(isLockable('group', { group: 'container' })).toBe(false);
    expect(isLockable('button', { group: 'action' })).toBe(true);
  });
});

function makeFieldLock(container: HTMLElement) {
  const registry = new Map<string, any>();
  const Text: any = () => null;
  Text.config = { keyed: true, group: 'basic-input', type: 'textfield' };
  registry.set('textfield', Text);
  const formFields = { _formFields: Object.fromEntries(registry), get: (t: string) => registry.get(t), register: (t: string, c: any) => registry.set(t, c) };
  const access: any = { isReadOnly: () => false };
  const bus = { on() {}, off() {} };
  const injector = { get: () => null };
  new FieldLock(formFields, access, bus, injector, { container });
  return registry;
}

describe('FieldLock', () => {
  it('wraps registered field types and keeps their config', () => {
    const registry = makeFieldLock(document.createElement('div'));
    const wrapped = registry.get('textfield');
    expect(wrapped.name).toBe('LockedField');
    expect(wrapped.config).toEqual({ keyed: true, group: 'basic-input', type: 'textfield' });
  });

  it('blocks clicks on locked checkboxes in its own form only', () => {
    const mine = document.createElement('div');
    const other = document.createElement('div');
    const html = '<div class="fjs-form-field fjs-readonly"><input type="checkbox"></div>';
    mine.innerHTML = html;
    other.innerHTML = html;
    document.body.append(mine, other);
    makeFieldLock(mine);

    const box = mine.querySelector('input')!;
    box.click();
    expect(box.checked).toBe(false);

    const otherBox = other.querySelector('input')!;
    otherBox.click();
    expect(otherBox.checked).toBe(true);
  });

  it('lets an unlocked checkbox switch', () => {
    const mine = document.createElement('div');
    mine.innerHTML = '<div class="fjs-form-field"><input type="checkbox"></div>';
    document.body.append(mine);
    makeFieldLock(mine);
    const box = mine.querySelector('input')!;
    box.click();
    expect(box.checked).toBe(true);
  });
});
