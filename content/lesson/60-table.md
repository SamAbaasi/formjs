---
id: lesson/60-table
title: "Table"
kind: lesson
status: verified-against-source
order: 60
part: 9
tracks: []
minutes: 11
summary: "Table+ (datatable) is a new keyed type next to the built-in table, which has no value. Its rows come from a FEEL expression or the mock API; a FEEL row filter sees each row as `row`; search and paging work for both sources; the value is the selection (the ids of the selected rows, or one id). The production table replaced the built-in type, ran row rules with new Function, wrote errors with innerHTML and showed no rows while read-only."
keywords: [table, Table+, datatable, table_config, rows_expression, row_filter, row, select_mode, id_key, page_size, searchable, selection value, mock API, server paging, read-only, sanitizeValue, built-in table, keyed false, new Function, innerHTML]
sources:
  - type: source
    ref: "src/formjs/fieldTypes/table/render/TableFieldRenderer.js#L20"
    note: "the source registers its table under the built-in type name, table"
  - type: source
    ref: "src/formjs/fieldTypes/table/render/TableFieldRenderer.js#L612-L652"
    note: "its config makes table keyed, group selection, data_source manual with static_rows"
  - type: source
    ref: "src/formjs/fieldTypes/table/render/TableFieldRenderer.js#L252-L303"
    note: "manual tables: static rows, conditional rules, filter rules"
  - type: source
    ref: "src/formjs/components/FormStaticTable/FormStaticTable.tsx#L182-L191"
    note: "row conditions run with new Function over the form data"
  - type: source
    ref: "src/formjs/components/FormApiTable/FormApiTable.tsx#L127-L128"
    note: "fetchData returns at once while the table is disabled or read-only"
  - type: source
    ref: "src/formjs/fieldTypes/table/render/TableFieldRenderer.js#L136-L165"
    note: "setup and error messages are written with container.innerHTML, error.message included"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L5621-L5625"
    note: "the built-in Table.config: type table, keyed false, group presentation"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L6540-L6553"
    note: "FormFields.register overwrites the entry of a type"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L9904-L9920"
    note: "imported data goes through config.sanitizeValue"
  - type: source
    ref: "src/formjs/fields/datatable.ts#L23-L46 (Field Guide)"
    note: "TABLE_DEFAULTS and filterRows"
  - type: source
    ref: "src/formjs/fields/datatable.ts#L64-L95 (Field Guide)"
    note: "expression rows with the row filter; API rows with server search and paging, also while read-only"
  - type: source
    ref: "src/formjs/fields/datatable.ts#L103-L109 (Field Guide)"
    note: "toggle: the selection is the value, one id or a list of ids"
  - type: source
    ref: "src/formjs/fields/datatable.ts#L149-L163 (Field Guide)"
    note: "the config: name Table+, keyed, sanitizeValue by select_mode"
  - type: source
    ref: "src/formjs/fields/panel.ts#L309-L348 (Field Guide)"
    note: "the Table group changes with the source; Columns; Parent filters for the API"
  - type: sample
    ref: "src/samples/lessons/60-table-visits.form.json (Field Guide lesson sample)"
related: [reference/components, reference/feel-context, lesson/58-dropdown-five-data-sources, lesson/59-grid, lesson/10-values-onchange-and-value-shape]
lab:
  type: studio
  sample: 60-table-visits
  mode: extended
  select: visits_done
steps:
  - title: "Select two visits"
    text: 'In *Visits*, tick V-101, then V-103. The value of the field is the list of their ids.'
    check: { kind: data, field: visits_done, equals: ["V-101", "V-103"] }
  - title: "Let closed visits in"
    text: 'Tick *Show closed visits*. The row filter `=show_closed or row.status != "closed"` now keeps V-102 and V-105: 7 rows instead of 5.'
    check: { kind: data, field: show_closed, equals: true }
  - title: "Select one row only"
    text: 'In the panel, **Table** group, set **Selection (the value)** to **One row**. The preview loads again and `sanitizeValue` keeps the first id: `"V-101"`.'
    check: { kind: data, field: visits_done, equals: V-101 }
  - title: "Rows from the mock API"
    text: 'Set **Rows come from** to **The mock API** (endpoint `/assets`, 480 rows, 4 per page). Click › to see page 2, then pick AS-0006.'
    check: { kind: data, field: visits_done, equals: AS-0006 }
  - title: "Read-only still loads"
    text: 'Optional: in **Form Logics**, turn on **Read only**. The rows still load and you can page through them; only the selection is locked.'
---

# Table

Lesson 59's grid holds rows the user types. A table shows rows that already exist (visits, assets, sites) and lets the user pick some. Table+ is that field. This lesson shows where its rows come from and why its value is the selection.

## What you will do

- Select rows and read the value they give.
- Change the rows with a FEEL filter and with a field of the form.
- Switch the selection mode and the row source in the panel.

## A new type, not the built-in `table`

form-js 1.21.2 has a `table` field. It is a view: `keyed: false`, group `presentation` (upstream `@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L5621-L5625`). A field without a key has no value, so a selection has nowhere to go.

The production project registered its own renderer under the same name, `table` (`src/formjs/fieldTypes/table/render/TableFieldRenderer.js#L20`), and gave it `keyed: true` and group `selection` (`#L612-L652`). `register` simply overwrites the type (upstream `#L6540-L6553`), so every built-in table in every saved schema changed meaning.

Table+ is a new type, `datatable`. The built-in table keeps working, and the Palette shows both. Its config (`src/formjs/fields/datatable.ts#L149-L163`):

```js
DataTableField.config = {
  type: 'datatable', keyed: true, name: 'Table+', group: 'selection', emptyValue: null,
  sanitizeValue: ({ value, formField }) => tableConfig(formField).select_mode === 'multi'
    ? (Array.isArray(value) ? value : [])
    : (Array.isArray(value) ? value[0] ?? null : value ?? null)
};
```

## Where the rows come from

`table_config.data_source` picks one of two sources (`datatable.ts#L64-L95`):

- **`expression`**: `rows_expression` is FEEL that gives a list of contexts, here `=visits` from the form data. An optional `row_filter` runs once per row with `row` in the context, next to every form value. In the lab, `=show_closed or row.status != "closed"` reads a checkbox and the row.
- **`api`**: `api_endpoint` on the mock API, with search and paging on the server: one request per page. Parent filters work as in Dropdown+ (lesson 58).

`columns: [{ key, label }]` says what to show, and `id_key` (default `id`) which key of a row is stored. Search looks through the shown columns; for the API it is sent to the server.

The source had a manual source with static rows typed in the panel (`TableFieldRenderer.js#L252-L303`) and ran its row conditions with `new Function` over the form data (`src/formjs/components/FormStaticTable/FormStaticTable.tsx#L182-L191`). A FEEL list literal does the job of static rows, `=[{id: 1, name: "A"}]`, and FEEL runs no JavaScript.

## The value is the selection

`select_mode` says what the field holds:

| `select_mode` | Value | In the lab |
|---|---|---|
| `none` | nothing (`null`) | a plain list |
| `single` | one id | `"V-101"` |
| `multi` | a list of ids | `["V-101", "V-103"]` |

Changing the mode in the panel re-imports the form, and `sanitizeValue` makes the old value fit: a list becomes its first id. This is the same mechanism as Dropdown+ in lesson 10. When the source changes, old ids stay until the user picks again: the table does not know whether `"V-101"` exists on the API.

## Read-only still loads

A read-only table must still show what was chosen. The source's API table returned from `fetchData` at once while disabled or read-only (`src/formjs/components/FormApiTable/FormApiTable.tsx#L127-L128`), so a completed step showed an empty table. Table+ loads its rows in every state; read-only only blocks the selection (`datatable.ts#L91`, `#L105`).

Two smaller changes: the source wrote setup and error messages with `container.innerHTML`, `error.message` included (`TableFieldRenderer.js#L136-L165`), and Table+ renders text. And one Preact component serves both sources instead of three React tables.

## What to remember

- Do not take over a built-in type name to change its meaning; add a new type next to it.
- Rows come from FEEL or an API; a FEEL row filter sees `row` and the whole form.
- The value is the ids of the selection, shaped by `select_mode` and fixed by `sanitizeValue`; a read-only table still loads its rows.

## Next

[61 · Dynamic list with limits](/book/61-dynamic-list-with-limits): a built-in container with a minimum and a maximum. More table variants (server paging, cascading, read-only) are on [/components/table](/components/table).
