---
id: issue/keyboardevent-is-not-defined-ssr
title: "\"KeyboardEvent is not defined\" or \"document is not defined\" with server rendering"
kind: issue
status: verified-against-source
order: 35
area: Build & packages
symptom: "ReferenceError: KeyboardEvent is not defined (or document or window is not defined) when form-js is imported in Next.js, another server-rendered app, or Node."
seen: "2 GitHub issues and 1 forum thread about importing form-js outside a bundler"
summary: "\"KeyboardEvent is not defined\" comes from importing form-js on a server. Since 2.2.1 the viewer imports without a DOM. The editor still needs one: import it inside useEffect."
keywords: ["KeyboardEvent is not defined", "document is not defined", "window is not defined", "SSR", "server side rendering", "Next.js", "Nuxt", "Node", "Cannot use import statement outside a module", "dynamic import", "jsdom", "lodash/isEqual"]
sources:
  - type: community
    ref: "Unable to import modules (bpmn-io/form-js#805, closed)"
    url: "https://github.com/bpmn-io/form-js/issues/805"
  - type: community
    ref: "ESM and CommonJS compatibility (bpmn-io/form-js#628, closed)"
    url: "https://github.com/bpmn-io/form-js/issues/628"
  - type: community
    ref: "Cannot use import statement outside a module (forum.bpmn.io)"
    url: "https://forum.bpmn.io/t/cant-import-bpmn-io-form-js/9827"
    note: "unverified: read from a search excerpt only; a secondary source, no claim on this page rests on it"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L1389-L1395 (new KeyboardEvent at import time)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L4882 (document.createElement at import time)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L676-L677, #L9814 (new Form creates its container with document.createElement)"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L22 (imports @bpmn-io/draggle, which reads window at import time)"
  - type: upstream
    ref: "bpmn-io/form-js CHANGELOG.md 2.2.1 (importing the viewer is free of DOM side effects)"
related: [issue/form-renders-twice-in-react, issue/duplicate-preact-hooks-crash, lesson/67-testing-extensions-with-vitest]
---

# "KeyboardEvent is not defined" or "document is not defined" with server rendering

## What you see

The build works, but the server fails with one of these:

- `ReferenceError: KeyboardEvent is not defined` (form-js before 2.2.1)
- `ReferenceError: window is not defined` (the editor in 2.2.1 and newer)
- `ReferenceError: document is not defined`
- In plain Node with `import`: `Cannot find module '.../lodash/isEqual'`

## Why it happens

A server has no DOM. Some code of form-js needs one as soon as the file is imported, before you create any form. What happens depends on the version:

| Without a DOM | Before 2.2.1 | 2.2.1 to 2.3.0 |
| --- | --- | --- |
| Import the viewer | `KeyboardEvent is not defined` | works |
| Import the editor | `KeyboardEvent is not defined` | `window is not defined` |
| `new Form(...)` | not reached | `document is not defined` |

The old viewer creates a `KeyboardEvent` and a `<form>` element at the top of its file. Since 2.2.1 it creates them only when they are needed. The editor still fails, because its drag and drop library reads `window` at the top of its file.

The `lodash/isEqual` message has another reason, and 2.3.0 still has it. Node needs a file ending for that import, and bundlers do not. `require` does not need one either.

## The fix

**The viewer, 2.2.1 or newer:** a normal `import` at the top of the file is fine when a bundler builds your server code. Create the form inside `useEffect`, as in [The form shows twice in React](/issues/form-renders-twice-in-react). Effects do not run on the server.

**The editor, or an older viewer:** import form-js in the browser only. An effect is a safe place for the import too:

```jsx
// FormView.jsx
import { useEffect, useRef } from 'react';

export function FormView({ schema, data }) {
  const containerRef = useRef(null);

  useEffect(() => {
    let form;
    let active = true;

    import('@bpmn-io/form-js-viewer')
      .then(({ Form }) => {
        if (!active) return undefined;
        form = new Form({ container: containerRef.current });
        return form.importSchema(schema, data);
      })
      .catch(console.error);

    return () => {
      active = false;
      form?.destroy();
    };
  }, [schema, data]);

  return <div ref={containerRef} />;
}
```

In other frameworks, use the hook that runs only in the browser, such as `onMounted` in Vue. For the editor, import `FormEditor` from `@bpmn-io/form-js-editor` in the same way.

**For a script or a test in Node**, use `require`. With viewer 2.2.1 or newer that is enough for functions that need no form on a page, such as `getSchemaVariables`. To create a form, or to import an older viewer, create a DOM first:

```js
// node-form.mjs
import { createRequire } from 'node:module';
import { JSDOM } from 'jsdom';

const { window } = new JSDOM('');
globalThis.window = window;
for (const name of ['document', 'KeyboardEvent', 'HTMLElement', 'Element', 'Node']) {
  globalThis[name] = window[name];
}

const require = createRequire(import.meta.url);
const { Form } = require('@bpmn-io/form-js-viewer');
```

This is enough to import the viewer. For the editor, add `'Image'` to the list of names. In Vitest or Jest, use the `jsdom` environment instead.

## How to check

We bundled the component for Node with esbuild and rendered it with `renderToString`: no error, and an empty `<div>`, with the viewer and with the editor. With a normal `import` at the top of the file, the viewer also gave an empty `<div>`, and the editor failed with `window is not defined`. In Chrome the component showed one form in StrictMode. We used form-js 2.3.0, React 19 and Node 22. On 1.21.2 the normal `import` failed with `KeyboardEvent is not defined`. We also loaded 2.2.0 and 2.2.1 in Node to find the version of the change. We did not test inside Next.js itself.

## Asked in the community

- [Unable to import modules](https://github.com/bpmn-io/form-js/issues/805) (closed)
- [ESM and CommonJS compatibility](https://github.com/bpmn-io/form-js/issues/628) (closed)
- [Cannot use import statement outside a module](https://forum.bpmn.io/t/cant-import-bpmn-io-form-js/9827) (forum thread, state not checked)
