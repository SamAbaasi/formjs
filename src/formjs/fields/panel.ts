/**
 * Properties Panel groups for the Field Guide components. One provider, priority 400: after
 * the default provider (1000, "General") and Form Logics (500). The groups go right after
 * "General" (or, for radio and checklist, after the field's own options), so a component's
 * own settings come first.
 *
 *   Dropdown+    Options (source, multiple, search, placeholder, endpoint, large-list picker),
 *                Static options (list), Option rules (list), Parent filters (list)
 *   radio / checklist   Option rules (list) and rule matching
 *   html         Content from data (key)
 *   dynamiclist  Rows (minimum, maximum)
 *   fileupload   Files (count, total size, allowed or blocked types)
 *   datatable    Table (source, rows, row filter, paging, search, selection), Columns, Parent filters
 *   gridfield    Grid (rows, totals, CSV), Columns (type, options, required, pattern, FEEL rule)
 *   imageannotate Annotation (picture source, tools, maximum marks)
 *
 * Source: fieldTypes/*\/propertiesPanel/*PropertiesProvider.js. Every change is one editField
 * call, so one Undo step (the source often made two).
 */
import { useMemo, useState } from 'preact/hooks';
import {
  CheckboxEntry, FeelEntry, LayoutContext, ListGroup, NumberFieldEntry, SelectEntry, TextFieldEntry,
  isCheckboxEntryEdited, isFeelEntryEdited, isNumberFieldEntryEdited, isSelectEntryEdited, isTextFieldEntryEdited
} from '@bpmn-io/properties-panel';
import { usePropertiesPanelService } from '@bpmn-io/form-js-editor';
import { PanelBridge, useDebounce, useFeelVariables } from '../editor/entries';
import { allComponents } from '../runtime/schema';
import { html, toOptions } from './core';
import { DROPDOWN_DEFAULTS, dropdownConfig } from './dropdown';
import { CHOICE_CONFIG_KEY } from './choice';
import { ENDPOINTS, endpointByPath } from './mockApi';
import { LIST_DEFAULTS } from './dynamicList';
import { TABLE_DEFAULTS, tableConfig } from './datatable';
import { GRID_DEFAULTS, gridConfig, type GridColumn } from './grid';
import { ALL_TOOLS, ANNOTATE_DEFAULTS, annotateConfig, type Tool } from './annotate';

type EditField = (field: any, key: any, value?: any) => void;

// ---------- reading and writing a config object (one undo step per change) ----------

const CONFIG_KEY: Record<string, string> = { dropdown: 'dropdown_config', datatable: 'table_config', ...CHOICE_CONFIG_KEY };
const configOf = (field: any) => (field.type === 'dropdown' ? dropdownConfig(field) : field.type === 'datatable' ? tableConfig(field) : { ...(field[CONFIG_KEY[field.type]] || {}) });
const setConfig = (field: any, editField: EditField, patch: Record<string, unknown>) =>
  editField(field, [CONFIG_KEY[field.type]], { ...configOf(field), ...patch });

// ---------- generic entries ----------

type Spec = {
  id: string; label: string; tooltip?: string; description?: string;
  kind: 'text' | 'number' | 'checkbox' | 'select' | 'feel';
  get: (field: any) => unknown; set: (field: any, editField: EditField, value: any) => void;
  options?: (field: any, editor: any) => { value: string; label: string }[];
};

function SpecEntry(props: { element: any; id: string; spec: Spec; editField: EditField }) {
  const { element: field, id, spec, editField } = props;
  const debounce = useDebounce();
  const variables = useFeelVariables();
  const formEditor = usePropertiesPanelService('formEditor', false);
  const common = { element: field, id, label: spec.label, tooltip: spec.tooltip, description: spec.description, getValue: () => spec.get(field), setValue: (v: any) => spec.set(field, editField, v) };
  let child;
  if (spec.kind === 'checkbox') child = html`<${CheckboxEntry} ...${common} />`;
  else if (spec.kind === 'select') child = html`<${SelectEntry} ...${common} getOptions=${() => spec.options!(field, formEditor)} />`;
  else if (spec.kind === 'number') child = html`<${NumberFieldEntry} ...${common} debounce=${debounce} min=${0} />`;
  else if (spec.kind === 'feel') child = html`<${FeelEntry} ...${common} debounce=${debounce} feel="required" variables=${variables} />`;
  else child = html`<${TextFieldEntry} ...${common} debounce=${debounce} />`;
  return html`<${PanelBridge} testid=${`fg-entry-${spec.id}`}>${child}<//>`;
}
const IS_EDITED = { text: isTextFieldEntryEdited, number: isNumberFieldEntryEdited, checkbox: isCheckboxEntryEdited, select: isSelectEntryEdited, feel: isFeelEntryEdited };
const entry = (field: any, editField: EditField, spec: Spec) => ({ id: `${spec.id}-${field.id}`, component: SpecEntry, spec, editField, isEdited: IS_EDITED[spec.kind] });

const cfgSpec = (id: string, kind: Spec['kind'], label: string, key: string, extra: Partial<Spec> = {}): Spec => ({
  id, kind, label,
  get: (f) => (configOf(f) as any)[key] ?? (kind === 'checkbox' ? false : ''),
  set: (f, edit, v) => setConfig(f, edit, { [key]: kind === 'checkbox' ? !!v : v }),
  ...extra
});

/** The mock API endpoint. A new endpoint keeps only the parent filters it accepts: a filter it
 *  does not take would still be applied ("Choose region first") with no group to remove it. */
const endpointSpec = (id: string) => cfgSpec(id, 'select', 'Endpoint', 'api_endpoint', {
  options: () => ENDPOINTS.map((e) => ({ value: e.path, label: `${e.path} · ${e.label}` })),
  set: (f, edit, v) => {
    const accepted = new Set((endpointByPath(v)?.filters || []).map((x) => x.param));
    const filters = ((configOf(f) as any).filter_options || []).filter((x: any) => accepted.has(x.filterKey));
    setConfig(f, edit, { api_endpoint: v, filter_options: filters.length ? filters : undefined });
  }
});

/** The package's ListGroup inside the editor's panel, with an open/closed store (see editor/validationRules.ts). */
const listLayout: Record<string, unknown> = {};
function FgListGroup(props: any) {
  const [, redraw] = useState(0);
  const value = useMemo(() => ({
    layout: listLayout,
    setLayout() {},
    getLayoutForKey: (key: (string | number)[], fallback: unknown) => (key.join('.') in listLayout ? listLayout[key.join('.')] : fallback),
    setLayoutForKey: (key: (string | number)[], next: unknown) => { listLayout[key.join('.')] = next; redraw((n) => n + 1); },
    onShow() {}
  }), []);
  return html`<${PanelBridge} testid=${props.id}><${LayoutContext.Provider} value=${value}><${ListGroup} ...${props} /><//><//>`;
}

function listGroup<T>(field: any, editField: EditField, o: {
  id: string; label: string; tooltip?: string; items: T[]; write: (next: T[]) => void; blank: () => T;
  itemLabel: (item: T, i: number) => string; entries: (i: number, item: T) => any[];
}) {
  return {
    id: o.id,
    label: o.label,
    tooltip: o.tooltip,
    component: FgListGroup,
    items: o.items.map((item, i) => {
      const id = `${o.id}-${field.id}-${i}`;
      const entries = o.entries(i, item).map((e) => ({ ...e, id: `${id}-${e.spec?.id || e.idPart}` }));
      return {
        id, label: o.itemLabel(item, i), entries, autoFocusEntry: entries[0]?.id,
        remove: (event?: Event) => { event?.stopPropagation?.(); o.write(o.items.filter((_, j) => j !== i)); }
      };
    }),
    add: (event?: Event) => { event?.stopPropagation?.(); o.write([...o.items, o.blank()]); }
  };
}

// ---------- the option rules list (Dropdown+ static, radio, checklist) ----------

type Rule = { condition?: string; visible_options?: unknown[] };
const optionsOf = (field: any) => (field.type === 'dropdown' ? toOptions(dropdownConfig(field).static_values) : toOptions(field.values));

/** Checkboxes, one per option of the field: which options this rule shows. */
function VisibleOptionsEntry(props: { element: any; id: string; index: number; editField: EditField }) {
  const { element: field, id, index, editField } = props;
  const rules: Rule[] = configOf(field).conditional_rules || [];
  const chosen = (rules[index]?.visible_options || []).map(String);
  const toggle = (value: unknown) => {
    const v = String(value);
    const next = chosen.includes(v) ? chosen.filter((x) => x !== v) : [...chosen, v];
    const options = optionsOf(field);
    // Keep the option's own value type (numbers stay numbers).
    const typed = options.filter((o) => next.includes(String(o.value))).map((o) => o.value);
    setConfig(field, editField, { conditional_rules: rules.map((r, i) => (i === index ? { ...r, visible_options: typed } : r)) });
  };
  const options = optionsOf(field);
  return html`
    <div class="bio-properties-panel-entry fg-visible-options" data-entry-id=${id}>
      <div class="bio-properties-panel-label">Show these options</div>
      ${options.length ? options.map((o) => html`
        <label class="fg-visible-option"><input type="checkbox" checked=${chosen.includes(String(o.value))} onChange=${() => toggle(o.value)} /> ${o.label} <code>${String(o.value)}</code></label>`)
        : html`<div class="bio-properties-panel-description">Add options to the field first.</div>`}
    </div>`;
}

function optionRulesGroup(field: any, editField: EditField) {
  const rules: Rule[] = configOf(field).conditional_rules || [];
  return listGroup<Rule>(field, editField, {
    id: 'fg-option-rules',
    label: 'Option rules',
    tooltip: 'Show only some options while a FEEL condition is true. If rules exist and none matches, no option is shown: add a last rule with the condition true for a default.',
    items: rules,
    write: (next) => setConfig(field, editField, { conditional_rules: next }),
    blank: () => ({ condition: '', visible_options: [] }),
    itemLabel: (r, i) => (r.condition ? r.condition.replace(/^=/, '') : `Rule ${i + 1}`),
    entries: (i) => [
      entry(field, editField, {
        id: 'condition', kind: 'feel', label: 'When', tooltip: 'FEEL, e.g. =category = "hardware". The first rule that is true wins (or every true rule, if priority is off).',
        get: (f) => (configOf(f).conditional_rules || [])[i]?.condition ?? '',
        set: (f, edit, v) => setConfig(f, edit, { conditional_rules: (configOf(f).conditional_rules || []).map((r: Rule, j: number) => (j === i ? { ...r, condition: v } : r)) })
      }),
      { idPart: 'visible', component: VisibleOptionsEntry, index: i, editField, isEdited: () => true }
    ]
  });
}

const priorityEntry = (field: any, editField: EditField) => entry(field, editField, {
  ...cfgSpec('priority', 'checkbox', 'First matching rule wins', 'priority_mode'),
  get: (f) => configOf(f).priority_mode !== false,
  tooltip: 'On: only the first rule that is true counts. Off: the options of every true rule are shown together.'
});

// ---------- per type ----------

function dropdownGroups(field: any, editField: EditField) {
  const cfg = dropdownConfig(field);
  const options: any[] = [
    entry(field, editField, cfgSpec('source', 'select', 'Options come from', 'data_source', {
      options: () => [
        { value: 'manual', label: 'A static list' },
        { value: 'binding_value', label: 'A FEEL expression' },
        { value: 'api', label: 'The mock API' }
      ]
    })),
    entry(field, editField, cfgSpec('multi', 'checkbox', 'Allow several values', 'is_multi')),
    entry(field, editField, cfgSpec('searchable', 'checkbox', 'Searchable', 'is_searchable')),
    entry(field, editField, cfgSpec('placeholder', 'text', 'Placeholder', 'placeholder'))
  ];
  if (cfg.data_source === 'binding_value') {
    options.splice(1, 0, entry(field, editField, cfgSpec('binding', 'feel', 'Options expression', 'binding_expression', {
      tooltip: 'FEEL that gives a list: of texts, or of contexts with label and value. Example: =for t in teams return {label: t.name, value: t.id}'
    })));
  }
  if (cfg.data_source === 'api') {
    options.splice(1, 0,
      entry(field, editField, endpointSpec('endpoint')),
      entry(field, editField, cfgSpec('mega', 'checkbox', 'Large-list picker (dialog)', 'is_mega_dropdown', { tooltip: 'Open the options in a dialog with search and paging, for long lists.' }))
    );
  }
  if (cfg.data_source === 'manual' && (cfg.conditional_rules || []).length) options.push(priorityEntry(field, editField));
  const groups: any[] = [{ id: 'fg-dropdown', label: 'Options', entries: options }];

  if (cfg.data_source === 'manual') {
    const values = toOptions(cfg.static_values);
    groups.push(listGroup(field, editField, {
      id: 'fg-static-options', label: 'Static options', items: values,
      write: (next) => setConfig(field, editField, { static_values: next }),
      blank: () => ({ label: `Option ${values.length + 1}`, value: `option_${values.length + 1}` }),
      itemLabel: (o) => o.label || String(o.value),
      entries: (i) => (['label', 'value'] as const).map((k) => entry(field, editField, {
        id: k, kind: 'text', label: k === 'label' ? 'Label' : 'Value',
        get: (f) => String(toOptions(dropdownConfig(f).static_values)[i]?.[k] ?? ''),
        set: (f, edit, v) => setConfig(f, edit, { static_values: toOptions(dropdownConfig(f).static_values).map((o, j) => (j === i ? { ...o, [k]: v } : o)) })
      }))
    }));
    groups.push(optionRulesGroup(field, editField));
  }
  if (cfg.data_source === 'api') groups.push(...parentFilterGroups(field, editField));
  return groups;
}

function choiceGroups(field: any, editField: EditField) {
  const groups: any[] = [optionRulesGroup(field, editField)];
  if ((configOf(field).conditional_rules || []).length) groups.push({ id: 'fg-rule-matching', label: 'Rule matching', entries: [priorityEntry(field, editField)] });
  return groups;
}

function htmlGroups(field: any, editField: EditField) {
  return [{
    id: 'fg-html-data', label: 'Content from data', entries: [entry(field, editField, {
      id: 'content-key', kind: 'text', label: 'Data key', tooltip: 'If the form data has a text under this key, it replaces the content. It is still templated and sanitised.',
      get: (f) => f.key ?? '', set: (f, edit, v) => edit(f, ['key'], v || undefined)
    })]
  }];
}

function listGroups(field: any, editField: EditField) {
  const num = (id: string, label: string, key: string, d: number, tooltip: string) => entry(field, editField, {
    id, kind: 'number', label, tooltip,
    get: (f) => f[key] ?? d,
    set: (f, edit, v) => edit(f, [key], v === '' || v === null || v === undefined ? undefined : Number(v))
  });
  return [{
    id: 'fg-list-rows', label: 'Rows', entries: [
      num('min-rows', 'Minimum rows', 'minimumRepetitions', LIST_DEFAULTS.min, 'Remove is blocked at this number.'),
      num('max-rows', 'Maximum rows', 'maximumRepetitions', LIST_DEFAULTS.max, 'Add new is blocked at this number.')
    ]
  }];
}

function fileGroups(field: any, editField: EditField) {
  const v = (f: any) => f.validate || {};
  const setV = (f: any, edit: EditField, key: string, value: unknown) => edit(f, ['validate'], { ...v(f), [key]: value });
  const entries: any[] = [
    entry(field, editField, { id: 'max-files', kind: 'number', label: 'Most files', get: (f) => v(f).maxFileNumber ?? '', set: (f, e, x) => setV(f, e, 'maxFileNumber', x === '' ? undefined : Number(x)) }),
    entry(field, editField, { id: 'max-size', kind: 'number', label: 'Most MB in total', get: (f) => v(f).maxTotalSize ?? '', set: (f, e, x) => setV(f, e, 'maxTotalSize', x === '' ? undefined : Number(x)) }),
    entry(field, editField, {
      id: 'type-rule', kind: 'select', label: 'File types', get: (f) => v(f).attachedValidationType ?? '', set: (f, e, x) => setV(f, e, 'attachedValidationType', x),
      options: () => [{ value: '', label: 'Any type' }, { value: 'whitelist', label: 'Only these types' }, { value: 'blacklist', label: 'All but these types' }]
    })
  ];
  const mode = v(field).attachedValidationType;
  if (mode) {
    const key = mode === 'whitelist' ? 'whitelistAttachment' : 'blacklistAttachment';
    entries.push(entry(field, editField, { id: 'types', kind: 'text', label: 'Extensions', description: 'Comma separated, e.g. pdf, png, jpg', get: (f) => v(f)[key] ?? '', set: (f, e, x) => setV(f, e, key, x) }));
  }
  return [{ id: 'fg-files', label: 'Files', entries }];
}

/** Cascading: parent fields sent as filters to the mock API (Dropdown+ and Table+). */
function parentFilterGroups(field: any, editField: EditField) {
  const cfg: any = configOf(field);
  const endpoint = endpointByPath(cfg.api_endpoint);
  const filters: { fieldKey: string; filterKey: string }[] = cfg.filter_options || [];
  if (!endpoint?.filters.length) return [];
  const list = (f: any): { fieldKey: string; filterKey: string }[] => (configOf(f) as any).filter_options || [];
  return [listGroup(field, editField, {
    id: 'fg-parent-filters', label: 'Parent filters',
    tooltip: 'Cascading: the options depend on another field. The value of that field is sent as a filter; when it changes, this field is cleared.',
    items: filters,
    write: (next) => setConfig(field, editField, { filter_options: next }),
    blank: () => ({ fieldKey: '', filterKey: endpoint.filters[0].param }),
    itemLabel: (f) => (f.fieldKey ? `${f.fieldKey} → ${f.filterKey}` : 'New filter'),
    entries: (i) => [
      entry(field, editField, {
        id: 'parent', kind: 'select', label: 'Parent field',
        get: (f) => list(f)[i]?.fieldKey ?? '',
        set: (f, edit, v) => setConfig(f, edit, { filter_options: list(f).map((x, j) => (j === i ? { ...x, fieldKey: v } : x)) }),
        options: (f, editor) => [{ value: '', label: '(choose a field)' }, ...allComponents(editor?.getSchema?.()?.components || [])
          .filter((c: any) => c.key && c.id !== f.id).map((c: any) => ({ value: c.key, label: `${c.label || c.key} (${c.key})` }))]
      }),
      entry(field, editField, {
        id: 'param', kind: 'select', label: 'Sent as',
        get: (f) => list(f)[i]?.filterKey ?? '',
        set: (f, edit, v) => setConfig(f, edit, { filter_options: list(f).map((x, j) => (j === i ? { ...x, filterKey: v } : x)) }),
        options: () => endpoint.filters.map((p) => ({ value: p.param, label: `${p.param} (${p.label})` }))
      })
    ]
  })];
}

function tableGroups(field: any, editField: EditField) {
  const cfg = tableConfig(field);
  const entries: any[] = [
    entry(field, editField, cfgSpec('table-source', 'select', 'Rows come from', 'data_source', {
      options: () => [{ value: 'expression', label: 'A FEEL expression' }, { value: 'api', label: 'The mock API' }]
    }))
  ];
  if (cfg.data_source === 'api') {
    entries.push(entry(field, editField, endpointSpec('table-endpoint')));
  } else {
    entries.push(
      entry(field, editField, cfgSpec('table-rows', 'feel', 'Rows', 'rows_expression', { tooltip: 'FEEL that gives a list of contexts, e.g. =visits or =[{id: 1, name: "A"}]' })),
      entry(field, editField, cfgSpec('table-filter', 'feel', 'Show a row when', 'row_filter', { tooltip: 'Optional. FEEL with `row` in the context, e.g. =row.status = "open". Empty: every row.' }))
    );
  }
  entries.push(
    entry(field, editField, { ...cfgSpec('table-page', 'number', 'Rows per page', 'page_size'), get: (f) => tableConfig(f).page_size, set: (f, e, v) => setConfig(f, e, { page_size: v === '' || v == null ? TABLE_DEFAULTS.page_size : Number(v) }) }),
    entry(field, editField, { ...cfgSpec('table-search', 'checkbox', 'Searchable', 'searchable'), get: (f) => tableConfig(f).searchable !== false }),
    entry(field, editField, cfgSpec('table-select', 'select', 'Selection (the value)', 'select_mode', {
      options: () => [{ value: 'none', label: 'None' }, { value: 'single', label: 'One row' }, { value: 'multi', label: 'Several rows' }]
    })),
    entry(field, editField, cfgSpec('table-id', 'text', 'Row id key', 'id_key', { tooltip: 'The key of a row that is stored when it is selected.' }))
  );
  const columns = tableConfig(field).columns || [];
  return [
    { id: 'fg-table', label: 'Table', entries },
    listGroup(field, editField, {
      id: 'fg-table-columns', label: 'Columns', items: columns,
      write: (next) => setConfig(field, editField, { columns: next }),
      blank: () => ({ key: `column_${columns.length + 1}`, label: `Column ${columns.length + 1}` }),
      itemLabel: (c) => c.label || c.key,
      entries: (i) => (['label', 'key'] as const).map((k) => entry(field, editField, {
        id: `col-${k}`, kind: 'text', label: k === 'label' ? 'Header' : 'Row key',
        get: (f) => String(tableConfig(f).columns[i]?.[k] ?? ''),
        set: (f, edit, v) => setConfig(f, edit, { columns: tableConfig(f).columns.map((c, j) => (j === i ? { ...c, [k]: v } : c)) })
      }))
    }),
    ...(cfg.data_source === 'api' ? parentFilterGroups(field, editField) : [])
  ];
}

function gridGroups(field: any, editField: EditField) {
  const g = (f: any) => gridConfig(f);
  const setG = (f: any, edit: EditField, patch: Record<string, unknown>) => edit(f, ['grid_config'], { ...g(f), ...patch });
  const num = (id: string, label: string, key: 'min_rows' | 'max_rows', d: number) => entry(field, editField, {
    id, kind: 'number', label, get: (f) => g(f)[key] ?? d, set: (f, e, v) => setG(f, e, { [key]: v === '' || v == null ? d : Number(v) })
  });
  const check = (id: string, label: string, key: 'totals' | 'csv') => entry(field, editField, {
    id, kind: 'checkbox', label, get: (f) => !!g(f)[key], set: (f, e, v) => setG(f, e, { [key]: !!v })
  });
  const columns: GridColumn[] = g(field).columns || [];
  const colSet = (i: number, k: keyof GridColumn) => (f: any, e: EditField, v: any) => setG(f, e, { columns: (g(f).columns as GridColumn[]).map((c, j) => (j === i ? { ...c, [k]: v === '' ? undefined : v } : c)) });
  const colGet = (i: number, k: keyof GridColumn, d: any = '') => (f: any) => (g(f).columns as GridColumn[])[i]?.[k] ?? d;
  return [
    { id: 'fg-grid', label: 'Grid', entries: [num('grid-min', 'Minimum rows', 'min_rows', 0), num('grid-max', 'Maximum rows', 'max_rows', GRID_DEFAULTS.max_rows), check('grid-totals', 'Totals row (numbers)', 'totals'), check('grid-csv', 'CSV import and export', 'csv')] },
    listGroup<GridColumn>(field, editField, {
      id: 'fg-grid-columns', label: 'Columns', items: columns,
      write: (next) => setG(field, editField, { columns: next }),
      blank: () => ({ key: `column_${columns.length + 1}`, label: `Column ${columns.length + 1}`, type: 'text' }),
      itemLabel: (c) => `${c.label || c.key} · ${c.type || 'text'}`,
      entries: (i) => {
        const c = columns[i] || ({} as GridColumn);
        const list: any[] = [
          entry(field, editField, { id: 'col-label', kind: 'text', label: 'Header', get: colGet(i, 'label'), set: colSet(i, 'label') }),
          entry(field, editField, { id: 'col-key', kind: 'text', label: 'Key', get: colGet(i, 'key'), set: colSet(i, 'key') }),
          entry(field, editField, { id: 'col-type', kind: 'select', label: 'Type', get: colGet(i, 'type', 'text'), set: colSet(i, 'type'), options: () => ['text', 'number', 'date', 'select'].map((t) => ({ value: t, label: t })) })
        ];
        if (c.type === 'select') list.push(entry(field, editField, { id: 'col-options', kind: 'text', label: 'Options', description: 'Comma separated', get: colGet(i, 'options'), set: colSet(i, 'options') }));
        list.push(
          entry(field, editField, { id: 'col-required', kind: 'checkbox', label: 'Required', get: (f) => !!colGet(i, 'required', false)(f), set: (f, e, v) => colSet(i, 'required')(f, e, v ? true : undefined) }),
          entry(field, editField, { id: 'col-pattern', kind: 'text', label: 'Pattern (regular expression)', get: colGet(i, 'pattern'), set: colSet(i, 'pattern') }),
          entry(field, editField, { id: 'col-rule', kind: 'feel', label: 'Valid when', tooltip: 'FEEL with `value` (the cell) and `row`, e.g. =value <= row.planned', get: colGet(i, 'rule'), set: colSet(i, 'rule') }),
          entry(field, editField, { id: 'col-message', kind: 'text', label: 'Message', get: colGet(i, 'message'), set: colSet(i, 'message') })
        );
        return list;
      }
    })
  ];
}

function annotateGroups(field: any, editField: EditField) {
  const a = (f: any) => annotateConfig(f);
  const setA = (f: any, edit: EditField, patch: Record<string, unknown>) => edit(f, ['annotate_config'], { ...a(f), ...patch });
  const names: Record<Tool, string> = { pen: 'Pen', highlight: 'Highlighter', arrow: 'Arrow', rect: 'Box', ellipse: 'Ellipse', text: 'Text' };
  const entries: any[] = [
    entry(field, editField, { id: 'ann-source', kind: 'select', label: 'Picture comes from', get: (f) => a(f).image_source, set: (f, e, v) => setA(f, e, { image_source: v }),
      options: () => [{ value: 'upload', label: 'The user picks a file' }, { value: 'expression', label: 'A FEEL expression (URL or data: URI)' }] })
  ];
  if (a(field).image_source === 'expression') entries.push(entry(field, editField, { id: 'ann-expr', kind: 'feel', label: 'Picture', tooltip: 'FEEL that gives a URL or a data: URI, e.g. =photo', get: (f) => a(f).image_expression, set: (f, e, v) => setA(f, e, { image_expression: v }) }));
  entries.push(
    entry(field, editField, { id: 'ann-max', kind: 'number', label: 'Maximum marks', get: (f) => a(f).max_marks, set: (f, e, v) => setA(f, e, { max_marks: v === '' || v == null ? ANNOTATE_DEFAULTS.max_marks : Number(v) }) }),
    ...ALL_TOOLS.map((t) => entry(field, editField, {
      id: `ann-tool-${t}`, kind: 'checkbox', label: `Tool: ${names[t]}`,
      get: (f) => a(f).tools.includes(t),
      set: (f, e, on) => setA(f, e, { tools: ALL_TOOLS.filter((x) => (x === t ? !!on : a(f).tools.includes(x))) })
    }))
  );
  return [{ id: 'fg-annotate', label: 'Annotation', entries }];
}

const GROUPS: Record<string, (field: any, editField: EditField) => any[]> = {
  dropdown: dropdownGroups, radio: choiceGroups, checklist: choiceGroups, html: htmlGroups, dynamiclist: listGroups, fileupload: fileGroups, datatable: tableGroups, gridfield: gridGroups, imageannotate: annotateGroups
};

export class FieldsPropertiesProvider {
  static $inject = ['propertiesPanel'];
  constructor(propertiesPanel: { registerProvider(provider: unknown, priority?: number): void }) {
    propertiesPanel.registerProvider(this, 400);
  }
  getGroups(field: any, editField: EditField) {
    return (groups: any[]) => {
      const make = field && !Array.isArray(field) ? GROUPS[field.type] : null;
      if (!make) return groups;
      // After the field's own options (radio, checklist), else right after "General".
      const ids = groups.map((g) => g.id);
      const options = ['valuesSource', 'staticOptions', 'dynamicOptions'].map((id) => ids.indexOf(id)).filter((i) => i >= 0);
      const at = options.length ? Math.max(...options) : ids.indexOf('general');
      const next = groups.slice();
      next.splice(at >= 0 ? at + 1 : 0, 0, ...make(field, editField));
      return next;
    };
  }
}

export { DROPDOWN_DEFAULTS };
