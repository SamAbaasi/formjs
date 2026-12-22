---
id: lesson/16-priority-and-ordering-corrected
title: "Priority and ordering (corrected)"
kind: lesson
status: article-differs-source-wins
order: 16
part: 3
tracks: [panel]
minutes: 10
summary: "A higher priority runs first, the default provider is at 1000, and equal priorities run in registration order, which puts the default provider before every custom one. A provider sees only what the providers before it built, and when two providers insert at the same place, the one that runs last ends up first."
keywords: [priority, registerProvider, provider order, higher runs first, default provider, "1000", "500", "400", "750", registration order, additionalModules, didi, __init__, event bus, getProviders, priority 0, insert after general, splice, Form Logics, Option rules, Static options]
sources:
  - type: article
    ref: "A1 The module system"
    note: "source wins (blueprint §8): a higher priority runs first; the built-ins are at 1000, not 500"
  - type: article
    ref: "A5 The Properties Panel provider contract"
    note: "source wins: same correction; below the default provider a provider sees its groups, above it the list is empty"
  - type: article
    ref: "A6 Overriding default entries"
    note: "source wins: the overrides at 1000 see the default groups only because they are registered after the default provider at the same priority"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L10207"
    note: "DEFAULT_PRIORITY = 1000"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L10231-L10251"
    note: "registerProvider: if (!priority) priority = DEFAULT_PRIORITY, so 0 becomes 1000; one listener per provider on propertiesPanel.getProviders"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L503-L531"
    note: "listeners ordered from high to low priority; a new listener goes after the ones with the same priority"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L14891-L14936"
    note: "the default provider registers without a priority (1000), appends its groups after the ones it gets, filters isDefaultVisible on every group and drops empty groups"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L15400-L15450"
    note: "the injector gets the core modules, then the editor's own modules (PropertiesPanelModule among them), then additionalModules"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L12740-L12756"
    note: "Static options: Create adds Value 4 / value4 with one editField call"
  - type: source
    ref: "src/formjs/fields/index.ts#L61-L66 (Field Guide)"
    note: "the components module (provider at 400) is loaded before Form Logics (500)"
  - type: source
    ref: "src/formjs/index.ts#L12-L13 (Field Guide)"
    note: "editorModules: FieldsEditorModule, then FormLogicsEditorModule"
  - type: source
    ref: "src/formjs/editor/FormLogicsPropertiesProvider.ts#L30-L33 (Field Guide)"
    note: "Form Logics at 500, below the default provider"
  - type: source
    ref: "src/formjs/fields/panel.ts#L413-L431 (Field Guide)"
    note: "the components provider at 400: after the field's own option groups, else right after General"
  - type: source
    ref: "src/formjs/fields/panel.ts#L229-L233 (Field Guide)"
    note: "radio and checklist: Option rules, and Rule matching once a rule exists"
  - type: source
    ref: "src/formjs/extention/LatestBindingEntry/LatestBindingPropertiesProvider.js#L4-L12"
    note: "the source comment: at 2000 the group landed above General; moved to 750"
  - type: source
    ref: "src/formjs/extention/DisabledEntry/PropertiesProvider.js#L12-L13"
    note: "a source override registered at 1000, commented as 'high priority'"
  - type: source
    ref: "src/formjs/extention/index.tsx#L10-L27"
    note: "the source's logic providers in one module: 750, 500 and five at 1000"
  - type: sample
    ref: "src/samples/lessons/15-site-visit-panel.form.json (Field Guide lesson sample)"
related: [article/01-module-system, article/05-properties-panel-contract, article/06-overriding-default-entries, reference/properties-panel-providers, reference/modules-and-di, issue/provider-order-and-blank-panel, lesson/15-the-provider-contract, lesson/17-add-an-entry-to-a-built-in-group]
lab:
  type: studio
  sample: 15-site-visit-panel
  mode: extended
  select: notes
steps:
  - title: "General, then Form Logics"
    text: '*Notes* is selected. **General** comes first: the default provider (1000) built it. **Form Logics** (500) sits right after it.'
  - title: "Pick the Dropdown+"
    text: 'Pick **Team**. Now Options, Static options and Option rules sit **between** General and Form Logics. The components provider runs at 400, after Form Logics, and also inserts right after General.'
    check: { kind: selected, field: team }
  - title: "Pick the radio"
    text: 'Pick **Visit type**. Here **Option rules** comes after **Static options**: the components provider looks for the option groups that the default provider built before it.'
    check: { kind: selected, field: visit_type }
  - title: "Change a built-in group"
    text: 'In **Static options**, click **+** (Create new list item). A fourth option, *Value 4*, is added.'
    check: { kind: schema, field: visit_type, path: values.3.value, equals: "value4" }
  - title: "The later provider sees it"
    text: 'In **Option rules**, click **+**. Open the new rule: its checkboxes list *Value 4* too, and a **Rule matching** group appears. Every provider ran again, in the same order, on the changed field.'
    check: { kind: schema, field: visit_type, path: radio_config.conditional_rules, present: true }
---

# Priority and ordering (corrected)

Three articles in the series say that a higher priority runs **later** and that the built-in provider sits at 500. Both are wrong, in form-js 1.21.2 and in 2.3.0. This lesson gives the rule from the source, and the lab shows what it does to the panel.

## What you will do

- See where three providers put their groups, and why.
- Change a group of the default provider and see a later provider use the change.

## The rule

`registerProvider(provider, priority)` adds one listener for the event `propertiesPanel.getProviders`. The panel fires that event, and each listener pushes its provider into a list (upstream `@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L10231-L10251`). So the provider order is the **listener order** of the event bus:

- **Higher priority first.** Listeners are sorted from high to low (`#L503-L531`).
- **Equal priority: registration order.** A new listener goes after the ones with the same priority.
- **No priority means 1000** (`#L10207`). So does `0`: the code says `if (!priority) priority = DEFAULT_PRIORITY`, and `0` is falsy (`#L10232-L10234`). Use a negative number to run after everything.

The default provider registers without a priority, so at 1000 (`#L14891-L14895`). It is also registered before any custom provider: the editor builds its injector from the core modules, then its own modules (the panel among them), then your `additionalModules` (`#L15400-L15450`). A custom provider at 1000 therefore runs right after it, never before.

## What a provider sees

Each provider gets the list that the providers before it returned:

| Priority | Runs | Gets |
|---|---|---|
| above 1000 | before the default provider | an empty list |
| 1000 | after the default provider (it is registered first) | General, Validation and the rest |
| below 1000 | after all of those | the same, plus what the 1000s changed |

A provider **above** 1000 has two surprises. Its groups come before General, because the default provider appends its own after the ones it gets. And the default provider then runs its `isDefaultVisible` filter and drops empty groups over the **whole** list, its own groups and yours (`#L14926-L14932`). Below 1000 neither happens.

The source learned the first one the hard way. Its Latest Binding provider ran at 2000, so its Form Logics group was created before General existed and showed above it. The fix was 750, with a comment that explains the order (`src/formjs/extention/LatestBindingEntry/LatestBindingPropertiesProvider.js#L4-L12`). The overrides at 1000 are commented as "high priority to override" (`src/formjs/extention/DisabledEntry/PropertiesProvider.js#L12-L13`). They work only because the default provider is registered first.

## The last one wins the place

The Field Guide has three providers in the editor:

| Provider | Priority | Inserts |
|---|---|---|
| default (form-js) | 1000 | appends General, option groups, Layout, Validation, … |
| Form Logics | 500 | right after General (`src/formjs/editor/FormLogicsPropertiesProvider.ts#L32`, `#L47-L52`) |
| components | 400 | after the field's option groups, else right after General (`src/formjs/fields/panel.ts#L416`, `#L422-L428`) |

Form Logics runs before the components provider and puts its group right after General. Then the components provider puts the Dropdown+ groups right after General, too: **in front of** Form Logics. That is what step 2 shows. The provider that runs **last** decides the final place. The order is on purpose: a component's own settings come first (`src/formjs/fields/panel.ts#L2-L5`).

Registration order does not matter here. The components module is loaded **before** Form Logics (`src/formjs/index.ts#L13`; `src/formjs/fields/index.ts#L62-L66`), but its provider has the lower priority, so it runs after.

For a radio, the components provider looks for the ids `valuesSource`, `staticOptions` or `dynamicOptions` and inserts after the last one it finds (`src/formjs/fields/panel.ts#L423-L425`). Those groups exist only because the default provider ran first. At 1100 it would find nothing and fall back to the top of the list.

## Every change runs the chain again

When you add *Value 4*, the default provider's Create button makes one `editField` call (upstream `#L12750-L12755`). The panel then runs every provider again on the changed field, in the same order (lesson 15). The components provider builds the rule's checkboxes from `field.values`, so the new option is there. When the first rule exists, it also adds the **Rule matching** group (`src/formjs/fields/panel.ts#L229-L233`).

## Choosing a number

- **Add or change built-in groups:** below 1000. 500 is common (the source's field-type providers, the build lab).
- **Order your own providers:** give them different numbers below 1000. Equal numbers depend on the order of your modules.
- **Above 1000:** only if you must act on an empty list. It is rarely what you want.

## What to remember

- A higher priority runs **first**; equal priorities run in registration order; no priority, or `0`, means 1000.
- The default provider is at 1000 and registered first, so every custom provider at 1000 or below sees its groups.
- When two providers insert at the same place, the one that runs last ends up first.

## Next

[17 · Add an entry to a built-in group](/book/17-add-an-entry-to-a-built-in-group): put your own setting into General.
