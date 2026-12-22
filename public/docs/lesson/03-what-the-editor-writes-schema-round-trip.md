---
id: lesson/03-what-the-editor-writes-schema-round-trip
title: "What the editor writes: schema round-trip"
kind: lesson
status: verified-against-source
order: 3
part: 1
minutes: 10
summary: "The schema is plain JSON that makes a round trip: the editor imports it, adds ids and keys, writes one top-level key per panel edit and exports it with exporter and schemaVersion. Unknown keys ride along untouched, so one schema can carry keys that only some viewers act on; an unknown field type cannot."
keywords: [schema, round-trip, saveSchema, exportSchema, importSchema, schemaVersion, exporter, id, key, layout, row, columns, editFormField, unknown keys, requiredExpression, conditional.hide, validate.required, Standard, Extended, viewer]
sources:
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L8854-L8905"
    note: "Importer: imports a copy of the schema, field by field, and adds _path and _parent"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L8940-L9040"
    note: "FieldFactory.create: unknown type throws, config.create({ label, ...attrs }), an id (Field_…) and a key (type_random) when missing"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L5443-L5466"
    note: "a built-in create(): { label: 'Text field', ...options }, so every attribute passes through"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L10288"
    note: "schemaVersion = 19 in 2.3.0 (also in 1.21.2)"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L15323-L15335"
    note: "saveSchema() = getSchema() = exportSchema(schema, exporter, schemaVersion)"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L15463-L15478"
    note: "exportSchema: a JSON copy without _parent and _path, plus exporter (if given) and schemaVersion"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L9525-L9552"
    note: "EditFormFieldHandler: formField[key] = value for each top-level key, then _setState (changed)"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L14266-L14271"
    note: "a nested value is written by replacing the whole top-level object: editField(field, ['validate'], set(validate, [key], value))"
  - type: upstream
    ref: "@bpmn-io/properties-panel@3.62.0 dist/index.esm.js#L2166-L2170"
    note: "a checkbox entry sends target.checked: switching Required off writes false"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L6600-L6615"
    note: "a field dropped from the Palette gets layout: { row, columns: null }"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L942-L944"
    note: "clone is JSON.parse(JSON.stringify()): undefined values disappear on export"
  - type: source
    ref: "src/formjs/runtime/ruleEvaluators.ts#L56-L63 (Field Guide)"
    note: "the Hide rule reads form-js's own conditional.hide"
  - type: source
    ref: "src/formjs/runtime/ruleEvaluators.ts#L113-L175 (Field Guide)"
    note: "the Required rule reads requiredExpression, a key form-js does not know, and writes validate.required into the viewer's runtime copy of the schema"
  - type: sample
    ref: "src/samples/lessons/03-round-trip.form.json (Field Guide lesson sample)"
related: [lesson/02-embed-a-form-import-data-submit, lesson/04-modules-and-dependency-injection, reference/schema-keys, reference/fx-toggle-pattern, issue/field-type-not-registered, issue/expression-in-static-flag]
lab:
  type: compare
  sample: 03-round-trip
  select: damage_note
steps:
  - title: "One schema, two viewers"
    text: 'Both sides import the same JSON. *Damage details* is hidden on both: its `conditional.hide` is a Form.js key, and both viewers know it. It also has `requiredExpression`, a key only the Field Guide modules know.'
  - title: "Mark the asset damaged"
    text: 'Set **Condition** to *Damaged*, on either side. Both sides now show *Damage details*. Only **Extended** marks it required.'
    check: { kind: data, field: condition, equals: damaged }
  - title: "Submit Standard"
    text: 'Click **Submit Standard**. It reports the empty *Serial number* (`validate.required`, a Form.js key) and nothing for *Damage details*: plain Form.js skips `requiredExpression` without a warning.'
    check: { kind: submitErrors, includes: serial, excludes: damage_note }
  - title: "Submit Extended"
    text: 'Click **Submit Extended**. It reports both fields. Same schema, same data, a different answer: each viewer acts only on the keys it knows.'
    check: { kind: submitErrors, includes: damage_note }
---

# What the editor writes: schema round-trip

A schema goes round in a circle. The editor imports it, the user edits it, the editor exports it, a viewer runs it, and later the editor opens it again. Each step reads keys and may add keys. This lesson shows what each step does to the JSON, and what happens to a key that one side does not know.

## What you will do

- Run one schema in two viewers, plain Form.js and Form.js with the Field Guide modules.
- Trigger a key both viewers know, then a key only one knows.
- Compare the two submits.

## Import: ids, keys and nothing removed

The editor imports with the same `Importer` as the viewer. It imports a **copy** of the schema, field by field (upstream `@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L8854-L8905`). For each field, `FieldFactory.create` (`#L8940-L9040`):

- throws `form field of type <x> not supported` for a type that is not registered;
- calls the type's `create({ label, ...attrs })`. The built-ins spread every attribute back (`#L5443-L5466`), so **unknown keys survive**;
- adds an `id` such as `Field_0x1ab` when there is none, and a `key` such as `textfield_k3x9` for a keyed field without one.

So a schema typed by hand with no ids comes back from the editor with ids. A field with no key gets a random one, and its value lands under that random key. Always give keys yourself.

## Edit: one top-level key per change

A Properties Panel entry calls `editField`. The command then sets one top-level key on the field: `formField[key] = value` (upstream `@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L9525-L9552`). A nested value is written by replacing its whole parent object. Required, for example (`#L14266-L14271`):

```js
const validate = get(field, ['validate'], {});
editField(field, ['validate'], set(validate, ['required'], value));
```

Three details follow from that code:

- Switching **Required** off writes `"required": false`; the key stays (`@bpmn-io/properties-panel@3.62.0 dist/index.esm.js#L2166-L2170`).
- An entry that sets `undefined` removes the key on export, because the export copy is `JSON.parse(JSON.stringify())` (upstream viewer `#L942-L944`).
- A field dropped from the Palette gets `"layout": { "row": "Row_…", "columns": null }` (`#L6600-L6615`). An imported field keeps whatever layout it had.

## Export: exporter and schemaVersion

`saveSchema()` returns `exportSchema(schema, exporter, schemaVersion)` (`#L15323-L15335`, `#L15463-L15478`):

```js
{
  ...schemaWithout_parentAnd_path,
  exporter,          // only if you passed { exporter } to new FormEditor()
  schemaVersion      // 19 in form-js 2.3.0: always overwritten
}
```

`schemaVersion` is the version of the form-js that **saved** the file (upstream viewer `#L10288`), not the one that first wrote it. The rest is the imported JSON with your edits.

## Run: each viewer reads its own keys

Nothing on the way strips a key it does not know. That is what lets an extension store its settings in the schema: the lab's `requiredExpression` came from the Field Guide's Properties Panel, rode through import and export, and reached both viewers.

But only a viewer with the matching module **acts** on it. The Field Guide's Required rule reads `requiredExpression` and turns the result into `validate.required` on the viewer's own copy of the schema, which Form.js then validates (`src/formjs/runtime/ruleEvaluators.ts#L135-L138`, `#L153-L175`). Its Hide rule reads `conditional.hide`, a key Form.js evaluates itself (`#L56-L63`). Plain Form.js has no code for `requiredExpression`, and its import has no warnings to report (upstream viewer `#L8854-L8870`). It simply submits without the rule. You saw that in the lab: same data, a different list of errors.

The same is true the other way round. A plain Form.js editor opens a schema with `requiredExpression`, has no entry for it, and saves it back unchanged. A schema with a **type** it does not know is different: the import stops with an error. Register your field types wherever the schema is opened (lesson 1, [the issue](/issues/field-type-not-registered)).

## What to remember

- The editor adds ids and keys on import, writes one top-level key per edit, and on export adds `exporter` and the current `schemaVersion`.
- Unknown keys survive the whole round trip; unknown field types stop the import.
- A key is only as strong as the viewer that reads it: Standard ignores `requiredExpression` without a word.

## Next

[4 · Modules and dependency injection](/book/04-modules-and-dependency-injection): how a module teaches a viewer a new key.
