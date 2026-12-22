---
id: lesson/58-dropdown-five-data-sources
title: "Dropdown+: five data sources"
kind: lesson
status: article-differs-source-wins
order: 58
part: 9
tracks: []
minutes: 12
summary: "The production dropdown had four data_source values and five ways to load its options: a static list, a list written into the data by a Binding rule, a stored API record, a category API and a hard-coded category. Dropdown+ keeps three sources (a static list with option rules, a FEEL expression, the mock API) behind one request contract. The panel builds other entries for each source, a parent field clears its child, and the value of an API option is its id."
keywords: [Dropdown+, dropdown, data_source, manual, binding_value, api, static_values, conditional_rules, binding_expression, api_endpoint, filter_options, cascading, mock API, stale answer, option id, build-time conditional, dropdown_config]
sources:
  - type: article
    ref: "A11 Dynamic Properties Panels: three patterns for conditional entry display"
    note: "source wins (blueprint §8): its dropdown has three modes (manual, api_options, predefined_apis); the source also has binding_value, and api_options has two paths, with a category id or with a hard-coded one"
  - type: article
    ref: "A12 Cascading Configuration UI"
    note: "its dependent chain lives in the Properties Panel (record auto-fill); a dropdown cascades at runtime, through filter_options"
  - type: source
    ref: "src/formjs/fieldTypes/dropdown/render/DropdownFieldRenderer.js#L263-L470"
    note: "selectComponentAndProps: manual, binding_value, then the API variants (dialog or not, one or several values)"
  - type: source
    ref: "src/formjs/fieldTypes/dropdown/render/DropdownFieldRenderer.js#L294-L325"
    note: "binding_value reads its options from the data key <key>_binding_options"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/BindingEvaluator.js#L317-L333"
    note: "the Binding evaluator writes that options list into the form data"
  - type: source
    ref: "src/formjs/fieldTypes/dropdown/render/DropdownFieldRenderer.js#L472-L547"
    note: "resolveApiConfig: a stored API record, a category API, and api_options without a category: a hard-coded category id in the URL"
  - type: source
    ref: "src/formjs/fieldTypes/dropdown/render/DropdownFieldRenderer.js#L351-L384"
    note: "apiInfo: the value of an API option is its label field (L362); three kinds of parent filter are merged"
  - type: source
    ref: "src/formjs/fieldTypes/dropdown/propertiesPanel/DropdownPropertiesProvider.js#L2241-L2246"
    note: "the four data_source values of the panel"
  - type: source
    ref: "src/formjs/fieldTypes/dropdown/propertiesPanel/DropdownPropertiesProvider.js#L1115-L1292"
    note: "build-time conditional: other entries for each data_source"
  - type: source
    ref: "src/formjs/fieldTypes/dropdown/propertiesPanel/DropdownPropertiesProvider.js#L935-L992"
    note: "switching the source deletes the keys of the other sources"
  - type: source
    ref: "src/formjs/fields/dropdown.ts#L62-L114 (Field Guide)"
    note: "useOptions: one branch per source; API answers that arrive after a newer request are dropped (L76)"
  - type: source
    ref: "src/formjs/fields/dropdown.ts#L168-L181 (Field Guide)"
    note: "a hidden static value is cleared; a changed parent clears the child"
  - type: source
    ref: "src/formjs/fields/dropdown.ts#L262-L275 (Field Guide)"
    note: "the config: keyed, emptyValue null, sanitizeValue for one or several values, create with dropdown_config"
  - type: source
    ref: "src/formjs/fields/panel.ts#L182-L227 (Field Guide)"
    note: "dropdownGroups: the entries and groups of each source"
  - type: source
    ref: "src/formjs/fields/panel.ts#L39-L44 (Field Guide)"
    note: "setConfig: the whole dropdown_config in one editField call, one Undo step"
  - type: source
    ref: "src/formjs/fields/panel.ts#L277-L307 (Field Guide)"
    note: "Parent filters: the field list comes from the editor's schema"
  - type: source
    ref: "src/formjs/fields/mockApi.ts#L1-L11 (Field Guide)"
    note: "the request and response contract kept from the source"
  - type: source
    ref: "src/formjs/fields/core.ts#L89-L99 (Field Guide)"
    note: "toOptions: strings, { label, value }, { id, name } and more become options"
  - type: source
    ref: "src/formjs/fields/optionRules.ts#L28-L47 (Field Guide)"
    note: "option rules: first matching rule wins; no match shows no option"
  - type: sample
    ref: "src/samples/lessons/58-dropdown-sources.form.json (Field Guide lesson sample)"
related: [article/11-dynamic-properties-panels, article/12-cascading-configuration-ui, article/13-conditional-options-algorithm, reference/components, reference/properties-panel-providers, lesson/10-values-onchange-and-value-shape, lesson/12-wrap-dont-replace-extend-a-built-in]
lab:
  type: studio
  sample: 58-dropdown-sources
  mode: extended
  select: team
steps:
  - title: "Static list with rules"
    text: '*Team* is selected: look at **Static options** and **Option rules** in the panel. In the preview, set *Category* to Software, then pick *Platform team* in *Team*.'
    check: { kind: data, field: team, equals: platform }
  - title: "Switch Owner to FEEL"
    text: 'Pick *Owner team* in the **Field** list. In **Options**, set **Options come from** to **A FEEL expression**. Static options and Option rules go away; **Options expression** appears.'
    check: { kind: schema, field: owner, path: dropdown_config.data_source, equals: binding_value }
  - title: "Write the expression"
    text: 'In **Options expression**, type `teams[active]`. Then open *Owner team* in the preview and pick *Field crew*. Its value is the id `"t2"`.'
    check: { kind: data, field: owner, equals: t2 }
  - title: "Pick from the mock API"
    text: 'In the preview, set *Region* to North, then *Site* to North-02. The site list asked the API with `region: "north"`. The value is the id `"north-02"`, not the label.'
    check: { kind: data, field: site, equals: north-02 }
  - title: "The parent clears the child"
    text: 'Set *Region* to South. *Site* is cleared: a North site does not belong to South.'
    check: { kind: data, field: site, equals: null }
---

# Dropdown+: five data sources

A dropdown is only as good as its options. In the production project, one `dropdown` type got its options in five different ways. This lesson puts them side by side, shows the three that Dropdown+ keeps, and lets you switch a field from one source to another in the real panel.

## What you will do

- Filter a static list with option rules.
- Switch a field to options from a FEEL expression.
- Pick a value from the mock API and watch a parent field clear its child.

## Five paths in the source

The source reads `dropdown_config.data_source` and picks a React control in `selectComponentAndProps` (`src/formjs/fieldTypes/dropdown/render/DropdownFieldRenderer.js#L263-L470`). The panel offers four values (`DropdownPropertiesProvider.js#L2241-L2246`), and one of them has two paths:

| # | `data_source` | Options come from | Source |
|---|---|---|---|
| 1 | `manual` | `static_values`, filtered by `conditional_rules` | `#L266-L292` |
| 2 | `binding_value` | a data key `<key>_binding_options`, written by the Binding evaluator | `#L294-L325`, `BindingEvaluator.js#L317-L333` |
| 3 | `predefined_apis` | a stored API record: endpoint, search, page and result keys | `#L479-L508` |
| 4 | `api_options` with a category | a category values endpoint of the host | `#L510-L527` |
| 5 | `api_options` without a category | the same endpoint with a **hard-coded** category id | `#L529-L544` |

Paths 3 to 5 then choose between a dialog and a list, and between one and several values, so the source has four API controls. For every API path the value of an option is its **label** (`value: apiConfig.labelField`, `#L362`).

## Three sources in Dropdown+

Dropdown+ keeps what a form designer can choose and drops what was wiring. One hook, `useOptions`, has one branch per source (`src/formjs/fields/dropdown.ts#L96-L110`):

```js
if (cfg.data_source === 'manual') {
  options = applyOptionRules(toOptions(cfg.static_values), cfg.conditional_rules, isTrue, priority);
} else if (cfg.data_source === 'binding_value') {
  options = toOptions(feel(cfg.binding_expression, data).value);   // a list, from FEEL
} else {
  options = api.items;                                             // the mock API
}
```

- **Static list.** Option rules are FEEL conditions. The first rule that is true wins, and if rules exist but none matches, no option is shown (`optionRules.ts#L28-L47`). A selected value that a rule hides is cleared (`dropdown.ts#L168-L173`).
- **FEEL expression.** The field evaluates `binding_expression` itself, with the Form Logics context. The source needed two parts for this: a Binding rule that wrote a list into the data, and the dropdown that read it back. `toOptions` accepts texts, `{ label, value }` and `{ id, name }` items (`core.ts#L89-L99`), so `teams[active]` is enough.
- **The mock API.** Paths 3 to 5 become one source with one contract: a request `{ search, page, size, filters, ids }` and an answer `{ items: [{ id, label }], total }` (`mockApi.ts#L1-L11`). The endpoint is a setting, not code. The value is the **id**, so renaming an option does not break saved data. An answer that comes back after a newer request is dropped (`dropdown.ts#L76`).

## One panel, other entries per source

The Properties Panel builds its entries again after every change. `dropdownGroups` reads the current source and returns only what that source needs (`src/formjs/fields/panel.ts#L182-L227`): Static options and Option rules for a list, Options expression for FEEL, Endpoint, the large-list dialog and Parent filters for the API. This is the "build-time conditional" of article 11, and the source does the same (`DropdownPropertiesProvider.js#L1115-L1292`).

One difference: when you switch the source, the source **deletes** the keys of the other sources (`DropdownPropertiesProvider.js#L935-L992`). Dropdown+ keeps them. The renderer reads only the keys of the current source, and switching back gives you your old list. The whole `dropdown_config` is written in one `editField` call, so each change is one Undo step (`panel.ts#L39-L44`).

## Cascading at runtime

Article 12 builds a chain of dependent selects inside the panel. A dropdown needs a chain in the running form: *Site* depends on *Region*. Dropdown+ keeps the source's `filter_options: [{ fieldKey, filterKey }]` and sends the parent's value as a filter. While the parent is empty, the child asks nothing and says "Choose region first". When the parent changes, a chosen child value is cleared (`dropdown.ts#L175-L181`). The source merged three kinds of parent filter into this list (`DropdownFieldRenderer.js#L370-L384`); Dropdown+ has one.

## What article 11 gets wrong

It shows three dropdown modes: manual, API options and predefined APIs. The source has a fourth value, `binding_value`, with its own entries (`DropdownPropertiesProvider.js#L1226-L1242`), and `api_options` without a category id falls back to a hard-coded one. The pattern it describes is right.

## What to remember

- Count the paths, not the menu values: the source had four values and five ways to load options. Dropdown+ has three, and all API variants use one contract.
- Rebuild the panel entries from the current source on every render; keep the other sources' keys so switching back is lossless.
- Store ids, not labels, and clear a child when its parent changes.

## Next

[59 · Grid](/book/59-grid): a field whose value is a list of rows. The component page has more variants, a request log and "fail the next request": [/components/dropdown](/components/dropdown). If a select shows nothing after a change of source, read [the value shape issue](/issues/07-value-shape-mismatch).
