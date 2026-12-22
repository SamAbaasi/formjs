import { useEffect, useState } from 'preact/hooks';
import { jsx } from 'preact/jsx-runtime';

const LOCK_EVENTS = ['disabled.states.changed', 'readonly.states.changed'];

// Nothing a user can edit: these only show something or hold other fields.
const NOT_LOCKABLE_GROUPS = ['presentation', 'container'];

const GUARDED_INPUTS = 'input:is([type="checkbox"], [type="radio"], [type="file"])';
const LOCKED_FIELDS = '.fjs-form-field:is(.fjs-readonly, .fjs-disabled)';

interface FieldLockState {
  readonly: boolean;
  disabled: boolean;
}

interface LockReasons {
  formReadonly?: boolean;
  readonly?: boolean;
  disabled?: boolean;
  ruleReadonly?: boolean;
  ruleDisabled?: boolean;
}

// form-js has no types for its field components.
type FieldComponent = ((props: any) => any) & { config?: { keyed?: boolean; group?: string } };

/**
 * How a field is locked right now. One answer for every reason a field can be
 * locked: the whole form is readonly, the field's own flags (both already in the
 * props form-js passes), or our FEEL rules (the two evaluators).
 *
 * Same order as form-js: in a readonly form nothing is "disabled".
 */
export function resolveFieldLock({ formReadonly, readonly, disabled, ruleReadonly, ruleDisabled }: LockReasons): FieldLockState {
  if (formReadonly) {
    return { readonly: true, disabled: false };
  }

  return {
    readonly: !!(readonly || ruleReadonly),
    disabled: !!(disabled || ruleDisabled)
  };
}

/**
 * Gives every field component its real `readonly` / `disabled` props, and stops
 * the few browser actions a readonly field would still allow.
 *
 * Runtime form only. Must be loaded after the modules that register fields.
 */
export class FieldLock {
  static $inject = [
    'formFields',
    'form',
    'eventBus',
    'disabledEvaluator',
    'readonlyEvaluator',
    'config.renderer'
  ];

  constructor(
    formFields: any,
    private _form: any,
    private _eventBus: any,
    private _disabledEvaluator: { isFieldDisabled(identifier: string): boolean },
    private _readonlyEvaluator: { isFieldReadonly(identifier: string): boolean },
    rendererConfig?: { container?: HTMLElement }
  ) {
    Object.entries<FieldComponent>(formFields._formFields).forEach(([ type, component ]) => {
      if (this._isLockable(type, component.config)) {
        formFields.register(type, this._withLock(component));
      }
    });

    this._guardContainer(rendererConfig?.container);
  }

  _isLockable(type: string, config: FieldComponent['config'] = {}) {
    return type === 'dynamiclist' || config.keyed || !NOT_LOCKABLE_GROUPS.includes(config.group ?? '');
  }

  _readRules(identifier: string) {
    return {
      ruleDisabled: this._disabledEvaluator.isFieldDisabled(identifier),
      ruleReadonly: this._readonlyEvaluator.isFieldReadonly(identifier)
    };
  }

  _withLock(Component: FieldComponent): FieldComponent {
    const LockedField: FieldComponent = (props) => {
      const identifier = props.field.key || props.field.id;
      const [ , redraw ] = useState('');

      useEffect(() => {
        const update = () => redraw(JSON.stringify(this._readRules(identifier)));

        update();
        LOCK_EVENTS.forEach(event => this._eventBus.on(event, update));

        return () => LOCK_EVENTS.forEach(event => this._eventBus.off(event, update));
      }, [ identifier ]);

      return jsx(Component, {
        ...props,
        ...resolveFieldLock({
          formReadonly: this._form._getState().properties?.readOnly,
          readonly: props.readonly,
          disabled: props.disabled,
          ...this._readRules(identifier)
        })
      });
    };

    LockedField.config = Component.config;

    return LockedField;
  }

  /**
   * Browsers ignore `readonly` on checkboxes and radios: they still switch on a
   * click, Space or an arrow key. A file input still opens its picker from its
   * label. All of these end in a `click` event. A picker that was already open
   * when the field got locked ends in a `change` event.
   */
  _guardContainer(container?: HTMLElement) {
    const guard = (event: Event) => {
      const target = event.target as Element;

      if (target.matches(GUARDED_INPUTS) && target.closest(LOCKED_FIELDS)) {
        event.preventDefault();
        event.stopPropagation();
      }
    };

    container?.addEventListener('click', guard, true);
    container?.addEventListener('change', guard, true);
  }
}

export default {
  __init__: [ 'fieldLock' ],
  fieldLock: [ 'type', FieldLock ]
};
