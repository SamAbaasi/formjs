/**
 * FieldLock: gives every field its real `readonly` / `disabled` props, hides fields that a
 * Hide rule hides, and blocks the browser actions a locked checkbox, radio or file input
 * would still allow. Must be the LAST viewer module, so every field type is registered.
 *
 * Source: extention/FieldLock/FieldLock.ts
 *
 * Kept from the source:
 * - resolveFieldLock: a read-only form gives `{ readonly: true, disabled: false }`; otherwise
 *   readonly = static OR rule, disabled = static OR rule (rules only add locks);
 * - wraps each registered field component and copies its `config`;
 * - a capture-phase guard on the form's own container for checkbox, radio and file inputs.
 *
 * Changed:
 * - also redraws on `required.states.changed` and `hidden.states.changed`, and renders a
 *   hidden marker for a field the Hide rule hides (see HideEvaluator);
 * - a locked field gets no-op onChange/onBlur/onFocus, as form-js does for its own locks
 *   (form-js decides that before our wrapper runs, so it cannot see our rules);
 * - reads the form state through FormAccess; the field-type list comes from
 *   listFieldTypes() (the private registry is read there, in one place).
 */
import { useEffect, useState } from 'preact/hooks';
import { jsx } from 'preact/jsx-runtime';
import { formFields as builtInFormFields } from '@bpmn-io/form-js-viewer';
import { listFieldTypes, type FormAccess } from './formAccess';
import { isLockable, resolveFieldLock } from './lock';

export { isLockable, resolveFieldLock };
export type { FieldLockState, LockReasons } from './lock';

export const LOCK_EVENTS = ['disabled.states.changed', 'readonly.states.changed', 'required.states.changed', 'hidden.states.changed'];

const GUARDED_INPUTS = 'input:is([type="checkbox"], [type="radio"], [type="file"])';
const LOCKED_FIELDS = '.fjs-form-field:is(.fjs-readonly, .fjs-disabled)';

type FieldComponent = ((props: any) => any) & { config?: { keyed?: boolean; group?: string; type?: string } };
type Injector = { get(name: string, strict?: boolean): any };
const noop = () => {};

export class FieldLock {
  static $inject = ['formFields', 'formAccess', 'eventBus', 'injector', 'config.renderer'];

  constructor(formFields: any, private access: FormAccess, private eventBus: any, private injector: Injector, rendererConfig?: { container?: HTMLElement }) {
    for (const type of listFieldTypes(formFields, builtInFormFields as any[])) {
      const component: FieldComponent | undefined = formFields.get(type);
      // The root ("default") is never locked or hidden.
      if (!component || type === 'default') continue;
      formFields.register(type, this.wrap(component, isLockable(type, component.config)));
    }
    this.guardContainer(rendererConfig?.container);
  }

  private rules(identifier: string) {
    const get = (name: string) => this.injector.get(name, false);
    return {
      ruleDisabled: !!get('disabledEvaluator')?.isFieldDisabled(identifier),
      ruleReadonly: !!get('readonlyEvaluator')?.isFieldReadonly(identifier),
      ruleHidden: !!get('hideEvaluator')?.isFieldHidden(identifier),
      ruleRequired: !!get('requiredEvaluator')?.isFieldRequired(identifier)
    };
  }

  wrap(Component: FieldComponent, lockable: boolean): FieldComponent {
    const LockedField: FieldComponent = (props: any) => {
      const identifier = props.field?.key || props.field?.id;
      const [, redraw] = useState(() => JSON.stringify(this.rules(identifier)));

      useEffect(() => {
        // Redraw only when one of this field's rule states changed.
        const update = () => { redraw(JSON.stringify(this.rules(identifier))); };
        update();
        LOCK_EVENTS.forEach((event) => this.eventBus.on(event, update));
        return () => LOCK_EVENTS.forEach((event) => this.eventBus.off(event, update));
      }, [identifier]);

      const rules = this.rules(identifier);
      if (rules.ruleHidden) {
        // Rendered inside form-js's column; formLogics.css hides that column.
        return jsx('span', { class: 'fl-rule-hidden', hidden: true, 'data-rule-hidden': identifier });
      }
      if (!lockable) return jsx(Component, props);

      const lock = resolveFieldLock({
        formReadonly: this.access.isReadOnly(),
        readonly: props.readonly,
        disabled: props.disabled,
        ruleReadonly: rules.ruleReadonly,
        ruleDisabled: rules.ruleDisabled
      });
      const locked = lock.readonly || lock.disabled;
      return jsx(Component, { ...props, ...lock, ...(locked ? { onChange: noop, onBlur: noop, onFocus: noop } : {}) });
    };
    LockedField.config = Component.config;
    return LockedField;
  }

  /**
   * Browsers ignore `readonly` on checkboxes and radios: they still switch on a click, Space
   * or an arrow key. A file input still opens its picker from its label. All of these end in
   * a `click` event; a picker that was already open ends in `change`. The listener sits on
   * this form's own container, so other forms on the page are not affected.
   */
  guardContainer(container?: HTMLElement) {
    const guard = (event: Event) => {
      const target = event.target as Element | null;
      if (target?.matches?.(GUARDED_INPUTS) && target.closest(LOCKED_FIELDS)) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    container?.addEventListener('click', guard, true);
    container?.addEventListener('change', guard, true);
  }
}
