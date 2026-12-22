---
id: reference/components
title: Components (12 field types)
kind: reference
group: "Architecture"
group_order: 2
status: verified-against-source
summary: The 12 field types the source registers (4 new, 8 overrides of form-js 1.21.2 built-ins), the image provider, each config, data sources, value shapes, the React island and wrapper-service bridges, and the orphaned folders.
keywords: [components, field types, dropdown, gridfield, fileupload, newImageView, select, taglist, radio, checklist, html, dynamiclist, datetime, table, image, react island, createRoot, wrapper service, formFields.register, config, emptyValue, keyed, orphan]
sources:
  - type: source
    ref: "src/formjs/fields/*.ts (Field Guide)"
    note: "the tier-1 components as built for this site"
  - type: source
    ref: "src/formjs/index.ts#L49-L90"
  - type: source
    ref: "src/formjs/fieldTypes/dropdown/render/index.js#L5-L81"
  - type: source
    ref: "src/formjs/fieldTypes/dropdown/render/DropdownFieldRenderer.js#L22-L577"
  - type: source
    ref: "src/formjs/fieldTypes/select/render/SelectFieldRenderer.js#L21-L146"
  - type: source
    ref: "src/formjs/fieldTypes/select/render/useFieldOptions.js#L8-L70"
  - type: source
    ref: "src/formjs/fieldTypes/radio/render/index.js#L7-L95"
  - type: source
    ref: "src/formjs/fieldTypes/checklist/render/index.js#L7-L93"
  - type: source
    ref: "src/formjs/fieldTypes/html/render/index.js#L7-L71"
  - type: source
    ref: "src/formjs/fieldTypes/dynamicList/render/index.js#L1-L132"
  - type: source
    ref: "src/formjs/fieldTypes/DateTime/render/DateTimeFieldRenderer.js#L14-L209"
  - type: source
    ref: "src/formjs/fieldTypes/table/render/TableFieldRenderer.js#L20-L652"
  - type: source
    ref: "src/formjs/fieldTypes/gridField/render/Gridfield.js#L26-L760"
  - type: source
    ref: "src/formjs/fieldTypes/attachment/render/FileUploadFieldRenderer.js#L15-L207"
  - type: source
    ref: "src/formjs/fieldTypes/ImageViewField/render/ImageViewFieldRenderer.js#L16-L245"
  - type: source
    ref: "src/formjs/fieldTypes/ImageViewFieldForm/render/index.js#L1-L75"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L6533-L6553 (built-in formFields list and FormFields registry)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js (Table.config: type 'table', keyed false, group 'presentation'; FilePicker.config; Html.config; DynamicList.config)"
  - type: upstream
    ref: "didi@11.0.1 dist/index.js#L362-L425 (module loading)"
  - type: decision
    ref: "Field Guide blueprint §9 (Components)"
related: [reference/modules-and-di, reference/properties-panel-providers, reference/field-lock, reference/evaluator-binding, reference/known-risks, article/02-custom-field-four-layers, article/09-react-inside-preact, article/17-replacing-datetime, article/18-file-handling-lifecycle, article/13-conditional-options-algorithm]
---

# Components (12 field types)

The source registers 12 field types with `formFields.register(type, Component)`. Four are new types. Eight replace a form-js 1.21.2 built-in of the same name. One more module adds a properties entry to the built-in `image` type.

Source identifiers are quoted as they are in the code, except that the domain word for the host's work item is shown as "record". The original names are in the source ref paths.

## At a glance

| Type | New or override | Palette label / group | keyed | emptyValue | How it renders | Source |
|---|---|---|---|---|---|---|
| `dropdown` | new | "Dropdown" / `selection` | true | (default) | wrapper service (Set broadcast) → Preact → React island | `src/formjs/fieldTypes/dropdown/render/DropdownFieldRenderer.js#L551-L577` |
| `gridfield` | new | "Grid" / `basic-input` (from `FilePicker.config`) | true | `null` | Preact (htm) + small React island for column mapping | `src/formjs/fieldTypes/gridField/render/Gridfield.js#L741-L753` |
| `fileupload` | new | "Attachment" / `selection` | true | `[]` | wrapper service → Preact → React island | `src/formjs/fieldTypes/attachment/render/FileUploadFieldRenderer.js#L184-L207` |
| `newImageView` | new | "Image List" / `selection` | true | `[]` | wrapper service → Preact → React island | `src/formjs/fieldTypes/ImageViewField/render/ImageViewFieldRenderer.js#L220-L245` |
| `select` | override | built-in `Select.config` | built-in | built-in | Preact → React root per instance | `src/formjs/fieldTypes/select/render/SelectFieldRenderer.js#L133-L141` |
| `taglist` | override | built-in `Taglist.config` | built-in | built-in | same as `select`, multi | `src/formjs/fieldTypes/select/render/SelectFieldRenderer.js#L143-L146` |
| `radio` | override | built-in `Radio.config` | built-in | built-in | wrapper calls built-in `Radio` | `src/formjs/fieldTypes/radio/render/index.js#L22-L86` |
| `checklist` | override | built-in `Checklist.config` | built-in | built-in | wrapper calls built-in `Checklist` | `src/formjs/fieldTypes/checklist/render/index.js#L22-L84` |
| `html` | override | built-in `Html.config` | false (built-in) | — | wrapper calls built-in `Html` | `src/formjs/fieldTypes/html/render/index.js#L21-L62` |
| `dynamiclist` | override | built-in config, new `create` defaults | built-in | built-in | wrapper around built-in `DynamicList` + DOM guard | `src/formjs/fieldTypes/dynamicList/render/index.js#L33-L123` |
| `datetime` | override | "Date Time" / `basic-input` | true | (none set) | Preact → React island (date picker) | `src/formjs/fieldTypes/DateTime/render/DateTimeFieldRenderer.js#L192-L209` |
| `table` | override | "Table" / `selection` | **true** | (none set) | wrapper service (Set broadcast) → Preact → React island | `src/formjs/fieldTypes/table/render/TableFieldRenderer.js#L612-L652` |

Plus: a provider that adds a `key` entry to the built-in `image` type (`src/formjs/fieldTypes/ImageViewFieldForm/propertiesPanel/ImageViewPropertiesProvider.js#L8-L45`).

### Why `table` is an override

- form-js-viewer 1.21.2 ships a built-in `table` field: `Table.config` has `type: 'table'`, `keyed: false` and `group: 'presentation'` (upstream: `@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js`, `Table.config`; the built-in list is at `dist/index.es.js#L6533-L6538`).
- The source registers its own renderer under the same type `'table'` (`src/formjs/fieldTypes/table/render/TableFieldRenderer.js#L20`, `src/formjs/fieldTypes/table/render/index.js#L67-L68`).
- `FormFields.register` simply overwrites the map entry for that type (upstream: `dist/index.es.js#L6547-L6549`). So the custom table replaces the built-in one.
- Its config changes the meaning of the type: `keyed: true`, group `selection`, and a `table_config` default object (`src/formjs/fieldTypes/table/render/TableFieldRenderer.js#L612-L652`).
- Saved schemas that used the built-in table (with `columns`, `dataSource`) are read through a legacy path that copies root `columns` into `table_config.columns` (`src/formjs/fieldTypes/table/render/TableFieldRenderer.js#L226-L250`).

## Registration

- The viewer `CustomForm` loads the render modules in this order: grid, dropdown, select (select + taglist), radio, checklist, attachment, datetime, image list, image provider file, html, dynamic list, then the evaluator modules, then table, then user modules, then FieldLock last (`src/formjs/index.ts#L56-L74`).
- The editor `CustomFormEditor` loads the same render modules plus their properties providers (`src/formjs/index.ts#L189-L220`). See `reference/modules-and-di`.
- Every render module is a didi module with one `__init__` service whose constructor calls `formFields.register(...)` (example: `src/formjs/fieldTypes/gridField/render/index.js#L7-L19`).
- Because the later `register` call wins, each override only has to register under the built-in type name. FieldLock relies on this too: it re-registers every lockable type with a wrapper, so it must load last (`src/formjs/index.ts#L73`; see `reference/field-lock`).

## The two bridge patterns

### Pattern 1: React island inside a Preact renderer

Used by `dropdown`, `table`, `fileupload`, `newImageView` and `datetime`.

1. The Preact renderer (htm `html` from `diagram-js/lib/ui`) outputs an empty container whose id ends in `-container-instance-N` (`src/formjs/fieldTypes/dropdown/render/DropdownFieldRenderer.js#L125-L127`, `#L252`).
2. A `useLayoutEffect` finds the container with `document.getElementById`, then calls `createRoot(container).render(React.createElement(Component, props))` on the first run and `root.render(...)` on later runs (`src/formjs/fieldTypes/dropdown/render/DropdownFieldRenderer.js#L143-L212`).
3. Roots are kept in a module-level `Map` keyed by container id (`src/formjs/fieldTypes/dropdown/render/DropdownFieldRenderer.js#L24`, `#L173-L187`).
4. On unmount the entry is marked `mounted: false`. After 150 ms the root is unmounted only if it is still unmarked and the container is still in the DOM; the Map entry is always deleted (`src/formjs/fieldTypes/dropdown/render/DropdownFieldRenderer.js#L214-L243`).

The same code is repeated in each renderer:
- table: `src/formjs/fieldTypes/table/render/TableFieldRenderer.js#L23`, `#L94-L201`
- attachment: `src/formjs/fieldTypes/attachment/render/FileUploadFieldRenderer.js#L17`, `#L86-L163`
- image list: `src/formjs/fieldTypes/ImageViewField/render/ImageViewFieldRenderer.js#L25`, `#L113-L199`
- datetime: `src/formjs/fieldTypes/DateTime/render/DateTimeFieldRenderer.js#L17`, `#L87-L174`

There is no generation counter. The 150 ms delay plus the DOM check is the only race protection.

### Pattern 1b: one React root per instance, held in a ref

A simpler variant, used by `select`/`taglist` and the grid's column picker.

- The root is created from a `ref` in a mount-only `useLayoutEffect`. It is unmounted with `setTimeout(() => root.unmount(), 0)`, because React must not unmount a root while it may still be rendering (`src/formjs/fieldTypes/select/render/SelectFieldRenderer.js#L54-L66`).
- A second `useLayoutEffect` with no dependency list re-renders the React element on every Preact render (`src/formjs/fieldTypes/select/render/SelectFieldRenderer.js#L68-L89`).
- Same shape in `src/formjs/fieldTypes/gridField/render/ColumnSelect.js#L9-L39`.
- No ids, no global Map, no `document` lookup.

### Pattern 2: the wrapper service

Used by `dropdown`, `table`, `radio`, `checklist`, `html`, `fileupload` and `newImageView`.

- The module's service constructor listens to `changed` and caches `event.data` (`src/formjs/fieldTypes/radio/render/index.js#L13-L19`).
- It defines a wrapper component and registers it instead of the real renderer (`src/formjs/fieldTypes/radio/render/index.js#L22-L86`).
- The wrapper calls the real renderer **as a plain function**, for example `return Radio({ ...props, field: modifiedField, formData })`. The renderer's hooks then run in the wrapper's hook slots (`src/formjs/fieldTypes/radio/render/index.js#L77`).
- It copies the config: `RadioWrapper.config = Radio.config` (`src/formjs/fieldTypes/radio/render/index.js#L81-L83`).

Two variants exist:

| Variant | Used by | How data reaches the wrapper | Source |
|---|---|---|---|
| Set broadcast | `dropdown`, `table` | One class-level `changed` and `form.init` listener pushes data to a `Set` of `setFormData` functions | `src/formjs/fieldTypes/dropdown/render/index.js#L8-L67`, `src/formjs/fieldTypes/table/render/index.js#L8-L65` |
| Listener per instance | `radio`, `checklist`, `html`, `fileupload`, `newImageView` | Each wrapper adds its own `eventBus.on('changed')` in `useEffect` and removes it on unmount | `src/formjs/fieldTypes/radio/render/index.js#L25-L39`, `src/formjs/fieldTypes/attachment/render/index.js#L32-L46` |

The dropdown's `render/README.md` explains why the dropdown moved to the Set broadcast: per-component listeners were unreliable for fields that are hidden and shown later (`src/formjs/fieldTypes/dropdown/render/README.md#L29-L46`).

## Each type

### `dropdown` (new)

- Config: `type: 'dropdown'`, label "Dropdown", group `selection`, `keyed: true`, `propertiesPanelEntries: ['key','label','description','disabled','readonly']` (`src/formjs/fieldTypes/dropdown/render/DropdownFieldRenderer.js#L551-L557`).
- `create` writes a `dropdown_config` default: `is_multi: false`, `is_searchable: true`, `is_mega_dropdown: false`, `data_source: 'manual'`, `filter_options: []`, `conditional_rules: []`, `priority_mode: true`, `static_values: []` (`src/formjs/fieldTypes/dropdown/render/DropdownFieldRenderer.js#L559-L577`).
- Mode selection happens in `selectComponentAndProps` (`src/formjs/fieldTypes/dropdown/render/DropdownFieldRenderer.js#L263-L470`):

| `data_source` | Component | Options come from | Source |
|---|---|---|---|
| `manual` | `FormStaticSelectDropdown` | `static_values`, filtered by `conditional_rules` | `#L266-L292` |
| `binding_value` | `FormStaticSelectDropdown` | data key `${key}_binding_options`, written by the Binding evaluator from `feelExpression` | `#L294-L325` |
| `predefined_apis` | API or mega component | a stored API record (`predefined_api_details`: endpoint, search/page/result/total keys, fields, mappings) | `#L479-L508` |
| `api_options` | API or mega component | a hierarchical category values endpoint of the host's forms service; a hierarchical category key ending in `_id` selects the category | `#L510-L527` |
| `api_options` with no category | API or mega component | a **hard-coded category id** in the URL | `#L529-L544` |

- API variants: `is_mega_dropdown` picks a modal picker (`FormMultiMegaDropdown` / `FormSingleMegaDropdown`); otherwise `FormApiMultiSelectDropdown` / `FormApiSingleSelectDropdown` (`src/formjs/fieldTypes/dropdown/render/DropdownFieldRenderer.js#L392-L468`).
- Cascading: `filter_options[{fieldKey, filterKey}]`, plus the predefined parent field and the hierarchical parent field (sent as `parent_filter`) (`src/formjs/fieldTypes/dropdown/render/DropdownFieldRenderer.js#L370-L386`).
- For API sources the value is the label field: `value: apiConfig.labelField` (`src/formjs/fieldTypes/dropdown/render/DropdownFieldRenderer.js#L362`).
- Multi values are parsed from arrays, JSON strings and two legacy encodings (`src/formjs/fieldTypes/dropdown/render/DropdownFieldRenderer.js#L41-L60`).
- The API components skip fetching while the field is disabled or read-only (`src/formjs/components/FormApiSingleSelectDropdown/FormApiSingleSelectDropdown.tsx#L112`, `src/formjs/components/FormApiMultiSelectDropdown/FormApiMultiSelectDropdown.tsx#L92`). They cancel older requests through a host `useLatestRequest` hook (`src/formjs/components/FormApiSingleSelectDropdown/FormApiSingleSelectDropdown.tsx#L105-L113`).
- A single API dropdown fires a `document`-level `CustomEvent('dropdown:labelSelected')` (`src/formjs/components/FormApiSingleSelectDropdown/FormApiSingleSelectDropdown.tsx#L347`); see `reference/events`.

### `select` and `taglist` (overrides)

- Registered under the built-in names in `src/formjs/fieldTypes/select/render/index.js#L10-L13`. The built-in registrations are kept as comments to switch back (`#L15-L21`).
- The config is the built-in one: `SelectFieldRenderer.config = Select.config`, `TaglistFieldRenderer.config = Taglist.config` (`src/formjs/fieldTypes/select/render/SelectFieldRenderer.js#L141`, `#L146`). Schema, panel and submitted values stay form-js's own.
- Options follow form-js's order: `valuesKey` (read from `form._getState().initialData`), then static `values`, then `valuesExpression` via `useExpressionEvaluation` (`src/formjs/fieldTypes/select/render/useFieldOptions.js#L21-L39`).
- `useFormService` reads services through `useContext(FormContext).getService`, because the `useService` exported by form-js belongs to the editor and finds nothing in the viewer (`src/formjs/fieldTypes/select/render/useFieldOptions.js#L4-L10`).
- Like form-js, a value that is not among the options is removed (`src/formjs/fieldTypes/select/render/SelectFieldRenderer.js#L41-L48`).
- A hidden `<input id=domId aria-hidden>` keeps the label, focus and "go to error" wiring, and is what DOM-based evaluators find (`src/formjs/fieldTypes/select/render/SelectFieldRenderer.js#L95-L125`).

### `radio` and `checklist` (overrides)

- Wrappers around the built-in components; the options are filtered by `radio_config` / `checklist_config.conditional_rules` through `applyConditionalRules` (`src/formjs/fieldTypes/radio/render/index.js#L41-L54`, `src/formjs/fieldTypes/checklist/render/index.js#L41-L53`).
- `priority_mode` defaults to true (`src/formjs/fieldTypes/radio/render/index.js#L46`).
- A selection that is no longer visible is cleared after `setTimeout(0)` with `props.onChange({ field: props.field.key, value })`. It passes the key string where form-js passes the field object (`src/formjs/fieldTypes/radio/render/index.js#L56-L66`, `src/formjs/fieldTypes/checklist/render/index.js#L55-L65`).
- When no rule matches, `applyConditionalRules` shows all options (`src/formjs/utils/conditionalRules.js#L33`, `#L94`, `#L106`). The static dropdown returns none in the same case (`src/formjs/components/FormStaticSelectDropdown/FormStaticSelectDropdown.tsx#L148-L149`, `#L172-L174`). See `reference/known-risks`.

### `html` (override)

- If the field has a `key` and the form data has a value under it, that value replaces `content` (`src/formjs/fieldTypes/html/render/index.js#L40-L51`).
- The content is still rendered by the built-in `Html`, which templates it and sanitises the result (upstream: `@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js`, `Html`, `sanitize: true`).
- The built-in `Html.config` has `keyed: false`, so form-js does not bind or submit this key; only the wrapper reads it (upstream `Html.config`; `src/formjs/fieldTypes/html/render/index.js#L58-L60`).

### `dynamiclist` (override)

- Adds `minimumRepetitions` (default 1) and `maximumRepetitions` (default 100); invalid values fall back to the defaults (`src/formjs/fieldTypes/dynamicList/render/index.js#L8-L29`).
- Add and remove are blocked when the list is locked (`readonly || disabled`) or at the limit (`src/formjs/fieldTypes/dynamicList/render/index.js#L41-L43`).
- It disables the built-in buttons in the DOM and also cancels their clicks in the capture phase, but only for buttons of this list, not of nested lists (`src/formjs/fieldTypes/dynamicList/render/index.js#L45-L101`).
- The config keeps the built-in one and only changes `create` to add the two defaults (`src/formjs/fieldTypes/dynamicList/render/index.js#L111-L121`).

### `datetime` (override)

- Config: label "Date Time", group `basic-input`, `keyed: true`, `subtype` default `'date'` (`src/formjs/fieldTypes/DateTime/render/DateTimeFieldRenderer.js#L192-L209`).
- It renders the host's date picker (built on rsuite) in a React island (`src/formjs/components/DateTime/DateTime.tsx#L1-L3`).
- Stored strings: `YYYY-MM-DD`, `HH:mm:ss`, or `YYYY-MM-DD HH:mm:ss` with a space, not ISO `T` (`src/formjs/components/DateTime/DateTime.tsx#L80-L103`, `#L114-L118`).
- It reads `field.required`, not `field.validate.required` (`src/formjs/components/DateTime/DateTime.tsx#L28`).
- The built-in date and time label entries are removed from the panel (see `reference/properties-panel-providers`).

### `table` (override)

- `selectComponentAndProps` picks: `manual` → `FormStaticTable` (static rows, filter rules, `conditional_rules`, search) (`src/formjs/fieldTypes/table/render/TableFieldRenderer.js#L252-L303`); `api_options` / `predefined_apis` → `FormApiTable` (server paging, parent filters) (`#L305-L434`); `is_mega_table` → `FormMegaTable` (`#L395-L415`).
- `FormStaticTable` runs `table_config.conditional_rules` with `new Function` and no try/catch wrapper (`src/formjs/components/FormStaticTable/FormStaticTable.tsx#L185`).
- API and mega tables never fetch while disabled or read-only, so a read-only table shows no rows (`src/formjs/components/FormApiTable/FormApiTable.tsx#L127-L128`, `src/formjs/components/FormMegaTable/FormMegaTable.tsx#L139`).
- Error and setup messages are written with `container.innerHTML`, including `error.message` (`src/formjs/fieldTypes/table/render/TableFieldRenderer.js#L136-L165`).

### `gridfield` (new)

- The config spreads `FilePicker.config` and overrides only `type`, `label`, `iconUrl` and `propertiesPanelEntries` (`src/formjs/fieldTypes/gridField/render/Gridfield.js#L741-L753`). So it inherits `keyed: true`, group `basic-input`, `emptyValue: null` and a `create` that adds no `grid_config` defaults (upstream `FilePicker.config`).
- The value is column-major: `{ [column]: string[], "__cols__order__": string[] }` (`src/formjs/fieldTypes/gridField/render/Gridfield.js#L757-L760`).
- New rows are added at the top (`src/formjs/fieldTypes/gridField/render/Gridfield.js#L288-L299`).
- Columns are static (`grid_config.grid_columns`) or imported from xlsx/csv with exceljs (`src/formjs/fieldTypes/gridField/render/Gridfield.js#L449-L499`, `#L815-L898`); xlsx export at `#L518-L550`.
- The grid is locked when `disabled || readonly` (`src/formjs/fieldTypes/gridField/render/Gridfield.js#L247`).
- Cell rules (regex and conditional) are checked in the renderer (`src/formjs/fieldTypes/gridField/render/Gridfield.js#L101-L205`) and again in the grid validation evaluator (see `reference/validation`).

### `fileupload` (new)

- Config: label "Attachment", group `selection`, `keyed: true`, `emptyValue: []`; `create` adds empty `validate.maxFileNumber`, `maxTotalSize`, `attachedValidationType`, `blacklistAttachment`, `whitelistAttachment` (`src/formjs/fieldTypes/attachment/render/FileUploadFieldRenderer.js#L184-L207`).
- The value is `[...storedRefs, ...pendingNames]` (`src/formjs/components/FileUpload/FileUpload.tsx#L86-L87`).
- The `File` objects go to `eventBus._pendingFilesRef.current`, a `Map<key, File[]>` (`src/formjs/components/FileUpload/FileUpload.tsx#L91-L106`). The map is created by `CustomForm` and, if missing, by the render module (`src/formjs/index.ts#L82-L89`, `src/formjs/fieldTypes/attachment/render/index.js#L11-L16`). The host uploads the files at submit.
- The wrapper passes `eventBus` to the renderer as a prop (`src/formjs/fieldTypes/attachment/render/index.js#L48-L53`).

### `newImageView` (new)

- Config: label "Image List", group `selection`, `keyed: true`, `emptyValue: []`; `create` adds `layout.image_size` (default `lg`) and `validate.maxFileNumber` / `maxTotalSize` (`src/formjs/fieldTypes/ImageViewField/render/ImageViewFieldRenderer.js#L220-L245`).
- The module resolves `form` non-strictly (`injector.get('form', false)`), because the same module is loaded in the editor, which has no `form` service (`src/formjs/fieldTypes/ImageViewField/render/index.js#L8-L17`).
- On the first capture the uploader writes location and date into form data with `form._setState` (`src/formjs/components/FormImageUploader/FormImageUploader.tsx#L232-L260`). The date is formatted in a fixed IANA timezone (`src/formjs/components/FormImageUploader/captureUtils.ts#L137-L155`).

### The built-in `image` type

- `ImageViewFieldForm/propertiesPanel` adds a `key` entry ("Variable key for dynamic image source") to the general group of `image` fields (`src/formjs/fieldTypes/ImageViewFieldForm/propertiesPanel/ImageViewPropertiesProvider.js#L13-L40`).
- No viewer code reads that key: the file loaded as the "image render module" is a copy of the provider class, not a renderer (`src/formjs/fieldTypes/ImageViewFieldForm/render/index.js#L1-L46`, loaded at `src/formjs/index.ts#L65`).
- didi treats each own key of a module object as a provider. The class's only own key is `$inject`, so loading it registers a stray provider named `$inject` and runs nothing (upstream: `didi@11.0.1 dist/index.js#L404-L423`).

## Orphaned folders and files

None of these is imported by `src/formjs/index.ts` or any other used file:

- `fieldTypes/number`, `fieldTypes/textarea`, `fieldTypes/textfield` `propertiesPanel/index.js`: each would register another `AutoFillPropertiesProvider` instance (`src/formjs/fieldTypes/number/propertiesPanel/index.js#L1-L8`). The used one is the shared module (`src/formjs/fieldTypes/common/propertiesPanel/index.js#L14-L17`).
- `fieldTypes/gridField/render/GridFieldPropertiesProvider.js` and `GridFieldEditorModule.js`: an older grid provider; the used one is in `gridField/propertiesPanel/` (`src/formjs/fieldTypes/gridField/render/GridFieldEditorModule.js#L1-L20`).
- `fieldTypes/common/render/AutoFillFieldRenderer.js`: an older `fetch`-based autofill hook.
- `components/FormCarbonTable/` and `components/FormTableComponent/`: unused table variants.

## In the Field Guide rebuild

Decisions from the blueprint, not facts about the source:

- Every type gets a page with a live demo per variant, its own panel, the data it submits and its source (Field Guide blueprint §9).
- API-backed variants use an in-browser mock API with the same request and response contract (§9).
- Changes on purpose: the dropdown value is no longer forced to equal the label; search and placeholder work in every variant; radio and checklist share the dropdown's "no rule matches" behaviour and really apply priority mode; read-only tables still load rows; table row rules run in FEEL, not JavaScript; datetime reads `validate.required`; one shared Excel helper with a formula-injection guard on export; attachment object URLs are cleaned up; the image list has English UI strings, no fixed timezone, and location only with consent (§9).
- Components are built in two tiers: first dropdown, datetime, radio/checklist, dynamic list, html and attachment; then table, grid and image annotation (§9, §14).
- Both bridge patterns get their own lesson, because every custom field reuses one of them (§9).
- Orphaned files are not rebuilt; they are listed once in the architecture lesson (§9).
- The editor and React islands share one Preact instance; React 19 only inside islands (§3).

What is built (both tiers, on [/components](/components)): `src/formjs/fields/`.

| Type | File | New or override | What changed on purpose |
|---|---|---|---|
| `dropdown` | `dropdown.ts` | new | one Preact combobox for static, FEEL and API options; the API value is the id; stale answers dropped; read-only loads labels |
| `datetime` | `datetime.ts` | override | native inputs; stored `YYYY-MM-DD`, `HH:mm:ss`, `YYYY-MM-DD HH:mm:ss`; reads `validate.required` |
| `radio`, `checklist` | `choice.ts` | override (wrapper) | the built-in renders as a child; option rules shared with the dropdown (`optionRules.ts`); priority mode applied |
| `dynamiclist` | `dynamicList.ts` | override | min/max rows by passing `allowAddRemove: false` to form-js's own row and footer renderers; no DOM patching |
| `html` | `htmlField.ts` | override (wrapper) | content from a data key, still templated and sanitised by the built-in |
| `fileupload` | `attachment.ts` | new | pending files kept by an `attachments` service, uploaded by the host at submit; object URLs revoked |
| `datatable` | `datatable.ts` | new (the built-in `table` stays) | rows from FEEL or the API; row filter in FEEL with `row`; the value is the selected ids; read-only still loads rows |
| `gridfield` | `grid.ts` | new | rows stored row by row; typed columns; cell rules in FEEL join form-js validation (`GridValidation`); CSV with a formula guard, no xlsx |
| `imageannotate` | `annotate.ts` | new | plain SVG marks in image pixels, kept as data; a list of marks with Remove buttons; no React root, no camera or location |

The Properties Panel groups for all of them are in `panel.ts`; the editor registers only the new types and the pure renderers (`index.ts`).
