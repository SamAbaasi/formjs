---
id: issue/field-cannot-be-resized
title: "A field in the editor cannot be made wider"
kind: issue
status: verified-against-source
order: 50
area: Rendering
symptom: "You drag the handle of a field in the form editor and nothing happens. The same works in another row."
seen: "1 GitHub issue, open since 2023"
summary: "A row has 16 columns. If the fields of a row have fixed widths that add up to 16, none of them can grow, and the editor does not say why. Set Columns of the neighbour to Auto, then the drag works."
keywords: ["resize", "columns", "width", "16 columns", "layout", "row", "Auto", "drag handle", "New value exceeds the maximum", "side by side", "form editor"]
sources:
  - type: community
    ref: "Components with fixed columns width block other components in the same row from resizing (bpmn-io/form-js#607, open)"
    url: "https://github.com/bpmn-io/form-js/issues/607"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L6867-L6939 (FieldResizer: a width that is not allowed is ignored without a message)"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L668-L731 (FormLayoutValidator: 16 columns per row)"
related: [issue/drop-does-nothing-on-wide-screen, issue/two-form-editors-drag-two-elements]
---

# A field in the editor cannot be made wider

## What you see

Two fields stand side by side. You select the left one and drag its right edge. The field does not move, and there is no message. Making it smaller works.

## Why it happens

Each row has 16 columns. A field has either a fixed number of them or **Auto**, which means "share what is left".

If both fields have 8, the row is full. 9 + 8 is more than 16, so the editor ignores the drag. It does have a message for this, "New value exceeds the maximum of 16 columns per row", but shows it only for the **Columns** box in the properties panel.

You cannot see on the canvas which fields have a fixed width. And every drag makes the width fixed, so this happens sooner or later in most rows.

## The fix

Select the **neighbour** and set **Layout → Columns** to **Auto**. Now drag the first field: the neighbour gives up the space by itself.

A good habit is to leave one field per row on Auto.

If the editor is part of your own product, you can offer this as a button. The function sets all other fields of the row to Auto, and the user can undo it.

```js
// free-row.js
export function freeRow(editor, field) {
  const row = editor.get('formLayouter').getRowForField(field);
  for (const id of row.components) {
    const other = editor.get('formFieldRegistry').get(id);
    if (other !== field && other.layout?.columns) {
      editor.get('modeling').editFormField(other, 'layout', { ...other.layout, columns: null });
    }
  }
}
```

```js
const field = editor.get('selection').get();
if (field) freeRow(editor, field);
```

## How to check

In Chrome with form-js-editor 1.21.2 and 2.3.0, we dragged the same distance to the right:

| Row before | Row after the drag |
| --- | --- |
| 8 and 8 | 8 and 8 |
| 8 and Auto | 10 and Auto |

After `freeRow` on the first row, the drag gave 10 and Auto there too.

## Asked in the community

- [Components with fixed columns width block other components in the same row from resizing](https://github.com/bpmn-io/form-js/issues/607) (open)
