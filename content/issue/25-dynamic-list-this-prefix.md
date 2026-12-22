---
id: issue/dynamic-list-this-prefix
title: "{{field}} is empty inside a dynamic list, but {{this.field}} works"
kind: issue
status: verified-against-source
order: 25
area: FEEL
symptom: "In a dynamic list, a text like {{title}} or an expression like =qty * 2 shows nothing, although the row has that field."
seen: "2 GitHub issues and 1 forum thread, 2025 to 2026"
summary: "Inside a dynamic list, a plain name reads the root of the form data. Write this.field for the same row, and parent.field for one level up."
keywords: ["dynamic list", "dynamiclist", "this", "parent", "i", "row index", "{{this.field}}", "template", "FEEL", "same row", "same index", "group path", "nested"]
sources:
  - type: community
    ref: "Text template in a dynamic list needs the this. prefix (bpmn-io/form-js#1496, open)"
    url: "https://github.com/bpmn-io/form-js/issues/1496"
  - type: community
    ref: "FEEL expressions in dynamic lists and groups (bpmn-io/form-js-examples#16, closed)"
    url: "https://github.com/bpmn-io/form-js-examples/issues/16"
  - type: community
    ref: "Reference elements of the same row in a FEEL expression (forum.camunda.io)"
    url: "https://forum.camunda.io/t/dynamic-list-how-to-reference-elements-of-the-same-index-in-a-feel-expression/59261"
    note: "unverified: read from a search excerpt only; a secondary source, no claim on this page rests on it"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L1011-L1020 (buildExpressionContext adds this, parent and i to the form data)"
related: [lesson/47-groups-dynamic-lists-and-scope, issue/rules-skip-nested-fields, issue/feel-in-custom-property]
---

# {{field}} is empty inside a dynamic list, but {{this.field}} works

## What you see

The data is `{ articles: [{ title: 'Hello' }] }` and the dynamic list has the path `articles`.

- `{{title}}` shows nothing.
- `{{this.title}}` shows Hello.
- Worse: if the form also has a `title` at the top level, `{{title}}` shows that one in every row.

## Why it happens

A template or FEEL expression is always evaluated with the whole form data. A row adds three special names on top: `this` (the row), `parent` (one level up) and `i` (the row number). The fields of the row are not copied to the top, because they could hide a field with the same name.

A group with a path follows the same rule. With the path `address`, write `{{address.street}}`.

## The fix

| You want | Write |
| --- | --- |
| A field of the same row | `{{this.title}}`, `=this.qty * 2` |
| A field at the top of the form | `{{title}}` |
| A field of the outer list | `{{parent.name}}` |
| The row number, from 1 | `{{i[1]}}` |
| A sum over all rows, outside the list | `=sum(for r in rows return r.qty * r.price)` |
| A field in a group with a path | `{{address.street}}` |

The same names work in a row's conditions and limits:

```json
{
  "type": "number",
  "key": "qty",
  "label": "Quantity",
  "validate": { "max": "=this.stock" },
  "conditional": { "hide": "=this.stock = 0" }
}
```

A hidden field has no value. If this condition hides `qty` in one row, the sum in the table above is `null`. Then write `=sum(for r in rows return if r.qty = null then 0 else r.qty * r.price)`.

## How to check

Give two rows different values and add a text with `{{i[1]}}: {{this.title}}`. Every row must show its own number and title. We ran every line of the table, the limit and the sum with a hidden field in Chrome with form-js 2.3.0.

## In this site

[Groups, dynamic lists and scope](/book/47-groups-dynamic-lists-and-scope) explains how the rules on this site find the right row.

## Asked in the community

- [Text template in a dynamic list needs the this. prefix](https://github.com/bpmn-io/form-js/issues/1496) (open)
- [FEEL expressions in dynamic lists and groups](https://github.com/bpmn-io/form-js-examples/issues/16) (closed)
- [Reference elements of the same row in a FEEL expression](https://forum.camunda.io/t/dynamic-list-how-to-reference-elements-of-the-same-index-in-a-feel-expression/59261) (forum thread, state not checked)
