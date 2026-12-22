---
id: lesson/21-one-shared-form-logics-group
title: "One shared \"Form Logics\" group"
kind: lesson
status: article-differs-source-wins
order: 21
part: 3
tracks: [panel]
minutes: 12
summary: "Many settings in one group: the source let nine providers each find or create the \"form-logics\" group, so the entry order came out of priorities, registration order and push versus unshift, and every provider kept its own type list. The Field Guide builds the whole group in one provider from two tables, so the order is written down once and each entry's types sit next to it."
keywords: [Form Logics, shared group, form-logics, get or create, find or create, cross-provider group, unshift, push, entry order, SUPPORTED_TYPES, type lists, one provider, spec table, FX_PROPERTIES, FEEL_ONLY_PROPERTIES, record auto-fill, current record, Persistent, Hide if]
sources:
  - type: article
    ref: "A19 The Form Logics group"
    note: "source wins (blueprint §8): nine providers write to the group, not seven; a higher priority runs first; the real order starts with Latest binding and ends with Binding"
  - type: source
    ref: "src/formjs/extention/index.tsx#L10-L27"
    note: "the source's logic providers in one module, in this registration order"
  - type: source
    ref: "src/formjs/index.ts#L189-L220"
    note: "the module order: the logic providers, then Hide if, then record auto-fill"
  - type: source
    ref: "src/formjs/extention/BindingEntry/PropertiesProvider.js#L14-L53"
    note: "one of nine: its own type list, find or create the group after General, push"
  - type: source
    ref: "src/formjs/extention/DisabledEntry/PropertiesProvider.js#L39-L68"
    note: "find or create, then unshift (also in Readonly and Required)"
  - type: source
    ref: "src/formjs/extention/LatestBindingEntry/LatestBindingPropertiesProvider.js#L7-L48"
    note: "priority 750 and unshift: the entry lands at the top"
  - type: source
    ref: "src/formjs/extention/HideIfEntry/HideIfPropertiesProvider.js#L33-L67"
    note: "the only one that reads its type list from a shared file"
  - type: source
    ref: "src/formjs/fieldTypes/common/propertiesPanel/[record auto-fill provider].js#L354-L401"
    note: "the ninth: priority 1000, find or create, push"
  - type: source
    ref: "src/formjs/editor/FormLogicsPropertiesProvider.ts#L30-L53 (Field Guide)"
    note: "one provider builds the group and inserts it after General"
  - type: source
    ref: "src/formjs/editor/fxProperties.ts#L35-L66 (Field Guide)"
    note: "the two tables: label, keys and types of every entry, in panel order"
  - type: source
    ref: "src/formjs/editor/entries.ts#L132-L168 (Field Guide)"
    note: "formLogicsEntries: the tables in order, then the record auto-fill entries"
  - type: source
    ref: "src/formjs/runtime/RecordAutoFillEvaluator.ts#L140-L150 (Field Guide)"
    note: "current_record: fills an empty field once from the record"
  - type: source
    ref: "src/formjs/runtime/recordHistory.ts#L33-L44 (Field Guide)"
    note: "the lab's mock record"
  - type: sample
    ref: "src/samples/lessons/15-site-visit-panel.form.json (Field Guide lesson sample)"
related: [article/19-form-logics-group, reference/properties-panel-providers, reference/fx-toggle-pattern, reference/autofill, lesson/16-priority-and-ordering-corrected, lesson/18-replace-or-remove-a-default-entry, lesson/32-fx-toggle-static-or-expression]
lab:
  type: studio
  sample: 15-site-visit-panel
  mode: extended
  select: site_name
steps:
  - title: "Nine settings, one group"
    text: '*Site name* is selected. **Form Logics** has nine entries: Disabled, Read only, Required, Persistent, Show latest value, Hide if, Binding, Latest binding and Record auto-fill.'
  - title: "A group field"
    text: 'Pick **Access** (a group). Its Form Logics has only **Persistent** and **Hide if**: the others do not apply to a container.'
    check: { kind: selected, field: f_access }
  - title: "A text view"
    text: 'Pick the text view **#### Site visit**. Only **Hide if** is left.'
    check: { kind: selected, field: f_intro }
  - title: "An entry that grows the group"
    text: 'Pick **Site name** again and set **Record auto-fill** to **Current record**. Two entries appear under it: *Auto-fill only if* and *Record field*.'
    check: { kind: schema, field: site_name, path: recordAutoFill.behavior, equals: "current_record" }
  - title: "Name the record field"
    text: 'Write `record_title` in **Record field**.'
    check: { kind: schema, field: site_name, path: recordAutoFill.currentRecordFieldName, equals: "record_title" }
  - title: "The form fills it"
    text: 'Look at the preview: *Site name* now holds the title of the lab''s mock record, *Printer offline on floor 2*.'
    check: { kind: data, field: site_name, equals: "Printer offline on floor 2" }
---

# One shared "Form Logics" group

Disabled, Read only, Required, Hide if, Binding: once these are rules and not only switches, they belong together. Putting them into General buries Key and Label. One group per setting gives nine headers with one entry each. The answer is one group, **Form Logics**, right after General. This lesson compares two ways to build it.

## What you will do

- See which settings the group offers for three kinds of field.
- Use an entry that adds more entries to the same group.

## The source: nine providers, one group

In the source, every setting has its own provider, and each one adds to the same group. Nine do it: Disabled, Read only, Required, Show latest value, Persistent, Hide if and Record auto-fill at 1000, Latest binding at 750 and Binding at 500. Article 19 counts seven. Each one runs the same "find or create" code (`src/formjs/extention/BindingEntry/PropertiesProvider.js#L27-L43`, shortened):

```js
let group = groups.find((g) => g.id === 'form-logics');
if (!group) {
  group = { id: 'form-logics', label: 'Form Logics', entries: [] };
  const general = groups.findIndex((g) => g.id === 'general');
  groups.splice(general >= 0 ? general + 1 : 0, 0, group);
}
group.entries.push(...bindingEntries);
```

It works: whoever runs first creates the group, and the others find it. But no one decides the **order** of the entries. It comes out of three things at once:

1. **Priority.** The 1000s run first, then 750, then 500 (lesson 16).
2. **Registration order** among the 1000s: the order of the modules and of `__init__` (`src/formjs/extention/index.tsx#L11-L19`; `src/formjs/index.ts#L215-L218`).
3. **`unshift` or `push`.** Disabled, Required and Read only `unshift` (`src/formjs/extention/DisabledEntry/PropertiesProvider.js#L68`); Latest binding `unshift`s too; the rest `push`.

Put together, a text field gets: Latest binding, Read only, Required, Disabled, Show latest value, Persistent, Hide if, the record auto-fill entries, and Binding last. This order is derived from the code, not written anywhere. Article 19 shows a different one.

The type lists drift the same way. Eight providers have their own `SUPPORTED_TYPES` array, and Hide if reads a ninth from a shared file (`src/formjs/extention/HideIfEntry/HideIfPropertiesProvider.js#L3`, `#L33-L36`). Binding lists `button`, Latest binding does not; Disabled lacks the file picker (lesson 18). Changing one setting's priority moves the whole group: Latest binding at 2000 ran before General existed, so it created Form Logics at the very top. Its fix is a comment that explains all of this (`src/formjs/extention/LatestBindingEntry/LatestBindingPropertiesProvider.js#L7-L12`).

## The Field Guide: one provider, two tables

The Field Guide builds the group in one provider. Every entry is a row in a table, with its label, its keys and its types, in panel order (`src/formjs/editor/fxProperties.ts#L35-L66`, shortened):

```ts
export const FX_PROPERTIES = [
  { id: 'disabled', label: 'Disabled', staticPath: ['disabled'], expressionKey: 'disabledExpression', types: [...INPUT_TYPES, 'button'] },
  { id: 'readonly', label: 'Read only', staticPath: ['readonly'], expressionKey: 'readonlyExpression', types: INPUT_TYPES },
  // required, persistent (also group and dynamiclist), showLatestValue
];
export const FEEL_ONLY_PROPERTIES = [
  { id: 'hide', label: 'Hide if', path: ['conditional', 'hide'], types: 'all', entryId: (id) => `hideIfExpression-${id}` },
  // binding, latestBinding
];
```

One function walks the tables and appends the record auto-fill entries (`src/formjs/editor/entries.ts#L156-L168`):

```ts
for (const spec of FX_PROPERTIES) if (spec.types.includes(field.type)) entries.push(fxEntry(spec));
for (const spec of FEEL_ONLY_PROPERTIES) if (appliesTo(spec.types, field.type)) entries.push(feelEntry(spec));
entries.push(...autoFillEntries(field, editField));
```

The provider then removes the built-ins it replaces (lesson 18) and inserts the group after General, once (`src/formjs/editor/FormLogicsPropertiesProvider.ts#L35-L53`). Steps 2 and 3 show the type columns at work: a group gets Persistent and Hide if, a text view only Hide if.

What this buys:

- **The order is written down.** Moving a row moves the entry, and nothing else.
- **Types sit next to the setting.** One look shows which fields get it.
- **Ids are unique.** Every id ends with the field id, such as `feel-expression-f_site_name`. The source's Binding entry is `feel-expression` for every field (lesson 15).
- **Other code can read them.** The same file lists every key a property can be written under, for the lab's tools and its Runtime state tab (`src/formjs/editor/fxProperties.ts#L68-L69`).

## Entries that add entries

Record auto-fill shows the patterns of lesson 19 inside the shared group. With no behaviour, it is one select. Pick *Current record*, and `getGroups` adds *Auto-fill only if* and *Record field* right after it (`src/formjs/editor/entries.ts#L140-L149`). In the preview, the runtime then fills the empty field once from the record (`src/formjs/runtime/RecordAutoFillEvaluator.ts#L140-L150`). The lab's mock record has the title in step 6 (`src/formjs/runtime/recordHistory.ts#L33-L44`).

## When several providers are fine

You do not always own every setting. A plugin from another team may need to add one entry to your group. Then keep "find or create", but agree on three things: one group id, one place (after General), and an order rule, for example all providers `push` and get priorities 600, 590, 580 … in the order you want.

## What to remember

- A group shared by many providers works with "find or create", but its entry order is the sum of priorities, registration order and `push`/`unshift`.
- One provider with a table of settings gives a written order and keeps each setting's types next to it.
- An entry can add entries to its own group: the provider runs again after each edit.

## Next

[22 · Cascading config with async data](/book/22-cascading-config-with-async-data): settings whose choices come from a server.
