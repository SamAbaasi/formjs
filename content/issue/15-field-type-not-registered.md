---
id: issue/field-type-not-registered
title: "form field of type <x> not supported, or the field is missing from the editor"
kind: issue
status: verified-against-source
order: 15
area: Registration & DI
symptom: "importSchema rejects with form field of type <myfield> not supported (or <undefined>), or the field renders in the viewer but is missing from the editor's palette."
seen: "3 GitHub issues, 2021 to 2024 · 2 forum threads known only from search excerpts · the official blog explains the module options · each error reproduced on 2.3.0"
summary: "Each Form and FormEditor has its own formFields registry, filled only by the modules in its additionalModules, and the editor builds its palette from that registry. Pass the same render module to every instance that loads the schema, give the schema root type: default, and give each renderer a static config."
keywords: ["form field of type <undefined> not supported", "not supported", "has no config", "cannot render field", additionalModules, editorAdditionalModules, viewerAdditionalModules, FormPlayground, FormEditor, Form, palette missing, formFields.register, type default, schema root, importSchema rejects]
sources:
  - type: community
    ref: "Schema needs type default (bpmn-io/form-js#1224, 2024)"
    url: "https://github.com/bpmn-io/form-js/issues/1224"
  - type: community
    ref: "form field of type <undefined> not supported (forum.bpmn.io, about 2021)"
    url: "https://forum.bpmn.io/t/form-js-form-field-of-type-undefined-not-supported/6591"
    note: "unverified: read from a search excerpt only"
  - type: community
    ref: "Properties panel cannot be extended: fixed by moving the module to additionalModules (forum.bpmn.io, about 2024)"
    url: "https://forum.bpmn.io/t/formjs-properties-panel-cannot-be-extended/10917"
    note: "unverified: read from a search excerpt only"
  - type: community
    ref: "A FormEditor set up with both modules in additionalModules; the thread itself is about the duplicate-Preact crash (bpmn-io/form-js-examples#12, 2024, open)"
    url: "https://github.com/bpmn-io/form-js-examples/issues/12"
  - type: community
    ref: "Support for custom elements; 2024 comments ask how to use them in FormEditor, not only the playground (bpmn-io/form-js#123, closed 2023)"
    url: "https://github.com/bpmn-io/form-js/issues/123"
  - type: community
    ref: "Playground options: additionalModules, viewerAdditionalModules, editorAdditionalModules (bpmn.io blog, 2023)"
    url: "https://bpmn.io/blog/posts/2023-custom-form-components"
    note: "the blog shows all three options; the playground source (PlaygroundRoot.js, form-js 2.3.0) passes additionalModules to both and the other two to one side each. The playground package is not installed here."
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L8940-L8957, #L2230-L2233 (FieldFactory.create errors; cannot render field)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L10078-L10095 and @bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L15400-L15419 (only modules and additionalModules become modules; every other option becomes config)"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L1759-L1774 (the palette lists the editor's formFields registry)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 and form-js-editor@2.3.0 run for this page in Chrome: an unregistered type, a root without type and a schema passed as a string give the not supported errors below; a renderer without config gives has no config; FormEditor ignores editorAdditionalModules; the palette lists the type only when the render module is loaded"
  - type: source
    ref: "src/formjs/fields/index.ts#L38-L66 (registerFields, FieldsViewerModule, FieldsEditorModule) (Field Guide)"
related: [reference/components, reference/modules-and-di, article/02-custom-field-four-layers, issue/palette-entry-problems, issue/no-provider-in-editor]
---

# form field of type <x> not supported, or the field is missing from the editor

## What you see

- `importSchema` rejects with `form field of type <myfield> not supported`, or with `form field of type <undefined> not supported`.
- A related error: `form field of type <myfield> has no config`.
- The field renders in the viewer, but the editor's palette does not offer it, and its properties group never shows.
- This often starts after you copy a playground example into a plain `Form` or `FormEditor` setup.

## Why it happens

Each `Form` and each `FormEditor` builds its own injector, and with it its own `formFields` registry. Only the modules you pass in `additionalModules` (and the built-in `modules`) are loaded. Every other option is stored as config and never loaded as a module. So:

- `editorAdditionalModules` passed to `FormEditor` is silently ignored. That name belongs to the playground, which also has `viewerAdditionalModules` and a shared `additionalModules` (read in its source; we did not run the playground). A `FormEditor` given your render module under that name rejects the schema with `not supported`.
- A viewer created without your render module, or another app that opens the same schema, has no renderer for your type. `FieldFactory.create` throws `not supported`.
- The editor builds its palette from its own registry. A properties provider module alone is not enough; the editor also needs the render module that registers the type.
- `<undefined>` means the schema root lacks `"type": "default"` (form-js#1224), or the schema was passed as a JSON string instead of an object. Both were reproduced here. A `null` schema fails with a different error: `Cannot destructure property 'components' of 'fieldAttrs' as it is null.`
- `has no config` means the renderer has no static `config`. The editor is worse: with such a renderer registered, the whole editor stays blank, and the console shows `Cannot read properties of undefined (reading 'name')`.
- `config.create is not a function` means the `config` has no `create`.

## The fix

```js
const RenderModule = {
  __init__: ['myFields'],
  myFields: ['type', MyFields]           // MyFields.$inject = ['formFields']; registers 'myfield'
};

new Form({ container, additionalModules: [RenderModule] });
new FormEditor({ container, additionalModules: [RenderModule, MyPropertiesModule] });

await form.importSchema({ type: 'default', components: [ /* … */ ] }, data);

MyField.config = { type: 'myfield', keyed: true, name: 'My field', group: 'basic-input',
  create: (attrs = {}) => ({ ...attrs }) /* … */ };
```

Register the same render module wherever the schema is opened: the viewer, the editor, and any preview.

## How to check

Import a schema that uses your type into a fresh `Form` and a fresh `FormEditor`. Both render it, and the editor palette lists it.

## In this site

One class registers the components; the viewer module registers all of them, and the editor module registers the editor's set plus the properties provider: [Components](/components).

## Asked in the community

- [vue3 Error: form field of type &lt;undefined> not supported](https://github.com/bpmn-io/form-js/issues/1224) (closed)
- [Form-js form field of type undefined not supported](https://forum.bpmn.io/t/form-js-form-field-of-type-undefined-not-supported/6591) (forum thread, state not checked)
- [Form-js properties panel cannot be extended](https://forum.bpmn.io/t/formjs-properties-panel-cannot-be-extended/10917) (forum thread, state not checked)
- [Error when using custom component in FormEditor](https://github.com/bpmn-io/form-js-examples/issues/12) (open)
- [Support for custom elements](https://github.com/bpmn-io/form-js/issues/123) (closed)
- [Sample Form Viewer code is missing type attribute on form.](https://github.com/bpmn-io/form-js/issues/1175) (closed)
