---
id: lesson/57-files-from-selection-to-upload
title: "Files: from selection to upload"
kind: lesson
status: article-differs-source-wins
order: 57
part: 8
tracks: [data]
minutes: 11
summary: "A File object is not JSON, so a form cannot hold it. Attachment stores a description of each chosen file in the form data ({ name, size, type, pending: true }) and keeps the File objects in a service, one per form. The limits are checked when a file is added. At submit the host uploads the pending files and replaces each description with a stored reference. The source kept the files on the event bus and the value as a mix of references and bare names."
keywords: [Attachment, fileupload, File, pending file, upload on submit, uploadPending, attachments service, stored reference, ref, maxFileNumber, maxTotalSize, attachedValidationType, whitelistAttachment, blacklistAttachment, Most files, Most MB in total, File types, Extensions, required list, _pendingFilesRef, uploadPendingFiles, registerFileUploadHandler, fileRegistry, object URL]
sources:
  - type: article
    ref: "A18 File Handling Across the Form Lifecycle"
    note: "source wins (blueprint §8): CustomForm.uploadPendingFiles does not exist, the host uploads; registerFileUploadHandler is legacy"
  - type: source
    ref: "src/formjs/fields/attachment.ts#L1-L18 (Field Guide)"
    note: "the value, the limits, and what changed from the source"
  - type: source
    ref: "src/formjs/fields/attachment.ts#L26-L54 (Field Guide)"
    note: "the limits and the reasons a file is not added"
  - type: source
    ref: "src/formjs/fields/attachment.ts#L60-L92 (Field Guide)"
    note: "the attachments service: File objects per field; uploadPending replaces descriptions with references"
  - type: source
    ref: "src/formjs/fields/attachment.ts#L104-L134 (Field Guide)"
    note: "image previews with object URLs that are revoked; add and remove"
  - type: source
    ref: "src/formjs/fields/attachment.ts#L169-L182 (Field Guide)"
    note: "the config: keyed, empty value []"
  - type: source
    ref: "src/formjs/fields/panel.ts#L258-L275 (Field Guide)"
    note: "the Files group: Most files, Most MB in total, File types, Extensions"
  - type: source
    ref: "src/formjs/fields/mockApi.ts#L119-L129 (Field Guide)"
    note: "the mock upload adapter: one reference per file"
  - type: source
    ref: "src/pages/Components.tsx#L167-L182 (Field Guide)"
    note: "the component page submits, uploads the pending files when there are no errors, then submits again"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L8474-L8481"
    note: "required: an empty list fails"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L9642-L9660"
    note: "submit() returns files from Form.js's own file registry, for its built-in file picker"
  - type: source
    ref: "src/formjs/components/FileUpload/FileUpload.tsx#L78-L106"
    note: "the source value: stored references, then bare names of pending files; the File objects in eventBus._pendingFilesRef"
  - type: source
    ref: "src/formjs/components/FileUpload/FileUpload.tsx#L127-L171"
    note: "the source limits, checked when a file is added; File types stored as Whitelist and Blacklist"
  - type: source
    ref: "src/formjs/index.ts#L82-L89, #L139-L177"
    note: "the form creates the pending-file map; a single-file upload helper; the legacy DOM handler with alert()"
  - type: source
    ref: "Host app of the production project (outside src/formjs): the form handle"
    note: "getPendingFiles and clearPendingFiles read the map; the host uploads at submit"
  - type: sample
    ref: "src/samples/lessons/57-files.form.json (Field Guide lesson sample)"
related: [article/18-file-handling-lifecycle, reference/components, issue/value-shape-mismatch, lesson/10-values-onchange-and-value-shape, lesson/54-what-actually-gets-submitted]
lab:
  type: studio
  sample: 57-files
  select: site_photos
steps:
  - title: "A required Attachment"
    text: '*Site photos* is required and takes at most 2 files, 5 MB in total, PNG, JPG or PDF only. The drop zone shows the limits.'
  - title: "Submit without files"
    text: 'Click **Submit**. "Field is required.": the value is an empty list, and Form.js counts an empty list as missing.'
    check: { kind: submitErrors, includes: site_photos }
  - title: "Choose a file"
    text: 'Click **choose files** (or drop a file) and pick a PNG, JPG or PDF from your computer. It is listed as "pending: uploads on submit".'
    check: { kind: data, field: site_photos.0.pending, equals: true }
  - title: "Submit with a pending file"
    text: 'Click **Submit**. No error: the form holds a description of the file, not the file. Nothing is uploaded here; the next section says who does it.'
    check: { kind: submitErrors, excludes: site_photos }
  - title: "Allow only one file"
    text: 'In the Properties Panel, open **Files** and set **Most files** to `1`. Try to add a second file: it is not added, and the reason is shown under the field.'
    check: { kind: schema, field: site_photos, path: validate.maxFileNumber, equals: 1 }
  - title: "Allow only PDF"
    text: 'Set **Extensions** to `pdf`. If your file is a PNG, it stays, and a Submit still passes: the limits are checked when a file is added, not at submit.'
    check: { kind: schema, field: site_photos, path: validate.whitelistAttachment, equals: "pdf" }
---

# Files: from selection to upload

Every other value in a form is JSON. A file is not: a `File` object cannot be stored in the form data, sent as JSON or put back with `importSchema`. So a file field has to split the file in two: a description in the data, and the bytes somewhere else until someone uploads them. This lesson follows a file from the file chooser to the upload.

## What you will do

- Submit a required Attachment with and without a file.
- See what the form data holds for a chosen file.
- Change the limits in the Properties Panel and see when they are checked.

## Three stages

| Stage | Where the file is | What the form data holds |
|---|---|---|
| chosen | a `File` in the `attachments` service | `{ name, size, type, pending: true }` |
| submitted | still in the service | the same description |
| uploaded by the host | in storage | `{ ref, name, size, type }` |

The service holds one map per field key, by file name (`src/formjs/fields/attachment.ts#L60-L71`). The value stays JSON, so it can be submitted, compared and imported again. Image previews use object URLs that are revoked when the file is removed or the field goes away (`#L104-L118`).

**The upload is the host's job.** `attachments.uploadPending()` is the host adapter: it sends each pending file to the upload service and replaces its description with the stored reference (`#L73-L91`). The mock adapter returns one `ref` per file (`src/formjs/fields/mockApi.ts#L119-L129`). The lab's **Submit** only calls `form.submit()`, so your file stays pending. The [Attachment page](/components/attachment) does what a host does (`src/pages/Components.tsx#L167-L182`):

```ts
const first = lab.submit();
if (!Object.keys(first.errors).length) await attachments.uploadPending();  // pending -> ref
const result = lab.submit();                                               // now with refs
```

Upload only when the form is valid, then submit again so the data carries references. Try it there: the output shows `ref` where the lab showed `pending`.

The `files` in the result of `submit()` are something else: Form.js's own file registry, for its built-in file picker (upstream `@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L9642-L9660`). A custom field does not appear there.

## The limits

The **Files** group writes four keys under `validate` (`src/formjs/fields/panel.ts#L258-L275`):

| Entry | Key | A new file is refused when |
|---|---|---|
| Most files | `maxFileNumber` | the field already has that many |
| Most MB in total | `maxTotalSize` | the total would be larger |
| File types | `attachedValidationType` | `whitelist`: its extension is not listed; `blacklist`: it is |
| Extensions | `whitelistAttachment` or `blacklistAttachment` | (the list, comma separated) |

`checkFiles` runs **when files are added** (`attachment.ts#L26-L54`). A refused file is not added, and its reason is shown under the field: "notes.txt: only png, jpg, pdf files", "at most 1 file". Form.js's validator does not know these keys. It checks only `required`, where an empty list counts as missing (upstream `#L8474-L8481`). So a file that was added before you narrowed the limits stays and passes, and so does a value imported with three files. The server must check again. Lesson 50 shows how to add such a check to the validator.

## The source

The original component kept the same three stages, with different containers (`src/formjs/components/FileUpload/FileUpload.tsx#L78-L106`):

- **The value was mixed:** stored references, then the bare **names** of pending files: `[{ ...ref }, "site-plan.png"]`. Code that reads the value must handle both shapes (see [A select shows nothing because the value has the wrong shape](/issues/value-shape-mismatch)).
- **The File objects lived on the event bus,** in `eventBus._pendingFilesRef.current`, a map the form created in its constructor (`src/formjs/index.ts#L82-L89`). The host read it with `getPendingFiles()` at submit, uploaded the files, and cleared it.
- **The limits** were checked when a file was added, with a toast (`FileUpload.tsx#L127-L171`). The file types were stored as `"Whitelist"` and `"Blacklist"`, with a capital letter; the Field Guide writes lower case.

Article 18 says `CustomForm.uploadPendingFiles` uploads the files. There is no such method; the host uploads. The form class has `uploadFileAsAttachment` for one file and `registerFileUploadHandler`, a legacy handler that searches the DOM for file inputs and reports with `alert()` (`src/formjs/index.ts#L139-L177`). Do not copy it.

## What to remember

- Keep the `File` objects out of the form data: a service holds them, and the data holds `{ name, size, type, pending: true }`.
- The host uploads at submit, only if the form is valid, and replaces each description with a stored reference.
- The limits are checked when a file is added; Form.js checks only `required`, so check again on the server.

## Next

[58 · Dropdown+: five data sources](/book/58-dropdown-five-data-sources): the first component of Part 9.
