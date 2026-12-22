import {
  isNumberFieldEntryEdited,
  isTextFieldEntryEdited,
  isCheckboxEntryEdited
} from '@bpmn-io/properties-panel';
import { useContext, useState, useMemo, useEffect, useCallback, useRef as useRef$1, useLayoutEffect } from 'preact/hooks';
import { createPortal, useRef, useContext as useContext$1, useEffect as useEffect$1, forwardRef } from 'preact/compat';

import { jsx, jsxs, Fragment as Fragment$1 } from 'preact/jsx-runtime';
import { isArray, isFunction, isNumber, bind, assign, debounce, forEach, get, isObject, uniqueBy, sortBy, find, set as set$1, isString, isUndefined, without, has } from 'min-dash';
import classnames from 'classnames';
import { createContext, Fragment, render, createElement } from 'preact';
import { useService } from '@bpmn-io/form-js';


function prefixId$6(id) {
  return `bio-properties-panel-${id}`;
}

function isEdited$1(node) {
  return node && !!node.value;
}
function NumberField(props) {
  const {
    debounce,
    disabled,
    displayLabel = true,
    id,
    inputRef,
    label,
    max,
    min,
    onInput,
    step,
    value = '',
    onFocus,
    onBlur
  } = props;
  const [localValue, setLocalValue] = useState(value);
  const handleInputCallback = useMemo(() => {
    return debounce(event => {
      const {
        validity,
        value
      } = event.target;
      if (validity.valid) {
        onInput(value ? parseFloat(value) : undefined);
      }
    });
  }, [onInput, debounce]);
  const handleInput = e => {
    handleInputCallback(e);
    setLocalValue(e.target.value);
  };
  useEffect(() => {
    if (value === localValue) {
      return;
    }
    setLocalValue(value);
  }, [value]);
  return jsxs("div", {
    class: "bio-properties-panel-numberfield",
    children: [displayLabel && jsx("label", {
      for: prefixId$6(id),
      class: "bio-properties-panel-label",
      children: label
    }), jsx("input", {
      id: prefixId$6(id),
      ref: inputRef,
      type: "number",
      name: id,
      spellCheck: "false",
      autoComplete: "off",
      disabled: disabled,
      class: "bio-properties-panel-input",
      max: max,
      min: min,
      onInput: handleInput,
      onFocus: onFocus,
      onBlur: onBlur,
      step: step,
      value: localValue
    })]
  });
}
// helpers /////////////////
function prefixId(id) {
  return `bio-properties-panel-${id}`;
}
function prefixId$1(id) {
  return `bio-properties-panel-${id}`;
}
function Textfield(props) {
  const {
    debounce,
    disabled = false,
    id,
    label,
    onInput,
    onFocus,
    onBlur,
    value = '',
    tooltip
  } = props;
  const [localValue, setLocalValue] = useState(value || '');
  const ref = useShowEntryEvent(id);
  const handleInputCallback = useMemo(() => {
    return debounce(({
      target
    }) => onInput(target.value.length ? target.value : undefined));
  }, [onInput, debounce]);
  const handleInput = e => {
    handleInputCallback(e);
    setLocalValue(e.target.value);
  };
  useEffect(() => {
    if (value === localValue) {
      return;
    }
    setLocalValue(value);
  }, [value]);
  return jsxs("div", {
    class: "bio-properties-panel-textfield",
    children: [jsx("label", {
      for: prefixId(id),
      class: "bio-properties-panel-label",
      children: jsx(TooltipWrapper, {
        value: tooltip,
        forId: id,
        element: props.element,
        children: label
      })
    }), jsx("input", {
      ref: ref,
      id: prefixId(id),
      type: "text",
      name: id,
      spellCheck: "false",
      autoComplete: "off",
      disabled: disabled,
      class: "bio-properties-panel-input",
      onInput: handleInput,
      onFocus: onFocus,
      onBlur: onBlur,
      value: localValue
    })]
  });
}
function prefixId$9(id) {
  return `bio-properties-panel-${id}`;
}

const TooltipContext = createContext({
  tooltip: {},
  getTooltipForId: () => { }
});

function useTooltipContext(id, element) {
  const {
    getTooltipForId
  } = useContext(TooltipContext);
  return getTooltipForId(id, element);
}
function TooltipWrapper(props) {
  const {
    forId,
    element
  } = props;
  const contextDescription = useTooltipContext(forId, element);
  const value = props.value || contextDescription;
  if (!value) {
    return props.children;
  }
  return jsx(Tooltip, {
    ...props,
    value: value,
    forId: prefixId$9(forId)
  });
}
function inBounds(x, y, bounds) {
  const {
    top,
    right,
    bottom,
    left
  } = bounds;
  return x >= left && x <= right && y >= top && y <= bottom;
}
function getTooltipPosition(refElement) {
  const refPosition = refElement.getBoundingClientRect();
  const right = `calc(100% - ${refPosition.x}px)`;
  const top = `${refPosition.top - 10}px`;
  return `right: ${right}; top: ${top};`;
}
function isHovered(element) {
  return element.matches(':hover');
}
function Tooltip(props) {
  const {
    forId,
    value,
    parent
  } = props;
  const [visible, setShow] = useState(false);
  const [focusedViaKeyboard, setFocusedViaKeyboard] = useState(false);
  let timeout = null;
  const wrapperRef = useRef$1(null);
  const tooltipRef = useRef$1(null);
  const showTooltip = async event => {
    const show = () => setShow(true);
    if (!visible && !timeout) {
      if (event instanceof MouseEvent) {
        timeout = setTimeout(show, 200);
      } else {
        show();
        setFocusedViaKeyboard(true);
      }
    }
  };
  const hideTooltip = () => {
    setShow(false);
    setFocusedViaKeyboard(false);
  };
  const hideTooltipViaEscape = e => {
    e.code === 'Escape' && hideTooltip();
  };
  const isTooltipHovered = ({
    x,
    y
  }) => {
    const tooltip = tooltipRef.current;
    const wrapper = wrapperRef.current;
    return tooltip && (inBounds(x, y, wrapper.getBoundingClientRect()) || inBounds(x, y, tooltip.getBoundingClientRect()));
  };
  useEffect(() => {
    const {
      current
    } = wrapperRef;
    if (!current) {
      return;
    }
    const hideHoveredTooltip = e => {
      const isFocused = document.activeElement === wrapperRef.current || document.activeElement.closest('.bio-properties-panel-tooltip');
      if (visible && !isTooltipHovered({
        x: e.x,
        y: e.y
      }) && !(isFocused && focusedViaKeyboard)) {
        hideTooltip();
      }
    };
    const hideFocusedTooltip = e => {
      const {
        relatedTarget
      } = e;
      const isTooltipChild = el => !!el.closest('.bio-properties-panel-tooltip');
      if (visible && !isHovered(wrapperRef.current) && relatedTarget && !isTooltipChild(relatedTarget)) {
        hideTooltip();
      }
    };
    document.addEventListener('wheel', hideHoveredTooltip);
    document.addEventListener('focusout', hideFocusedTooltip);
    document.addEventListener('mousemove', hideHoveredTooltip);
    return () => {
      document.removeEventListener('wheel', hideHoveredTooltip);
      document.removeEventListener('mousemove', hideHoveredTooltip);
      document.removeEventListener('focusout', hideFocusedTooltip);
    };
  }, [wrapperRef.current, visible, focusedViaKeyboard]);
  const renderTooltip = () => {
    return jsxs("div", {
      class: "bio-properties-panel-tooltip",
      role: "tooltip",
      id: "bio-properties-panel-tooltip",
      "aria-labelledby": forId,
      style: getTooltipPosition(wrapperRef.current),
      ref: tooltipRef,
      onClick: e => e.stopPropagation(),
      children: [jsx("div", {
        class: "bio-properties-panel-tooltip-content",
        children: value
      }), jsx("div", {
        class: "bio-properties-panel-tooltip-arrow"
      })]
    });
  };
  return jsxs("div", {
    class: "bio-properties-panel-tooltip-wrapper",
    tabIndex: "0",
    ref: wrapperRef,
    onMouseEnter: showTooltip,
    onMouseLeave: () => {
      clearTimeout(timeout);
      timeout = null;
    },
    onFocus: showTooltip,
    onKeyDown: hideTooltipViaEscape,
    children: [props.children, visible ? parent ? createPortal(renderTooltip(), parent.current) : renderTooltip() : null]
  });
}

function prefixId$4(id) {
  return `bio-properties-panel-${id}`;
}
const ErrorsContext = createContext({
  errors: {}
});
const DescriptionContext = createContext({
  description: {},
  getDescriptionForId: () => { }
});
const EventContext = createContext({
  eventBus: null
});

const LayoutContext = createContext({
  layout: {},
  setLayout: () => { },
  getLayoutForKey: () => { },
  setLayoutForKey: () => { }
});

function useDescriptionContext(id, element) {
  const {
    getDescriptionForId
  } = useContext(DescriptionContext);
  return getDescriptionForId(id, element);
}

function Description$1(props) {
  const {
    element,
    forId,
    value
  } = props;
  const contextDescription = useDescriptionContext(forId, element);
  const description = value || contextDescription;
  if (description) {
    return jsx("div", {
      class: "bio-properties-panel-description",
      children: description
    });
  }
}
function useEvent(event, callback, eventBus) {
  const eventContext = useContext(EventContext);
  if (!eventBus) {
    ({
      eventBus
    } = eventContext);
  }
  const didMount = useRef$1(false);

  // (1) subscribe immediately
  if (eventBus && !didMount.current) {
    eventBus.on(event, callback);
  }

  // (2) update subscription after inputs changed
  useEffect(() => {
    if (eventBus && didMount.current) {
      eventBus.on(event, callback);
    }
    didMount.current = true;
    return () => {
      if (eventBus) {
        eventBus.off(event, callback);
      }
    };
  }, [callback, event, eventBus]);
}


function useShowEntryEvent(id) {
  const {
    onShow
  } = useContext(LayoutContext);
  const ref = useRef$1();
  const focus = useRef$1(false);
  const onShowEntry = useCallback(event => {
    if (event.id === id) {
      onShow();
      if (!focus.current) {
        focus.current = true;
      }
    }
  }, [id]);
  useEffect(() => {
    if (focus.current && ref.current) {
      if (isFunction(ref.current.focus)) {
        ref.current.focus();
      }
      if (isFunction(ref.current.select)) {
        ref.current.select();
      }
      focus.current = false;
    }
  });
  useEvent('propertiesPanel.showEntry', onShowEntry);
  return ref;
}

function Checkbox(props) {
  const {
    id,
    label,
    onChange,
    disabled,
    value = false,
    onFocus,
    onBlur,
    tooltip
  } = props;
  const [localValue, setLocalValue] = useState(value);
  const handleChangeCallback = ({
    target
  }) => {
    onChange(target.checked);
  };
  const handleChange = e => {    
    handleChangeCallback(e);
    setLocalValue(e.target.value);
  };
  useEffect(() => {
    if (value === localValue) {
      return;
    }
    setLocalValue(value);
  }, [value]);
  const ref = useShowEntryEvent(id);
  return jsxs("div", {
    class: "bio-properties-panel-checkbox",
    children: [jsx("input", {
      ref: ref,
      id: prefixId$4(id),
      name: id,
      onFocus: onFocus,
      onBlur: onBlur,
      type: "checkbox",
      class: "bio-properties-panel-input",
      onChange: handleChange,
      checked: localValue,
      disabled: disabled
    }), jsx("label", {
      for: prefixId$4(id),
      class: "bio-properties-panel-label",
      children: jsx(TooltipWrapper, {
        value: tooltip,
        forId: id,
        element: props.element,
        children: label
      })
    })]
  });
}


function useError(id) {
  const {
    errors
  } = useContext(ErrorsContext);
  return errors[id];
}
function CheckboxEntry(props) {
  const {
    element,
    id,
    description,
    label,
    getValue,
    setValue,
    disabled,
    onFocus,
    onBlur,
    tooltip
  } = props;
  const value = getValue(element);
  const error = useError(id);
  return jsxs("div", {
    class: "bio-properties-panel-entry bio-properties-panel-checkbox-entry",
    "data-entry-id": id,
    children: [jsx(Checkbox, {
      disabled: disabled,
      id: id,
      label: label,
      onChange: setValue,
      onFocus: onFocus,
      onBlur: onBlur,
      value: value,
      tooltip: tooltip,
      element: element
    }, element), error && jsx("div", {
      class: "bio-properties-panel-error",
      children: error
    }), jsx(Description$1, {
      forId: id,
      element: element,
      value: description
    })]
  });
}
function TextFieldEntry(props) {
  const {
    element,
    id,
    description,
    debounce,
    disabled,
    label,
    getValue,
    setValue,
    validate,
    onFocus,
    onBlur,
    tooltip
  } = props;
  const globalError = useError(id);
  const [localError, setLocalError] = useState(null);
  let value = getValue(element);
  useEffect(() => {
    if (isFunction(validate)) {
      const newValidationError = validate(value) || null;
      setLocalError(newValidationError);
    }
  }, [value]);
  const onInput = newValue => {
    let newValidationError = null;
    if (isFunction(validate)) {
      newValidationError = validate(newValue) || null;
    }
    setValue(newValue, newValidationError);
    setLocalError(newValidationError);
  };
  const error = globalError || localError;
  return jsxs("div", {
    class: classnames('bio-properties-panel-entry', error ? 'has-error' : ''),
    "data-entry-id": id,
    children: [jsx(Textfield, {
      debounce: debounce,
      disabled: disabled,
      id: id,
      label: label,
      onInput: onInput,
      onFocus: onFocus,
      onBlur: onBlur,
      value: value,
      tooltip: tooltip,
      element: element
    }, element), error && jsx("div", {
      class: "bio-properties-panel-error",
      children: error
    }), jsx(Description$1, {
      forId: id,
      element: element,
      value: description
    })]
  });
}

function NumberFieldEntry(props) {
  const {
    debounce,
    description,
    disabled,
    element,
    getValue,
    id,
    label,
    max,
    min,
    setValue,
    step,
    onFocus,
    onBlur,
    validate
  } = props;
  const globalError = useError(id);
  const [localError, setLocalError] = useState(null);
  let value = getValue(element);
  useEffect(() => {
    if (isFunction(validate)) {
      const newValidationError = validate(value) || null;
      setLocalError(newValidationError);
    }
  }, [value]);
  const onInput = newValue => {
    let newValidationError = null;
    if (isFunction(validate)) {
      newValidationError = validate(newValue) || null;
    }
    setValue(newValue, newValidationError);
    setLocalError(newValidationError);
  };
  const error = globalError || localError;
  return jsxs("div", {
    class: classnames('bio-properties-panel-entry', error ? 'has-error' : ''),
    "data-entry-id": id,
    children: [jsx(NumberField, {
      debounce: debounce,
      disabled: disabled,
      id: id,
      label: label,
      onFocus: onFocus,
      onBlur: onBlur,
      onInput: onInput,
      max: max,
      min: min,
      step: step,
      value: value
    }, element), error && jsx("div", {
      class: "bio-properties-panel-error",
      children: error
    }), jsx(Description$1, {
      forId: id,
      element: element,
      value: description
    })]
  });
}

/**
 * Multi-select component for column selection
 */
function MultiSelect(props) {
  const {
    id,
    label,
    options = [],
    value = [],
    onChange,
    disabled,
    tooltip
  } = props;

  const [isOpen, setIsOpen] = useState(false);
  const ref = useShowEntryEvent(id);
  const dropdownRef = useRef$1(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const toggleOption = (option) => {
    if (disabled) return;
    
    const newValue = value.includes(option)
      ? value.filter(v => v !== option)
      : [...value, option];
    
    onChange(newValue);
  };

  const getDisplayText = () => {
    if (value.length === 0) return 'Select columns...';
    if (value.length === 1) return value[0];
    return `${value.length} columns selected`;
  };

  return jsxs("div", {
    class: "bio-properties-panel-multiselect",
    ref: dropdownRef,
    children: [
      jsx("label", {
        for: prefixId(id),
        class: "bio-properties-panel-label",
        children: jsx(TooltipWrapper, {
          value: tooltip,
          forId: id,
          children: label
        })
      }),
      jsxs("div", {
        class: "bio-properties-panel-multiselect-container",
        children: [
          jsx("div", {
            ref: ref,
            id: prefixId(id),
            class: classnames("bio-properties-panel-multiselect-trigger", {
              "disabled": disabled,
              "open": isOpen
            }),
            onClick: () => !disabled && setIsOpen(!isOpen),
            children: getDisplayText()
          }),
          isOpen && jsx("div", {
            class: "bio-properties-panel-multiselect-dropdown",
            children: options.map(option => jsxs("div", {
              class: classnames("bio-properties-panel-multiselect-option", {
                "selected": value.includes(option)
              }),
              onClick: () => toggleOption(option),
              children: [
                jsx("input", {
                  type: "checkbox",
                  checked: value.includes(option),
                  readOnly: true
                }),
                jsx("span", {
                  children: option
                })
              ]
            }, option))
          })
        ]
      })
    ]
  });
}

function MultiSelectEntry(props) {
  const {
    element,
    id,
    description,
    label,
    options,
    getValue,
    setValue,
    disabled,
    tooltip
  } = props;

  const value = getValue(element);
  const error = useError(id);

  return jsxs("div", {
    class: "bio-properties-panel-entry bio-properties-panel-multiselect-entry",
    "data-entry-id": id,
    children: [
      jsx(MultiSelect, {
        disabled: disabled,
        id: id,
        label: label,
        options: options,
        value: value || [],
        onChange: setValue,
        tooltip: tooltip,
        element: element
      }, element),
      error && jsx("div", {
        class: "bio-properties-panel-error",
        children: error
      }),
      jsx(Description$1, {
        forId: id,
        element: element,
        value: description
      })
    ]
  });
}

/**
 * Custom properties provider for 'gridfield'.
 * Adds all Grid configuration entries directly into the 'general' group.
 */
export class GridFieldPropertiesProvider {
  constructor(propertiesPanel) {
    propertiesPanel.registerProvider(this, 500);
  }

  /**
   * Return the groups provided for the given field.
   *
   * @param {any} field
   * @param {function} editField
   * @returns {(Object[]) => (Object[])} middleware
   */
  getGroups(field, editField) {
    return (groups) => {
      if (field.type !== 'gridfield') {
        return groups;
      }

      const generalGroup = groups.find(g => g.id === 'general');
      if (!generalGroup) {
        console.warn('General group not found');
        return groups;
      }

      // Add all grid entries directly to the general group
      generalGroup.entries.push(...GridConfigurationEntries(field, editField));

      return groups;
    };
  }
}

GridFieldPropertiesProvider.$inject = ['propertiesPanel'];

/* ----------------------
   Grid configuration entries
---------------------- */
function GridConfigurationEntries(field, editField) {
  const onChange = key => {
    return value => {
      const currentGridConfig = get(field, ['grid_config'], {});      
      const newGridConfig = {
        ...currentGridConfig,
        [key]: value
      };
          
      try {
        const result = editField(field, 'grid_config', newGridConfig);
        
        setTimeout(() => {
          const formFieldRegistry = useService('formFieldRegistry');
          const fieldFromRegistry = formFieldRegistry.get(field.id);
        }, 100);
        
        return result;
        
      } catch (error) {
        throw error;
      }
    };
  };

  const getValue = (key) => {
    return () => {
      return get(field, ['grid_config', key]);
    };
  };

  const isDynamicGrid = () => get(field, ['grid_config', 'dynamic_grid'], false);

  const entries = [
    {
      id: 'dynamic-grid',
      component: DynamicGrid,
      getValue,
      field,
      isEdited: isCheckboxEntryEdited,
      onChange
    }
  ];

  if (isDynamicGrid()) {
    entries.push(
      {
        id: 'max-file-size',
        component: MaxFileSize,
        getValue,
        field,
        isEdited: isNumberFieldEntryEdited,
        onChange
      },
      {
        id: 'allowed-file-types',
        component: AllowedFileTypes,
        getValue,
        field,
        isEdited: isTextFieldEntryEdited,
        onChange
      },
      {
        id: 'required-expected-columns',
        component: RequiredExpectedColumns,
        getValue,
        field,
        isEdited: isTextFieldEntryEdited,
        onChange
      },
      {
        id: 'optional-expected-columns',
        component: OptionalExpectedColumns,
        getValue,
        field,
        isEdited: isTextFieldEntryEdited,
        onChange
      },
      {
        id: 'disable-column-reorder',
        component: DisableColumnReorder,
        getValue,
        field,
        isEdited: isCheckboxEntryEdited,
        onChange
      }
    );
  } else {
    entries.push({
      id: 'grid-columns',
      component: GridColumns,
      getValue,
      field,
      isEdited: isTextFieldEntryEdited,
      onChange
    });
  }

  // Always include these entries
  entries.push(
    {
      id: 'calculation-total-column',
      component: CalculationTotalColumn,
      getValue,
      field,
      isEdited: isTextFieldEntryEdited,
      onChange
    },
    {
      id: 'calculate-unique-values',
      component: CalculateUniqueValues,
      getValue,
      field,
      isEdited: isCheckboxEntryEdited,
      onChange
    },
    {
      id: 'disabled-columns',
      component: DisabledColumns,
      getValue,
      field,
      isEdited: isTextFieldEntryEdited,
      onChange
    },
    {
      id: 'add-row-disabled',
      component: AddRowDisabled,
      getValue,
      field,
      isEdited: isCheckboxEntryEdited,
      onChange
    },
    {
      id: 'remove-row-disabled',
      component: RemoveRowDisabled,
      getValue,
      field,
      isEdited: isCheckboxEntryEdited,
      onChange
    }
  );

  // Add validation rules section
  entries.push({
    id: 'validation-rules-header',
    component: ValidationRulesHeader,
    getValue,
    field,
    isEdited: () => false,
    onChange
  });
  // Add existing validation rules
  const validationRules = get(field, ['grid_config', 'validation_rules'], []);


validationRules.forEach((rule, index) => {
  // Always add type selector
  entries.push({
    id: `validation-rule-${index}-type`,
    component: ValidationRuleType,
    getValue,
    field,
    isEdited: () => false,
    onChange,
    ruleIndex: index
  });

  // Add target columns field (used by both types)
  entries.push({
    id: `validation-rule-${index}-columns`,
    component: ValidationRuleColumns,
    getValue,
    field,
    isEdited: isTextFieldEntryEdited,
    onChange,
    ruleIndex: index
  });

  const ruleType = get(field, ['grid_config', 'validation_rules', index, 'type'], 'regex');

  if (ruleType === 'regex') {
    // Regex-specific fields
    entries.push({
      id: `validation-rule-${index}-regex`,
      component: ValidationRuleRegex,
      getValue,
      field,
      isEdited: isTextFieldEntryEdited,
      onChange,
      ruleIndex: index
    });
  } else if (ruleType === 'conditional') {
    // Conditional-specific fields
    entries.push(
      {
        id: `validation-rule-${index}-reference-column`,
        component: ValidationRuleReferenceColumn,
        getValue,
        field,
        isEdited: isTextFieldEntryEdited,
        onChange,
        ruleIndex: index
      },
      {
        id: `validation-rule-${index}-reference-value`,
        component: ValidationRuleReferenceValue,
        getValue,
        field,
        isEdited: isTextFieldEntryEdited,
        onChange,
        ruleIndex: index
      },
      {
        id: `validation-rule-${index}-allowed-pattern`,
        component: ValidationRuleAllowedPattern,  // ✅ Changed component name
        getValue,
        field,
        isEdited: isTextFieldEntryEdited,
        onChange,
        ruleIndex: index
      }
    );
  }

  // Error message (used by both types)
  entries.push({
    id: `validation-rule-${index}-message`,
    component: ValidationRuleMessage,
    getValue,
    field,
    isEdited: isTextFieldEntryEdited,
    onChange,
    ruleIndex: index
  });

  entries.push({
    id: `validation-rule-${index}-is-required`,
    component: ValidationRuleIsRequired,
    getValue,
    field,
    isEdited: isCheckboxEntryEdited,
    onChange,
    ruleIndex: index
  });

  // Remove button
  entries.push({
    id: `validation-rule-${index}-remove`,
    component: ValidationRuleRemove,
    getValue,
    field,
    isEdited: () => false,
    onChange,
    ruleIndex: index
  });
});

  // Add button to add new rule
  entries.push({
    id: 'add-validation-rule',
    component: AddValidationRule,
    getValue,
    field,
    isEdited: () => false,
    onChange
  });

  return entries;
}

/* ----------------------
   Individual entry components - These are factory functions, not React components
---------------------- */
function DynamicGrid(props) {
  const {
    field,
    getValue,
    id,
    onChange
  } = props;

  const debounce = (fn) => fn;

  return CheckboxEntry({
    debounce,
    element: field,
    getValue: getValue('dynamic_grid'),
    id,
    label: 'Enable Excel/CSV Import',
    setValue: onChange('dynamic_grid')
  });
}

function GridColumns(props) {
  const {
    field,
    getValue,
    id,
    onChange
  } = props;

  const debounce = (fn) => fn;

  return TextFieldEntry({
    debounce,
    element: field,
    getValue: getValue('grid_columns'),
    id,
    label: 'Column Names',
    description: 'Comma-separated column names for static grid',
    setValue: onChange('grid_columns')
  });
}

function MaxFileSize(props) {
  const {
    field,
    getValue,
    id,
    onChange
  } = props;

  const debounce = (fn) => fn;

  return NumberFieldEntry({
    debounce,
    element: field,
    getValue: getValue('max_file_size'),
    id,
    label: 'Max File Size (MB)',
    min: 1,
    setValue: onChange('max_file_size')
  });
}

function AllowedFileTypes(props) {
  const {
    field,
    getValue,
    id,
    onChange
  } = props;

  const debounce = (fn) => fn;

  return TextFieldEntry({
    debounce,
    element: field,
    getValue: getValue('allowed_file_types'),
    id,
    label: 'Allowed File Types',
    description: 'Comma-separated file extensions (e.g., .xlsx,.csv)',
    setValue: onChange('allowed_file_types')
  });
}

function RequiredExpectedColumns(props) {
  const {
    field,
    getValue,
    id,
    onChange
  } = props;

  const debounce = (fn) => fn;

  return TextFieldEntry({
    debounce,
    element: field,
    getValue: getValue('required_expected_columns'),
    id,
    label: 'Required Expected Columns',
    description: 'Comma-separated column names that must be present',
    setValue: onChange('required_expected_columns')
  });
}

function OptionalExpectedColumns(props) {
  const {
    field,
    getValue,
    id,
    onChange
  } = props;

  const debounce = (fn) => fn;

  return TextFieldEntry({
    debounce,
    element: field,
    getValue: getValue('optional_expected_columns'),
    id,
    label: 'Optional Expected Columns',
    description: 'Comma-separated column names that are optional',
    setValue: onChange('optional_expected_columns')
  });
}

function DisableColumnReorder(props) {
  const {
    field,
    getValue,
    id,
    onChange
  } = props;

  const debounce = (fn) => fn;

  return CheckboxEntry({
    debounce,
    element: field,
    getValue: getValue('disable_column_reorder'),
    id,
    label: 'Disable Column Reordering',
    description: 'Prevent users from reordering columns via dropdown',
    setValue: onChange('disable_column_reorder')
  });
}

function CalculationTotalColumn(props) {
  const {
    field,
    getValue,
    id,
    onChange
  } = props;

  const debounce = (fn) => fn;

  return TextFieldEntry({
    debounce,
    element: field,
    getValue: getValue('calculation_total_column'),
    id,
    label: 'Calculation Total Column Name',
    description: 'Column name to use for calculating filled rows (defaults to first column if empty)',
    setValue: onChange('calculation_total_column')
  });
}
function CalculateUniqueValues(props) {
  const {
    field,
    getValue,
    id,
    onChange
  } = props;

  const debounce = (fn) => fn;

  return CheckboxEntry({
    debounce,
    element: field,
    getValue: getValue('calculate_unique_values'),
    id,
    label: 'Just Calculate Unique Values',
    description: 'Only count unique values in the calculation column',
    setValue: onChange('calculate_unique_values')
  });
}
function DisabledColumns(props) {
  const {
    field,
    getValue,
    id,
    onChange
  } = props;

  const debounce = (fn) => fn;

  return TextFieldEntry({
    debounce,
    element: field,
    getValue: getValue('disabled_columns'),
    id,
    label: 'Disabled Columns',
    description: 'Comma-separated column indices to disable (1-based)',
    setValue: onChange('disabled_columns')
  });
}

function AddRowDisabled(props) {
  const {
    field,
    getValue,
    id,
    onChange
  } = props;

  const debounce = (fn) => fn;

  return CheckboxEntry({
    debounce,
    element: field,
    getValue: getValue('add_row_disabled'),
    id,
    label: 'Disable Add Row',
    setValue: onChange('add_row_disabled')
  });
}

function RemoveRowDisabled(props) {
  const {
    field,
    getValue,
    id,
    onChange
  } = props;

  const debounce = (fn) => fn;

  return CheckboxEntry({
    debounce,
    element: field,
    getValue: getValue('remove_row_disabled'),
    id,
    label: 'Disable Remove Row',
    setValue: onChange('remove_row_disabled')
  });
}

/* ----------------------
   Validation Rules Components
---------------------- */

function ValidationRulesHeader(props) {
  return jsxs("div", {
    class: "bio-properties-panel-entry bio-properties-panel-validation-rules-header",
    children: [
      jsx("div", {
        class: "bio-properties-panel-label",
        style: "font-weight: bold; margin-top: 20px; margin-bottom: 10px;",
        children: "Validation Rules"
      }),
      jsx(Description$1, {
        value: "Define regex patterns to validate column data"
      })
    ]
  });
}

function ValidationRuleColumns(props) {
  const {
    field,
    getValue,
    id,
    onChange,
    ruleIndex
  } = props;

  const debounce = (fn) => fn;

  const getValueForRule = () => {
    const rules = get(field, ['grid_config', 'validation_rules'], []);
    return rules[ruleIndex]?.columns || '';
  };

const setValueForRule = (newValue) => {
  const currentRules = get(field, ['grid_config', 'validation_rules'], []);
  const updatedRules = [...currentRules];
  
  if (!updatedRules[ruleIndex]) {
    updatedRules[ruleIndex] = { columns: '', regex: '', message: '' }; // ✅ Add message
  }
  
  updatedRules[ruleIndex].columns = newValue;
  onChange('validation_rules')(updatedRules);
};

  return TextFieldEntry({
    debounce,
    element: field,
    getValue: getValueForRule,
    id,
    label: `Rule ${ruleIndex + 1} - Columns`,
    description: 'Comma-separated column names to apply this validation',
    setValue: setValueForRule
  });
}

function ValidationRuleRegex(props) {
  const {
    field,
    getValue,
    id,
    onChange,
    ruleIndex
  } = props;

  const debounce = (fn) => fn;

  const getValueForRule = () => {
    const rules = get(field, ['grid_config', 'validation_rules'], []);
    return rules[ruleIndex]?.regex || '';
  };

const setValueForRule = (newValue) => {
  const currentRules = get(field, ['grid_config', 'validation_rules'], []);
  const updatedRules = [...currentRules];
  
  if (!updatedRules[ruleIndex]) {
    updatedRules[ruleIndex] = { columns: '', regex: '', message: '' }; // ✅ Add message
  }
  
  updatedRules[ruleIndex].regex = newValue;
  onChange('validation_rules')(updatedRules);
};

  return TextFieldEntry({
    debounce,
    element: field,
    getValue: getValueForRule,
    id,
    label: `Rule ${ruleIndex + 1} - Regex Pattern`,
    description: 'Regular expression to validate column values (e.g., ^[A-Z]{2}\\d{3}$)',
    setValue: setValueForRule
  });
}
function ValidationRuleMessage(props) {
  const {
    field,
    getValue,
    id,
    onChange,
    ruleIndex
  } = props;

  const debounce = (fn) => fn;

  const getValueForRule = () => {
    const rules = get(field, ['grid_config', 'validation_rules'], []);
    return rules[ruleIndex]?.message || '';
  };

  const setValueForRule = (newValue) => {
    const currentRules = get(field, ['grid_config', 'validation_rules'], []);
    const updatedRules = [...currentRules];
    
    if (!updatedRules[ruleIndex]) {
      updatedRules[ruleIndex] = { columns: '', regex: '', message: '' };
    }
    
    updatedRules[ruleIndex].message = newValue;
    onChange('validation_rules')(updatedRules);
  };

  return TextFieldEntry({
    debounce,
    element: field,
    getValue: getValueForRule,
    id,
    label: `Rule ${ruleIndex + 1} - Error Message`,
    description: 'Custom message to show when validation fails',
    setValue: setValueForRule
  });
}

function ValidationRuleIsRequired(props) {
  const {
    field,
    getValue,
    id,
    onChange,
    ruleIndex
  } = props;

  const debounce = (fn) => fn;

  const getValueForRule = () => {
    const rules = get(field, ['grid_config', 'validation_rules'], []);
    return rules[ruleIndex]?.isRequired || false;
  };

  const setValueForRule = (newValue) => {
    const currentRules = get(field, ['grid_config', 'validation_rules'], []);
    const updatedRules = [...currentRules];
    
    if (!updatedRules[ruleIndex]) {
      updatedRules[ruleIndex] = { 
        columns: '', 
        regex: '', 
        message: '',
        isRequired: false 
      };
    }
    
    updatedRules[ruleIndex].isRequired = newValue;
    onChange('validation_rules')(updatedRules);
  };

  return CheckboxEntry({
    debounce,
    element: field,
    getValue: getValueForRule,
    id,
    label: `Rule ${ruleIndex + 1} - Make Required`,
    description: 'If checked, the field must have a value when this validation applies',
    setValue: setValueForRule
  });
}

// Add after the ValidationRuleMessage component

function ValidationRuleType(props) {
  const {
    field,
    getValue,
    id,
    onChange,
    ruleIndex
  } = props;

  const debounce = (fn) => fn;

  const getValueForRule = () => {
    const rules = get(field, ['grid_config', 'validation_rules'], []);
    return rules[ruleIndex]?.type || 'regex';
  };

  const setValueForRule = (newValue) => {
    const currentRules = get(field, ['grid_config', 'validation_rules'], []);
    const updatedRules = [...currentRules];
    
    if (!updatedRules[ruleIndex]) {
      updatedRules[ruleIndex] = { type: 'regex', columns: '', regex: '', message: '' };
    }
    
    updatedRules[ruleIndex].type = newValue;
    
    // Clear conditional fields if switching to regex
    if (newValue === 'regex') {
      delete updatedRules[ruleIndex].referenceColumn;
      delete updatedRules[ruleIndex].referenceValue;
      delete updatedRules[ruleIndex].allowedPattern;  // ✅ Changed field name
    }
    // Clear regex field if switching to conditional
    else if (newValue === 'conditional') {
      delete updatedRules[ruleIndex].regex;
    }
    
    onChange('validation_rules')(updatedRules);
  };

  return jsx("div", {
    class: "bio-properties-panel-entry",
    "data-entry-id": id,
    children: jsxs("div", {
      class: "bio-properties-panel-select",
      children: [
        jsx("label", {
          for: prefixId(id),
          class: "bio-properties-panel-label",
          children: `Rule ${ruleIndex + 1} - Type`
        }),
        jsx("select", {
          id: prefixId(id),
          class: "bio-properties-panel-input",
          value: getValueForRule(),
          onChange: (e) => setValueForRule(e.target.value),
          children: [
            jsx("option", { value: "regex", children: "Regex Pattern" }),
            jsx("option", { value: "conditional", children: "Conditional" })
          ]
        })
      ]
    })
  });
}

function ValidationRuleReferenceColumn(props) {
  const {
    field,
    getValue,
    id,
    onChange,
    ruleIndex
  } = props;

  const debounce = (fn) => fn;

  const getValueForRule = () => {
    const rules = get(field, ['grid_config', 'validation_rules'], []);
    return rules[ruleIndex]?.referenceColumn || '';
  };

  const setValueForRule = (newValue) => {
    const currentRules = get(field, ['grid_config', 'validation_rules'], []);
    const updatedRules = [...currentRules];
    
    if (!updatedRules[ruleIndex]) {
      updatedRules[ruleIndex] = { type: 'conditional', columns: '', referenceColumn: '', referenceValue: '', allowedValues: '', message: '' };
    }
    
    updatedRules[ruleIndex].referenceColumn = newValue;
    onChange('validation_rules')(updatedRules);
  };

  return TextFieldEntry({
    debounce,
    element: field,
    getValue: getValueForRule,
    id,
    label: `Rule ${ruleIndex + 1} - Reference Column`,
    description: 'Column name to check condition against',
    setValue: setValueForRule
  });
}

function ValidationRuleReferenceValue(props) {
  const {
    field,
    getValue,
    id,
    onChange,
    ruleIndex
  } = props;

  const debounce = (fn) => fn;

  const getValueForRule = () => {
    const rules = get(field, ['grid_config', 'validation_rules'], []);
    return rules[ruleIndex]?.referenceValue || '';
  };

  const setValueForRule = (newValue) => {
    const currentRules = get(field, ['grid_config', 'validation_rules'], []);
    const updatedRules = [...currentRules];
    
    if (!updatedRules[ruleIndex]) {
      updatedRules[ruleIndex] = { type: 'conditional', columns: '', referenceColumn: '', referenceValue: '', allowedValues: '', message: '' };
    }
    
    updatedRules[ruleIndex].referenceValue = newValue;
    onChange('validation_rules')(updatedRules);
  };

  return TextFieldEntry({
    debounce,
    element: field,
    getValue: getValueForRule,
    id,
    label: `Rule ${ruleIndex + 1} - Reference Value`,
    description: 'Value that triggers this validation',
    setValue: setValueForRule
  });
}

function ValidationRuleAllowedPattern(props) {
  const {
    field,
    getValue,
    id,
    onChange,
    ruleIndex
  } = props;

  const debounce = (fn) => fn;

  const getValueForRule = () => {
    const rules = get(field, ['grid_config', 'validation_rules'], []);
    return rules[ruleIndex]?.allowedPattern || '';
  };

  const setValueForRule = (newValue) => {
    const currentRules = get(field, ['grid_config', 'validation_rules'], []);
    const updatedRules = [...currentRules];
    
    if (!updatedRules[ruleIndex]) {
      updatedRules[ruleIndex] = { 
        type: 'conditional', 
        columns: '', 
        referenceColumn: '', 
        referenceValue: '', 
        allowedPattern: '', 
        message: '' 
      };
    }
    
    updatedRules[ruleIndex].allowedPattern = newValue;
    onChange('validation_rules')(updatedRules);
  };

  return TextFieldEntry({
    debounce,
    element: field,
    getValue: getValueForRule,
    id,
    label: `Rule ${ruleIndex + 1} - Allowed Pattern (Regex)`,
    description: 'Regular expression for allowed values when condition is met (e.g., ^(SCP|GPU)$)',
    setValue: setValueForRule
  });
}
function ValidationRuleRemove(props) {
  const {
    field,
    id,
    onChange,
    ruleIndex
  } = props;

  const removeRule = () => {
    const currentRules = get(field, ['grid_config', 'validation_rules'], []);
    const updatedRules = currentRules.filter((_, index) => index !== ruleIndex);
    onChange('validation_rules')(updatedRules);
  };

  return jsx("div", {
    class: "bio-properties-panel-entry",
    "data-entry-id": id,
    children: jsx("button", {
      type: "button",
      class: "bio-properties-panel-button bio-properties-panel-button-danger",
      onClick: removeRule,
      style: "width: 100%; margin-bottom: 20px;",
      children: `Remove Rule ${ruleIndex + 1}`
    })
  });
}

function AddValidationRule(props) {
  const {
    field,
    id,
    onChange
  } = props;

  const addRule = () => {
    const currentRules = get(field, ['grid_config', 'validation_rules'], []);
    const newRule = {
      type: 'regex',
      columns: '',
      regex: '',
      message: '',
      isRequired: false  // ✅ ADD DEFAULT VALUE
    };
    onChange('validation_rules')([...currentRules, newRule]);
  };

  return jsx("div", {
    class: "bio-properties-panel-entry",
    "data-entry-id": id,
    children: jsx("button", {
      type: "button",
      class: "bio-properties-panel-button bio-properties-panel-button-primary",
      onClick: addRule,
      style: "width: 100%; margin-top: 10px;",
      children: "+ Add Validation Rule"
    })
  });
}