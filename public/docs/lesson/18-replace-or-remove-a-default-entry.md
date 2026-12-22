---
id: lesson/18-replace-or-remove-a-default-entry
title: "Replace or remove a default entry"
kind: lesson
status: article-differs-source-wins
order: 18
part: 3
tracks: [panel]
minutes: 12
summary: "To replace a built-in entry, filter its id out of every group, drop a group you emptied, and add your own entry that writes the same schema key. The Field Guide's Form Logics provider removes Disabled, Read only and Required and the whole Condition group in one place and keeps form-js's keys, so form-js still validates and hides as before. The source removed entries for every field type but added replacements only for the types in its list."
keywords: [replace entry, remove entry, override, filter, entry id, disabled, readonly, required, conditional-hide, condition group, empty group, validation group, REPLACED_ENTRIES, REPLACED_GROUPS, same key, validate.required, conditional.hide, filepicker, type guard, Form Logics]
sources:
  - type: article
    ref: "A6 Overriding default entries"
    note: "source wins (blueprint §8): the overrides at 1000 run after the default provider by registration order, not because 1000 is later; HideIf also removes the whole condition group"
  - type: source
    ref: "src/formjs/editor/FormLogicsPropertiesProvider.ts#L22-L56 (Field Guide)"
    note: "REPLACED_ENTRIES, REPLACED_GROUPS, the filter over every group, emptied groups dropped, the group inserted after General"
  - type: source
    ref: "src/formjs/editor/fxProperties.ts#L35-L46 (Field Guide)"
    note: "the replacements write disabled, readonly and validate.required, and their …Expression keys"
  - type: source
    ref: "src/formjs/editor/fxProperties.ts#L59-L61 (Field Guide)"
    note: "Hide if writes conditional.hide, for every type"
  - type: source
    ref: "src/formjs/extention/DisabledEntry/PropertiesProvider.js#L16-L37"
    note: "the source filter: disabled and logic-disabled out of every group, then the type list"
  - type: source
    ref: "src/formjs/extention/HideIfEntry/HideIfPropertiesProvider.js#L16-L36"
    note: "the source removes the condition group and the entries hide, conditional-hide and hideExpression"
  - type: source
    ref: "src/formjs/extention/RequiredEntry/PropertiesProvider.js#L12-L49"
    note: "the source Required provider: editField calls inside getGroups to migrate a legacy key"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L10826-L10843"
    note: "the Disabled entry (id disabled), in General, for INPUTS"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L12909-L12926"
    note: "the Read only entry (id readonly), only while the field is not disabled"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L14251-L14288"
    note: "the Required entry (id required) is the first entry of Validation"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L14827-L14844"
    note: "the Condition group (id condition) with one entry, conditional-hide"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L10471-L10472"
    note: "INPUTS includes filepicker"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L2970-L2980"
    note: "the panel renders every group it gets, also one with no entries"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L8717-L8723"
    note: "validate.required: an unticked checkbox is 'Field is required.'"
  - type: sample
    ref: "src/samples/lessons/15-site-visit-panel.form.json (Field Guide lesson sample)"
related: [article/06-overriding-default-entries, reference/properties-panel-providers, reference/fx-toggle-pattern, lesson/17-add-an-entry-to-a-built-in-group, lesson/19-show-entries-conditionally-3-patterns, lesson/32-fx-toggle-static-or-expression]
lab:
  type: studio
  sample: 15-site-visit-panel
  mode: extended
  select: visit_confirmed
steps:
  - title: "What is missing"
    text: '*Visit confirmed* (a checkbox) is selected. General has no Disabled and no Read only, and there is no Condition and no Validation group. Form Logics has replacements for all of them.'
  - title: "The replacement writes the same key"
    text: 'In **Form Logics**, switch **Required** on. The schema gets `validate.required: true`, the key form-js itself validates.'
    check: { kind: schema, field: visit_confirmed, path: validate.required, equals: true }
  - title: "Form.js still validates it"
    text: 'Leave the box unticked in the preview and click **Submit**. Form.js reports *Visit confirmed* as required.'
    check: { kind: submitErrors, includes: visit_confirmed }
  - title: "One entry out, the group stays"
    text: 'Pick **Site name**. Its **Validation** group is still there, with the length and pattern checks: only the Required entry was taken out of it.'
    check: { kind: selected, field: site_name }
  - title: "The Condition group, replaced"
    text: 'In **Form Logics**, write `not(visit_confirmed)` in **Hide if**. It writes `conditional.hide`, the key of the removed Condition group: *Site name* is hidden in the preview.'
    check: { kind: schema, field: site_name, path: conditional.hide, equals: "=not(visit_confirmed)" }
  - title: "Form.js hides it"
    text: 'Tick **Visit confirmed** in the preview. *Site name* comes back.'
    check: { kind: state, field: site_name, property: hidden, equals: false }
---

# Replace or remove a default entry

Sometimes a built-in entry is not enough: form-js's Disabled switch takes only true or false, and you want a FEEL rule too. Adding a second Disabled next to the first would confuse everyone. You take the built-in one out and put yours in its place.

## What you will do

- See which built-in entries and groups the Field Guide removes.
- Use the replacements and see that form-js still acts on them.

## Find the ids

The ids you need are in the default provider's entry factories:

| Built-in | Id | Group | Upstream |
|---|---|---|---|
| Disabled | `disabled` | `general` | `@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L10826-L10843` |
| Read only | `readonly` | `general`, only while the field is not disabled | `#L12909-L12926` |
| Required | `required` | `validation`, its first entry | `#L14251-L14288` |
| Hide if | `conditional-hide` | `condition`, its only entry | `#L14827-L14844` |

Article 5 finds them with a debug provider that logs every group and entry id. That works too, but read the ids for the type you care about: entries come and go per type and per field.

## One provider removes and adds

The Field Guide does it in the Form Logics provider (`src/formjs/editor/FormLogicsPropertiesProvider.ts#L22-L53`, shortened):

```ts
export const REPLACED_ENTRIES = ['disabled', 'readonly', 'required'];
export const REPLACED_GROUPS = ['condition'];   // its only entry edits conditional.hide

getGroups(field, editField) {
  return (groups) => {
    if (!field || Array.isArray(field) || field.type === 'default') return groups;
    const next = groups
      .filter((g) => !REPLACED_GROUPS.includes(g.id))
      .map((g) => {
        if (!Array.isArray(g.entries)) return g;
        const entries = g.entries.filter((e) => !REPLACED_ENTRIES.includes(e.id));
        return entries.length === g.entries.length ? g : { ...g, entries, emptied: entries.length === 0 };
      })
      .filter((g) => !g.emptied);
    // … then the Form Logics group goes in right after General
  };
}
```

Three details matter.

**Filter every group.** The ids are filtered wherever they are, not only in General. Required lives in Validation.

**Drop the groups you emptied.** The default provider drops empty groups, but it runs before yours. The panel renders whatever list it gets, also a group with no entries (upstream `#L2970-L2980`). A checkbox's Validation group has only Required, so after the filter it would show an empty header. The `emptied` flag drops exactly those groups; a group that was empty for other reasons, like a list group, stays. That is the first step of the lab: no Validation for *Visit confirmed*, but Validation for *Site name* (step 4). Form.js 2.3.0 also leaves the Validation group out by itself for a field with `readonly: true` that has no validation yet (`#L14251-L14264`).

**Keep form-js's key.** The replacements write the same keys as the built-ins: `disabled`, `readonly`, `validate.required` and `conditional.hide`. A rule goes into its own key next to them (`src/formjs/editor/fxProperties.ts#L35-L46`, `#L59-L61`). So form-js still validates the required checkbox (upstream `@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L8717-L8723`) and still hides the field. The static flags and `conditional.hide` even work in a plain form-js viewer, without the extension; only the `…Expression` rules need it (lesson 35).

## The order: remove before the type guard?

The source has one provider per property. Each one filters first and checks its type list after (`src/formjs/extention/DisabledEntry/PropertiesProvider.js#L24-L37`, shortened):

```js
groups.forEach((group) => {
  group.entries = group.entries.filter((e) => e.id !== 'disabled' && e.id !== 'logic-disabled');
});
if (!SUPPORTED_TYPES.includes(element.type)) return groups;
// … add the replacement to Form Logics
```

Article 6 explains why: the built-in must go for every type, or some types show two entries. The cost: a type that is not in the list loses the entry and gets nothing back. The source's list has no `filepicker` (`#L18-L22`), while form-js shows Disabled for it (`INPUTS`, upstream `@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L10472`). So in the source's editor a built-in file picker cannot be disabled at all.

The Field Guide filters for every field too, but its replacement lists cover every type that has the built-in entries: all inputs for Disabled, Read only and Required, and every type for Hide if (`src/formjs/editor/fxProperties.ts#L35-L46`, `#L60`). Removing and adding happen in one provider, so they cannot drift apart.

The source's Hide if provider removed the `condition` group and three ids (`hide`, `conditional-hide`, `hideExpression`), two of which do not exist in form-js (`src/formjs/extention/HideIfEntry/HideIfPropertiesProvider.js#L19-L31`). Removing the group is enough.

## No side effects in getGroups

The source's Required provider also moved an old top-level `required` key into `validate.required`, with two `editField` calls inside `getGroups` (`src/formjs/extention/RequiredEntry/PropertiesProvider.js#L20-L36`). That runs while the panel renders, adds two undo steps nobody asked for, and fires `changed`, which renders the panel again. Migrate old schemas when you import them, not in a provider.

## What to remember

- Filter the built-in ids out of every group, and drop a group that your filter emptied.
- Write the same schema key as the built-in, so form-js keeps validating and hiding.
- Remove and add for the same types, in one place; never edit the schema inside `getGroups`.

## Next

[19 · Show entries conditionally: 3 patterns](/book/19-show-entries-conditionally-3-patterns): entries that appear only when another setting asks for them.
