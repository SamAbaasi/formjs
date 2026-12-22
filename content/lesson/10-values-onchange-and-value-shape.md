---
id: lesson/10-values-onchange-and-value-shape
title: "Values, onChange and value shape"
kind: lesson
status: verified-against-source
order: 10
part: 2
tracks: [component]
minutes: 12
summary: "Each type decides the shape of its value: a number or a string, one value or a list, a date as a string in a fixed format, a file list of plain objects. emptyValue is the value when there is none; sanitizeValue cleans what comes in with the data, so changing a setting can reshape a stored value."
keywords: [value, value shape, onChange, emptyValue, sanitizeValue, serializeToString, number, string, multi, is_multi, list, datetime format, YYYY-MM-DD HH:mm:ss, attachment, pending, ref, JSON, Dropdown+]
sources:
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L10217-L10233"
    note: "first value: data (through sanitizeValue), else defaultValue, else emptyValue"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L4167-L4187"
    note: "Numberfield.config: emptyValue null; sanitizeValue gives a Number, or a string with serializeToString"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L3974-L4017"
    note: "the number field cleans every typed value with its own sanitizeValue; a comma becomes a dot"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L10109-L10138"
    note: "Form._update stores the value it is given; it does not call sanitizeValue"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L10176-L10196"
    note: "_getSubmitData: the value at each keyed field's path, as stored"
  - type: source
    ref: "src/formjs/fields/dropdown.ts#L40-L51 (Field Guide)"
    note: "parseMulti: a list, a JSON string or a comma list"
  - type: source
    ref: "src/formjs/fields/dropdown.ts#L262-L275 (Field Guide)"
    note: "Dropdown+ config: emptyValue null, sanitizeValue by is_multi"
  - type: source
    ref: "src/formjs/fields/dropdown.ts#L154-L166 (Field Guide)"
    note: "onChange({ value }): a value, or a list when is_multi"
  - type: source
    ref: "src/formjs/fields/datetime.ts#L1-L49 (Field Guide)"
    note: "stored formats and the converters to and from the browser inputs"
  - type: source
    ref: "src/formjs/fields/attachment.ts#L1-L24 (Field Guide)"
    note: "the attachment value: { name, size, type, pending: true } or { ref, name, size, type }"
  - type: source
    ref: "src/formjs/fields/attachment.ts#L73-L91 (Field Guide)"
    note: "uploadPending: the host replaces each pending item with the stored reference"
  - type: source
    ref: "src/formjs/fields/attachment.ts#L120-L134 (Field Guide)"
    note: "add and remove: the File objects go to the attachments service, the data gets plain objects"
  - type: source
    ref: "src/formjs/components/FileUpload/FileUpload.tsx#L86-L106"
    note: "the source's value: stored refs plus pending names; the File objects kept on eventBus"
  - type: sample
    ref: "src/samples/lessons/10-values-and-shape.form.json (Field Guide lesson sample)"
related: [reference/components, reference/feel-context, article/17-replacing-datetime, article/18-file-handling-lifecycle, lesson/08-write-a-preact-renderer, lesson/13-replace-a-built-in-type-date-and-time, lesson/28-types-numbers-ids-null-dates]
lab:
  type: studio
  sample: 10-values-and-shape
  mode: extended
steps:
  - title: "Type a number"
    text: 'In the preview, type `2,5` in *Hours spent*. The number field turns the comma into a dot and stores the **number** `2.5`.'
    check: { kind: data, field: hours, equals: 2.5 }
  - title: "Store it as a string"
    text: 'Pick *Hours spent* in the **Field** list. In **Serialization**, turn on **Output as string**. The same answer is now the string `"2.5"`.'
    check: { kind: data, field: hours, equals: "2.5" }
  - title: "Pick two skills"
    text: 'In *Skills*, pick *Networking*, then *Security*. A multi Dropdown+ stores a **list**.'
    check: { kind: data, field: skills, equals: ["networking", "security"] }
  - title: "Make Skills single"
    text: 'Pick *Skills* in the Field list. In **Options**, turn off **Allow several values**. The preview reloads and `sanitizeValue` keeps the first item: `"networking"`.'
    check: { kind: data, field: skills, equals: networking }
  - title: "Set a date and time"
    text: 'Set *Visit at* to 4 May 2026, 14:30. The value is the string `"2026-05-04 14:30:00"`: a space, not `T`.'
    check: { kind: data, field: visit_at, equals: "2026-05-04 14:30:00" }
  - title: "A file is a plain object"
    text: 'Optional: add a small file to *Evidence*. The data gets `{ name, size, type, pending: true }`, never the file itself.'
---

# Values, onChange and value shape

A renderer sends `onChange({ value })`. What that value **is** depends on the type: a number or a text, one value or a list, a date as a text in a fixed format, a list of files as plain objects. The rest of the system (FEEL rules, validation, your backend) reads that shape. This lesson changes a few values and settings and watches the data.

## What you will do

- Store a number, then the same number as a string.
- Turn a list into a single value by changing one setting.
- See the stored format of a date and a file.

## Three moments for a value

| When | What happens | Where |
|---|---|---|
| import | the value from the data goes through `sanitizeValue`; no value → `defaultValue` → `emptyValue` | upstream `@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L10217-L10233` |
| change | the renderer calls `onChange({ value })`; the form stores that value as it is | `#L10109-L10138` |
| submit | the form sends the value at each keyed field's path | `#L10176-L10196` |

`Form._update` does not call `sanitizeValue`. If a value must be cleaned on every change, the renderer cleans it before it calls `onChange`. The built-in number field does: each keystroke goes through its own `sanitizeValue` (`#L3974-L4017`). That is why `2,5` becomes `2.5`, and why **Output as string** (`serializeToString`) gives `"2.5"`.

## One value or a list

A Dropdown+ sends one value, or a list when `is_multi` is on (`src/formjs/fields/dropdown.ts#L154-L166`). Its `sanitizeValue` reads the setting (`#L268`):

```js
sanitizeValue: ({ value, formField }) =>
  formField?.dropdown_config?.is_multi ? parseMulti(value)        // list, JSON text or "a, b"
    : Array.isArray(value) ? value[0] ?? null : value             // a list keeps its first item
```

When you turned off **Allow several values**, the preview imported the schema again with the current data. The stored list came in, went through `sanitizeValue`, and became `"networking"`. Changing a setting can reshape stored data; your backend has to accept both shapes, or the setting must not change after data exists.

`emptyValue` is one value for the whole type, so it cannot depend on a setting. The Dropdown+ uses `null` (`#L267`). A multi Dropdown+ starts as `null` and becomes `[]` only when a `null` comes back in through `sanitizeValue` (`parseMulti`, `#L40-L51`). FEEL rules should treat both as "no answer".

## Dates are strings

The Field Guide's date and time field stores strings in fixed formats (`src/formjs/fields/datetime.ts#L5-L8`):

| `subtype` | Stored value |
|---|---|
| `date` | `"2026-05-04"` |
| `time` | `"14:30:00"` |
| `datetime` | `"2026-05-04 14:30:00"` |

The browser's input gives `2026-05-04T14:30`; `toStored` turns it into the stored text (`#L26-L35`) and `toInput` turns it back (`#L38-L49`). The data stays plain JSON, and FEEL reads these strings as dates and times (lesson 28). Lesson 13 shows why this format differs from the built-in one, and what that costs.

## Files are plain objects

A file cannot live in JSON form data. The Attachment field keeps the `File` objects in an `attachments` service and puts plain objects in the data (`src/formjs/fields/attachment.ts#L120-L134`):

```json
[
  { "ref": "file-0001", "name": "signed-form.pdf", "size": 91022, "type": "application/pdf" },
  { "name": "photo.png", "size": 3, "type": "image/png", "pending": true }
]
```

A pending item is not uploaded yet. At submit the host calls `uploadPending()`, which uploads each pending file and replaces its item with the stored reference (`#L73-L91`). In the original project the value was the stored refs plus the **names** of pending files, and the `File` objects were kept on `eventBus` (`src/formjs/components/FileUpload/FileUpload.tsx#L86-L106`).

## What to remember

- On import a value goes through `sanitizeValue`, else `defaultValue`, else `emptyValue`; on change the form stores exactly what the renderer sends.
- The shape is part of the type's contract: number or string, value or list, date text format, file objects.
- A setting that changes the shape (multi, output as string) reshapes stored data on the next import.

## Next

[11 · Give it its own properties group](/book/11-give-it-its-own-properties-group): a panel group for the Rating's own setting.
