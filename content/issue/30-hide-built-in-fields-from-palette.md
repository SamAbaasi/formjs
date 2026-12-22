---
id: issue/hide-built-in-fields-from-palette
title: "Hide built-in fields from the form editor palette"
kind: issue
status: verified-against-source
order: 30
area: Registration & DI
symptom: "You want the form editor to offer only some components, but there is no option to restrict the palette or to list the type names."
seen: "2 GitHub issues and 2 forum threads, 2022 to 2026"
summary: "The form-js editor has no option to restrict the palette, but a small module can hide field types from it while saved forms still render them."
keywords: ["restrict palette", "hide component", "remove component from palette", "available form elements", "list component types", "type names", "formFields", "palette", "documentPreview", "dynamiclist"]
sources:
  - type: community
    ref: "Decide which field types the editor offers (bpmn-io/form-js#237, open)"
    url: "https://github.com/bpmn-io/form-js/issues/237"
  - type: community
    ref: "Restrict the available form elements (bpmn-io/form-js#1195, open)"
    url: "https://github.com/bpmn-io/form-js/issues/1195"
  - type: community
    ref: "Restrict the available form elements (forum.bpmn.io)"
    url: "https://forum.bpmn.io/t/ability-to-restrict-available-form-elements-in-form-js/11140"
    note: "unverified: read from a search excerpt only; a secondary source, no claim on this page rests on it"
  - type: community
    ref: "List all component type names (forum.bpmn.io)"
    url: "https://forum.bpmn.io/t/how-to-list-all-formjs-component-type-names/14551"
    note: "unverified: read from a search excerpt only; a secondary source, no claim on this page rests on it"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L1759-L1774 (collectPaletteEntries reads Object.entries(formFields._formFields))"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L6751-L6764 (FormFields: register and get)"
related: [issue/palette-entry-problems, issue/field-type-not-registered, lesson/09-register-it-see-it-in-the-palette]
---

# Hide built-in fields from the form editor palette

## What you see

The palette shows every component of form-js. Your users should only see, for example, text fields, selects and buttons. There is no setting for it. Deleting a type from the registry does hide it, but then a saved form that uses it fails with `form field of type <table> not supported`.

## Why it happens

The palette is built from all registered field types. It lists them with `Object.entries`, which skips properties that are not enumerable. A lookup by name still finds them. So you can hide a type from the list and keep it working.

## The fix

```js
// restrict-palette.js
class RestrictPalette {
  constructor(formFields, paletteTypes) {
    if (!paletteTypes) return;
    for (const type of Object.keys(formFields._formFields)) {
      if (!paletteTypes.includes(type)) {
        Object.defineProperty(formFields._formFields, type, { enumerable: false });
      }
    }
  }
}
RestrictPalette.$inject = ['formFields', 'config.paletteTypes'];

export const RestrictPaletteModule = {
  __init__: ['restrictPalette'],
  restrictPalette: ['type', RestrictPalette]
};
```

```js
const editor = new FormEditor({
  container,
  paletteTypes: ['textfield', 'number', 'select', 'button'],
  additionalModules: [RestrictPaletteModule]
});
```

If you also register your own fields, put `RestrictPaletteModule` last, so that it runs after them. Add your own types to `paletteTypes`.

The type names in form-js 2.3.0 are: `textfield`, `textarea`, `number`, `datetime`, `expression`, `filepicker`, `checkbox`, `checklist`, `radio`, `select`, `taglist`, `text`, `image`, `table`, `html`, `documentPreview`, `spacer`, `separator`, `group`, `dynamiclist`, `iframe` and `button`. To read them from your own version:

```js
Object.keys(editor.get('formFields')._formFields);
```

`_formFields` is internal, so check this after every upgrade. This only hides the entries. A user can still paste a schema with a hidden type, so check the saved schema on the server if it matters.

## How to check

The palette and its search show only your list, and a saved form with a `table` still draws in the editor. We ran both in Chrome with form-js-editor 2.3.0, and also with an own field registered before `RestrictPaletteModule`.

## In this site

[Register it, see it in the Palette](/book/09-register-it-see-it-in-the-palette) shows the other direction: adding an entry. For wrong names and icons see [palette entry problems](/issues/palette-entry-problems).

## Asked in the community

- [Decide which field types the editor offers](https://github.com/bpmn-io/form-js/issues/237) (open)
- [Restrict the available form elements](https://github.com/bpmn-io/form-js/issues/1195) (open)
- [Restrict the available form elements](https://forum.bpmn.io/t/ability-to-restrict-available-form-elements-in-form-js/11140) (forum thread, state not checked)
- [List all component type names](https://forum.bpmn.io/t/how-to-list-all-formjs-component-type-names/14551) (forum thread, state not checked)
