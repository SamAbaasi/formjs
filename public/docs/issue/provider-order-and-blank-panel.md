---
id: issue/provider-order-and-blank-panel
title: "A custom properties group is missing, misplaced, or empties the panel"
kind: issue
status: verified-against-source
order: 12
area: Properties Panel
symptom: "Properties provider does not implement #getGroups(element) API in the console, the panel or the whole editor is blank, or your group sits above General."
seen: "4 fix commits in one project over 9 months · no GitHub thread found; the contract is shown in the official blog and example · each case reproduced on 2.3.0"
summary: "registerProvider takes (provider, priority), a higher priority runs first, and getGroups must return a function that returns the groups array for every field. Register with (this, 500) so the default provider (1000) has already built General, and always return groups."
keywords: [registerProvider, priority, getGroups, "Properties provider does not implement #getGroups(element) API", General group, general, findIndex, splice, middleware, blank properties panel, empty panel, provider order, "1000", "500", argument order, type default]
sources:
  - type: community
    ref: "Create custom form components: the provider middleware (bpmn.io blog, 2023)"
    url: "https://bpmn.io/blog/posts/2023-custom-form-components"
  - type: community
    ref: "Official custom-components example provider (bpmn-io/form-js-examples)"
    url: "https://github.com/bpmn-io/form-js-examples/tree/master/custom-components"
  - type: history
    ref: "Project history: 4 fix commits, 2025-11 to 2026-08"
    note: "a provider registered as (500, this) never ran and was first commented out; a group registered at 2000 ran before General existed and landed at the top; it was moved to 750, and a code comment now explains the order"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L10231-L10251 (registerProvider(provider, priority), default 1000, console.error without getGroups; providers collected by event priority)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L8501-L8522 (event bus: a higher priority is called first)"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L6332-L6343 (groups = provider.getGroups(field, editField)(groups), in provider order)"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L14891-L14935 (the default provider registers at 1000 and appends General, Condition, Validation, …)"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 run for this page in Chrome: registerProvider(500, this) logs the error and adds no group; a provider at 2000 puts its group above General and at 500 below it; a middleware that returns undefined for the form itself leaves the whole editor blank (in 1.21.2 only the panel) and throws Cannot read properties of undefined (reading 'map') below 1000, or groups is not iterable above 1000"
  - type: community
    ref: "bpmn-js-properties-panel: registerProvider(priority, provider), the other argument order (bpmn-io/bpmn-js-properties-panel)"
    url: "https://github.com/bpmn-io/bpmn-js-properties-panel/blob/main/src/render/BpmnPropertiesPanelRenderer.js"
  - type: source
    ref: "src/formjs/editor/FormLogicsPropertiesProvider.ts#L27-L56 (Field Guide)"
related: [reference/properties-panel-providers, article/05-properties-panel-contract, article/06-overriding-default-entries, issue/missing-entries-for-custom-type]
---

# A custom properties group is missing, misplaced, or empties the panel

## What you see

- The console says `Properties provider does not implement #getGroups(element) API`, and your group never shows.
- After you add a provider, the whole editor is blank: no palette, no canvas, no panel. In 1.21.2 only the panel is blank. The console shows an uncaught `Cannot read properties of undefined (reading 'map')`, `groups is not iterable` or `updater is not a function`.
- Or the editor starts, but when you select some field types, the panel keeps showing the groups of the last selection, with the same errors in the console.
- Your group shows up **above** General, although the code inserts it after `general`.

## Why it happens

form-js-editor 2.3.0 has `registerProvider(provider, priority)`, the same as 1.21.2:

- **Provider first.** Code written as `registerProvider(500, this)` passes the number as the provider. `(500).getGroups` is not a function, so form-js logs the error above and ignores the call. The other order is real elsewhere: bpmn-js-properties-panel has `registerProvider(priority, provider)`. In one production project, this provider was first commented out instead of fixed.
- **A higher priority runs first.** Each provider registers a listener on `propertiesPanel.getProviders` at its priority (default 1000). The event bus calls higher priorities first, and the panel reduces the groups in that order: `groups = provider.getGroups(field, editField)(groups)`.
- **The default provider builds General.** It registers at 1000 and appends General and the other built-in groups. A provider at 2000 runs before it: `findIndex((g) => g.id === 'general')` is `-1`, `splice(-1 + 1, 0, group)` puts your group at index 0, and General is appended after it. The same project moved such a provider from 2000 to 750.
- **`getGroups` is middleware.** It must return a function, and that function must return an array for every field. A missing `return groups` for other field types hands `undefined` on. Below 1000 the panel itself gets `undefined` and throws on `map`. Above 1000 the default provider throws `groups is not iterable`. A `getGroups` that returns the array itself, not a function, throws `updater is not a function`. All three were reproduced here; no thread was found on them.
- **The form itself is an element too.** When the editor starts, the selected element is the form root (`type: 'default'`). A provider that forgets it fails at once. In 2.3.0 the panel is drawn in the same Preact tree as the palette and the canvas, so the error takes the whole editor with it.

## The fix

```js
class MyPropertiesProvider {
  constructor(propertiesPanel) {
    propertiesPanel.registerProvider(this, 500);    // provider first; below 1000, so General exists
  }

  getGroups(field, editField) {
    return (groups) => {
      if (!field || field.type !== 'myfield') return groups;          // always return the array
      const at = groups.findIndex((g) => g.id === 'general');
      groups.splice(at >= 0 ? at + 1 : groups.length, 0, {
        id: 'my-settings',
        label: 'My settings',
        entries: myEntries(field, editField)
      });
      return groups;
    };
  }
}
MyPropertiesProvider.$inject = ['propertiesPanel'];
```

## How to check

Select your field: your group sits right under General. Then select a built-in text field and the form itself: their panels look exactly like the plain editor's. We checked this code on 2.3.0 in that way.

## In this site

The Form Logics provider registers at 500, skips the form root, and inserts its group after General. The components provider registers at 400. Details in [Properties panel providers](/docs/reference/properties-panel-providers).
