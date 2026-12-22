---
id: issue/form-renders-twice-in-react
title: "The form shows twice in React, or resets on every render"
kind: issue
status: verified-against-source
order: 34
area: Rendering
symptom: "In a React app the form or the editor appears two times in development, or its content disappears when the parent component renders."
seen: "2 forum threads about form-js and bpmn-js in React"
summary: "React StrictMode runs effects twice, so a form without cleanup shows twice. Create it in useEffect and call form.destroy() in the cleanup."
keywords: ["React", "useEffect", "StrictMode", "renders twice", "two forms", "duplicate form", "useRef", "destroy", "cleanup", "elements disappear", "integrate form editor", "Next.js"]
sources:
  - type: community
    ref: "Integrate the form editor in React with TypeScript (forum.bpmn.io)"
    url: "https://forum.bpmn.io/t/integrate-form-editor-in-react-js-typescript/10993"
    note: "unverified: read from a search excerpt only; a secondary source, no claim on this page rests on it"
  - type: community
    ref: "bpmn-js in a functional React component (forum.bpmn.io)"
    url: "https://forum.bpmn.io/t/bpmnjs-in-functional-react-component/8635"
    note: "unverified: read from a search excerpt only; a secondary source, no claim on this page rests on it"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L9851-L9866 (destroy)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L9868-L9902 (importSchema)"
related: [issue/keyboardevent-is-not-defined-ssr, issue/react-inside-preact, issue/typed-text-disappears, lesson/02-embed-a-form-import-data-submit]
---

# The form shows twice in React, or resets on every render

## What you see

- In development, two forms are on the page, one under the other. In production there is one.
- Fields you dragged into the editor disappear when something else in the app changes.

## Why it happens

- **Two forms.** In development, `<StrictMode>` runs every effect, then its cleanup, then the effect again. Without a cleanup, the first form stays in the container and the second one is added.
- **Reset.** The effect has no dependency list, or a dependency that is a new object on every render, such as `schema={{ ... }}` or `onSubmit={() => ...}`. The form is then created again each time.

## The fix

```jsx
// FormView.jsx
import { useEffect, useRef } from 'react';
import { Form } from '@bpmn-io/form-js-viewer';
import '@bpmn-io/form-js-viewer/dist/assets/form-js.css';

export function FormView({ schema, data, onSubmit }) {
  const containerRef = useRef(null);
  const onSubmitRef = useRef(onSubmit);

  useEffect(() => {
    onSubmitRef.current = onSubmit;
  });

  useEffect(() => {
    const form = new Form({ container: containerRef.current });
    form.on('submit', (event) => onSubmitRef.current?.(event));
    form.importSchema(schema, data).catch(console.error);
    return () => form.destroy();
  }, [schema, data]);

  return <div ref={containerRef} />;
}
```

- The ref for `onSubmit` lets the parent pass a new function on every render without a new form.
- Keep `schema` and `data` stable: define them outside the component, or use `useMemo` or `useState`.
- Do not copy the form data into React state and pass it back as `data`. That imports the form again after every change.

For the editor, use `FormEditor` in the same way and keep the instance in a ref, so that you can call `saveSchema()`.

## How to check

Wrap the component in `<StrictMode>` and count: `document.querySelectorAll('.fjs-container').length` must be 1. We got 2 without the cleanup and 1 with it, in Chrome with React 19 and form-js 2.3.0. We also typed a value and rendered the parent again: the value stayed. With a new `schema` object on every render, the typed value was gone. The editor in the same kind of component showed once and kept an added field.

Using React **inside** a field is another topic: see [React inside Preact](/issues/react-inside-preact).

## Asked in the community

- [Integrate the form editor in React with TypeScript](https://forum.bpmn.io/t/integrate-form-editor-in-react-js-typescript/10993) (forum thread, state not checked)
- [bpmn-js in a functional React component](https://forum.bpmn.io/t/bpmnjs-in-functional-react-component/8635) (forum thread, state not checked)
