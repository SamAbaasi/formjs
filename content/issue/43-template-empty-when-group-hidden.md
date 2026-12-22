---
id: issue/template-empty-when-group-hidden
title: "A text shows a warning sign instead of the value when a group is hidden"
kind: issue
status: verified-against-source
order: 43
area: Lock & visibility
symptom: "A Text or HTML component shows a value such as {{request.profile.displayName}}. When a group that has the same path is hidden, a warning sign appears instead of the value."
seen: "1 GitHub issue in the Camunda Modeler project, 2026"
summary: "Hide if on a group with a path also removed its data for every other component. form-js 2.0.2 fixed this: the text now falls back to the initial value. In older versions, give the text its own variable outside that path."
keywords: ["{{SIGN}}", "warning sign", "template", "HTML component", "text component", "hidden group", "path", "nested variable", "conditional.hide", "Hide if", "displayName", "value disappears"]
sources:
  - type: community
    ref: "HTML component cannot resolve nested variable when related group is hidden (camunda/camunda-modeler#6219, closed: fixed in form-js 2.0.2)"
    url: "https://github.com/camunda/camunda-modeler/issues/6219"
  - type: upstream
    ref: "form-js changelog, 2.0.2: keep nested data available to other components while a sibling group is hidden"
    url: "https://github.com/bpmn-io/form-js/blob/develop/packages/form-js/CHANGELOG.md"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L1401-L1415 (useFilteredFormData merges the visible data over the initial data)"
related: [issue/rules-skip-nested-fields, issue/values-missing-at-submit, lesson/47-groups-dynamic-lists-and-scope]
---

# A text shows a warning sign instead of the value when a group is hidden

## What you see

The form has a group with the path `request.profile` and a field `displayName` in it. Somewhere else, an HTML or Text component shows `{{request.profile.displayName}}`.

While the group is visible, the text is right. When **Hide if** hides the group, a warning sign stands where the value was.

## Why it happens

Hide if does more than hide. The values of hidden fields leave the data, for the submit and also for expressions and templates. That is by design, as with an HTML form.

Older versions then filled the gaps from the initial data, but only at the top level. If any other field also lives under `request`, the whole `request` object of the initial data was replaced, and `profile` was missing. Without such a second field, the text was right, so the problem seems to come and go.

## The fix

**Upgrade to form-js 2.0.2 or newer.** The initial data is now merged at every level.

**On an older version:** give the text its own variable at the top level when you open the form. No group can remove it.

```js
await form.importSchema(schema, {
  ...data,
  profileName: data.request.profile.displayName
});
```

Then use `{{profileName}}` in the text.

**One thing stays, also in 2.3.0:** the text falls back to the **initial** value, not to what the user typed. If the user changes the name and the group is hidden after that, the text shows the old name. When the group comes back, the new name is there again.

## How to check

We opened the same form in Chrome with the group hidden. A second field had the key `request.id`.

| | form-js 1.21.2 | form-js 2.3.0 |
| --- | --- | --- |
| `{{request.profile.displayName}}` | warning sign | `Example` |
| `{{profileName}}` | `Example` | `Example` |
| `request.profile` in the submit data | not there | not there |

If you need the hidden values at submit, see [Values are missing at submit](/issues/values-missing-at-submit).

## Asked in the community

- [HTML component cannot resolve nested variable when related group is hidden](https://github.com/camunda/camunda-modeler/issues/6219) (closed: fixed in form-js 2.0.2)
