---
id: lesson/02-embed-a-form-import-data-submit
title: "Embed a form: import, data, submit"
kind: lesson
status: verified-against-source
order: 2
part: 1
minutes: 9
summary: "A host page needs five calls: new Form, importSchema(schema, data), on('submit'), submit() and reset(). Data in is kept whole; data out is built only from the rendered, keyed, enabled fields, and errors are keyed by field id. A read-only form is a property, not an option."
keywords: [embed, Form, importSchema, data, initialData, submit, reset, destroy, createForm, errors, field id, disabled, emptyValue, defaultValue, properties, readOnly, setProperty, host page, viewer]
sources:
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L9535-L9576"
    note: "the Form constructor: container, properties (readOnly, disabled), form.init, attachTo"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L9606-L9635"
    note: "importSchema(schema, data): clear, import, initialised data, initialData, import.done; rejects on error"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L9888-L9972"
    note: "_getInitializedFieldData: works on a copy of all the data; each keyed field gets data, else defaultValue, else emptyValue"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L9642-L9667"
    note: "submit() throws on a read-only or disabled form, returns { data, errors, files } and fires submit; reset() restores initialData"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L9672-L9707"
    note: "validate(): every keyed field instance except disabled fields; errors stored under the field id"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L9863-L9883"
    note: "_getSubmitData: only keyed field instances, disabled fields skipped"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L9247-L9282"
    note: "a hidden field has no field instance, so it is neither validated nor submitted"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L9772-L9789"
    note: "every other constructor option goes into config"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L1293-L1307"
    note: "useReadonly reads properties.readOnly; nothing reads a readOnly option"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L9988-L9998"
    note: "createForm({ schema, data, ...options }): new Form, then importSchema"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L4119-L4130"
    note: "Radio.config: emptyValue null"
  - type: source
    ref: "src/pages/form/formBuilder/components/FormPreview.tsx#L70-L73"
    note: "the builder preview passes readOnly: true as an option, where form-js 1.21.2 never reads it"
  - type: source
    ref: "src/lab/FormLab.ts#L53-L71 (Field Guide)"
    note: "the lab's viewer and its changed listener"
  - type: sample
    ref: "src/samples/lessons/02-visit-report.form.json (Field Guide lesson sample)"
related: [lesson/01-editor-viewer-and-why-we-extend-them, lesson/06-lifecycle-events, issue/values-missing-at-submit, reference/events, reference/validation]
lab:
  type: studio
  sample: 02-visit-report
  mode: standard
steps:
  - title: "Data in"
    text: 'The lab called `importSchema(schema, data)` with `{ site: "North yard", team_ref: "T-07", visit_id: "V-1042" }`. *Site* and *Team reference* show their values. *Outcome* has none: its first value is the radio''s empty value, `null`.'
  - title: "Submit as it is"
    text: 'Click **Submit**. Outcome is required, so `submit()` returns an error for it.'
    check: { kind: submitErrors, includes: outcome }
  - title: "Pick an outcome"
    text: 'In the preview, pick *Done*. The error goes away as soon as the value changes.'
    check: { kind: data, field: outcome, equals: done }
  - title: "Submit again"
    text: 'Click **Submit** again: no errors. The data sent has `site`, `outcome`, `visitors` and `notes`. It has no `team_ref` (a disabled field) and no `visit_id` (not a field).'
    check: { kind: submitErrors, excludes: outcome }
  - title: "Reset"
    text: 'Click **Reset values**. `reset()` puts back the data of the last import: *Outcome* is empty again.'
    check: { kind: data, field: outcome, equals: null }
---

# Embed a form: import, data, submit

Most code that uses Form.js never opens the editor. A host page gets a schema from a server, shows the form with some data, and sends back what the user entered. That takes a handful of calls on the viewer, `Form`.

## What you will do

- See the data the host passed in.
- Submit with an error, fix it, submit again.
- Reset the form to the data it was opened with.

The lab runs in **Standard** mode here: plain Form.js, no Field Guide modules.

## The five calls

```js
import { Form } from '@bpmn-io/form-js-viewer';
import '@bpmn-io/form-js-viewer/dist/assets/form-js.css';

const form = new Form({ container: document.querySelector('#form') });
await form.importSchema(schema, { site: 'North yard', team_ref: 'T-07', visit_id: 'V-1042' });

form.on('submit', ({ data, errors }) => {
  if (Object.keys(errors).length === 0) save(data);
});

form.submit();   // also returns { data, errors, files }
form.reset();    // back to the data of the last import
form.destroy();  // when the page no longer needs it
```

`createForm({ container, schema, data })` does the first two lines in one call (upstream `@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L9988-L9998`).

## Data in

`importSchema` throws away the old state, imports the schema, then builds the first data (upstream `#L9606-L9635`). It works on a copy of **all** the data you pass (`#L9888-L9972`):

- A keyed field takes its value from the data, else from `defaultValue`, else from its type's empty value. The radio's empty value is `null` (`#L4119-L4130`), a text field's is `""`.
- A key that is not a field, such as `visit_id`, stays in the form's data. FEEL expressions in the form can read it, but it is never submitted.
- This first data is stored as `initialData`. `reset()` goes back to it (`#L9661-L9667`).

`importSchema` rejects when the schema cannot be imported, for example an unknown field type. Always `await` it, or add a `catch`.

## Data out

`submit()` fires `presubmit`, builds the data, validates, then fires `submit` with `{ data, errors, files }` (`#L9642-L9660`). Two rules decide what comes out:

- **Data** comes from the field instances on screen that hold a value (keyed), minus disabled fields (`#L9863-L9883`). A field hidden by `conditional.hide` has no instance (`#L9247-L9282`), so it is not sent either. That is why *Team reference* and `visit_id` were missing. See [the issue on missing values](/issues/values-missing-at-submit).
- **Errors** are keyed by the field's **id**, not its key: `{ f_outcome: ['Field is required.'] }` (`#L9672-L9707`). Disabled fields are not validated.

`submit()` does not stop on errors: it returns them, and your `submit` listener decides. The form shows the messages under the fields by itself.

## Read-only is a property

A host often shows a finished form read-only. Pass it as a **property**:

```js
new Form({ container, properties: { readOnly: true } });
form.setProperty('readOnly', false);  // later, when the user may edit
```

The constructor reads `properties` (`#L9553-L9569`). Every other option goes into the injector's `config` (`#L9772-L9789`), and nothing reads `config.readOnly`: fields check `properties.readOnly` (`#L1293-L1307`). The production project's form builder creates its preview with `readOnly: true` as a plain option (`src/pages/form/formBuilder/components/FormPreview.tsx#L70-L73`), so with form-js 1.21.2 that preview is editable (derived from the code above). A read-only form also refuses `submit()`: it throws `form is read-only` (`#L9646-L9648`).

## What to remember

- `importSchema(schema, data)` keeps all of the data; each field takes its value from the data, then `defaultValue`, then its empty value.
- `submit()` sends only rendered, keyed, enabled fields, and reports errors by field id.
- Read-only is `properties: { readOnly: true }` or `setProperty('readOnly', true)`, never a `readOnly` option.

## Next

[3 · What the editor writes: schema round-trip](/book/03-what-the-editor-writes-schema-round-trip): what is in the schema you just imported.
