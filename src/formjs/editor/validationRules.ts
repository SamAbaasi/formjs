/**
 * The "Validation rules" list for date and time fields: each rule is a FEEL expression that
 * must give true, and the message shown when it does not.
 *
 * Source: extention/Validation/DateTimeValidationPropertiesProvider.js,
 * ValidationRulesHeader.js, ValidationRuleEntry.js (and the unused ValidationRulesEntry.js /
 * ValidationRulesGroup.js), with ValidationComponents.module.scss.
 *
 * Changed: the source drew its own header, "+ Add Rule" button and collapsible rows with
 * 260 lines of SCSS. Here the panel's own ListGroup draws them, so the list looks and
 * behaves like "Custom properties" (add, collapse, delete). Adding, editing and removing a
 * rule is one editField call each, so each is one undo step.
 */
import { jsx } from 'preact/jsx-runtime';
import { useMemo, useState } from 'preact/hooks';
import { FeelEntry, LayoutContext, ListGroup, TextFieldEntry, isFeelEntryEdited, isTextFieldEntryEdited } from '@bpmn-io/properties-panel';
import { PanelBridge, useDebounce, useFeelVariables } from './entries';
import { temporalKind } from '../feel/temporal';

type EditField = (field: any, key: any, value?: any) => void;
type Rule = { expression?: string; message?: string };

const rulesOf = (field: any): Rule[] => (Array.isArray(field?.validation_rules) ? field.validation_rules : []);

/** Open/closed state of the list and its rows, kept while the editor lives. */
const layout: Record<string, unknown> = {};

/**
 * The package's ListGroup inside the editor's panel. form-js-editor bundles its own copy of
 * the panel and does not export ListGroup, so the package's contexts are empty here; this
 * gives ListGroup a working layout store (open/closed) and the editor's eventBus.
 */
function RulesListGroup(props: any) {
  const [, redraw] = useState(0);
  const value = useMemo(() => ({
    layout,
    setLayout() {},
    getLayoutForKey: (key: (string | number)[], fallback: unknown) => (key.join('.') in layout ? layout[key.join('.')] : fallback),
    setLayoutForKey: (key: (string | number)[], next: unknown) => { layout[key.join('.')] = next; redraw((n) => n + 1); },
    onShow() {}
  }), []);
  return jsx(PanelBridge, {
    testid: 'fl-validation-rules',
    children: jsx(LayoutContext.Provider, { value, children: jsx(ListGroup, props) })
  });
}

function RuleExpressionEntry(props: { element: any; id: string; index: number; editField: EditField }) {
  const { element: field, id, index, editField } = props;
  const debounce = useDebounce();
  const variables = useFeelVariables();
  return jsx(FeelEntry, {
    debounce,
    element: field,
    feel: 'required',
    id,
    label: 'Must be true',
    tooltip: 'FEEL. `value` is this field. Example: =value > date and time(started_at)',
    getValue: () => rulesOf(field)[index]?.expression ?? '',
    setValue: (value: string) => editField(field, ['validation_rules'], rulesOf(field).map((r, i) => (i === index ? { ...r, expression: value } : r))),
    variables: [{ name: 'value' }, ...variables]
  });
}

function RuleMessageEntry(props: { element: any; id: string; index: number; editField: EditField }) {
  const { element: field, id, index, editField } = props;
  const debounce = useDebounce();
  return jsx(TextFieldEntry, {
    debounce,
    element: field,
    id,
    label: 'Error message',
    getValue: () => rulesOf(field)[index]?.message ?? '',
    setValue: (value: string) => editField(field, ['validation_rules'], rulesOf(field).map((r, i) => (i === index ? { ...r, message: value } : r)))
  });
}

/** The "Validation rules" group for a date/time field, or null for other fields. */
export function validationRulesGroup(field: any, editField: EditField) {
  if (!temporalKind(field)) return null;
  const rules = rulesOf(field);
  const items = rules.map((rule, index) => {
    const id = `validation-rule-${field.id}-${index}`;
    return {
      id,
      label: rule.message || rule.expression || `Rule ${index + 1}`,
      autoFocusEntry: `${id}-expression`,
      entries: [
        { id: `${id}-expression`, component: RuleExpressionEntry, index, editField, isEdited: isFeelEntryEdited },
        { id: `${id}-message`, component: RuleMessageEntry, index, editField, isEdited: isTextFieldEntryEdited }
      ],
      remove: (event?: Event) => {
        event?.stopPropagation?.();
        const next = rules.filter((_, i) => i !== index);
        editField(field, ['validation_rules'], next.length ? next : undefined);
      }
    };
  });
  return {
    id: 'fl-validation-rules',
    label: 'Validation rules',
    tooltip: 'Date and time checks in FEEL. A rule fails when it gives false; its message is shown under the field.',
    component: RulesListGroup,
    items,
    add: (event?: Event) => {
      event?.stopPropagation?.();
      editField(field, ['validation_rules'], [...rules, { expression: '=value <= now()', message: '' }]);
    }
  };
}
