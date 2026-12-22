// src/formjs/extention/validation/ValidationRuleEntry.js

import { jsx, jsxs } from 'preact/jsx-runtime';
import { useState } from 'preact/hooks';
import { get } from 'min-dash';
import { useService } from '@bpmn-io/form-js';
import { FeelEntry, TextfieldEntry, isFeelEntryEdited, isTextFieldEntryEdited } from '@/formjs/propertiesPanel';
import classnames from 'classnames';
import { getFeelVariables } from '../feelContextVariables';

// Import SCSS styles
import styles from './ValidationComponents.module.scss';

export function ValidationRuleEntry(props) {
  const { field, editField, eventBus, ruleIndex, rule } = props;

  const [open, setOpen] = useState(false);

  const rules = get(field, ['validation_rules'], []);

  const handleRemove = (e) => {
    e.stopPropagation();
    const updatedRules = rules.filter((_, i) => i !== ruleIndex);
    editField(field, ['validation_rules'], updatedRules);
  };

  const toggleOpen = () => setOpen(!open);

  const ruleLabel = rule.message || rule.expression || `Rule ${ruleIndex + 1}`;

  return jsxs("div", {
    className: classnames(styles.validationRuleEntry, { [styles.open]: open }),
    children: [
      // Header
      jsxs("div", {
        className: styles.ruleHeader,
        onClick: toggleOpen,
        children: [
          jsxs("div", {
            className: styles.ruleHeaderLeft,
            children: [
              jsx("span", {
                className: styles.ruleNumber,
                children: `Rule ${ruleIndex + 1}`
              }),
              rule.message && jsx("span", {
                className: styles.ruleMessage,
                title: rule.message,
                children: rule.message
              })
            ]
          }),
          jsxs("div", {
            className: styles.ruleHeaderRight,
            children: [
              jsx("button", {
                type: "button",
                onClick: handleRemove,
                title: "Delete rule",
                className: styles.removeButton,
                children: "×"
              }),
              jsx("span", {
                className: styles.expandIcon,
                children: open ? "▼" : "▶"
              })
            ]
          })
        ]
      }),

      // Content
      open && jsx("div", {
        className: styles.ruleContent,
        children: [
          // Expression field
          jsx("div", {
            className: styles.fieldGroup,
            children: jsx(ValidationExpressionField, {
              field,
              editField,
              eventBus,
              ruleIndex
            })
          }),
          // Message field
          jsx("div", {
            className: styles.fieldGroup,
            children: jsx(ValidationMessageField, {
              field,
              editField,
              ruleIndex
            })
          })
        ]
      })
    ]
  });
}

function ValidationExpressionField(props) {
  const { field, editField, eventBus, ruleIndex } = props;

  const debounce = useService('debounceInput', false) ?? ((fn) => fn);

  let variables = [];
  try {
    const variablesService = useService('variables', false);
    variables = getFeelVariables(variablesService);
  } catch (err) {
    console.warn('[ValidationExpressionField] Could not load variables:', err);
  }

  const getValue = () => {
    const rules = get(field, ['validation_rules'], []);
    return rules[ruleIndex]?.expression || '';
  };

  const setValue = (value) => {
    const rules = [...get(field, ['validation_rules'], [])];
    rules[ruleIndex] = {
      ...rules[ruleIndex],
      expression: value
    };
    return editField(field, ['validation_rules'], rules);
  };

  return FeelEntry({
    debounce,
    element: field,
    eventBus,
    feel: 'optional',
    getValue,
    id: `validation-expression-${field.key}-${ruleIndex}`,
    label: 'Validation expression',
    tooltip: 'FEEL expression that must evaluate to true (e.g., =value > today())',
    setValue,
    variables,
    placeholder: '=value > today()'
  });
}

function ValidationMessageField(props) {
  const { field, editField, ruleIndex } = props;

  const debounce = useService('debounceInput', false) ?? ((fn) => fn);

  const getValue = () => {
    const rules = get(field, ['validation_rules'], []);
    return rules[ruleIndex]?.message || '';
  };

  const setValue = (value) => {
    const rules = [...get(field, ['validation_rules'], [])];
    rules[ruleIndex] = {
      ...rules[ruleIndex],
      message: value
    };
    return editField(field, ['validation_rules'], rules);
  };

  return TextfieldEntry({
    debounce,
    element: field,
    getValue,
    id: `validation-message-${field.key}-${ruleIndex}`,
    label: 'Error message',
    placeholder: 'Message shown when validation fails',
    setValue
  });
}