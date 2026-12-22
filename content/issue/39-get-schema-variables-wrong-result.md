---
id: issue/get-schema-variables-wrong-result
title: "getSchemaVariables returns disabled fields or throws \"depthOffsets.reduce is not a function\""
kind: issue
status: verified-against-source
order: 39
area: FEEL
symptom: "getSchemaVariables(schema, { inputs: false }) lists disabled fields that are never submitted, or throws depthOffsets.reduce is not a function."
seen: "2 GitHub issues and 1 forum thread, 2023 to 2026"
summary: "getSchemaVariables also returns disabled fields, which submit() leaves out. Remove them from a copy of the schema first, and pass inputs: false."
keywords: ["getSchemaVariables", "depthOffsets.reduce is not a function", "inputs: false", "outputs", "variables", "disabled field", "form variables", "schema keys", "list of keys", "constructor", "valueOf"]
sources:
  - type: community
    ref: "Disabled fields are in the result of getSchemaVariables (bpmn-io/form-js#777, open)"
    url: "https://github.com/bpmn-io/form-js/issues/777"
  - type: community
    ref: "getSchemaVariables throws on a template path like x.constructor (bpmn-io/form-js#1598, open)"
    url: "https://github.com/bpmn-io/form-js/issues/1598"
  - type: community
    ref: "Get the form variables of one type (forum.bpmn.io)"
    url: "https://forum.bpmn.io/t/formjs-how-to-get-a-special-type-form-variables/13794"
    note: "unverified: read from a search excerpt only; a secondary source, no claim on this page rests on it"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L6803-L6875 (getSchemaVariables)"
related: [issue/values-missing-at-submit, lesson/54-what-actually-gets-submitted, issue/disabled-readonly-no-effect]
---

# getSchemaVariables returns disabled fields or throws "depthOffsets.reduce is not a function"

## What you see

- You use `getSchemaVariables(schema, { inputs: false })` to know what a form will submit. The list has disabled fields, but `submit()` does not send them.
- The call throws `TypeError: depthOffsets.reduce is not a function`, and you get no variables at all.

## Why it happens

The function reads the schema, not a running form. It collects the key of every field and does not look at `disabled`. Fields with a `hide` condition are also in the list. That is right, because they may be shown later.

The error comes from a template such as `{{ order.constructor }}` or `{{ order.valueOf }}`. The code looks up each part of the path in a plain object, and these names exist on every JavaScript object. This was reported for 2.2.3. It still happens in 2.3.0, and in 1.21.2 too.

## The fix

Remove the disabled fields first:

```js
// submitted-variables.js
import { getSchemaVariables } from '@bpmn-io/form-js-viewer';

function withoutDisabled(node) {
  if (!node.components) return node;
  return {
    ...node,
    components: node.components.filter((c) => !c.disabled).map(withoutDisabled)
  };
}

export function submittedVariables(schema) {
  return getSchemaVariables(withoutDisabled(schema), { inputs: false });
}
```

In our test, `inputs: false` also avoided the crash. If you need the inputs too, rename the field that is called `constructor` or `valueOf` in your data.

- form-js does not evaluate `disabled`. A text such as `"disabled": "=x > 1"` counts as true, so `submit()` always leaves that field out, and so does this function. See [The field is disabled as soon as any rule is typed](/issues/expression-in-static-flag).
- A field that your own code disables while the form is open stays in the list, because the schema does not know about it.
- Read-only fields stay in the list, because they are submitted.
- Your own field types must be passed in, or they are left out: `getSchemaVariables(schema, { formFields, inputs: false })`.

To get the keys of one type, for example all date fields, walk through the schema:

```js
// keys-of-type.js
export function keysOfType(schema, type) {
  return (schema.components || []).flatMap((c) =>
    c.type === type ? [c.key] : keysOfType(c, type)
  );
}
```

This gives the key inside its group, without the path of the group.

## How to check

Compare the list with `Object.keys(form.submit().data)` for a form with one disabled field. We ran both cases on form-js 2.3.0.

## In this site

[What actually gets submitted](/book/54-what-actually-gets-submitted) explains the rules for disabled, read-only and hidden fields.

## Asked in the community

- [Disabled fields are in the result of getSchemaVariables](https://github.com/bpmn-io/form-js/issues/777) (open)
- [getSchemaVariables throws on a template path like x.constructor](https://github.com/bpmn-io/form-js/issues/1598) (open)
- [Get the form variables of one type](https://forum.bpmn.io/t/formjs-how-to-get-a-special-type-form-variables/13794) (forum thread, state not checked)
