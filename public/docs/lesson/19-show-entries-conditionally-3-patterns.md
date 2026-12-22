---
id: lesson/19-show-entries-conditionally-3-patterns
title: "Show entries conditionally: 3 patterns"
kind: lesson
status: article-differs-source-wins
order: 19
part: 3
tracks: []
minutes: 12
summary: "An entry can depend on another setting in three ways: getGroups builds a different list for each mode, it adds a few entries when a flag is set, or the entry's component returns null. Because every edit runs the providers again, the first two cover almost everything. The third needs care: hooks after an early return, and a 'fix' that calls the inner component as a function, change nothing."
keywords: [conditional entries, dynamic panel, build-time conditional, mode switch, data source, feature flag, return null, hooks, rules of hooks, early return, wrapper component, createElement, isEdited, edited dot, Options expression, File types, Extensions, Parent filters, record auto-fill]
sources:
  - type: article
    ref: "A11 Dynamic properties panels: three patterns"
    note: "source wins (blueprint §8): a null-returning entry has no DOM node, so its group's edited dot ignores it; calling the inner component as a function does not move its hooks; Preact does not throw when the hook count changes, but the state stays in the outer component"
  - type: source
    ref: "src/formjs/fields/panel.ts#L182-L227 (Field Guide)"
    note: "Dropdown+: entries and groups chosen by data_source in getGroups (pattern 1)"
  - type: source
    ref: "src/formjs/fields/panel.ts#L258-L275 (Field Guide)"
    note: "Attachment: the Extensions entry only when a File types rule is set (pattern 2)"
  - type: source
    ref: "src/formjs/fields/panel.ts#L277-L282 (Field Guide)"
    note: "Parent filters: no group when the endpoint has no filters"
  - type: source
    ref: "src/formjs/fields/panel.ts#L41-L44 (Field Guide)"
    note: "setConfig writes the whole config again, so the values of the other modes stay"
  - type: source
    ref: "src/formjs/editor/entries.ts#L132-L151 (Field Guide)"
    note: "record auto-fill: the cascade done in getGroups, not with null-returning entries"
  - type: source
    ref: "src/formjs/fieldTypes/dropdown/propertiesPanel/DropdownPropertiesProvider.js#L1115-L1294"
    note: "the source dropdown: common entries, then one branch per data source (pattern 1)"
  - type: source
    ref: "src/formjs/fieldTypes/dropdown/propertiesPanel/DropdownPropertiesProvider.js#L936-L992"
    note: "the source deletes the other modes' keys when the data source changes"
  - type: source
    ref: "src/formjs/fieldTypes/common/propertiesPanel/[record auto-fill provider].js#L777-L800"
    note: "pattern 3 in the source: return null, then useState and useEffect"
  - type: source
    ref: "src/formjs/fieldTypes/common/propertiesPanel/[record auto-fill provider].js#L881-L900"
    note: "the same in the phase entry"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@1.21.2 dist/index.es.js#L6220-L6238"
    note: "the edited dot: an entry without a DOM node counts as not edited"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@1.21.2 dist/index.es.js#L6285-L6294"
    note: "each entry is rendered as its own component, keyed by its id"
  - type: sample
    ref: "src/samples/lessons/15-site-visit-panel.form.json (Field Guide lesson sample)"
related: [article/11-dynamic-properties-panels, reference/properties-panel-providers, reference/components, lesson/18-replace-or-remove-a-default-entry, lesson/20-the-entry-toolkit, lesson/22-cascading-config-with-async-data, lesson/58-dropdown-five-data-sources]
lab:
  type: studio
  sample: 15-site-visit-panel
  mode: extended
  select: team
steps:
  - title: "A mode decides the panel"
    text: '*Team* is selected. Its **Options** group starts with **Options come from: A static list**, and there are **Static options** and **Option rules** groups below it.'
  - title: "Switch the mode"
    text: 'Set **Options come from** to **A FEEL expression**. An **Options expression** entry appears right under it, and the two list groups go away.'
    check: { kind: schema, field: team, path: dropdown_config.data_source, equals: "binding_value" }
  - title: "Switch back"
    text: 'Set it back to **A static list**. The groups return with the same three options: the panel hid them, it did not delete them.'
    check: { kind: schema, field: team, path: dropdown_config.data_source, equals: "manual" }
  - title: "A flag adds one entry"
    text: 'Pick **Photos**. Its **Files** group has three entries: Most files, Most MB in total and File types.'
    check: { kind: selected, field: photos }
  - title: "Set the flag"
    text: 'Set **File types** to **Only these types**. A fourth entry, **Extensions**, appears.'
    check: { kind: schema, field: photos, path: validate.attachedValidationType, equals: "whitelist" }
  - title: "Use the new entry"
    text: 'Write `pdf, jpg` in **Extensions**.'
    check: { kind: schema, field: photos, path: validate.whitelistAttachment, equals: "pdf, jpg" }
---

# Show entries conditionally: 3 patterns

A setting often only makes sense after another one. An endpoint only matters when the options come from an API; a list of extensions only when there is a rule about file types. Article 11 names three ways to show such entries. This lesson tries the first two and explains when the third is worth its trouble.

## What you will do

- Switch a mode and watch entries and whole groups change.
- Set a flag and watch one entry appear.
- Learn what goes wrong when an entry hides itself.

## Why the panel can change at all

Every edit fires `changed`, and the panel runs every provider again for the selected field (lesson 15). So `getGroups` always sees the current schema. A condition you write there is checked again after each edit, without any extra code.

## Pattern 1: one list per mode

The Dropdown+ builds its Options group by `data_source`, and adds whole groups only for some modes (`src/formjs/fields/panel.ts#L182-L227`, shortened):

```js
const options = [sourceEntry, multiEntry, searchableEntry, placeholderEntry];
if (cfg.data_source === 'binding_value') options.splice(1, 0, expressionEntry);
if (cfg.data_source === 'api') options.splice(1, 0, endpointEntry, megaEntry);
const groups = [{ id: 'fg-dropdown', label: 'Options', entries: options }];
if (cfg.data_source === 'manual') groups.push(staticOptionsGroup, optionRulesGroup);
if (cfg.data_source === 'api') groups.push(...parentFilterGroups(field, editField));
return groups;
```

That is steps 2 and 3. A group can also depend on outside data: Parent filters is left out when the chosen endpoint takes no filters (`#L271`). The source's dropdown does the same: shared entries, then one branch per data source (`src/formjs/fieldTypes/dropdown/propertiesPanel/DropdownPropertiesProvider.js#L1115-L1294`).

**Decide what happens to the hidden values.** The Field Guide writes the whole config again on each change (`src/formjs/fields/panel.ts#L41-L44`), so the static options survive a trip to another mode. Step 3 shows it. The source deletes the other modes' keys when the data source changes (`DropdownPropertiesProvider.js#L936-L992`). That keeps the schema clean, but one wrong click throws away the list. Pick one on purpose; Undo brings it back either way.

## Pattern 2: a flag adds a few entries

When one setting adds one or two entries, an `if` before `return` is enough. The Attachment's Files group (`src/formjs/fields/panel.ts#L261-L274`, shortened):

```js
const entries = [maxFilesEntry, maxSizeEntry, fileTypesEntry];
const mode = field.validate?.attachedValidationType;
if (mode) entries.push(extensionsEntry(mode === 'whitelist' ? 'whitelistAttachment' : 'blacklistAttachment'));
return [{ id: 'fg-files', label: 'Files', entries }];
```

Patterns 1 and 2 are the same idea at two sizes: the condition sits in `getGroups`, and a hidden entry is not in the list. That keeps the rest simple. The entry's component only renders, the group's "edited" dot only looks at entries that exist, and ids stay stable.

## Pattern 3: the entry returns null

Here every entry is always in the list, and its component checks the condition and returns `null`. The source uses it for record auto-fill (`src/formjs/fieldTypes/common/propertiesPanel/[record auto-fill provider].js#L881-L900`, shortened, names made neutral):

```js
function PhaseEntry(props) {
  const config = get(props.field, ['autoFill']) || {};
  if (config.behavior !== 'another_record' || !config.recordType) return null;
  const [phases, setPhases] = useState([]);   // hooks after an early return
  useEffect(() => { /* fetch the phases of config.recordType */ }, [config.recordType]);
  // …
}
```

Article 11 gives two reasons: the condition depends on another entry, and the entry fetches data. The first is not a reason. The other entry writes the schema, and `getGroups` runs again (see above). The Field Guide builds the same cascade in `getGroups` (`src/formjs/editor/entries.ts#L132-L151`). Only the fetching needs a component, and lesson 22 shows it.

If you do use pattern 3, know three things the article gets wrong:

- **The dot is safe.** The article warns that `isEdited` of a hidden entry can light the group's dot. The panel first looks for the entry's DOM node, and an entry that rendered `null` has none, so it counts as not edited (upstream `@bpmn-io/form-js-editor@1.21.2 dist/index.es.js#L6229-L6232`).
- **Hooks after `return null` keep their state.** Preact does not throw when the number of hooks changes, so the source works. But the component stays mounted while it shows nothing. Its state and effects stay too: hide the entry and show it again with the same record type, and the effect does not run again.
- **`return Inner(props)` is not a fix.** The article moves the hooks into an inner function and calls it. Called like that, `Inner` is not a component: its hooks run in the outer component's slots, exactly as before. Render it instead, so it mounts when shown and unmounts when hidden:

```js
function PhaseEntry(props) {
  const config = get(props.field, ['autoFill']) || {};
  if (config.behavior !== 'another_record' || !config.recordType) return null;
  return h(PhaseEntryInner, props);   // or <PhaseEntryInner {...props} /> in JSX
}
```

## Which one

| The entry depends on | Use |
|---|---|
| a mode with several values | pattern 1 |
| one flag | pattern 2 |
| the schema, in any other way | pattern 1 or 2, in `getGroups` |
| data that must be fetched first | an entry that fetches and renders (lesson 22); a wrapper that returns `null` only if it must hide itself |

## What to remember

- The panel runs `getGroups` again after every edit, so a condition there always sees the current schema.
- Hide entries by leaving them out of the list; decide on purpose whether the hidden values stay in the schema.
- An entry that returns `null` stays mounted; put its hooks in a child component that you render, not call.

## Next

[20 · The entry toolkit](/book/20-the-entry-toolkit): the entry components that come with the panel, and what they need.
