---
id: issue/document-preview-authorization
title: "Document preview needs an Authorization header"
kind: issue
status: verified-against-source
order: 49
area: Validation & data
symptom: "The documents are behind a login. The Document preview shows Unable to download document, because the request has no Authorization header."
seen: "1 GitHub issue, 2025"
summary: "form-js 1.21.0 added a hook for this: provide a service named documentEndpointBuilder with buildRequestInit(document). What it returns goes into fetch, so you can set headers or send cookies."
keywords: ["document preview", "documentPreview", "authorization", "bearer token", "headers", "401", "403", "documentEndpointBuilder", "buildRequestInit", "buildUrl", "Unable to download document", "PDF", "image", "credentials", "cookies"]
sources:
  - type: community
    ref: "Support custom headers in the document preview (bpmn-io/form-js#1428, closed)"
    url: "https://github.com/bpmn-io/form-js/issues/1428"
  - type: upstream
    ref: "form-js changelog, 1.21.0: support custom RequestInit in document preview via documentEndpointBuilder.buildRequestInit"
    url: "https://github.com/bpmn-io/form-js/blob/develop/packages/form-js/CHANGELOG.md"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L6590-L6593 (getDocumentRequestInit)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L6282-L6284 (the address must be a complete URL)"
related: [issue/select-options-from-api, issue/file-picker-returns-files-key, issue/missing-inject-after-minify]
---

# Document preview needs an Authorization header

## What you see

A Document preview shows images and PDFs from your server. The server wants `Authorization: Bearer …` and answers 401. The form shows "Unable to download document".

## Why it happens

form-js loads the files itself with `fetch`. The schema has only the address, and there is no place for a header. That is good: a token does not belong into a form that you save.

Since 1.21.0, form-js asks your code before each request. This is in the changelog, but not in the editor, so it is easy to miss.

## The fix

Provide a service with the name `documentEndpointBuilder`. form-js looks for exactly this name.

```js
// document-auth.js
export const documentAuthModule = (getToken) => ({
  documentEndpointBuilder: ['value', {
    // called for every document: images, PDFs and the download button
    buildRequestInit(document) {
      return { headers: { Authorization: `Bearer ${getToken()}` } };
    }
  }]
});
```

```js
const form = new Form({
  container,
  additionalModules: [documentAuthModule(() => session.token)]
});
```

The function gets the document from your data, so you can decide per document. It may return everything that `fetch` accepts, for example `{ credentials: 'include' }` for a login with cookies on another domain.

**The data has only an id?** Add `buildUrl` to the same object. The address must be complete, with `https://`. Without it, form-js leaves the document out and shows no error.

```js
buildUrl(document) {
  return new URL(`/documents/${encodeURIComponent(document.documentId)}`, window.location.origin).href;
}
```

- Send the token only to your own server. If the addresses in the data can point somewhere else, check `document.endpoint` first and return `undefined` for the others.
- The token is read when the document is drawn, not again when it expires.
- On another domain, the server must allow the header with CORS.

**Before 1.21.0,** the way around it is an address on your own server that adds the header.

## How to check

Open the Network tab and look at the request headers. In Chrome with form-js 1.21.2 and 2.3.0, all three requests of our test had the header: the image, the PDF and the download button. Without the module, the image and the download had none, and a document without an address was not shown.

## Asked in the community

- [Support custom headers in the document preview](https://github.com/bpmn-io/form-js/issues/1428) (closed)
