import { DynamicList } from '@bpmn-io/form-js';
import { useEffect, useRef } from 'preact/hooks';
import { jsx } from 'preact/jsx-runtime';

const REMOVE_BUTTON_SELECTOR = '.fjs-repeat-row-remove';
const ADD_BUTTON_SELECTOR = '.fjs-repeat-render-footer button';
const GUARD_ATTRIBUTE = 'data-dynamic-list-items-guard';
const DEFAULT_MINIMUM_REPETITIONS = 1;
const DEFAULT_MAXIMUM_REPETITIONS = 100;

function resolveMinimumRepetitions(field) {
  const value = field?.minimumRepetitions;

  if (Number.isInteger(value) && value >= 0) {
    return value;
  }

  return DEFAULT_MINIMUM_REPETITIONS;
}

function resolveMaximumRepetitions(field) {
  const value = field?.maximumRepetitions;

  if (Number.isInteger(value) && value >= 0) {
    return value;
  }

  return DEFAULT_MAXIMUM_REPETITIONS;
}

class CustomDynamicListField {
  constructor(formFields) {
    const DynamicListWrapper = (props) => {
      const wrapperRef = useRef(null);
      const values = Array.isArray(props.value) ? props.value : [];
      const minimumRepetitions = resolveMinimumRepetitions(props.field);
      const maximumRepetitions = Math.max(
        resolveMaximumRepetitions(props.field),
        minimumRepetitions
      );
      const isLocked = !!(props.readonly || props.disabled);
      const removeBlocked = isLocked || values.length <= minimumRepetitions;
      const addBlocked = isLocked || values.length >= maximumRepetitions;

      useEffect(() => {
        const wrapper = wrapperRef.current;

        if (!wrapper) {
          return;
        }

        wrapper.querySelectorAll(REMOVE_BUTTON_SELECTOR).forEach((button) => {
          if (button.closest(`[${GUARD_ATTRIBUTE}]`) !== wrapper) {
            return;
          }

          button.disabled = removeBlocked;
          button.setAttribute('aria-disabled', String(removeBlocked));
        });

        wrapper.querySelectorAll(ADD_BUTTON_SELECTOR).forEach((button) => {
          if (button.closest(`[${GUARD_ATTRIBUTE}]`) !== wrapper) {
            return;
          }

          button.disabled = addBlocked;
          button.setAttribute('aria-disabled', String(addBlocked));
        });
      }, [
        removeBlocked,
        addBlocked,
        values.length,
        minimumRepetitions,
        maximumRepetitions
      ]);

      const preventGuardedClick = (event) => {
        const removeButton = event.target.closest?.(REMOVE_BUTTON_SELECTOR);
        const addButton = event.target.closest?.(ADD_BUTTON_SELECTOR);

        if (
          removeButton &&
          removeButton.closest(`[${GUARD_ATTRIBUTE}]`) === event.currentTarget &&
          removeBlocked
        ) {
          event.preventDefault();
          event.stopPropagation();
          event.stopImmediatePropagation?.();
          return;
        }

        if (
          addButton &&
          addButton.closest(`[${GUARD_ATTRIBUTE}]`) === event.currentTarget &&
          addBlocked
        ) {
          event.preventDefault();
          event.stopPropagation();
          event.stopImmediatePropagation?.();
        }
      };

      return jsx('div', {
        ref: wrapperRef,
        [GUARD_ATTRIBUTE]: props.field.id,
        onClickCapture: preventGuardedClick,
        children: DynamicList(props)
      });
    };

    if (DynamicList.config) {
      DynamicListWrapper.config = {
        ...DynamicList.config,
        create: (options = {}) =>
          DynamicList.config.create({
            minimumRepetitions: DEFAULT_MINIMUM_REPETITIONS,
            maximumRepetitions: DEFAULT_MAXIMUM_REPETITIONS,
            ...options
          })
      };
    }

    formFields.register('dynamiclist', DynamicListWrapper);
  }
}

CustomDynamicListField.$inject = ['formFields'];

export default {
  __init__: ['customDynamicListField'],
  customDynamicListField: ['type', CustomDynamicListField]
};
