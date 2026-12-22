---
id: reference/schema-keys
title: Custom schema keys
kind: reference
group: "Properties Panel"
group_order: 2
status: verified-against-source
summary: Every schema key the extension adds or edits — the static/FEEL pairs of the Form Logics properties, the per-type config objects (dropdown, radio, checklist, table, grid, autofill, record autofill), validation keys, and the hidden side keys the evaluators write into form data — with the properties-panel entry that writes each one and the runtime code that reads it.
keywords: [schema keys, disabledExpression, readonlyExpression, requiredExpression, persistentExpression, showLatestValueExpression, feelExpression, latestBindingExpression, conditional.hide, validate.required, dropdown_config, radio_config, checklist_config, table_config, grid_config, autoFillLogic, recordAutoFillLogic, validation_rules, tabTitle, side keys, _label, _binding_options, _conditional_visible_options]
sources:
  - type: source
    ref: "src/formjs/extention/DisabledEntry/DisabledEntry.js#L42-L73"
  - type: source
    ref: "src/formjs/extention/RequiredEntry/RequiredEntry.js#L46-L89"
  - type: source
    ref: "src/formjs/fieldTypes/dropdown/propertiesPanel/DropdownPropertiesProvider.js#L860-L1290"
  - type: source
    ref: "src/formjs/components/ConditionalRules/ConditionalRulesGroup.js#L113-L190"
  - type: source
    ref: "src/formjs/fieldTypes/table/propertiesPanel/TablePropertiesProvider.js#L371-L760"
  - type: source
    ref: "src/formjs/fieldTypes/gridField/propertiesPanel/GridFieldPropertiesProvider.js#L770-L960"
  - type: source
    ref: "src/formjs/fieldTypes/common/propertiesPanel/AutoFillPropertiesProvider.js#L283-L480"
  - type: source
    ref: "src/formjs/fieldTypes/common/propertiesPanel/(record auto-fill provider).js#L354-L970"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/BindingEvaluator.js#L36-L363"
  - type: source
    ref: "src/formjs/utils/conditionalRules.js#L17-L50"
  - type: decision
    ref: "Field Guide blueprint §10 (every logic property) and §16 decision 1 (public key names)"
related: [reference/fx-toggle-pattern, reference/evaluator-disabled, reference/evaluator-readonly, reference/evaluator-required, reference/evaluator-hide, reference/evaluator-persistent, reference/evaluator-show-latest-value, reference/evaluator-binding, reference/evaluator-latest-binding, reference/evaluator-record-autofill, reference/autofill, reference/validation, reference/components, reference/properties-panel-providers]
---

# Custom schema keys

This is the full list of schema keys the extension writes or reads on top of form-js 1.21.2. "Entry" is the properties-panel code that writes the key in the editor. "Runtime" is the viewer code that reads it.

**Names.** Keys and values that carry a domain word are renamed here: the record autofill object is `recordAutoFillLogic`, with keys such as `recordFieldKey` and values `current_record` / `another_record`. The original names are at the ref lines. Three private keys are not spelled out: two legacy numeric id keys with a service prefix (name withheld), and a category key ending in `_category_id` (prefix `hierarchical`). A predefined-API key ending in `_id` sits next to `predefined_api_details`.

## At a glance

| Group | Keys | Where |
|---|---|---|
| Form Logics, static + FEEL | 5 pairs | top level of a field |
| Form Logics, FEEL only | `feelExpression`, `latestBindingExpression`, `conditional.hide` | top level |
| Per-type config objects | `dropdown_config`, `radio_config`, `checklist_config`, `table_config`, `grid_config` | top level, one object |
| Autofill | `autoFillLogic`, `recordAutoFillLogic` | top level, one object |
| Validation | `validation_rules`, `validate.*` for attachments and images | top level / inside `validate` |
| Other | `tabTitle`, `minimumRepetitions`, `maximumRepetitions`, `layout.image_size`, `key` on html/image | various |
| Hidden side keys in **data** | `<key>_label`, `<key>_binding_options`, `<key>_conditional_visible_options`, `<key>_conditional_matched`, `<key>_<configKey>` | form data, not the schema |

## Form Logics: static and FEEL pairs

The expression key wins when it is a non-empty string. Switching is covered in `reference/fx-toggle-pattern`.

| Static key | FEEL key | Entry (writes) | Runtime (reads) | Precedence |
|---|---|---|---|---|
| `disabled` (boolean) | `disabledExpression` | `src/formjs/extention/DisabledEntry/DisabledEntry.js#L54-L73` | `src/formjs/extention/FeelRuntimeEvaluator/DisabledEvaluator.js#L96-L123` → FieldLock | expression > `disabled === true` |
| `readonly` (boolean, or a legacy `"=…"` string) | `readonlyExpression` | `src/formjs/extention/ReadonlyEntry/ReadonlyEntry.js#L61-L72` | `src/formjs/extention/FeelRuntimeEvaluator/ReadonlyEvaluator.js#L52-L55`, `#L74-L86` → FieldLock | expression > legacy string > `readonly === true` |
| `validate.required` (boolean or message string) | `requiredExpression` | `src/formjs/extention/RequiredEntry/RequiredEntry.js#L58-L89` | `src/formjs/extention/FeelRuntimeEvaluator/RequiredEvaluator.js#L132-L199`, `#L217-L243` | expression > legacy `required: "=…"` > `validate.required` > legacy `required: true` |
| `persistent` (boolean) | `persistentExpression` | `src/formjs/extention/PersistentEntry/PersistentEntry.js#L56-L75` | `src/formjs/extention/FeelRuntimeEvaluator/PersistentEvaluator.js#L99-L126`, `#L146-L153` | expression > `persistent === true` |
| `showLatestValue` (boolean) | `showLatestValueExpression` | `src/formjs/extention/ShowLatestValueEntry/ShowLatestValueEntry.js#L53-L64` | `src/formjs/extention/FeelRuntimeEvaluator/ShowLatestValueEvaluator.js#L96-L123`, `#L143-L150` | expression > `showLatestValue === true` |

The Required provider also migrates a legacy top-level `required` into `validate.required` when the panel opens. `src/formjs/extention/RequiredEntry/PropertiesProvider.js#L20-L36`

## Form Logics: FEEL only

| Key | Entry | Runtime | Notes |
|---|---|---|---|
| `feelExpression` (Binding) | `src/formjs/extention/BindingEntry/BindingEntry.js#L6`, `#L37-L51` | `src/formjs/extention/FeelRuntimeEvaluator/BindingEvaluator.js#L91`, `#L138-L174` | skipped when `latestBindingExpression` is set (`#L141-L147`) |
| `latestBindingExpression` | `src/formjs/extention/LatestBindingEntry/LatestBindingEntry.js#L7`, `#L22-L28` | `src/formjs/extention/FeelRuntimeEvaluator/LatestBindingEvaluator.js#L122-L126` (via a host helper) | an empty value is written as `undefined` |
| `conditional.hide` (form-js's own key) | `src/formjs/extention/HideIfEntry/HideIfEntry.js#L41-L63` (removes `conditional` when empty) | form-js itself, and `src/formjs/extention/FeelRuntimeEvaluator/HideEvaluator.js#L101-L103` | the extension moves the entry into Form Logics |

## Dropdown: `dropdown_config`

The dropdown provider writes the whole object with `editField(field, 'dropdown_config', newConfig)`. `src/formjs/fieldTypes/dropdown/propertiesPanel/DropdownPropertiesProvider.js#L996`

| Key | Meaning | Entry | Runtime |
|---|---|---|---|
| `data_source` | `manual`, `api_options`, `predefined_apis` or `binding_value`; changing it deletes the keys of the other sources | `src/formjs/fieldTypes/dropdown/propertiesPanel/DropdownPropertiesProvider.js#L1089`, `#L935-L993` | `src/formjs/fieldTypes/dropdown/render/DropdownFieldRenderer.js#L267-L347` |
| `is_multi`, `is_searchable`, `allow_empty`, `placeholder` | single/multi, search box, allow no choice, hint text (booleans are coerced) | `#L1078`, `#L1124`, `#L1108`, `#L1100`; coercion `#L922-L933` | `src/formjs/fieldTypes/dropdown/render/DropdownFieldRenderer.js#L282-L289`, `#L464` |
| `is_mega_dropdown` | large picker UI | `#L1193`, `#L1257` | `src/formjs/fieldTypes/dropdown/render/DropdownFieldRenderer.js#L393` |
| `static_values` | the manual choices `[{ label, value }]` | dropdown provider | `src/formjs/fieldTypes/dropdown/render/DropdownFieldRenderer.js#L267` |
| `conditional_rules`, `priority_mode` | rule list `{ id, condition, visible_options }`; `priority_mode` defaults to `true` | `src/formjs/components/ConditionalRules/ConditionalRulesGroup.js#L113-L119`, `#L134`, `#L145-L150`, `#L183` | `src/formjs/fieldTypes/dropdown/render/DropdownFieldRenderer.js#L273-L280`; BindingEvaluator (side keys below) |
| `filter_options` | older filter list (UI no longer reachable) | `#L1846-L1924` | `src/formjs/fieldTypes/dropdown/render/DropdownFieldRenderer.js#L370` |
| the category key (prefix `hierarchical`), `hierarchical_parent_field_key` | category tree source and its parent field | `#L1167`, `#L1176` | `src/formjs/fieldTypes/dropdown/render/DropdownFieldRenderer.js#L339` |
| a predefined-API key ending in `_id`, `predefined_api_details`, `predefined_parent_field_key`, `predefined_filter_key` | predefined API, its stored description, parent field and filter | `#L1265`, `#L2525`, `#L1276`, `#L1286` | `src/formjs/fieldTypes/dropdown/render/DropdownFieldRenderer.js#L331` |
| `source_field_key` | field whose value feeds a dependent list | `#L1219` | Binding copies it (side keys) |
| two legacy numeric id keys (service prefix withheld) | older source ids | `#L1201`, `#L1210` | — |

## Radio and checklist: `radio_config`, `checklist_config`

| Key | Entry | Runtime |
|---|---|---|
| `conditional_rules`, `priority_mode` | `src/formjs/fieldTypes/radio/propertiesPanel/RadioPropertiesProvider.js#L28-L34`, `src/formjs/fieldTypes/checklist/propertiesPanel/ChecklistPropertiesProvider.js#L28-L34` (shared group) | `src/formjs/fieldTypes/radio/render/index.js#L43-L48`, `src/formjs/fieldTypes/checklist/render/index.js#L43-L47` → `src/formjs/utils/conditionalRules.js#L17-L50` |

## Table: `table_config`

| Keys | Entry | Runtime |
|---|---|---|
| `data_source` (default `manual`), `selection_mode`, `columns`, `static_rows`, `filter_rules`, `header_mappings`, `extract_headers_from_excel`, `is_searchable`, `is_mega_table`, `selected_api_headers`, `api_header_mappings`, `predefined_api_details`, the predefined/category keys, `source_field_key`, the legacy prefixed ids | `src/formjs/fieldTypes/table/propertiesPanel/TablePropertiesProvider.js#L526`, `#L537-L540`, `#L618-L652` | `src/formjs/fieldTypes/table/render/TableFieldRenderer.js#L224-L229`, `#L253`, `#L310`, `#L330`, `#L412`, `#L431` |
| `conditional_rules` (rows shown per rule, JS only) | table provider | `src/formjs/fieldTypes/table/render/TableFieldRenderer.js#L290`; `src/formjs/components/FormStaticTable/FormStaticTable.tsx#L182-L191` |
| `filter_options` | table provider | `src/formjs/fieldTypes/table/render/TableFieldRenderer.js#L371` |

## Grid: `grid_config`

Written as one object. `src/formjs/fieldTypes/gridField/propertiesPanel/GridFieldPropertiesProvider.js#L808-L815`, `#L832`

| Key | Default at runtime | Runtime |
|---|---|---|
| `dynamic_grid`, `grid_columns`, `add_row_disabled`, `remove_row_disabled`, `disable_column_reorder`, `disabled_columns` | `false`, `''`, `false`, `false`, `false`, `''` | `src/formjs/fieldTypes/gridField/render/Gridfield.js#L62-L67` |
| `required_expected_columns`, `optional_expected_columns`, `max_file_size`, `allowed_file_types` | `''`, `''`, `50`, `'.xlsx,.xls,.csv'` | `src/formjs/fieldTypes/gridField/render/Gridfield.js#L68-L71` |
| `calculation_total_column`, `calculate_unique_values` | `''`, `false` | `src/formjs/fieldTypes/gridField/render/Gridfield.js#L73-L74` |
| `validation_rules` `[{ type: 'regex' \| 'conditional', columns, regex, message, isRequired, referenceColumn, referenceValue, allowedPattern }]` | `[]` | `src/formjs/fieldTypes/gridField/render/Gridfield.js#L72`; `src/formjs/extention/GridFieldValidation/GridFieldValidationEvaluator.js#L127`, `#L236`, `#L266-L295` |

## Autofill

| Object | Keys | Entry | Runtime |
|---|---|---|---|
| `autoFillLogic` (API AutoFill, on textfield, number, textarea, dropdown) | a predefined-API key ending in `_id`, `predefined_api_details`, `endpoint`, `mapResult`, `filterKey`, `filterBy` (`"=<watched key>"`) | `src/formjs/fieldTypes/common/propertiesPanel/AutoFillPropertiesProvider.js#L283-L290`, `#L316-L332`, `#L466-L477` | host hook `src/formjs/logics/useFormLogicEngine.ts#L116-L226` |
| `recordAutoFillLogic` (RecordAutoFill) | `behavior` (`''`, `current_record`, `another_record`), `condition` (FEEL), `currentRecordFieldName`, `recordFieldKey`, `recordType`, `recordTypeDetails`, `recordPhase`, `recordPhaseDetails`, `fieldName`, `populateOptions` | `src/formjs/fieldTypes/common/propertiesPanel/(record auto-fill provider).js#L354`, `#L431-L440`, `#L468`, `#L676-L678`, `#L847`, `#L963` | `src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js#L132-L137`, `#L387-L403`, `#L558`, `#L579-L627` |

With `populateOptions`, RecordAutoFill writes the choices it found **into the runtime schema**: `dropdown_config.static_values`, or `values` for radio and checklist. `src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js#L691`, `#L727`, `#L760`

## Validation keys

| Key | On | Entry | Runtime |
|---|---|---|---|
| `validation_rules` `[{ expression, message }]` (a new rule starts as `{ expression: '=', message: '' }`) | `date`, `datetime`, `time` | `src/formjs/extention/Validation/DateTimeValidationPropertiesProvider.js#L7`, `#L16`, `#L35`; `src/formjs/extention/Validation/ValidationRulesHeader.js#L18-L21` | `src/formjs/extention/Validation/DateTimeValidationEvaluator.js#L165` |
| `validate.maxFileNumber`, `validate.maxTotalSize`, `validate.attachedValidationType` (Blacklist / Whitelist), `validate.blacklistAttachment`, `validate.whitelistAttachment` | `fileupload` | `src/formjs/fieldTypes/attachment/propertiesPanel/FileUploadPropertiesProvider.js#L12`, `#L26`, `#L40-L48`, `#L63-L120` | `src/formjs/fieldTypes/attachment/render/FileUploadFieldRenderer.js#L199-L203`; `src/formjs/components/FileUpload/FileUpload.tsx#L134` |
| `validate.maxFileNumber`, `validate.maxTotalSize`, `layout.image_size` (`sm`/`md`/`lg`, default `lg`) | `newImageView` | `src/formjs/fieldTypes/ImageViewField/propertiesPanel/ImageViewPropertiesProvider.js#L50-L80`, `#L160-L200` (this provider is never built, see `reference/modules-and-di`) | `src/formjs/components/FormImageUploader/FormImageUploader.tsx#L147`, `#L263`; default `src/formjs/fieldTypes/ImageViewField/render/ImageViewFieldRenderer.js#L234-L235` |

## Other keys

| Key | On | Entry | Runtime |
|---|---|---|---|
| `tabTitle` | every field except the form root (`default` is skipped) | `src/formjs/fieldTypes/common/propertiesPanel/TabTitlePropertiesProvider.js#L15`, `#L20-L23`, `#L47`, `#L73` | host page only, which groups fields into tabs: `src/pages/(record detail)/components/BasicInformation/index.tsx#L384`, `#L425-L431` |
| `minimumRepetitions`, `maximumRepetitions` | `dynamiclist` | `src/formjs/fieldTypes/dynamicList/propertiesPanel/DynamicListPropertiesProvider.js#L41`, `#L49`, `#L102-L105`, `#L161-L164` | `src/formjs/fieldTypes/dynamicList/render/index.js#L12`, `#L22`, `#L36-L42` |
| `key` on `html` | `html` | `src/formjs/fieldTypes/html/propertiesPanel/HtmlPropertiesProvider.js#L25-L35`, `#L62` | a non-empty data value at that key replaces `content`: `src/formjs/fieldTypes/html/render/index.js#L41-L53` |
| `key` on the image-form field | image form | `src/formjs/fieldTypes/ImageViewFieldForm/propertiesPanel/ImageViewPropertiesProvider.js#L25-L35`, `#L62` | — |
| `subtype` (form-js's own key, default `date`) | `datetime` | `src/formjs/fieldTypes/DateTime/propertiesPanel/DateTimePropertiesProvider.js#L13`, `#L39`, `#L55`, `#L75` | `src/formjs/fieldTypes/DateTime/render/DateTimeFieldRenderer.js#L192-L209` |

## Hidden side keys written into data

These keys are not in the schema. The evaluators write them into **form data**, so they are also submitted unless the host filters them.

| Data key | Written by | Read by |
|---|---|---|
| `<key>_label` | Binding, on the DOM event `dropdown:labelSelected` (`src/formjs/extention/FeelRuntimeEvaluator/BindingEvaluator.js#L49-L56`) | no live reader; only the orphan `src/formjs/fieldTypes/common/render/AutoFillFieldRenderer.js#L94` |
| `<key>_binding_options` | Binding, when `data_source` is `binding_value` (`src/formjs/extention/FeelRuntimeEvaluator/BindingEvaluator.js#L154-L162`, `#L323-L363`) | `src/formjs/fieldTypes/dropdown/render/DropdownFieldRenderer.js#L304-L305` |
| `<key>_conditional_visible_options`, `<key>_conditional_matched` | Binding, which merges all matching rules (`src/formjs/extention/FeelRuntimeEvaluator/BindingEvaluator.js#L268-L315`) | `src/formjs/utils/conditionalRules.js#L24-L25` |
| `<key>_<configKey>` for `hierarchical_parent_field_key`, `source_field_key`, `predefined_parent_field_key`, `predefined_filter_key` | Binding (`src/formjs/extention/FeelRuntimeEvaluator/BindingEvaluator.js#L186-L204`, `#L513-L518`) | **no reader** (search found none) |

When a dropdown, radio or checklist has conditional rules, Binding sets `hasChanges = true` without comparing, so it calls `_setState` on every run even when nothing changed. `src/formjs/extention/FeelRuntimeEvaluator/BindingEvaluator.js#L222`, `#L234`, `#L246`, `#L250-L251`

## In the Field Guide rebuild (decision)

- Keys that are already neutral keep their names (`requiredExpression`, `readonlyExpression`, `persistentExpression`, `latestBindingExpression`, …), so the articles still match; only domain-specific ones get public names, such as `recordAutoFillLogic`. (Blueprint §16 decision 1, suggested.)
- Every property in the first two tables becomes a panel entry, an evaluator, a lab and exportable code. (Blueprint §10 "Every logic property".)
- Rules that pick choices use the `priority_mode` the author set, instead of always merging every match. (Blueprint §10 "Behaviour we change on purpose": "priority" option mode really applied.)
