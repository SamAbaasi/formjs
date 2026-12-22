---
id: issue/palette-entry-problems
title: "The palette shows the wrong name, a blank icon, or crashes"
kind: issue
status: verified-against-source
order: 22
area: Registration & DI
symptom: "A custom field shows in the palette as \"Number\" or \"Text field\", its icon is empty, or the palette throws Cannot read properties of undefined (reading 'entries')."
seen: "2 GitHub issues, 2022 to 2024 · the official example shows the wrong name"
summary: "The palette label is config.name before config.label, so spreading a built-in config keeps its name; iconUrl must be an http(s) or data: URL; and config.group must be one of five fixed group ids. Set name, use a data: URI or an icon component, and pick a known group."
keywords: [palette, name, label, "Number", "Text field", iconUrl, icon, data URI, svg, sanitizeImageSource, group, basic-input, selection, presentation, container, action, "reading 'entries'", hide built-in fields, restrict palette]
sources:
  - type: community
    ref: "Split config.label into name and default label, with label kept as a fallback (bpmn-io/form-js#1291, 2024; in form-js since 1.11.0)"
    url: "https://github.com/bpmn-io/form-js/issues/1291"
  - type: community
    ref: "Restrict the available field types (bpmn-io/form-js#237, 2022, open)"
    url: "https://github.com/bpmn-io/form-js/issues/237"
  - type: community
    ref: "Restrict the available form elements (forum.bpmn.io, about 2024)"
    url: "https://forum.bpmn.io/t/ability-to-restrict-available-form-elements-in-form-js/11140"
    note: "unverified: read from a search excerpt only; a secondary source, no claim on this page rests on it"
  - type: community
    ref: "A custom element config with iconUrl and group basic-input (forum.bpmn.io, about 2023 to 2024)"
    url: "https://forum.bpmn.io/t/create-custom-form-element-in-form-js/10261"
    note: "unverified: read from a search excerpt only; a secondary source, no claim on this page rests on it"
  - type: community
    ref: "Official example: Range spreads Numberfield.config and sets label, not name (bpmn-io/form-js-examples, custom-components/app/extension/render/Range.js)"
    url: "https://github.com/bpmn-io/form-js-examples/blob/main/custom-components/app/extension/render/Range.js"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L1619-L1635, #L1736-L1750 (five palette groups; groupEntries calls getGroup(group).entries.push)"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L1759-L1774 (label: config.name || config.label)"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L1784-L1808 and @bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L1715, #L1793-L1796 (iconUrl goes through sanitizeImageSource: only ^(https?|data):)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L4167-L4171, #L5443-L5447 (Numberfield name 'Number', Textfield name 'Text field')"
  - type: source
    ref: "src/formjs/fields/core.ts#L81-L85 (paletteIcon builds a data: URI) (Field Guide)"
related: [reference/components, issue/field-type-not-registered, issue/missing-entries-for-custom-type]
---

# The palette shows the wrong name, a blank icon, or crashes

## What you see

- Your Range field shows in the palette as **Number**, or your rich text field as **Text field**.
- Its icon is an empty box.
- After you register a field with a new group, the palette stays empty and the console shows `Cannot read properties of undefined (reading 'entries')`.
- You want to hide some built-in fields, and there is no option for it.

## Why it happens

The palette builds one entry per registered type from its config. In form-js-editor 2.3.0:

- **Name.** The label is `config.name || config.label`. Built-in configs set `name` (`Numberfield.config.name` is `'Number'`). If you write `{ ...Numberfield.config, type: 'range', label: 'Range' }`, the spread keeps `name: 'Number'`, and `name` wins. The official custom-components example does exactly this, so its Range field is a second **Number** in the palette. `name` exists since form-js 1.11.0; before that, `label` was the palette name.
- **Icon.** `iconUrl` goes through `sanitizeImageSource`, which only keeps values that start with `http:`, `https:` or `data:`. A relative path or a bundler asset path such as `/assets/range.svg` becomes `''`, so the image has an empty `src`. `config.icon` may instead be a Preact component.
- **Group.** `groupEntries` looks up `config.group` among five fixed ids: `basic-input`, `selection`, `presentation`, `container` and `action`, and then pushes into it. An unknown or missing group gives `undefined`, and `.entries.push` throws. No palette entry is rendered at all.
- **Hiding built-ins.** There is no public option. The request for one, form-js#237, has been open since 2022. A small module can do it: see [Hide built-in fields from the palette](/issues/hide-built-in-fields-from-palette).

## The fix

```js
const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 54 54"><rect x="9" y="9" width="36" height="36" rx="8" fill="none" stroke="#22242A" stroke-width="2.4"/></svg>';

RangeField.config = {
  ...Numberfield.config,
  type: 'range',
  name: 'Range',                 // name, not only label: name wins
  label: 'Range',
  group: 'basic-input',          // basic-input | selection | presentation | container | action
  iconUrl: 'data:image/svg+xml,' + encodeURIComponent(svg)
};
```

If you bundle the icon as a file, use an absolute `https:` URL or inline it as a data URI.

## How to check

Open the editor: your field shows under the chosen group with its own name and icon. Type its name into the palette search: it is found. We ran the three cases above (label only, a path as `iconUrl`, an unknown group) in Chrome with form-js-editor 2.3.0 and got the results described. The fix gave the entry its own name and icon, and the search found it.

## In this site

Every Field Guide component that adds a palette entry sets `name` or `label` without spreading a built-in config, builds its icon with `paletteIcon` (a small SVG turned into a `data:` URI), and uses one of the five groups: [Components](/components).

## Asked in the community

- [Soft deprecate the concept of label in config and split its responsabilties](https://github.com/bpmn-io/form-js/issues/1291) (closed)
- [Provide API to the editor to decide which form field/component types are exposed in form creation](https://github.com/bpmn-io/form-js/issues/237) (open)
- [Ability to restrict available form elements in form-js](https://forum.bpmn.io/t/ability-to-restrict-available-form-elements-in-form-js/11140) (forum thread, state not checked)
- [Create custom form element in form-js](https://forum.bpmn.io/t/create-custom-form-element-in-form-js/10261) (forum thread, state not checked)
- [Ability to Restrict Available Form Elements in Form-js](https://github.com/bpmn-io/form-js/issues/1195) (open)
