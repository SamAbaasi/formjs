// src/formjs/extention/validation/ValidationRulesHeader.js

import { jsx, jsxs } from 'preact/jsx-runtime';
import { get } from 'min-dash';
import classnames from 'classnames';

// Import SCSS styles
import styles from './ValidationComponents.module.scss';

export function ValidationRulesHeader(props) {
  const { field, editField, eventBus } = props;

  const rules = get(field, ['validation_rules'], []);

  const handleAdd = (e) => {
    e.stopPropagation();
    
    const newRule = {
      expression: '=',
      message: ''
    };
    
    const updatedRules = [...rules, newRule];
    editField(field, ['validation_rules'], updatedRules);
    
  };

  return jsxs("div", {
    className: styles.validationRulesHeader,
    children: [
      jsx("span", {
        className: styles.headerTitle,
        children: `Validation Rules (${rules.length})`
      }),
      jsx("button", {
        type: "button",
        className: classnames(styles.addButton),
        onClick: handleAdd,
        title: "Add validation rule",
        children: "+ Add Rule"
      })
    ]
  });
}