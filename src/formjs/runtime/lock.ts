/**
 * The lock rule of FieldLock, without any form-js import (so the Studio and tests can use it).
 * Source: extention/FieldLock/FieldLock.ts (resolveFieldLock)
 */

// Nothing a user can edit: these only show something or hold other fields.
const NOT_LOCKABLE_GROUPS = ['presentation', 'container'];

export interface FieldLockState { readonly: boolean; disabled: boolean }
export interface LockReasons {
  formReadonly?: boolean;
  readonly?: boolean;
  disabled?: boolean;
  ruleReadonly?: boolean;
  ruleDisabled?: boolean;
}

/**
 * How a field is locked right now, from every reason it can be locked: the whole form is
 * read-only, the field's own flags (already in the props form-js passes), or our rules.
 * Same order as form-js: in a read-only form nothing is "disabled".
 */
export function resolveFieldLock({ formReadonly, readonly, disabled, ruleReadonly, ruleDisabled }: LockReasons): FieldLockState {
  if (formReadonly) return { readonly: true, disabled: false };
  return { readonly: !!(readonly || ruleReadonly), disabled: !!(disabled || ruleDisabled) };
}

/** Field types a lock applies to: inputs and dynamic lists, not presentation or containers. */
export function isLockable(type: string, config: { keyed?: boolean; group?: string } = {}) {
  return type === 'dynamiclist' || !!config.keyed || !NOT_LOCKABLE_GROUPS.includes(config.group ?? '');
}
