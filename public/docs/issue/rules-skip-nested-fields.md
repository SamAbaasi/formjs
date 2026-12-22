---
id: issue/rules-skip-nested-fields
title: "Rules work at the top level but not inside groups"
kind: issue
status: verified-against-source
order: 20
area: Lock & visibility
symptom: "A disabled, required, hide or binding rule works for top-level fields and does nothing for the same field inside a group or a nested group."
seen: "5 fix commits in one project over 9 months"
summary: "Code that loops over schema.components sees only the top level, groups have an id but no key, and a group with a path moves its children's values under that path. Walk the whole tree, name fields by key and containers by id, and pass a group's state down to every child."
keywords: [group, nested group, nested fields, components, schema.components, recursive, walk the tree, key, id, path, pathed, dynamiclist, container, _getAllComponents, runRecursively, ancestor, hide group, persistent group, valuePath]
sources:
  - type: history
    ref: "Project history: 5 fix commits, 2025-11 to 2026-08"
    note: "six evaluators and validators looped over the top-level components only; a helper first walked into groups, later into any components array; groups are named by id; at submit, a group's hidden and persistent state is passed along the ancestor chain"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L3153-L3164 (Group.config: pathed, not keyed)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L8985-L9023 (getValuePath: a keyed field uses key.split('.'), a pathed container its path, and the parent's path comes first)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L839-L845 (runRecursively, an exported tree walker)"
  - type: source
    ref: "src/formjs/runtime/schema.ts#L10-L27 (allComponents, identifierOf) (Field Guide)"
related: [reference/schema-keys, reference/evaluator-hide, reference/evaluator-persistent, issue/values-missing-at-submit]
---

# Rules work at the top level but not inside groups

## What you see

- A rule works for a field at the top of the form. Move the field into a group, and the rule does nothing.
- Hiding or marking a group as persistent does not reach the fields inside it, or only reaches the first level.
- A rule that reads a field inside a group sees `null`.

## Why it happens

A form-js schema is a tree. A group, and any other container, holds its children in its own `components` array, and groups can nest. Code that loops over `schema.components` sees only the first level.

Containers also name things differently:

- A group has an `id` but no `key`. Its config is `pathed`, not `keyed`. A rule keyed by `key` cannot find a group.
- A group with a `path` moves its children's values under that path: a field `street` in a group with `path: 'address'` lives at `data.address.street`. A dotted key such as `address.street` does the same. Code that reads `data[field.key]` misses both. A dynamic list goes one step further: its rows are a list under the list's `path`, so each child has one value per row.
- A group's state (hidden, persistent) has to reach every descendant, across every level.

In one production project, six evaluators and validators looped over the top level only. The first fix walked into `group` components only; a later one walked into any `components` array. Groups had to be named by id. At submit, a group's hidden and persistent state is now passed along the whole ancestor chain. That took five commits over nine months.

## The fix

One tree walker, one naming rule, used by every rule:

```js
// every component, parents before children
function allComponents(list = [], out = []) {
  for (const c of list) {
    out.push(c);
    if (Array.isArray(c.components)) allComponents(c.components, out);
  }
  return out;
}

const identifierOf = (c) => c.key || c.id;        // fields by key, containers by id

// a group's state reaches its children
function isHidden(c, parents, hidden) {
  return hidden.has(identifierOf(c)) || parents.some((p) => hidden.has(p.id));
}
```

Read values by the field's value path, not by `key` alone, when you use group paths or dotted keys. form-js also exports `runRecursively(formField, fn)`, which walks children first.

## How to check

Put the same rule on a top-level field, on a field inside a group, and on a field two groups deep. All three behave the same. Hide the outer group: all its fields are hidden, and the submit data follows your rules for hidden fields.

## In this site

`allComponents` and `identifierOf` in `src/formjs/runtime/schema.ts` are shared by the runtime: `allComponents` by the rule evaluators, the binding evaluators and the record auto-fill, `identifierOf` by the rule evaluators. The evaluators read values as `data[key]`, so group paths, dotted keys and dynamic list rows are not covered yet (an open point).
