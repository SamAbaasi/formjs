---
id: issue/react-inside-preact
title: "A React component inside a form-js renderer loses state or crashes"
kind: issue
status: verified-against-source
order: 11
area: Rendering
symptom: "Invalid hook call, or a React widget inside a field forgets its state and handlers on re-render, shows up in the wrong field, or logs errors when the field hides."
seen: "4 fix commits in one project, the same bridge copied into 6 renderers · 2 GitHub threads on the related build problem (duplicate Preact, React aliases); none on the island itself"
summary: "form-js renders fields with Preact; a React tree inside a field is a second renderer with its own lifecycle. Write renderers in Preact where you can; if a React widget is unavoidable, create its root once per mount, update it with root.render, keep callbacks in a ref and unmount it after Preact is done."
keywords: [React, Preact, React island, createRoot, root.render, unmount, "Invalid hook call", react-dom, preact/compat, alias, useLayoutEffect, container id, lost reference, stale callback, double mount, date picker, React 19]
sources:
  - type: community
    ref: "Do not alias the whole React app to Preact, says a contributor (bpmn-io/form-js#1104, 2024)"
    url: "https://github.com/bpmn-io/form-js/issues/1104"
  - type: community
    ref: "Custom components in a new React app (forum.bpmn.io, about 2024)"
    url: "https://forum.bpmn.io/t/cannot-use-custom-components-for-bpmn-io-form-js-cause-propertiespanel-undefined-error-in-new-react-app/11033"
    note: "unverified: read from a search excerpt only; secondary source, no claim on this page rests on it"
  - type: community
    ref: "The example's custom field in a Vite app: the duplicate-Preact crash; the reporter also has a React library to integrate (bpmn-io/form-js-examples#8, 2023, open)"
    url: "https://github.com/bpmn-io/form-js-examples/issues/8"
  - type: history
    ref: "Project history: 4 fix commits, 2025-10 to 2025-11"
    note: "container ids built from the field id collided when one field rendered twice; roots are now created once per mount with an instance id, updated with root.render, callbacks kept in refs, and unmounted after a short delay only if the container is gone; the bridge was copied into 6 renderers by 2026-01"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L5-L12 (form-js renders with preact, preact/hooks and preact/compat)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L2309-L2314 (onChange from the renderer: form-js adds field, indexes and fieldInstance itself)"
  - type: upstream
    ref: "react@19 and preact@10.29.8, run for this page in Chrome with form-js-viewer 2.3.0: a React function with useState rendered by Preact throws Invalid hook call; the island sketch below kept state, used the newest onChange and unmounted with no error"
  - type: source
    ref: "src/formjs/fields/core.ts#L1-L23 (renderers are Preact components, written with htm) (Field Guide)"
  - type: source
    ref: "src/formjs/fields/dropdown.ts#L13-L18 (one Preact control instead of five React islands) (Field Guide)"
related: [article/09-react-inside-preact, reference/components, issue/duplicate-preact-hooks-crash]
---

# A React component inside a form-js renderer loses state or crashes

## What you see

- Writing the renderer itself as a React component throws `Invalid hook call` at its first hook (reproduced here with React 19).
- An embedded React widget (a date picker, a rich select, a table) works once, then forgets its state or calls an old `onChange` after a re-render.
- The widget shows up inside another field, or twice, for example in the editor canvas and the preview.
- Hiding the field logs an error from the React root.

## Why it happens

form-js renders every field with Preact. Its own bundles import `preact`, `preact/hooks` and `preact/compat`. A React component is not a Preact component: React hooks need React's renderer, so a React function used as a renderer fails at its first hook.

The usual workaround is an island: the Preact renderer draws a `div`, and an effect mounts a React root into it. That root has its own lifecycle, and the two do not know each other:

- Preact may re-render the field many times. Calling `createRoot` again each time, or keeping roots in a map keyed by `field.id`, mixes up two mounts of the same field. In one production project, the editor canvas and the preview rendered the same field and collided in that map.
- Callbacks passed in the first render go stale, because the island never sees the new props.
- Preact removes the `div` on hide. An `unmount` that runs while Preact is removing the node raced with it in the same project.

Three commits on one day fixed lost references in four renderers, and the same bridge ended up copied into six renderers.

## The fix

First choice: write the renderer in Preact. If a React widget is unavoidable, keep one root per mount:

```js
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';
import { html } from './html';                               // htm bound to Preact's h

export function ReactIsland(props) {
  const host = useRef(null);
  const root = useRef(null);
  const latest = useRef(props);
  latest.current = props;                                  // callbacks never go stale

  useLayoutEffect(() => {
    root.current ??= createRoot(host.current);             // once per mount, not per field id
    root.current.render(createElement(MyWidget, {
      value: props.value,
      disabled: props.disabled || props.readonly,
      onChange: (value) => latest.current.onChange({ value })
    }));
  });

  useEffect(() => () => {
    const r = root.current;
    root.current = null;
    setTimeout(() => r?.unmount(), 0);                     // after Preact has removed the node
  }, []);

  return html`<div ref=${host} />`;
}
```

A contributor warned against aliasing the whole host app's `react` to `preact/compat` just to make custom fields work (form-js#1104). No maintainer has endorsed the island pattern in the threads read. The sketch above was run here in Chrome with React 19 and form-js 2.3.0: state survived re-renders, the newest `onChange` was called, and hide and show logged no error. Hide and show is a new mount: the value comes back from the form data, and state inside the widget starts again.

## How to check

Put two instances of the field on one form, type into one, hide and show it: each keeps its own value, and the console stays clean.

## In this site

Every Field Guide renderer is a Preact component written with `htm`. Dropdown+ replaced five React islands with one Preact control: [/components/dropdown](/components/dropdown).

## Asked in the community

- [Issue with Integrating Custom Component into FormEditor in a Vue.js + TS + Vite Environment](https://github.com/bpmn-io/form-js/issues/1104) (open)
- [Cannot use custom components for bpmn-io form-js cause propertiespanel undefined error in new react app](https://forum.bpmn.io/t/cannot-use-custom-components-for-bpmn-io-form-js-cause-propertiespanel-undefined-error-in-new-react-app/11033) (forum thread, state not checked)
- [can't reuse entryFields from @bpmn-io/properties-panel](https://github.com/bpmn-io/form-js-examples/issues/8) (open)
