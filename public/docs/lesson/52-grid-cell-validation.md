---
id: lesson/52-grid-cell-validation
title: "Grid cell validation"
kind: lesson
status: article-differs-source-wins
order: 52
part: 7
minutes: 11
summary: "A grid column can be required, have a pattern and a FEEL rule that reads `value` (the cell) and `row` (the whole row). One function finds every bad cell; the renderer marks those cells, and a decorator on Form.js's validator turns them into one message for the grid, so a bad cell blocks the submit. The source kept column-major values and regex-only rules in a separate list."
keywords: [gridfield, grid, cell validation, column rule, Valid when, value, row, row.planned, pattern, required cell, Message, gridProblems, cells to fix, min_rows, At least N rows, validateFieldInstance, decorator, grid_config, validation_rules, __cols__order__, column-major, conditional rule, "Grid has N validation error(s)"]
sources:
  - type: article
    ref: "A2 Building your first custom field: the four-layer architecture"
    note: "source wins (blueprint §8): grid validation is a separate viewer module, not part of the render extension; the evaluator runs on every change"
  - type: source
    ref: "src/formjs/fields/grid.ts#L39-L54 (Field Guide)"
    note: "gridProblems: required, number, pattern, then the column's FEEL rule"
  - type: source
    ref: "src/formjs/fields/grid.ts#L107-L113, #L153-L160 (Field Guide)"
    note: "the renderer marks the bad cells once the grid was touched or has errors"
  - type: source
    ref: "src/formjs/fields/grid.ts#L199-L223 (Field Guide)"
    note: "GridValidation: decorates validateFieldInstance; At least N rows, and one N cells to fix message"
  - type: source
    ref: "src/formjs/fields/panel.ts#L350-L387 (Field Guide)"
    note: "the Grid group and the Columns list: Header, Key, Type, Required, Pattern, Valid when, Message"
  - type: source
    ref: "src/formjs/fields/index.ts#L52-L59 (Field Guide)"
    note: "the grid decorator is part of the viewer module only"
  - type: source
    ref: "src/formjs/extention/GridFieldValidation/GridFieldValidationEvaluator.js#L21-L36"
    note: "the source re-evaluated on every change: `changed` has no field"
  - type: source
    ref: "src/formjs/extention/GridFieldValidation/GridFieldValidationEvaluator.js#L127-L170"
    note: "rules from grid_config.validation_rules; one message, Grid has N validation error(s); the per-cell details are built and dropped"
  - type: source
    ref: "src/formjs/extention/GridFieldValidation/GridFieldValidationEvaluator.js#L227-L306"
    note: "two rule types, regex and conditional (a pattern when another column has a value); no numbers, no FEEL"
  - type: source
    ref: "src/formjs/extention/GridFieldValidation/GridFieldValidationEvaluator.js#L312-L355"
    note: "the source value is column-major, with a __cols__order__ list"
  - type: sample
    ref: "src/samples/lessons/52-grid-cells.form.json (Field Guide lesson sample)"
related: [article/02-custom-field-four-layers, reference/components, reference/validation, lesson/50-the-merge-errors-pattern, lesson/51-date-and-time-rules-in-feel, lesson/10-values-onchange-and-value-shape]
lab:
  type: studio
  sample: 52-grid-cells
  select: readings
steps:
  - title: "A grid with column rules"
    text: '*Meter readings* has three columns. *Asset* is required and must look like `AS-0001`; *Planned* is a required number; *Done* has no rule yet.'
  - title: "Add a rule to Done"
    text: 'In the Properties Panel, open **Columns**, then **Done · number**. In **Valid when**, type `value <= row.planned`. In **Message**, type `Done cannot be more than planned`.'
    check: { kind: schema, field: readings, path: grid_config.columns.2.rule, equals: "=value <= row.planned" }
  - title: "Break it in one cell"
    text: 'In the Preview, set *Done* in row 1 to `9` and leave the cell. Planned is 5. The cell turns red and the grid shows "1 cell to fix" before any Submit.'
    check: { kind: data, field: readings.0.done, equals: 9 }
  - title: "Submit"
    text: 'Click **Submit**. The grid blocks it with one message: the count, the first problem and its row.'
    check: { kind: submitErrors, includes: readings }
  - title: "Fix it and submit"
    text: 'Set the cell to `4` and click **Submit** again. No errors.'
    check: { kind: submitErrors, excludes: readings }
---

# Grid cell validation

A grid is one field with many cells. Form.js sees one value, an array of rows, and has no idea what a cell is. This lesson adds a rule to a column, breaks one cell and fixes it, and shows how a bad cell blocks the submit of the whole grid.

## What you will do

- Add a FEEL rule to a grid column that reads another cell of the same row.
- See the cell marked, and the grid message, without a Submit.
- Submit with a bad cell, then without one.

## A column's rules

The **Columns** list of a grid writes `grid_config.columns` (`src/formjs/fields/panel.ts#L350-L387`). Each column can have four checks, run in this order for every cell (`src/formjs/fields/grid.ts#L39-L54`):

| Entry | Schema key | A cell fails when |
|---|---|---|
| Required | `required: true` | it is empty |
| Type `number` | `type: "number"` | it holds something that is not a number |
| Pattern (regular expression) | `pattern` | its text does not match |
| Valid when | `rule` (FEEL) | the rule is not `true` |

An empty cell is checked only by Required; the other three skip it. A cell reports one problem, the first it fails. **Message** is shared by the pattern and the rule of that column. Without it you get "Asset has the wrong format" or "Done: value <= row.planned is not true".

In **Valid when**, `value` is the cell and `row` is the whole row, so `row.planned` reads the *Planned* cell of the same row. The rest of the form is there too: `=value <= max_per_visit` would read a field outside the grid.

Note the difference from lesson 51: a grid rule passes only on `true`. A rule that gives `null` (say `row.planned` is empty) fails the cell. A date rule passes on `null`.

## One list of problems, two uses

`gridProblems` returns every bad cell. Two places call it:

- **The renderer** marks the bad cells and counts them in the bar under the grid, "1 cell to fix" (`src/formjs/fields/grid.ts#L107-L113`, `#L153-L160`). It waits until the grid was touched or has an error, so a new form is not red all over.
- **The validator decorator** adds one message to the grid's own errors (`#L199-L223`):

```ts
validator.validateFieldInstance = (instance, value) => {
  const errors = original(instance, value) || [];
  const field = fields.get(instance.id);
  if (field?.type !== 'gridfield' || field.disabled) return errors;
  const problems = gridProblems(columns, asRows(value), rule);
  if (asRows(value).length < min) errors.push(`At least ${min} rows`);
  if (problems.length) errors.push(`${problems.length} cells to fix: ${problems[0].message} (row ${problems[0].row + 1})`);
  return errors;
};
```

That is the merge-errors pattern from lesson 50. Because the change caller runs it too, the grid shows its message as soon as you leave a bad value, and the submit sees the same message. Form.js knows nothing about cells; it only sees that the grid has errors.

The decorator is in the viewer module only (`src/formjs/fields/index.ts#L52-L59`). The editor's canvas never validates.

## The source

The original grid stored its value **by column**, not by row (`src/formjs/extention/GridFieldValidation/GridFieldValidationEvaluator.js#L312-L355`):

```json
{ "asset": ["AS-0001", "AS-0002"], "planned": [5, 2], "__cols__order__": ["asset", "planned"] }
```

Its rules were a separate list, `grid_config.validation_rules`, each naming the columns it applies to (`#L227-L306`). There were two types: `regex` (with `isRequired`) and `conditional` (a pattern that applies when another column has a given value). There were no number checks and no FEEL, so "done ≤ planned" could not be written. The evaluator ran on every change, because `changed` never names a field (`#L21-L36`). It wrote one message, "Grid has 2 validation error(s)". It also built a per-cell list, then dropped it (`#L159-L170`). The user saw the count, not the cell.

Article 2 puts the grid evaluator and validator in the grid's render extension. In the source they are a separate module, loaded only in the viewer, and the Field Guide does the same.

## What to remember

- A column can have Required, a number type, a pattern and a FEEL rule with `value` and `row`; only `true` passes a rule.
- One list of bad cells drives both the red cells and the grid's single message.
- That message joins Form.js validation through a decorator on the validator, so a bad cell blocks the submit.

## Next

[53 · Data adapters and a mock API](/book/53-data-adapters-and-a-mock-api): where the options of a Dropdown+ come from.
