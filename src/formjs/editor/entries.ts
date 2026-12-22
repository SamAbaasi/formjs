/**
 * The Form Logics entries of the properties panel (Preact components).
 *
 * Source: extention/DisabledEntry/DisabledEntry.js (and the Readonly, Required, Persistent,
 * ShowLatestValue, HideIf, Binding and LatestBinding entry files), plus the auto-fill
 * entries in fieldTypes/common/propertiesPanel/(record auto-fill provider).js.
 *
 * Upstream API note: the source vendored a 4,420-line copy of @bpmn-io/properties-panel
 * just to pass `eventBus` as a prop. Here we use the package itself. form-js-editor
 * (1.21.2 and 2.3.0) bundles its own copy of the panel, so the package's Preact contexts are empty inside the
 * editor's panel; <PanelBridge> provides the two that its entries read (EventContext for
 * the FEEL popup and LayoutContext for "show entry"). vite.config.ts makes the package use
 * the same Preact as form-js.
 */
import { jsx } from 'preact/jsx-runtime';
import { useMemo } from 'preact/hooks';
import {
  CheckboxEntry, EventContext, FeelEntry, FeelToggleSwitchEntry, LayoutContext, SelectEntry, TextFieldEntry,
  isCheckboxEntryEdited, isFeelEntryEdited, isSelectEntryEdited, isTextFieldEntryEdited
} from '@bpmn-io/properties-panel';
import { usePropertiesPanelService, useVariables } from '@bpmn-io/form-js-editor';
import { feelVariableNames } from '../feel/context';
import { allComponents, INPUT_TYPES } from '../runtime/schema';
import {
  appliesTo, recordAutoFillPatch, type AutoFillPart, feelOnlyPatch, fxPatch, readFeelOnly, readFx, FEEL_ONLY_PROPERTIES, FX_PROPERTIES,
  type FeelOnlyProperty, type FxProperty
} from './fxProperties';

type EditField = (field: any, key: any, value?: any) => void;

const LAYOUT = { layout: {}, setLayout() {}, getLayoutForKey() {}, setLayoutForKey() {}, onShow() {} };

/** Gives package entries the editor's eventBus (see the file header). */
export function PanelBridge(props: { testid: string; children: any }) {
  const eventBus = usePropertiesPanelService('eventBus', true);
  const events = useMemo(() => ({ eventBus }), [eventBus]);
  return jsx('div', {
    style: 'display: contents',
    'data-testid': props.testid,
    children: jsx(EventContext.Provider, { value: events, children: jsx(LayoutContext.Provider, { value: LAYOUT, children: props.children }) })
  });
}

export function useFeelVariables() {
  const names = useVariables() || [];
  return useMemo(() => feelVariableNames(names).map((name) => ({ name })), [names.join('|')]);
}

export function useDebounce() {
  return usePropertiesPanelService('debounce', false) ?? ((fn: any) => fn);
}

// ---------- toggle-or-FEEL entries ----------

function FxEntry(props: { element: any; id: string; spec: FxProperty; editField: EditField }) {
  const { element: field, id, spec, editField } = props;
  const debounce = useDebounce();
  const variables = useFeelVariables();
  return jsx(PanelBridge, {
    testid: `fl-entry-${spec.id}`,
    children: jsx(FeelToggleSwitchEntry, {
      debounce,
      element: field,
      feel: 'optional',
      getValue: () => readFx(field, spec),
      // One editField call with every changed key = one undoable command (fix 1).
      setValue: (value: unknown) => editField(field, fxPatch(field, spec, value)),
      id,
      label: spec.label,
      tooltip: spec.tooltip,
      variables
    })
  });
}

function FeelOnlyEntry(props: { element: any; id: string; spec: FeelOnlyProperty; editField: EditField }) {
  const { element: field, id, spec, editField } = props;
  const debounce = useDebounce();
  const variables = useFeelVariables();
  return jsx(PanelBridge, {
    testid: `fl-entry-${spec.id}`,
    children: jsx(FeelEntry, {
      debounce,
      element: field,
      feel: 'required',
      getValue: () => readFeelOnly(field, spec),
      setValue: (value: unknown) => editField(field, feelOnlyPatch(field, spec, value)),
      id,
      label: spec.label,
      tooltip: spec.tooltip,
      variables
    })
  });
}

// ---------- record auto-fill entries ----------

function AutoFillEntry(props: { element: any; id: string; part: AutoFillPart; editField: EditField; label: string; tooltip?: string }) {
  const { element: field, id, part, editField, label, tooltip } = props;
  const debounce = useDebounce();
  const variables = useFeelVariables();
  const formEditor = usePropertiesPanelService('formEditor', true);
  const getValue = () => field?.recordAutoFill?.[part] ?? (part === 'populateOptions' ? false : '');
  const setValue = (value: unknown) => editField(field, recordAutoFillPatch(field, part, value));
  const common = { element: field, id, label, tooltip, getValue, setValue };
  let child;
  if (part === 'behavior') {
    child = jsx(SelectEntry, { ...common, getOptions: () => [
      { value: '', label: 'None' },
      { value: 'current_record', label: 'Current record' },
      { value: 'another_record', label: 'Another record' }
    ] });
  } else if (part === 'recordFieldKey') {
    child = jsx(SelectEntry, { ...common, getOptions: () => [
      { value: '', label: '(choose the field that holds the record id)' },
      ...allComponents(formEditor.getSchema()?.components || [])
        .filter((c) => c.key && c.id !== field.id)
        .map((c) => ({ value: c.key, label: `${c.label || c.key} (${c.key})` }))
    ] });
  } else if (part === 'condition') {
    child = jsx(FeelEntry, { ...common, debounce, feel: 'required', variables });
  } else if (part === 'populateOptions') {
    child = jsx(CheckboxEntry, common);
  } else {
    child = jsx(TextFieldEntry, { ...common, debounce });
  }
  return jsx(PanelBridge, { testid: `fl-entry-autofill-${part}`, children: child });
}

const OPTION_TYPES = ['select', 'radio', 'checklist', 'taglist'];

function autoFillEntries(field: any, editField: EditField) {
  if (!INPUT_TYPES.includes(field.type)) return [];
  const behavior = field.recordAutoFill?.behavior;
  const entry = (part: AutoFillPart, label: string, isEdited: (n: any) => boolean, tooltip?: string) => ({
    id: `record-autofill-${part}-${field.id}`,
    component: AutoFillEntry,
    part, label, tooltip, editField, isEdited
  });
  const list = [entry('behavior', 'Record auto-fill', isSelectEntryEdited, 'Copy a value from the current record, or from another record picked in this form.')];
  if (!behavior) return list;
  list.push(entry('condition', 'Auto-fill only if', isFeelEntryEdited, 'Optional FEEL condition, e.g. =record.record_status = "open".'));
  if (behavior === 'current_record') {
    list.push(entry('currentRecordFieldName', 'Record field', isTextFieldEntryEdited, 'Name of the record field to copy, or a FEEL expression that returns it.'));
  } else {
    list.push(entry('recordFieldKey', 'Record picked in field', isSelectEntryEdited));
    list.push(entry('fieldName', 'Field of that record', isTextFieldEntryEdited));
    if (OPTION_TYPES.includes(field.type)) list.push(entry('populateOptions', 'Use the value as options', isCheckboxEntryEdited));
  }
  return list;
}

// ---------- the Form Logics group ----------

/** Every Form Logics entry for this field, in panel order. */
export function formLogicsEntries(field: any, editField: EditField) {
  const entries: any[] = [];
  for (const spec of FX_PROPERTIES) {
    if (!spec.types.includes(field.type)) continue;
    entries.push({ id: `${spec.expressionKey}-${field.id}`, component: FxEntry, spec, editField, isEdited: isFeelEntryEdited });
  }
  for (const spec of FEEL_ONLY_PROPERTIES) {
    if (!appliesTo(spec.types, field.type)) continue;
    entries.push({ id: spec.entryId(field.id), component: FeelOnlyEntry, spec, editField, isEdited: isFeelEntryEdited });
  }
  entries.push(...autoFillEntries(field, editField));
  return entries;
}
