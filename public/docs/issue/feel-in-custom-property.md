---
id: issue/feel-in-custom-property
title: "A FEEL expression in a custom property shows up as plain text"
kind: issue
status: verified-against-source
order: 21
area: FEEL
symptom: "A custom property set to =amount * 2 reaches the renderer as the string \"=amount * 2\", or an expression inside a dynamic list sees the wrong data."
seen: "2 GitHub issues, 2025 to 2026, and 3 FEEL context fixes in the changelog"
summary: "form-js evaluates FEEL only in a fixed list of built-in properties; a custom key arrives exactly as written. Evaluate it in the renderer with useExpressionEvaluation or useTemplateEvaluation, and inside a dynamic list read the row with this."
keywords: [FEEL, custom property, useExpressionEvaluation, useTemplateEvaluation, useSingleLineTemplateEvaluation, EXPRESSION_PROPERTIES, TEMPLATE_PROPERTIES, LocalExpressionContext, this, parent, "=expression", template, "{{ }}", dynamic list, group, raw string, not evaluated]
sources:
  - type: community
    ref: "FEEL in dynamic lists and groups with a path: the reporter's own expression was the issue (bpmn-io/form-js-examples#16, 2025)"
    url: "https://github.com/bpmn-io/form-js-examples/issues/16"
  - type: community
    ref: "1.21.0 evaluated hide conditions on the editor canvas with empty data, fixed in 1.21.1 (bpmn-io/form-js#1489, 2026)"
    url: "https://github.com/bpmn-io/form-js/issues/1489"
  - type: community
    ref: "form-js CHANGELOG: FEEL context fixes in 1.7.3 (this in dynamic lists), 1.8.5 (local context in validation) and 1.8.8 (parent context chain) (bpmn-io/form-js)"
    url: "https://github.com/bpmn-io/form-js/blob/develop/packages/form-js/CHANGELOG.md"
    note: "the changelog does not say when the hooks were first exported; in the repository, the viewer's render index exports them from tag v1.5.0 on"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L6766-L6767 (EXPRESSION_PROPERTIES and TEMPLATE_PROPERTIES: the properties form-js evaluates)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L1011-L1036, #L1058-L1062 (useExpressionEvaluation: evaluates an expression in the LocalExpressionContext, returns other values as they are)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L8019-L8027 (a dynamic list row: data stays the root data, this is the row, parent the level above, i the row indexes)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L10313 (exports useExpressionEvaluation, useTemplateEvaluation, useSingleLineTemplateEvaluation)"
  - type: source
    ref: "src/formjs/fields/core.ts#L60-L68 (useFeel) (Field Guide)"
related: [lesson/30-what-formjs-does-natively-with-feel, reference/feel-context, issue/feel-context-types, issue/expression-in-static-flag]
---

# A FEEL expression in a custom property shows up as plain text

## What you see

- You add a custom property, say `maxRating`, and set it to `=limit + 1` in the panel. The renderer receives the string `"=limit + 1"`.
- A custom message with `{{ name }}` shows the braces.
- Inside a dynamic list, an expression that reads a sibling field gives `null`.

## Why it happens

form-js evaluates FEEL only for a fixed list of its own properties: `EXPRESSION_PROPERTIES` (for example `label`, `readonly`, `conditional.hide`, `validate.min`, `valuesExpression`) and `TEMPLATE_PROPERTIES` for `{{ }}` templates. A key you invent is not on either list. It reaches your renderer exactly as stored.

The hooks that do the work are exported from the viewer: `useExpressionEvaluation`, `useTemplateEvaluation` and `useSingleLineTemplateEvaluation`. They read the field's `LocalExpressionContext`. Inside a dynamic list row, plain names still read the root data. The row itself is `this`, the level above is `parent`, and `i` holds the row indexes. So a sibling field of the same row is `=this.amount`, not `=amount`; the second gives `null`. A hand-built context has none of these. In form-js-examples#16, FEEL in a dynamic list and in a group with a path gave nothing; the reporter fixed it by qualifying the name in the expression.

The editor canvas is a special case. form-js 1.21.0 evaluated `conditional.hide` on the editor canvas, with empty data, so fields vanished there; 1.21.1 fixed it (form-js#1489). The editor has the expression language service, so `useExpressionEvaluation` runs on the canvas too, on empty data. `useTemplateEvaluation` does not evaluate there: the canvas shows the text with its braces.

## The fix

Evaluate your own keys in the renderer, with the form-js hooks:

```js
import { useExpressionEvaluation, useTemplateEvaluation } from '@bpmn-io/form-js-viewer';

function Rating(props) {
  const { field, value, onChange } = props;
  const max = useExpressionEvaluation(field.maxRating ?? 5);           // "=limit + 1" → a number
  const hint = useTemplateEvaluation(field.hint || '');                // "{{ name }}" → text
  // …render with max and hint
}
```

Hooks give the evaluated value at render time. If the value must change data (write a field, lock a field), use a runtime rule instead, with the guards from [A changed listener that writes state runs forever](/issues/changed-setstate-loop).

## How to check

Set the custom property to `=1 + 1`: the renderer receives `2`. Put the field into a dynamic list and refer to a field of the same row with `=this.<key>`: each row gets its own result. We ran both checks in Chrome with form-js 2.3.0.

## In this site

`useFeel` in `src/formjs/fields/core.ts` evaluates custom keys with the Form Logics context (host keys, `record`, `now()`, `today()`) when it is loaded. That context is built from the root data, not from the list row; [What Form.js does natively with FEEL](/book/30-what-formjs-does-natively-with-feel) shows the built-in side.

## Asked in the community

- [Feel Expressions in Camunda DynamicLists & Groups](https://github.com/bpmn-io/form-js-examples/issues/16) (closed)
- [Visibility conditions evaluate in editor, hiding fields from the canvas](https://github.com/bpmn-io/form-js/issues/1489) (closed)
