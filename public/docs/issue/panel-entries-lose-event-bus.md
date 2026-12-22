---
id: issue/panel-entries-lose-event-bus
title: "Entries reused from @bpmn-io/properties-panel crash or get no event bus"
kind: issue
status: verified-against-source
order: 3
area: Properties Panel
symptom: "A FeelEntry or NumberFieldEntry imported from @bpmn-io/properties-panel throws Cannot read properties of null (reading 'context'), or renders but its FEEL popup fails because eventBus is null."
seen: "About 18 commits passing eventBus by hand and 4 build fixes in one project over 10 months · 2 GitHub issues, both open"
summary: "form-js-editor (checked on 2.3.0) bundles its own copy of the properties panel and provides that copy's contexts, so entries from the separate package read empty defaults (eventBus: null). Keep one Preact and wrap package entries in a small bridge that provides the package's EventContext and LayoutContext; do not copy the panel."
keywords: [FeelEntry, FeelToggleSwitchEntry, TextFieldEntry, NumberFieldEntry, SelectEntry, EventContext, LayoutContext, ErrorsContext, useError, "propertiesPanel.openPopup", "eventBus is null", "reading 'fire'", "reading 'context'", vendored properties panel, copied panel, usePropertiesPanelService, getGroups entries]
sources:
  - type: community
    ref: "useError / context error when a provider uses NumberFieldEntry (bpmn-io/form-js#1369, 2025)"
    url: "https://github.com/bpmn-io/form-js/issues/1369"
  - type: community
    ref: "Provider useContext error when using an entry component (forum.bpmn.io, 2025)"
    url: "https://forum.bpmn.io/t/formmodeler-properties-panel-provider-usecontext-error-when-using-an-entry-component/14461"
    note: "secondary source: form-js#1369 says it is the same report; the forum copy itself was not read"
  - type: community
    ref: "Custom components cause a properties panel error in a new React app (forum.bpmn.io, about 2024)"
    url: "https://forum.bpmn.io/t/cannot-use-custom-components-for-bpmn-io-form-js-cause-propertiespanel-undefined-error-in-new-react-app/11033"
    note: "secondary source, unverified: read from a search excerpt only; no claim on this page rests on it"
  - type: community
    ref: "Make the built-in entries reusable in getGroups (bpmn-io/form-js#952, 2023, open)"
    url: "https://github.com/bpmn-io/form-js/issues/952"
  - type: history
    ref: "Project history: 22 fix commits, 2025-10 to 2026-08"
    note: "the whole panel dist (about 4,400 lines) was copied into the source and patched to take eventBus as a prop; about 18 commits then passed eventBus into entries by hand; in 2026-06 four build fixes followed when a package the copy imported stopped resolving"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L2052-L2094 (its own ErrorsContext, EventContext, LayoutContext)"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L2923-L2962 (the editor's panel fills its errors from propertiesPanel.setErrors and provides those bundled contexts)"
  - type: upstream
    ref: "@bpmn-io/properties-panel@3.62.0 dist/index.esm.js#L297-L299, #L3245-L3247, #L3342 (EventContext defaults to { eventBus: null }; FeelEntry reads it and fires propertiesPanel.openPopup)"
  - type: source
    ref: "src/formjs/editor/entries.ts#L33-L42 (PanelBridge) (Field Guide)"
related: [reference/properties-panel-providers, article/05-properties-panel-contract, issue/duplicate-preact-hooks-crash, issue/provider-order-and-blank-panel]
---

# Entries reused from @bpmn-io/properties-panel crash or get no event bus

## What you see

You import `FeelEntry`, `TextFieldEntry` or `NumberFieldEntry` from `@bpmn-io/properties-panel` and return them from your provider's `getGroups`. Then one of two things happens:

- The panel crashes on select with `Cannot read properties of null (reading 'context')`, and `useError` is in the stack (form-js#1369).
- The entry renders, but a click on the FEEL popup button throws `Cannot read properties of null (reading 'fire')`, because the entry's `eventBus` is `null`. The same error comes when you only select another field, because `FeelEntry` closes its popup when it goes away. Test runs on 2.3.0 and on 1.21.2 reproduced both.

The built-in entries next to yours work fine.

## Why it happens

There are two layers.

1. **Two Preact copies.** The package imports its own Preact (`'../preact'`). If the build does not send it to the root copy, its hooks crash. See [Hooks crash when a custom field is dropped or selected](/issues/duplicate-preact-hooks-crash).
2. **Two panel copies.** form-js-editor 2.3.0 does not import `@bpmn-io/properties-panel` at run time, and 1.21.2 did not either. It bundles the panel code into its own dist, with its own `createContext` calls for `ErrorsContext`, `EventContext` and `LayoutContext`, and it provides those. Entries from the package read the package's context objects. Nothing provides them inside the editor, so they get the defaults. `EventContext` defaults to `{ eventBus: null }`, and `FeelEntry` calls `eventBus.fire('propertiesPanel.openPopup', …)` on it. Entries that never touch the event bus are fine: with one Preact, a plain `TextFieldEntry` or `NumberFieldEntry` from the package rendered without a bridge in the same test.

One production project answered this by copying the whole panel dist into its source and patching entries to take `eventBus` as a prop. Every custom entry then had to pass it: about 18 commits over ten months. The copy was a second panel by design, and when a package it imported stopped resolving, the build needed four fixes in one month.

## The fix

Keep one Preact. Import entries from the package and wrap them in a bridge that provides the package's contexts with the editor's services:

```js
import { useMemo } from 'preact/hooks';
import { EventContext, LayoutContext, FeelEntry } from '@bpmn-io/properties-panel';
import { usePropertiesPanelService } from '@bpmn-io/form-js-editor';
import { html } from './html'; // htm bound to Preact's h

const LAYOUT = { layout: {}, setLayout() {}, getLayoutForKey() {}, setLayoutForKey() {}, onShow() {} };

export function PanelBridge({ children }) {
  const eventBus = usePropertiesPanelService('eventBus');
  const events = useMemo(() => ({ eventBus }), [eventBus]);
  return html`<${EventContext.Provider} value=${events}>
    <${LayoutContext.Provider} value=${LAYOUT}>${children}<//>
  <//>`;
}

// an entry component: html`<${PanelBridge}><${FeelEntry} ...${props} /><//>`
```

In 2.3.0, `usePropertiesPanelService` and `useService` are the same function, so both names work in an entry. In 1.21.2, `useService` gives `undefined` there. A name that is not registered throws `No provider for "…"!`, unless you pass `false` as the second argument.

Do not copy the panel bundle. If one entry must behave differently, wrap it. The bridge does not forward the editor's `ErrorsContext`. In the test, an error sent with `propertiesPanel.setErrors` showed under a built-in entry but not under a bridged one.

## How to check

Select a field with a bridged `FeelEntry`, switch it to FEEL and click the popup button: the popup opens and the console stays clean.

## In this site

`PanelBridge` in `src/formjs/editor/entries.ts` wraps every Form Logics entry. Open a field's Form Logics group in the [Studio](/studio) and try the popup.

## Asked in the community

- [FormModeler Properties Panel Provider - useContext error when using an entry component](https://github.com/bpmn-io/form-js/issues/1369) (open)
- [Formmodeler properties panel provider usecontext error when using an entry component](https://forum.bpmn.io/t/formmodeler-properties-panel-provider-usecontext-error-when-using-an-entry-component/14461) (forum thread, state not checked)
- [Cannot use custom components for bpmn-io form-js cause propertiespanel undefined error in new react app](https://forum.bpmn.io/t/cannot-use-custom-components-for-bpmn-io-form-js-cause-propertiespanel-undefined-error-in-new-react-app/11033) (forum thread, state not checked)
- [make reusable default entries component of propertiesPanel](https://github.com/bpmn-io/form-js/issues/952) (open)
