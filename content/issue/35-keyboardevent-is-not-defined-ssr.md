---
id: issue/keyboardevent-is-not-defined-ssr
title: "\"KeyboardEvent is not defined\" or \"document is not defined\" with server rendering"
kind: issue
status: verified-against-source
order: 35
area: Build & packages
symptom: "ReferenceError: KeyboardEvent is not defined (or document is not defined) when form-js is imported in Next.js, another server-rendered app, or Node."
seen: "2 GitHub issues and 1 forum thread about importing form-js outside a bundler"
summary: "\"KeyboardEvent is not defined\" comes from importing form-js on a server. Import it inside useEffect, or use viewer 2.2.1, which imports without a DOM."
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
    ref: "bpmn-io/form-js CHANGELOG.md 2.2.1 (importing the viewer is free of DOM side effects)"
related: [issue/form-renders-twice-in-react, issue/duplicate-preact-hooks-crash, lesson/67-testing-extensions-with-vitest]
---

# "KeyboardEvent is not defined" or "document is not defined" with server rendering

## What you see

The build works, but the server fails with one of these:

- `ReferenceError: KeyboardEvent is not defined`
- `ReferenceError: document is not defined`
- In plain Node with `import`: `Cannot find module '.../lodash/isEqual'`

## Why it happens

form-js creates a `KeyboardEvent` and a `<form>` element at the top of its file. This code runs when the file is imported, before you create any form. A server has no DOM, so the import itself throws. Since 2.2.1 the viewer creates these objects only when they are needed.

The `lodash/isEqual` message has another reason. Node needs a file ending for that import, and bundlers do not.

## The fix

Import form-js in the browser only. Effects do not run on the server, so this is a safe place:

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

In other frameworks, use the hook that runs only in the browser, such as `onMounted` in Vue. Load the editor in the same way. The changelog of 2.2.1 names only the viewer.

**For a script or a test in Node**, create a DOM first and then use `require`:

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

This is enough to import form-js. In Vitest or Jest, use the `jsdom` environment instead.

## How to check

We bundled the component for Node with esbuild and rendered it with `renderToString`: no error, and an empty `<div>`. A normal `import` at the top of the file failed with `KeyboardEvent is not defined`. In Chrome the same component showed one form in StrictMode. We used form-js 1.21.2, React 19 and Node 22. We did not test inside Next.js itself.

## Asked in the community

- [Unable to import modules](https://github.com/bpmn-io/form-js/issues/805) (closed)
- [ESM and CommonJS compatibility](https://github.com/bpmn-io/form-js/issues/628) (closed)
- [Cannot use import statement outside a module](https://forum.bpmn.io/t/cant-import-bpmn-io-form-js/9827) (forum thread, state not checked)
