---
id: lesson/59-grid
title: "Grid"
kind: lesson
status: verified-against-source
order: 59
part: 9
tracks: []
minutes: 12
summary: "The Grid (gridfield) is a new keyed type whose value is a list of rows. Columns are typed (text, number, date, select) and carry their own rules; one function finds the bad cells, so the grid marks them and form-js blocks Submit with the same answer. New rows go to the bottom, a totals row adds number columns, and CSV goes in and out with a guard against formulas. The production grid stored columns instead of rows, put new rows on top, checked rules with regular expressions only and exported xlsx without a guard."
keywords: [grid, gridfield, grid_config, columns, rows, row-major, column-major, cell rules, FEEL rule, value and row, required cell, pattern, totals, min_rows, max_rows, CSV, formula injection, validateFieldInstance, GridValidation, FilePicker.config]
sources:
  - type: source
    ref: "src/formjs/fieldTypes/gridField/render/Gridfield.js#L741-L753"
    note: "the source's config spreads FilePicker.config: keyed, group basic-input, emptyValue null, no grid_config defaults"
  - type: source
    ref: "src/formjs/fieldTypes/gridField/render/Gridfield.js#L757-L775"
    note: "rowsToValueFormat: the value is column-major, { [column]: [...], __cols__order__: [...] }"
  - type: source
    ref: "src/formjs/fieldTypes/gridField/render/Gridfield.js#L288-L300"
    note: "addRow puts the new row on top"
  - type: source
    ref: "src/formjs/fieldTypes/gridField/render/Gridfield.js#L58-L81"
    note: "grid_config: grid_columns is a comma list of names; validation_rules; dynamic_grid for imported columns"
  - type: source
    ref: "src/formjs/fieldTypes/gridField/render/Gridfield.js#L101-L185"
    note: "validateCell: regex rules and conditional rules (a reference column and a pattern), in the renderer"
  - type: source
    ref: "src/formjs/fieldTypes/gridField/render/Gridfield.js#L516-L545"
    note: "xlsx export with exceljs: cells written as they are"
  - type: source
    ref: "src/formjs/fieldTypes/gridField/render/Gridfield.js#L821-L845"
    note: "CSV import splits each line on every comma"
  - type: source
    ref: "src/formjs/extention/GridFieldValidation/GridFieldValidationEvaluator.js#L159-L170"
    note: "the evaluator gives one message per grid"
  - type: source
    ref: "src/formjs/fields/grid.ts#L28-L54 (Field Guide)"
    note: "GridColumn, GRID_DEFAULTS, gridProblems: required, number, pattern, then the FEEL rule with value and row"
  - type: source
    ref: "src/formjs/fields/grid.ts#L56-L89 (Field Guide)"
    note: "toCsv with the formula guard, parseCsv with quotes, fromCsv matched by key or label"
  - type: source
    ref: "src/formjs/fields/grid.ts#L93-L137 (Field Guide)"
    note: "GridField: rule context, setCell keeps numbers numbers, add at the bottom up to max_rows, remove down to min_rows, totals"
  - type: source
    ref: "src/formjs/fields/grid.ts#L182-L196 (Field Guide)"
    note: "the config: name Grid, keyed, emptyValue [], sanitizeValue keeps row objects, create with two columns"
  - type: source
    ref: "src/formjs/fields/grid.ts#L198-L224 (Field Guide)"
    note: "GridValidation decorates validator.validateFieldInstance: the same problems block Submit; hidden and disabled grids are skipped"
  - type: source
    ref: "src/formjs/fields/panel.ts#L350-L387 (Field Guide)"
    note: "the Grid and Columns groups; one list item per column"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L5922-L5931"
    note: "FilePicker.config: keyed true, group basic-input, emptyValue null"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L9904-L9920"
    note: "imported data goes through config.sanitizeValue; an empty field gets emptyValue"
  - type: sample
    ref: "src/samples/lessons/59-grid-work-log.form.json (Field Guide lesson sample)"
related: [reference/components, reference/validation, article/16-excel-import-export, lesson/10-values-onchange-and-value-shape, lesson/58-dropdown-five-data-sources, lesson/60-table]
lab:
  type: studio
  sample: 59-grid-work-log
  mode: extended
  select: work_log
steps:
  - title: "Submit with a bad cell"
    text: 'Row 2 of *Work log* has 14 hours; its column rule is `=value <= 12`. Click **Submit**. The form is refused and the grid says which cell to fix.'
    check: { kind: submitErrors, includes: work_log }
  - title: "Fix the cell"
    text: 'Set *Hours* in row 2 to `8`. The red cell clears and the total below the grid becomes 11.'
    check: { kind: data, field: work_log.1.hours, equals: 8 }
  - title: "Add a row"
    text: 'Click **+ Add row**. The new row goes to the bottom. Type `Report` as its *Task*.'
    check: { kind: data, field: work_log.2.task, equals: Report }
  - title: "Make Day required"
    text: 'In the panel, open **Columns**, then *Day · date*, and tick **Required**. Row 3 has no day: its cell turns red.'
    check: { kind: schema, field: work_log, path: grid_config.columns.1.required, equals: true }
  - title: "Submit a clean grid"
    text: 'Give row 3 a *Day* and click **Submit** again: no errors.'
    check: { kind: submitErrors, excludes: work_log }
---

# Grid

A grid is a small spreadsheet inside a form: a work log, a parts list, a measurement table. Each row is an answer and each column has a type. This lesson looks at the Field Guide Grid: the shape of its value, where its rules run, and what changed from the production grid.

## What you will do

- Submit a grid with a bad cell and see form-js refuse it.
- Fix the cell, add a row, and make a column required in the panel.
- Submit again with no errors.

## The value is a list of rows

The Grid is a new keyed type, `gridfield`. Its value is what you would write by hand:

```json
"work_log": [
  { "task": "Replace switch", "hours": 3, "day": "2026-03-02" },
  { "task": "Cabling", "hours": 8, "day": "2026-03-03" }
]
```

The config says so: `emptyValue: []`, and `sanitizeValue` keeps only row objects when data is imported (`src/formjs/fields/grid.ts#L182-L196`; form-js calls it for incoming data, upstream `@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L9904-L9920`). A number column stores numbers: `setCell` turns `"8"` into `8` (`grid.ts#L116-L119`). That is why step 2 checks `work_log.1.hours` for the number `8`.

The production grid stored the same table by **column**, with an order key (`src/formjs/fieldTypes/gridField/render/Gridfield.js#L757-L775`):

```json
"work_log": { "task": ["Replace switch", "Cabling"], "hours": ["3", "14"], "__cols__order__": ["task", "hours"] }
```

A process that reads row 2 has to zip the columns again, and every cell is text. Its config spread `FilePicker.config` (`Gridfield.js#L741-L753`), so it inherited `emptyValue: null` and a `create` without any grid settings (upstream `#L5922-L5931`). The Field Guide config is written for the grid, and `create` adds two columns so a grid dropped from the Palette is usable at once.

## Columns and their rules

`grid_config.columns` lists the columns. Each has a `key`, a `label`, a `type` (`text`, `number`, `date`, `select` with comma-separated `options`), and up to three rules: `required`, a `pattern` (a regular expression) and a FEEL `rule` with `value` (the cell) and `row` (its row) in the context, for example `=value <= row.planned`. The panel shows one list item per column, "Day · date", with all of these entries (`src/formjs/fields/panel.ts#L350-L387`).

One function finds every bad cell (`grid.ts#L39-L54`). It is used twice:

1. The renderer marks the cells and counts them ("1 cell to fix").
2. `GridValidation` wraps form-js's own `validator.validateFieldInstance` and adds one message per grid (`grid.ts#L198-L224`). Submit is refused like for any other field, and a hidden or disabled grid is skipped.

The source checked rules in the renderer with its own code (`Gridfield.js#L101-L185`) and again in an evaluator that gave one message per grid (`GridFieldValidationEvaluator.js#L159-L170`). Its rules were regular expressions, plus a "when column X has value Y, match this pattern" form. A FEEL rule covers both and can compare two cells. Lesson 52 (Grid cell validation) goes into the validator.

## Rows: bottom, limits, totals

- **+ Add row** appends at the bottom, up to `max_rows`; × is disabled at `min_rows` (`grid.ts#L120-L121`). The source added new rows on **top** (`Gridfield.js#L288-L300`), so the row you just added was row 1.
- With `totals: true` a Σ row adds every number column (`grid.ts#L137`).
- A read-only or disabled grid has no inputs to change, no Add and no Remove, but Export still works.

## CSV in and out

Import matches the header row to column keys or labels, turns numbers into numbers, and stops at `max_rows`. Export writes a cell that starts with `=`, `+`, `-` or `@` with a leading `'`, so a spreadsheet shows it as text instead of running it as a formula; import removes that quote again (`grid.ts#L56-L89`). The parser handles quoted commas and quotes.

The source exported xlsx with a spreadsheet library and wrote cells as they were (`Gridfield.js#L516-L545`), and its CSV import split each line on every comma, so a quoted `"Smith, J."` became two cells (`Gridfield.js#L821-L845`). The Field Guide leaves xlsx out: no spreadsheet library in the browser bundle.

## What to remember

- Store a grid row by row, with typed cells; it is the shape a process and FEEL can read.
- Write a cell rule once and run it in the renderer and in form-js validation, so the red cell and the refused Submit always agree.
- Guard CSV export against formulas, and parse CSV with quotes.

## Next

[60 · Table](/book/60-table): rows you select instead of rows you type. More grid variants (CSV, read-only) are on [/components/grid](/components/grid). If a custom rule runs but no error shows, read [the validation issue](/issues/06-custom-validation-errors-not-shown).
