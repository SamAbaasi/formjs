---
id: issue/file-picker-returns-files-key
title: "The file picker returns \"files::...\" instead of the file"
kind: issue
status: verified-against-source
order: 33
area: Validation & data
symptom: "After submit, the value of a file picker is a string like files::7xwuht87i0v, JSON.stringify(files) is {}, and a saved form shows No files selected."
seen: "2 GitHub issues and 2 forum threads, 2025 to 2026"
summary: "The file picker stores only a key such as files::abc in the data. The File objects are in the files Map of the submit result: upload them from there."
keywords: ["filepicker", "file picker", "files::", "upload", "File", "FormData", "submit files", "fileRegistry", "No files selected", "attachment", "multiple files", "Map", "array"]
sources:
  - type: community
    ref: "Tell the user that the file picker always returns a list (bpmn-io/form-js#1391, closed)"
    url: "https://github.com/bpmn-io/form-js/issues/1391"
  - type: community
    ref: "Return one object when only one file is allowed (bpmn-io/form-js#1386, closed)"
    url: "https://github.com/bpmn-io/form-js/issues/1386"
  - type: community
    ref: "Upload file picker documents to an external store (forum.camunda.io)"
    url: "https://forum.camunda.io/t/how-to-configure-camunda-forms-filepicker-to-upload-documents-to-external-repository-like-filenet/64910"
    note: "unverified: read from a search excerpt only; a secondary source, no claim on this page rests on it"
  - type: community
    ref: "A workaround for the file picker (forum.camunda.io)"
    url: "https://forum.camunda.io/t/incorrect-workaround-for-29526/64742"
    note: "unverified: read from a search excerpt only; a secondary source, no claim on this page rests on it"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L5789-L5937 (FilePicker: the key prefix, and a key without files becomes null)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L9403-L9482 (FileRegistry: a Map from key to File[])"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L9642-L9670 (submit returns files)"
related: [lesson/57-files-from-selection-to-upload, lesson/63-image-capture-and-annotation, issue/value-shape-mismatch]
---

# The file picker returns "files::..." instead of the file

## What you see

- `submit().data.doc` is `"files::7xwuht87i0v..."`, not a file.
- `JSON.stringify(result.files)` is `{}`, so the server gets nothing.
- You save the data and open the form again. The picker says "No files selected" and the value is `null`.

## Why it happens

A `File` cannot be stored in JSON. So the form data holds only a key, and the files are kept in memory in a `Map` from that key to a list of files. It is always a list, also when only one file is allowed. `JSON.stringify` turns a `Map` into `{}`.

The files live only as long as this form. When you import an old key into a new form, there are no files for it, and the picker sets the value to `null`.

## The fix

Upload the files when the form is submitted, and replace each key with what your server returns:

```js
// upload-files.js
export async function uploadFiles({ data, files }, upload) {
  const references = new Map();
  for (const [key, list] of files) {
    references.set(key, await Promise.all(list.map(upload)));
  }
  const replace = (value) => {
    if (typeof value === 'string' && value.startsWith('files::')) return references.get(value) ?? [];
    if (Array.isArray(value)) return value.map(replace);
    if (value !== null && typeof value === 'object') {
      return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, replace(v)]));
    }
    return value;
  };
  return replace(data);
}
```

```js
form.on('submit', async ({ data, files, errors }) => {
  if (Object.keys(errors).length) return;

  const result = await uploadFiles({ data, files }, async (file) => {
    const body = new FormData();
    body.append('file', file, file.name);
    const response = await fetch('/api/files', { method: 'POST', body });
    return response.json();               // for example { id, name }
  });

  await saveRecord(result);
});
```

To show files that were uploaded before, do not put them back into the file picker. Show them next to it, for example in a `table` component that reads another key.

## How to check

Pick two files, submit, and look at the result: the key is replaced by a list with two entries. We ran this in Chrome with form-js 1.21.2, also with a file picker inside a dynamic list. The picker in 2.3.0 stores the same kind of key.

## In this site

[Files: from selection to upload](/book/57-files-from-selection-to-upload) follows a file from the input to the server.

## Asked in the community

- [Tell the user that the file picker always returns a list](https://github.com/bpmn-io/form-js/issues/1391) (closed)
- [Return one object when only one file is allowed](https://github.com/bpmn-io/form-js/issues/1386) (closed)
- [Upload file picker documents to an external store](https://forum.camunda.io/t/how-to-configure-camunda-forms-filepicker-to-upload-documents-to-external-repository-like-filenet/64910) (forum thread, state not checked)
- [A workaround for the file picker](https://forum.camunda.io/t/incorrect-workaround-for-29526/64742) (forum thread, state not checked)
