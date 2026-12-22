---
id: lesson/47-groups-dynamic-lists-and-scope
title: "Groups, dynamic lists and scope"
kind: lesson
status: verified-against-source
order: 47
part: 6
minutes: 12
summary: "A schema is a tree, so an evaluator must walk every components array, not only groups. A rule that reads form-level fields can keep one state per key, even inside a dynamic list. A rule that reads its own row (this.) needs the row's scope: Form.js gives it to its own expressions, and this site's evaluators, which have one flat context, step aside for such rules."
keywords: [group, nested group, dynamic list, dynamiclist, repeat, rows, scope, this, parent, i, local expression context, allComponents, _getAllComponents, identifierOf, key, id, FieldLock, hide per row, conditional.hide, form instance registry, nested fields]
sources:
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/DisabledEvaluator.js#L55-L68"
    note: "the walker goes into `group` only (the same copy is in Hide, Required, Binding, Persistent, Show latest value, Latest Binding and the date evaluator)"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/ReadonlyEvaluator.js#L118-L125"
    note: "Readonly walks into any components array"
  - type: source
    ref: "src/formjs/extention/FeelContextProvider.js#L187-L194"
    note: "so does the context provider"
  - type: source
    ref: "src/formjs/runtime/schema.ts#L10-L27 (Field Guide)"
    note: "allComponents (every components array) and identifierOf (key, or id for containers)"
  - type: source
    ref: "src/formjs/runtime/FieldLock.ts#L53-L92 (Field Guide)"
    note: "FieldLock asks the evaluators by key and hides a field the Hide rule hides"
  - type: source
    ref: "src/formjs/runtime/ruleEvaluators.ts#L56-L63 (Field Guide)"
    note: "the Hide evaluator keeps one state per key"
  - type: source
    ref: "src/formjs/runtime/ruleEvaluators.ts#L140-L146 (Field Guide)"
    note: "a field hidden by a rule is not required"
  - type: source
    ref: "src/formjs/feel/context.ts#L117-L145 (Field Guide)"
    note: "one flat context for the whole form: no this, parent or i"
  - type: source
    ref: "src/formjs/runtime/DateTimeValidationEvaluator.ts#L109 (Field Guide)"
    note: "the date rules leave list rows to Form.js"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L7792-L7800"
    note: "each dynamic list row gets its own expression context: this, parent, i"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L861-L871"
    note: "buildExpressionContext adds this, parent, i (and _this_, _parent_, _i_) to the data"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L2081-L2082"
    note: "each field instance evaluates conditional.hide in its own context"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L9247-L9282"
    note: "a hidden instance leaves the instance registry, so it is not validated or submitted"
  - type: sample
    ref: "src/samples/lessons/47-groups-and-lists.form.json (Field Guide lesson sample)"
related: [issue/rules-skip-nested-fields, reference/schema-keys, reference/evaluator-hide, reference/field-lock, sample/change-request-scoping, lesson/46-scoped-re-evaluation-for-big-forms, lesson/48-build-an-evaluator-from-scratch]
lab:
  type: compare
  sample: 47-groups-and-lists
  select: part_number
steps:
  - title: "Close the site"
    text: 'Set **Site status** to Closed. In Extended, *Contact name* (in the group *Site contact*) and *Backup contact* (a group inside that group) become read-only. Standard ignores `readonlyExpression`.'
    check: { kind: state, field: contact_name, property: readonly, equals: true }
  - title: "Lock every row"
    text: 'Tick **Lock the visit notes**. In Extended, *Visit note* is disabled in both rows. Its rule, `=lock_visits = true`, reads only a form-level field, so one state for the key is right for every row.'
    check: { kind: state, field: visit_note, property: disabled, equals: true }
  - title: "Rows have their own scope"
    text: '*Part number* has the Form.js hide rule `=this.visit_kind != "repair"`. `this` is the row. Both rows are inspections, so no row shows it yet.'
  - title: "Make row 1 a repair"
    text: 'In Standard, choose **Repair** in the first row. Standard shows *Part number* in that row only: Form.js evaluated the rule once per row.'
    check: { kind: state, field: part_number, property: hidden, equals: false, side: standard }
  - title: "Extended steps aside"
    text: 'The rows are mirrored, so Extended has a repair row too, and it also shows *Part number* there. Its evaluators build one context for the whole form, where `this` is null; they leave a rule that reads `this` inside a list to Form.js, which runs it per row.'
    check: { kind: state, field: part_number, property: hidden, equals: false, side: extended }
  - title: "Submit Standard"
    text: 'Click **Submit Standard**. *Part number* is required in the repair row and empty: one error.'
    check: { kind: submitErrors, includes: part_number }
---

# Groups, dynamic lists and scope

A Form.js schema is not a list, it is a tree. Groups hold fields, groups hold groups, and a dynamic list holds fields that repeat once per row. An evaluator has to answer two questions: which fields does it visit, and which data does each rule see? The first is easy to get right. The second is called **scope**, and dynamic lists make it hard.

## What you will do

- Lock fields one and two groups deep.
- Lock a field in every row of a dynamic list with a form-level rule.
- See a rule that reads its own row work in Form.js, and fail in a runtime without row scope.

## Walk the whole tree

Every container keeps its children in `components`. Code that loops over `schema.components` sees only the top level. The source had this bug in a quieter form: most evaluators walked into `group` and nothing else (`src/formjs/extention/FeelRuntimeEvaluator/DisabledEvaluator.js#L55-L68`; the same copy is in Hide, Required, Binding and the others), while Readonly and the context provider walked into any `components` array (`ReadonlyEvaluator.js#L118-L125`, `FeelContextProvider.js#L187-L194`). So in the source, a read-only rule on a field inside a dynamic list was evaluated, and a disabled rule on the same field never was.

The Field Guide has one walker and one naming rule, shared by every evaluator (`src/formjs/runtime/schema.ts#L10-L27`):

```ts
export function allComponents(components: Component[] = []) {
  const out: Component[] = [];
  const visit = (list: Component[]) => {
    for (const c of list || []) { out.push(c); if (Array.isArray(c.components)) visit(c.components); }
  };
  visit(components);
  return out;
}
export const identifierOf = (c: Component) => c.key || c.id;   // fields by key, containers by id
```

That is why steps 1 and 2 work at any depth. The common issue [rules work at the top level but not inside groups](/issues/rules-skip-nested-fields) lists the other traps: group paths and dotted keys move a value away from `data[key]`.

## One state per key

The evaluators keep one state per key, and FieldLock asks for it by key when it renders a field (`src/formjs/runtime/FieldLock.ts#L53-L92`). A dynamic list renders the same field once per row, so every row gets the same answer. For a rule that reads only form-level fields, such as `=lock_visits = true`, that is exactly right: the answer is the same for every row. A form-level rule can also read the whole list, because the list is in the context as a list of row objects: `count(visits[visit_kind = "repair"]) > 0`.

## Rows have their own scope

A rule that belongs to a row needs that row's data. Form.js gives each row its own expression context: `this` is the row, `parent` the context around the list, and `i` the row number (upstream `@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L7792-L7800`, `#L861-L871`). Each field instance evaluates its own `conditional.hide` in that context (`#L2081-L2082`). A hidden instance leaves the instance registry, so Form.js neither validates nor submits it (`#L9247-L9282`). That is why Standard shows *Part number* in the repair row only, and why its submit asks for it there.

## Where this site steps aside

The Field Guide's evaluators build **one** context for the whole form (`src/formjs/feel/context.ts#L117-L145`). It has no `this`, `parent` or `i`. The Hide evaluator also reads `conditional.hide` and keeps one state for the key (`src/formjs/runtime/ruleEvaluators.ts#L56-L63`). Evaluated there, `this.visit_kind` is null and `null != "repair"` is `true`: one answer, "hidden", for every row. The site had exactly this bug. FieldLock hid *Part number* in every row, Required then dropped "required" from the hidden field (`#L140-L146`), and the Extended form submitted without a part number. The Studio sample *Change request · Scoping* showed it too: its replacement serial number has a `this.` rule.

The fix is to step aside. A rule on a field inside a dynamic list that names `this`, `parent`, `_this_`, `_parent_` or `_i_` gets no form-wide state (`src/formjs/runtime/BooleanRuleEvaluator.ts#L102-L105`, `#L150-L160`). Hide is then Form.js's own, per row; a Disabled, Read only or Required rule that reads its row does not apply until a runtime evaluates it per row instance. The date rules step aside the same way (`src/formjs/runtime/DateTimeValidationEvaluator.ts#L109`). A test mounts a real Form with such a list and checks the field shows, and is required, in the matching row only (`tests/unit/viewer.integration.test.ts`).

Keep two kinds of rules apart:

- **Form-level rules** (they read top-level fields or the list as a whole): one state per key is fine.
- **Row rules** (they read `this`): leave them to Form.js, or evaluate them per row instance, with the row as `this` and the state keyed by the instance, not the key.

## What to remember

- Walk every `components` array, not only groups; name fields by key and containers by id.
- One state per key is right for a rule that reads form-level fields, even in a dynamic list.
- A rule that reads `this` needs the row's scope; an evaluator with one flat context gets it wrong in every row, so it must step aside or evaluate per row.

## Next

[48 · Build an evaluator from scratch](/book/48-build-an-evaluator-from-scratch): your own schema key, your own rule, and the files to take home.
