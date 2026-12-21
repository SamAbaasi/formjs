---
id: reference/properties-panel-providers
title: Properties panel providers
kind: reference
group: "Properties Panel"
group_order: 0
status: verified-against-source
summary: How registerProvider priority really orders providers in form-js-editor 1.21.2, every provider in the source with its priority, group, entry ids and keys, the shared Form Logics group and its entry order, removed upstream entries, the vendored properties panel and why isDefaultVisible is inert on custom entries.
keywords: [properties panel, registerProvider, priority, getGroups, middleware, Form Logics, form-logics, unshift, push, isDefaultVisible, propertiesPanelEntries, FeelEntry, FeelToggleSwitchEntry, vendored, eventBus prop, entry id, general group, provider order]
sources:
  - type: source
    ref: "src/formjs/index.ts#L183-L224"
  - type: source
    ref: "src/formjs/extention/index.tsx#L10-L27"
  - type: source
    ref: "src/formjs/extention/DisabledEntry/PropertiesProvider.js#L5-L79"
  - type: source
    ref: "src/formjs/extention/RequiredEntry/PropertiesProvider.js#L3-L78"
  - type: source
    ref: "src/formjs/extention/ReadonlyEntry/PropertiesProvider.js#L5-L76"
  - type: source
    ref: "src/formjs/extention/ShowLatestValueEntry/ShowLatestValuePropertiesProvider.js#L5-L67"
  - type: source
    ref: "src/formjs/extention/PersistentEntry/PersistentPropertiesProvider.js#L5-L68"
  - type: source
    ref: "src/formjs/extention/HideIfEntry/HideIfPropertiesProvider.js#L6-L76"
  - type: source
    ref: "src/formjs/extention/LatestBindingEntry/LatestBindingPropertiesProvider.js#L3-L58"
  - type: source
    ref: "src/formjs/extention/BindingEntry/PropertiesProvider.js#L5-L61"
  - type: source
    ref: "src/formjs/fieldTypes/common/propertiesPanel/TicketAutoFillPropertiesProvider.js#L347-L411"
  - type: source
    ref: "src/formjs/propertiesPanel.js#L2202-L2300"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@1.21.2 dist/index.es.js#L9736-L9841 (PropertiesPanelRenderer.registerProvider and _getProviders)"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@1.21.2 dist/index.es.js#L14206-L14254 (default PropertiesProvider, _filterVisibleEntries)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L8272-L8300 (EventBus._addListener priority order)"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@1.21.2 dist/index.es.js#L14716-L14764 (core modules before additionalModules)"
  - type: upstream
    ref: "didi@11.0.1 dist/index.js#L336-L470 (all modules load, then initializers run)"
  - type: article
    ref: "A5 The Properties Panel Provider Contract"
    note: "article explains priority the wrong way round"
  - type: decision
    ref: "Field Guide blueprint §3 (Properties Panel version risk)"
related: [reference/fx-toggle-pattern, reference/schema-keys, reference/modules-and-di, reference/components, reference/autofill, reference/validation, reference/known-risks, article/05-properties-panel-contract, article/06-overriding-default-entries, article/11-dynamic-properties-panels, article/12-cascading-configuration-ui, article/14-searchable-select, article/16-excel-import-export, article/19-form-logics-group]
---

# Properties panel providers

A properties provider is a service with `getGroups(field, editField)`. It returns a middleware `(groups) => groups`. The panel runs the middlewares one after another, starting from an empty list (upstream: `@bpmn-io/form-js-editor@1.21.2 dist/index.es.js#L9701-L9711`).

Source identifiers are quoted as in the code, except that the domain word for the host's work item is written "record". Original names are in the source ref paths.

## At a glance

- **Higher priority runs first.** Equal priority runs in registration order.
- The upstream default provider registers at **1000**, before every custom module.
- So a custom provider at 1000 still runs *after* the default one and can remove its entries.
- 9 providers contribute to one shared **Form Logics** group.
- Custom entries are added after the default provider's visibility filter, so their `isDefaultVisible` never runs.

## Priority and ordering (checked upstream)

1. `registerProvider(provider, priority)` uses 1000 when no priority is given. It subscribes `propertiesPanel.getProviders` on the event bus with that priority; the listener pushes the provider into `event.providers` (upstream: `@bpmn-io/form-js-editor@1.21.2 dist/index.es.js#L9736`, `#L9820-L9832`).
2. `_getProviders()` fires that event and returns the collected list (upstream: `dist/index.es.js#L9833-L9840`).
3. The event bus calls listeners from high to low priority. A new listener with the same priority goes after the existing ones (upstream: `@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L8272-L8300`).
4. The default `PropertiesProvider` calls `propertiesPanel.registerProvider(this)`, so its priority is 1000 (upstream: `@bpmn-io/form-js-editor@1.21.2 dist/index.es.js#L14206-L14210`).
5. The editor builds its injector from core modules first, then `additionalModules` (upstream: `dist/index.es.js#L14716-L14764`). didi loads all modules, then runs the `__init__` lists in module order (upstream: `didi@11.0.1 dist/index.js#L336-L357`, `#L454-L470`). So the default provider is always registered before any custom one.

Result for the source:

| Order | Priority | Providers (registration order) |
|---|---|---|
| 1 | 1000 | upstream default (creates `general`, `condition`, `validation`, …) |
| 2–8 | 1000 | Disabled, Required, Readonly, ShowLatestValue, Persistent (from `src/formjs/extention/index.tsx#L11-L19`), HideIf (`src/formjs/index.ts#L217`), RecordAutoFill (`src/formjs/index.ts#L218`) |
| 9 | 750 | LatestBinding (`src/formjs/extention/LatestBindingEntry/LatestBindingPropertiesProvider.js#L12`) |
| 10+ | 500 | field-type providers in module order (`src/formjs/index.ts#L189-L214`), then Binding (`src/formjs/extention/BindingEntry/PropertiesProvider.js#L8`), then DateTimeValidation (`src/formjs/extention/Validation/DateTimeValidationPropertiesProvider.js#L16`) |

The LatestBinding provider was moved to 750 on purpose: a comment in its constructor notes that at 2000 it ran before `general` existed (`src/formjs/extention/LatestBindingEntry/LatestBindingPropertiesProvider.js#L4-L12`).

## The shared Form Logics group

Every logic provider repeats the same get-or-create code. It finds the group `form-logics` or inserts it right after `general` (or at index 0) (`src/formjs/extention/DisabledEntry/PropertiesProvider.js#L39-L52`):

```js
let g = groups.find(g => g.id === 'form-logics');
if (!g) {
  g = { id: 'form-logics', label: 'Form Logics', entries: [] };
  const i = groups.findIndex(g => g.id === 'general');
  groups.splice(i >= 0 ? i + 1 : 0, 0, g);
}
```

There is no shared helper and no constants file for group ids; `utils/constants.js` only holds one `SUPPORTED_TYPES` list (`src/formjs/utils/constants.js#L1-L9`).

### The 9 contributors

| Provider | Priority | Adds with | Entry id | Entry component | Writes | Source |
|---|---|---|---|---|---|---|
| Disabled | 1000 | `unshift` | `disabledExpression-<id>` | `FeelToggleSwitchEntry`, `feel: 'optional'` | `disabledExpression` / `disabled` | `src/formjs/extention/DisabledEntry/PropertiesProvider.js#L59-L68`, `src/formjs/extention/DisabledEntry/DisabledEntry.js#L18`, `#L75-L82` |
| Required | 1000 | `unshift` | `requiredExpression-<id>` | `FeelToggleSwitchEntry`, optional | `requiredExpression` / `validate.required` | `src/formjs/extention/RequiredEntry/PropertiesProvider.js#L60-L67`, `src/formjs/extention/RequiredEntry/RequiredEntry.js#L17`, `#L95-L98` |
| Readonly | 1000 | `unshift` | `readonlyExpression-<id>` | `FeelToggleSwitchEntry`, optional | `readonlyExpression` / `readonly` | `src/formjs/extention/ReadonlyEntry/PropertiesProvider.js#L58-L67`, `src/formjs/extention/ReadonlyEntry/ReadonlyEntry.js#L20`, `#L78-L81` |
| ShowLatestValue | 1000 | `push` | `showLatestValueExpression-<id>` | `FeelToggleSwitchEntry`, optional | `showLatestValueExpression` / `showLatestValue` | `src/formjs/extention/ShowLatestValueEntry/ShowLatestValuePropertiesProvider.js#L50-L58`, `src/formjs/extention/ShowLatestValueEntry/ShowLatestValueEntry.js#L19`, `#L70-L73` |
| Persistent | 1000 | `push` | `persistentExpression-<id>` | `FeelToggleSwitchEntry`, optional | `persistentExpression` / `persistent` | `src/formjs/extention/PersistentEntry/PersistentPropertiesProvider.js#L51-L59`, `src/formjs/extention/PersistentEntry/PersistentEntry.js#L20`, `#L81-L84` |
| HideIf | 1000 | `push` | `hideIfExpression-<id>` | `FeelEntry`, `feel: 'required'`, label "Hide if" | `conditional.hide` | `src/formjs/extention/HideIfEntry/HideIfPropertiesProvider.js#L59-L67`, `src/formjs/extention/HideIfEntry/HideIfEntry.js#L15`, `#L65-L72` |
| RecordAutoFill | 1000 | `push` | `record-autofill-*-<id>` (9 entries) | local select, searchable select, `FeelEntry` | `recordAutoFillLogic.*` | `src/formjs/fieldTypes/common/propertiesPanel/TicketAutoFillPropertiesProvider.js#L393-L401`, `#L487-L593` |
| LatestBinding | 750 | `unshift` | `latest-binding-expression-<id>` | `FeelEntry`, required | `latestBindingExpression` | `src/formjs/extention/LatestBindingEntry/LatestBindingPropertiesProvider.js#L40-L48`, `src/formjs/extention/LatestBindingEntry/LatestBindingEntry.js#L20`, `#L44-L47` |
| Binding | 500 | `push` | `feel-expression` (**the same id for every field**) | `FeelEntry`, required, label "Binding" | `feelExpression` | `src/formjs/extention/BindingEntry/PropertiesProvider.js#L43-L49`, `src/formjs/extention/BindingEntry/BindingEntry.js#L21`, `#L39-L46` |

The RecordAutoFill entry ids and the key `recordAutoFillLogic` are shown with the renamed word; the original spelling is in the source ref path (see `reference/autofill`).

### Resulting entry order

Derived from priority, registration order and `unshift`/`push`:

1. Latest Binding
2. Read only
3. Required
4. Disabled
5. Show Latest Value
6. Persistent
7. Hide if
8. the RecordAutoFill entries
9. Binding

How: Disabled, Required and Readonly each `unshift` in that order, so Readonly ends up first of the three. ShowLatestValue, Persistent, HideIf and RecordAutoFill `push`. LatestBinding (750) `unshift`s after all of them. Binding (500) `push`es last. Confirm it in the lab.

### Supported types per provider

Each provider has its own inline list. They differ:

| List | Types | Used by | Source |
|---|---|---|---|
| 17 inputs | textfield, textarea, number, select, radio, checkbox, checklist, taglist, datetime, date, time, dropdown, datagrid, button, gridfield, fileupload, newImageView | Disabled, Required, Readonly, ShowLatestValue, Binding, RecordAutoFill | `src/formjs/extention/DisabledEntry/PropertiesProvider.js#L18-L22`, `src/formjs/extention/BindingEntry/PropertiesProvider.js#L16-L20`, `src/formjs/fieldTypes/common/propertiesPanel/TicketAutoFillPropertiesProvider.js#L360-L365` |
| 17 + containers | the 17 plus `group`, `dynamiclist` | Persistent | `src/formjs/extention/PersistentEntry/PersistentPropertiesProvider.js#L17-L23` |
| 16 | the 17 without `button` | LatestBinding | `src/formjs/extention/LatestBindingEntry/LatestBindingPropertiesProvider.js#L17-L22` |
| 28 | all inputs plus filepicker, expression, iframe, group, dynamiclist, html, text, table, spacer, image, documentPreview, separator | HideIf (`SUPPORTED_TYPES`) | `src/formjs/utils/constants.js#L1-L9` |

Notes:
- `date`, `time` and `datagrid` are not field types in form-js 1.21.2 (date and time are `datetime` subtypes) (upstream: `@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L6533-L6538`).
- `table` is in none of the Form Logics lists except HideIf, but it is keyed in the source, so FieldLock still locks it (`src/formjs/fieldTypes/table/render/TableFieldRenderer.js#L616`).

## Removed upstream entries

| Provider | Removes | Where | Source |
|---|---|---|---|
| Disabled | entries `disabled`, `logic-disabled` | from all groups, for every field type | `src/formjs/extention/DisabledEntry/PropertiesProvider.js#L24-L32` |
| Readonly | entries `readonly`, `logic-readonly` | all groups | `src/formjs/extention/ReadonlyEntry/PropertiesProvider.js#L23-L31` |
| Required | entries `required`, `logic-required` | all groups | `src/formjs/extention/RequiredEntry/PropertiesProvider.js#L38-L45` |
| HideIf | the whole `condition` group, plus entries `hide`, `conditional-hide`, `hideExpression` | all groups | `src/formjs/extention/HideIfEntry/HideIfPropertiesProvider.js#L20-L31` |
| DateTime | entries `date-label`, `time-label`, `dateLabel`, `timeLabel` | `general` | `src/formjs/fieldTypes/DateTime/propertiesPanel/DateTimePropertiesProvider.js#L23-L33` |

The removal runs before the type check, so it applies to every field type, also those that get no replacement entry (`src/formjs/extention/DisabledEntry/PropertiesProvider.js#L24-L37`).

Side effect at render time: the Required provider migrates a legacy top-level `required` boolean into `validate.required` with `editField` calls inside `getGroups` (`src/formjs/extention/RequiredEntry/PropertiesProvider.js#L20-L36`).

## Field-type providers (priority 500)

| Provider | Applies to | Group | Entries → keys | Source |
|---|---|---|---|---|
| Grid | `gridfield` | `general` (push) | `grid_config.*`: `dynamic_grid`, `grid_columns`, `add_row_disabled`, `remove_row_disabled`, `disable_column_reorder`, `disabled_columns`, `required_expected_columns`, `optional_expected_columns`, `max_file_size`, `allowed_file_types`, `validation_rules`, `calculation_total_column`, `calculate_unique_values` | `src/formjs/fieldTypes/gridField/propertiesPanel/GridFieldPropertiesProvider.js#L768-L800`; keys read at `src/formjs/fieldTypes/gridField/render/Gridfield.js#L61-L75` |
| Dropdown | `dropdown` | `general` (push) | always: `dropdown-is-multi-<id>` (`is_multi`), `dropdown-data-source-<id>` (`data_source`), `dropdown-placeholder-<id>`, `dropdown-allow-empty`; then per data source (below) | `src/formjs/fieldTypes/dropdown/propertiesPanel/DropdownPropertiesProvider.js#L858-L883`, `#L1076-L1110` |
| Radio | `radio` with static `values` | `general` (push) | `radio-conditional-rules` → `radio_config.conditional_rules`, `priority_mode` | `src/formjs/fieldTypes/radio/propertiesPanel/RadioPropertiesProvider.js#L13-L43` |
| Checklist | `checklist` with static `values` | `general` (push) | `checklist-conditional-rules` → `checklist_config.*` | `src/formjs/fieldTypes/checklist/propertiesPanel/ChecklistPropertiesProvider.js#L9-L48` |
| Attachment | `fileupload` | new group `validation` after `general` | `maxFileNumber`, `maxTotalSize`, `attachedType`, `blacklistAttachedText`, `whitelistAttachedList` → `validate.*` | `src/formjs/fieldTypes/attachment/propertiesPanel/FileUploadPropertiesProvider.js#L16-L37`, `#L63-L115` |
| DateTime | `datetime` | new group `datetime-settings` after `general` | `subtype` (date / datetime / time) | `src/formjs/fieldTypes/DateTime/propertiesPanel/DateTimePropertiesProvider.js#L17-L60` |
| Image list | `newImageView` | new groups `layout`, `validation` | `layout.image_size`, `validate.maxFileNumber`, `validate.maxTotalSize` | `src/formjs/fieldTypes/ImageViewField/propertiesPanel/ImageViewPropertiesProvider.js#L13-L48` — **never instantiated**, see below |
| Image key | built-in `image` | `general` (unshift) | `key` | `src/formjs/fieldTypes/ImageViewFieldForm/propertiesPanel/ImageViewPropertiesProvider.js#L8-L45` |
| API AutoFill | `textfield`, `number`, `textarea`, `dropdown` | `general` (push) | `autofill-*-<id>` → `autoFillLogic.*` | `src/formjs/fieldTypes/common/propertiesPanel/AutoFillPropertiesProvider.js#L281-L307`, `#L312-L395` |
| Tab title | every component except the form root | `general`, after `key` | `tab-title-<id>` → `tabTitle` | `src/formjs/fieldTypes/common/propertiesPanel/TabTitlePropertiesProvider.js#L13-L57` |
| Table | `table` | `general` (push) | `table_config.*` (defaults in `src/formjs/fieldTypes/table/render/TableFieldRenderer.js#L620-L651`) | `src/formjs/fieldTypes/table/propertiesPanel/TablePropertiesProvider.js#L369-L393` |
| Html | `html` | `general` (unshift if missing) | `key` | `src/formjs/fieldTypes/html/propertiesPanel/HtmlPropertiesProvider.js#L8-L45` |
| DynamicList | `dynamiclist` | `general`, after `defaultRepetitions` (or at the end) | `minimumRepetitions`, `maximumRepetitions` | `src/formjs/fieldTypes/dynamicList/propertiesPanel/DynamicListPropertiesProvider.js#L12-L75` |
| DateTimeValidation | `date`, `datetime`, `time` | `validation` (found or created after `form-logics`) | `validation-rules-header-<key>`, `validation-rule-<key>-<i>` → `validation_rules[{expression, message}]` | `src/formjs/extention/Validation/DateTimeValidationPropertiesProvider.js#L9-L80` |

Dropdown entries per `data_source` (`src/formjs/fieldTypes/dropdown/propertiesPanel/DropdownPropertiesProvider.js#L1118-L1293`):

| `data_source` | Entries | Lines |
|---|---|---|
| `manual` | `dropdown-is-searchable`, `dropdown-static-values-<id>` (with Excel import/export), `dropdown-conditional-rules-<id>` | `#L1118-L1160` |
| `api_options` | `dropdown-hierarchical-api-list-<id>`, `dropdown-hierarchical-parent-field-<id>`, `dropdown-is-searchable`, `dropdown-is-mega-dropdown`, two legacy id entries, `dropdown-source-field-<id>` | `#L1161-L1225` |
| `binding_value` | `dropdown-is-searchable`, `dropdown-binding-value-hint-<id>` | `#L1226-L1242` |
| `predefined_apis` | `dropdown-is-searchable`, `dropdown-is-mega-dropdown`, `dropdown-predefined-api`, `dropdown-predefined-parent-field-<id>`, `dropdown-predefined-filter-key-<id>` | `#L1243-L1293` |

Switching `data_source` deletes the keys of the other sources (`src/formjs/fieldTypes/dropdown/propertiesPanel/DropdownPropertiesProvider.js#L935-L993`). Two entry ids (`dropdown-allow-empty`, `dropdown-is-searchable`) are not unique per field.

## The service-name collision

- `ImageViewField/propertiesPanel/index.js` and `ImageViewFieldForm/propertiesPanel/index.js` both define the service `imageViewPropertiesProvider` (`src/formjs/fieldTypes/ImageViewField/propertiesPanel/index.js#L4-L7`, `src/formjs/fieldTypes/ImageViewFieldForm/propertiesPanel/index.js#L5-L8`).
- didi first loads every module into one provider map (a later key overwrites an earlier one), then runs the `__init__` lists (upstream: `didi@11.0.1 dist/index.js#L404-L423`, `#L454-L470`).
- So both `__init__` entries resolve to the `image` provider, and the `newImageView` provider (layout and validation groups) is never built in the editor. The `image` provider is registered once, at the position of the first module (`src/formjs/index.ts#L204-L206`).

## The vendored properties panel

- `src/formjs/propertiesPanel.js` (4420 lines) is the `@bpmn-io/properties-panel` ESM build; it ends with the package's export list and source-map comment (`src/formjs/propertiesPanel.js#L4419-L4420`).
- Main change: the FEEL text field reads `eventBus` from **props**. The `useContext(EventContext)` lines are commented out (`src/formjs/propertiesPanel.js#L2202-L2232`), and the prop is used to fire `propertiesPanel.openPopup` (`src/formjs/propertiesPanel.js#L2297-L2299`).
- That is why every custom `FeelEntry` / `FeelToggleSwitchEntry` call passes `eventBus` (example: `src/formjs/fieldTypes/common/propertiesPanel/TicketAutoFillPropertiesProvider.js#L622-L635`).
- `FeelEntry` is at `#L2663`, `FeelToggleSwitchEntry` at `#L2826` (`src/formjs/propertiesPanel.js#L2663`, `#L2826`).
- Most entries import from this file (26 files import `@/formjs/propertiesPanel`); four providers also import helpers from the real package (Dropdown, Grid, Image list, Table).

## `isDefaultVisible` on custom entries is inert

- The default provider filters entries with `isDefaultVisible(field) || hasEntryConfigured(fieldDefinition, entry.id)` inside its own `getGroups` (upstream: `@bpmn-io/form-js-editor@1.21.2 dist/index.es.js#L14211-L14233`, `#L10063-L10071`).
- `hasEntryConfigured` checks the field config's `propertiesPanelEntries` list (upstream: `dist/index.es.js#L10063-L10071`).
- Custom providers add their entries later, so the filter never sees them. Their `isDefaultVisible` functions (for example `src/formjs/extention/BindingEntry/BindingEntry.js#L28`, `src/formjs/extention/DisabledEntry/DisabledEntry.js#L24`) are never called. Each provider's own type check is what actually hides the entry.

## Other notes

- A `getGroups` middleware can call hooks only inside entry components. The RecordAutoFill entry components call hooks after an early `return null` (`src/formjs/fieldTypes/common/propertiesPanel/TicketAutoFillPropertiesProvider.js#L783-L792`); see `reference/known-risks`.
- The searchable select used in panel entries exists as three local copies (`src/formjs/fieldTypes/dropdown/propertiesPanel/DropdownPropertiesProvider.js#L304`, `src/formjs/fieldTypes/common/propertiesPanel/AutoFillPropertiesProvider.js#L64`, `src/formjs/fieldTypes/common/propertiesPanel/TicketAutoFillPropertiesProvider.js#L63`).
- Excel import/export (exceljs) is inlined in the dropdown provider (`src/formjs/fieldTypes/dropdown/propertiesPanel/DropdownPropertiesProvider.js#L19`, `#L704-L705`, `#L1436`).

## In the Field Guide rebuild

Decisions from the blueprint, not facts about the source:

- Import the `@bpmn-io/properties-panel` version that form-js-editor 1.21.2 depends on, not the copied 4,420-line file, so entries and contexts match (blueprint §3).
- Lessons teach priority the corrected way: higher runs first; equal priority falls back to registration order. `isDefaultVisible` has no effect on custom entries (blueprint §8, corrections to articles 1 and 5).
- The article 19 correction: nine providers contribute to the Form Logics group, not seven (blueprint §8).
- The searchable select is extracted into one shared component (blueprint §8, article 14).
- Part 3 "The Properties Panel" teaches the provider contract, priority and ordering, and one shared "Form Logics" group with a Chain lab (provider/validator chain) (blueprint §7).
- A lab loads only the modules its lesson needs, so the panel shows only what the lesson talks about (blueprint §3).
