// /formjs/components/ConditionalRules/ConditionalRulesGroup.js

import { jsx, jsxs } from 'preact/jsx-runtime';
import { get } from 'min-dash';
import { useService, useVariables } from '@bpmn-io/form-js';
import { FeelEntry } from '@/formjs/propertiesPanel';
import classnames from 'classnames';
import { useState } from 'preact/hooks';

// Import styles - assumes you're using the same SCSS from dropdown
import styles from './ConditionalRules.module.scss';

// Notification helpers (you may need to adjust path or implement separately)
const notify = {
  info: (message, duration) => showNotification(message, 'info', duration),
  success: (message, duration) => showNotification(message, 'success', duration),
  warning: (message, duration) => showNotification(message, 'warning', duration),
  error: (message, duration) => showNotification(message, 'error', duration)
};

function showNotification(message, type = 'info', duration = 3000) {
  const notification = document.createElement('div');
  notification.className = `notification ${type}`;
  notification.textContent = message;
  
  const existingNotifications = document.querySelectorAll('.notification');
  if (existingNotifications.length > 0) {
    notification.style.setProperty('--notification-index', existingNotifications.length + 1);
    notification.style.top = `${20 + (80 * existingNotifications.length)}px`;
    
    if (window.innerWidth <= 640) {
      notification.style.top = `${10 + (70 * existingNotifications.length)}px`;
    }
  }
  
  document.body.appendChild(notification);
  
  const removeTimer = setTimeout(() => {
    removeNotification(notification);
  }, duration);
  
  notification.addEventListener('click', () => {
    clearTimeout(removeTimer);
    removeNotification(notification);
  });
  
  if (message.length > 100) {
    const closeBtn = document.createElement('span');
    closeBtn.innerHTML = '×';
    closeBtn.style.cssText = `
      position: absolute;
      top: 8px;
      right: 12px;
      font-size: 20px;
      font-weight: bold;
      cursor: pointer;
      line-height: 1;
      opacity: 0.7;
      transition: opacity 0.2s;
    `;
    closeBtn.addEventListener('mouseover', () => closeBtn.style.opacity = '1');
    closeBtn.addEventListener('mouseout', () => closeBtn.style.opacity = '0.7');
    closeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      clearTimeout(removeTimer);
      removeNotification(notification);
    });
    
    notification.style.position = 'relative';
    notification.style.paddingRight = '40px';
    notification.appendChild(closeBtn);
  }
  
  return notification;
}

function removeNotification(notification) {
  if (!notification || !notification.parentNode) return;
  
  notification.classList.add('notification-exit');
  
  setTimeout(() => {
    if (notification.parentNode) {
      notification.parentNode.removeChild(notification);
      repositionNotifications();
    }
  }, 300);
}

function repositionNotifications() {
  const notifications = document.querySelectorAll('.notification:not(.notification-exit)');
  
  notifications.forEach((notification, index) => {
    const newTop = window.innerWidth <= 640 
      ? 10 + (70 * index) 
      : 20 + (80 * index);
    
    notification.style.top = `${newTop}px`;
    notification.style.setProperty('--notification-index', index + 1);
  });
}

/**
 * Conditional Rules Group - Main container for FEEL-based conditional rules
 * Generic component that works with dropdown, radio, and checklist
 * PRIORITY LOGIC: First matching rule wins
 * 
 * @param {Object} props
 * @param {Object} props.field - The form field
 * @param {Function} props.editField - Function to edit field
 * @param {Object} props.eventBus - Event bus
 * @param {string} props.id - Entry ID
 * @param {string} props.configPath - Path to config (e.g., 'dropdown_config', 'radio_config', 'checklist_config')
 * @param {Function} props.getStaticOptions - Function to get static options
 */
export function ConditionalRulesGroup(props) {
  const { field, editField, eventBus, id } = props;

  const configPath = props.configPath || 'dropdown_config';
  const config = get(field, [configPath]) || {};
  
  const conditionalRules = Array.isArray(config.conditional_rules) 
    ? config.conditional_rules 
    : [];

  const staticOptions = props.getStaticOptions 
    ? props.getStaticOptions() 
    : (config.static_values || field.values || []);

  const saveConfig = (partial) => {
    const next = { ...config, ...partial };
    if (!Array.isArray(next.conditional_rules)) next.conditional_rules = [];
    // Ensure priority_mode has a default
    if (next.priority_mode === undefined) next.priority_mode = true;
    return editField(field, configPath, next);
  };

  const addRule = (e) => {
    e.stopPropagation();

    if (staticOptions.length === 0) {
      notify.warning('Please add options first before creating conditional rules.', 4000);
      return;
    }

    const newRule = {
      id: `rule_${Date.now()}`,
      condition: '',
      visible_options: []
    };

    saveConfig({ conditional_rules: [...conditionalRules, newRule] });
    notify.success('Conditional rule added', 2000);
  };

  const removeRule = (ruleId) => {
    saveConfig({ conditional_rules: conditionalRules.filter(r => r.id !== ruleId) });
    notify.success('Conditional rule removed', 2000);
  };

  const updateRule = (ruleId, updates) => {
    const newRules = conditionalRules.map(r =>
      r.id === ruleId ? { ...r, ...updates } : r
    );
    saveConfig({ conditional_rules: newRules });
  };

  const moveRule = (index, direction) => {
    const newIndex = direction === 'up' ? index - 1 : index + 1;
    
    if (newIndex < 0 || newIndex >= conditionalRules.length) {
      return;
    }
    
    const newRules = [...conditionalRules];
    const [movedRule] = newRules.splice(index, 1);
    newRules.splice(newIndex, 0, movedRule);
    
    saveConfig({ conditional_rules: newRules });
    notify.success(`Rule moved ${direction}`, 1500);
  };

  const priorityMode = config.priority_mode !== false; // Default true

  return jsxs("div", {
    class: styles.conditionalRulesGroup,
    "data-entry-id": id,
    children: [
      // Header with add button
      jsxs("div", {
        class: styles.conditionalRulesHeader,
        children: [
          jsx("span", {
            class: styles.conditionalRulesLabel,
            children: "Conditional Rules"
          }),
          jsx("button", {
            type: "button",
            class: classnames(styles.button, styles.add),
            onClick: addRule,
            title: staticOptions.length === 0
              ? "Add options first"
              : "Add conditional rule",
            disabled: staticOptions.length === 0,
            children: "+"
          })
        ]
      }),

      // ✨ Priority Mode Toggle
      jsxs("div", {
        class: styles.priorityModeToggle,
        children: [
          jsxs("label", {
            class: styles.toggleLabel,
            children: [
              jsx("input", {
                type: "checkbox",
                checked: priorityMode,
                onChange: (e) => {
                  saveConfig({ priority_mode: e.target.checked });
                  notify.success(
                    e.target.checked 
                      ? 'Priority mode enabled: First matching rule wins' 
                      : 'Merge mode enabled: Combine all matching rules',
                    3000
                  );
                },
                class: styles.toggleCheckbox
              }),
              jsx("span", {
                class: styles.toggleSwitch
              }),
              jsxs("span", {
                class: styles.toggleText,
                children: [
                  jsx("strong", { children: "Priority Mode" }),
                  jsx("span", { 
                    class: styles.toggleDescription,
                    children: priorityMode
                      ? " (First matching rule wins)"
                      : " (Merge all matching rules)"
                  })
                ]
              })
            ]
          })
        ]
      }),

      // Info text - Updated based on mode
      jsx("div", {
        class: styles.conditionalInfo,
        children: priorityMode
          ? "🎯 Priority Mode: First matching rule wins. Rules are evaluated top to bottom."
          : "🔀 Merge Mode: Options from all matching rules are combined."
      }),

      // Rules list
      jsx("div", {
        class: styles.conditionalRulesList,
        children: conditionalRules.length === 0
          ? jsx("div", {
              class: styles.emptyState,
              children: staticOptions.length === 0
                ? "Add options first to create conditional rules"
                : "No conditional rules defined. Click + to add a rule."
            })
          : conditionalRules.map((rule, index) =>
              jsx(ConditionalRuleItem, {
                key: rule.id,
                rule: rule,
                ruleIndex: index + 1,
                totalRules: conditionalRules.length,
                isFirst: index === 0,
                isLast: index === conditionalRules.length - 1,
                priorityMode: priorityMode,
                field: field,
                staticOptions: staticOptions,
                eventBus: eventBus,
                onUpdate: (updates) => updateRule(rule.id, updates),
                onRemove: () => removeRule(rule.id),
                onMoveUp: () => moveRule(index, 'up'),
                onMoveDown: () => moveRule(index, 'down')
              })
            )
      })
    ]
  });
}

/**
 * Conditional Rule Item - Individual conditional rule configuration
 */
function ConditionalRuleItem(props) {
  const { 
    rule, 
    ruleIndex, 
    totalRules,
    isFirst, 
    isLast, 
    field, 
    staticOptions, 
    eventBus, 
    onUpdate, 
    onRemove,
    onMoveUp,
    onMoveDown
  } = props;
  
  const debounce = useService('debounce', false) ?? ((fn) => fn);
  const variables = useVariables()?.map((name) => ({ name })) ?? [];

  return jsxs("div", {
    class: styles.conditionalRuleItem,
    children: [
      // Header with rule number, priority badge, and controls
      jsxs("div", {
        class: styles.conditionalRuleHeader,
        children: [
          jsxs("div", {
            class: styles.ruleHeaderLeft,
            children: [
              jsx("span", { 
                class: styles.ruleNumber,
                children: `Rule ${ruleIndex}` 
              }),
              jsx("span", {
                class: classnames(styles.priorityBadge, {
                  [styles.highPriority]: isFirst,
                  [styles.lowPriority]: isLast && totalRules > 1
                }),
                title: isFirst 
                  ? "Highest priority - evaluated first" 
                  : isLast 
                    ? "Lowest priority - evaluated last" 
                    : `Priority ${ruleIndex} of ${totalRules}`,
                children: isFirst ? "🥇 Highest" : isLast && totalRules > 1 ? "⬇️ Lowest" : `#${ruleIndex}`
              })
            ]
          }),
          jsxs("div", {
            class: styles.ruleHeaderRight,
            children: [
              // Move up button
              jsx("button", {
                type: "button",
                class: classnames(styles.button, styles.moveUp),
                onClick: onMoveUp,
                disabled: isFirst,
                title: isFirst ? "Already at top" : "Move up (increase priority)",
                children: "↑"
              }),
              // Move down button
              jsx("button", {
                type: "button",
                class: classnames(styles.button, styles.moveDown),
                onClick: onMoveDown,
                disabled: isLast,
                title: isLast ? "Already at bottom" : "Move down (decrease priority)",
                children: "↓"
              }),
              // Delete button
              jsx("button", {
                type: "button",
                class: classnames(styles.button, styles.remove),
                onClick: onRemove,
                title: "Remove this rule",
                children: "×"
              })
            ]
          })
        ]
      }),
      
      // Rule configuration fields
      jsx("div", {
        class: styles.conditionalRuleContent,
        children: [
          // FEEL Expression Input
          jsx(FeelEntry, {
            debounce,
            element: field,
            eventBus,
            feel: 'required',
            getValue: () => rule.condition || '',
            setValue: (value) => {
              onUpdate({ condition: value });
            },
            id: `conditional-rule-${rule.id}-condition`,
            label: 'Condition',
            description: isFirst 
              ? 'FEEL expression (evaluated first - highest priority)'
              : `FEEL expression (evaluated only if rules 1-${ruleIndex - 1} don't match)`,
            tooltip: 'Enter a FEEL expression (e.g., =dropdown1 = "option_1"). Use fx for expression editor.',
            inline: true,
            variables
          }),
          
          // Visible Options (Multi-select checkboxes)
          rule.condition && jsx(ConditionalOptionsMultiSelect, {
            rule: rule,
            options: staticOptions,
            onUpdate: onUpdate
          })
        ]
      })
    ]
  });
}

/**
 * Conditional Options Multi-Select - Checkbox list for selecting which options to show
 */
function ConditionalOptionsMultiSelect(props) {
  const { rule, options, onUpdate } = props;
  
  const visibleOptions = rule.visible_options || [];
  
  const toggleOption = (optionValue) => {
    const currentVisible = rule.visible_options || [];
    const newVisible = currentVisible.includes(optionValue)
      ? currentVisible.filter(v => v !== optionValue)
      : [...currentVisible, optionValue];
    
    onUpdate({ visible_options: newVisible });
  };
  
  const selectAll = (e) => {
    e.stopPropagation();
    const allValues = options.map(opt => opt.value);
    onUpdate({ visible_options: allValues });
    notify.success('All options selected', 2000);
  };
  
  const selectNone = (e) => {
    e.stopPropagation();
    onUpdate({ visible_options: [] });
    notify.success('All options deselected', 2000);
  };

  if (options.length === 0) {
    return jsx("div", {
      class: styles.visibleOptionsEmpty,
      children: "No options available"
    });
  }

  return jsxs("div", {
    class: styles.visibleOptionsGroup,
    children: [
      jsxs("div", {
        class: styles.visibleOptionsHeader,
        children: [
          jsx("label", {
            class: styles.label,
            children: "Options to Show"
          }),
          jsxs("div", {
            class: styles.selectActions,
            children: [
              jsx("button", {
                type: "button",
                class: classnames(styles.button, styles.selectAll),
                onClick: selectAll,
                title: "Select all options",
                children: "All"
              }),
              jsx("button", {
                type: "button",
                class: classnames(styles.button, styles.selectNone),
                onClick: selectNone,
                title: "Deselect all options",
                children: "None"
              })
            ]
          })
        ]
      }),
      jsx("div", {
        class: styles.description,
        children: "Select which options to show when THIS rule matches (other rules ignored)"
      }),
      jsx("div", {
        class: styles.checkboxList,
        children: options.map(opt => 
          jsxs("div", {
            key: opt.value,
            class: classnames(styles.checkboxItem, {
              [styles.checked]: visibleOptions.includes(opt.value)
            }),
            children: [
              jsx("input", {
                type: "checkbox",
                id: `${rule.id}-option-${opt.value}`,
                checked: visibleOptions.includes(opt.value),
                onChange: () => toggleOption(opt.value),
                class: styles.checkbox
              }),
              jsx("label", {
                for: `${rule.id}-option-${opt.value}`,
                class: styles.checkboxLabel,
                children: opt.label
              })
            ]
          })
        )
      }),
      jsx("div", {
        class: styles.selectedCount,
        children: `${visibleOptions.length} of ${options.length} options selected`
      })
    ]
  });
}