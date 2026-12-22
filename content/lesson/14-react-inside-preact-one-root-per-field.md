---
id: lesson/14-react-inside-preact-one-root-per-field
title: "React inside Preact, one root per field"
kind: lesson
status: article-differs-source-wins
order: 14
part: 2
tracks: [component]
minutes: 11
summary: "Form.js renders fields with Preact, so a React component cannot be a renderer; it can live in an island: a Preact renderer draws a div and mounts a React root into it. The island must create its root once per mount from a ref, render on every Preact render, and unmount after Preact has removed the node. Test it with two instances, a hide and show, and the canvas and preview at once."
keywords: [React, Preact, React island, createRoot, root.render, unmount, setTimeout, useLayoutEffect, ref, container id, reactRoots, Map, instance id, stale callback, hide, show, editor canvas, preview, Invalid hook call, Date & time, Dropdown+]
sources:
  - type: article
    ref: "A9 React inside Preact"
    note: "source wins (blueprint §8): there is no generation counter; the older bridges defer unmount by 150 ms and unmount only if the container is still in the DOM; the newer select bridge keeps one root per instance from a ref and unmounts with setTimeout 0"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L5-L12"
    note: "form-js imports preact/jsx-runtime, preact/hooks, preact and preact/compat"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L2152-L2156"
    note: "a hidden field renders Hidden instead of its component, so the component unmounts"
  - type: source
    ref: "src/formjs/fieldTypes/DateTime/render/DateTimeFieldRenderer.js#L16-L23"
    note: "a module-level Map of roots and a page-wide instance counter"
  - type: source
    ref: "src/formjs/fieldTypes/DateTime/render/DateTimeFieldRenderer.js#L67-L84"
    note: "the container id from the field id and the instance id; onChange kept in a ref"
  - type: source
    ref: "src/formjs/fieldTypes/DateTime/render/DateTimeFieldRenderer.js#L87-L137"
    note: "the container found with document.getElementById; createRoot on first mount, root.render after"
  - type: source
    ref: "src/formjs/fieldTypes/DateTime/render/DateTimeFieldRenderer.js#L140-L174"
    note: "unmount after 150 ms, only if the container is still in the DOM; the map entry is deleted either way"
  - type: source
    ref: "src/formjs/fieldTypes/dropdown/render/DropdownFieldRenderer.js#L214-L243"
    note: "the same deferred, DOM-checked unmount in the dropdown bridge"
  - type: source
    ref: "src/formjs/fieldTypes/select/render/SelectFieldRenderer.js#L54-L89"
    note: "the newer bridge: createRoot from a ref once per mount, render in a layout effect on every render, unmount with setTimeout 0"
  - type: source
    ref: "src/formjs/fieldTypes/select/render/SelectFieldRenderer.js#L95-L124"
    note: "a hidden input with the field's dom id, for the label, the rules and error focus"
  - type: source
    ref: "src/formjs/fields/core.ts#L1-L23 (Field Guide)"
    note: "renderers are Preact components written with htm"
  - type: source
    ref: "src/formjs/fields/dropdown.ts#L13-L18 (Field Guide)"
    note: "one Preact control instead of five React islands"
  - type: source
    ref: "src/formjs/fields/datetime.ts#L1-L17 (Field Guide)"
    note: "Date & time: a Preact component around the browser's own date inputs"
  - type: history
    ref: "Project history: 4 fix commits, 2025-10 to 2025-11 (see issue/react-inside-preact)"
    note: "container ids built from the field id collided when the canvas and the preview drew one field; instance ids were added"
  - type: sample
    ref: "src/samples/lessons/14-two-date-fields.form.json (Field Guide lesson sample)"
related: [article/09-react-inside-preact, issue/react-inside-preact, issue/duplicate-preact-hooks-crash, reference/components, lesson/08-write-a-preact-renderer, lesson/13-replace-a-built-in-type-date-and-time]
lab:
  type: studio
  sample: 14-two-date-fields
  mode: extended
steps:
  - title: "Pick a visit day"
    text: 'In the preview, set *Visit day* to 2 April 2026.'
    check: { kind: data, field: visit_day, equals: "2026-04-02" }
  - title: "Pick a return day"
    text: 'Set *Return day* to 9 April 2026. Two instances of one component, each with its own value.'
    check: { kind: data, field: return_day, equals: "2026-04-09" }
  - title: "Hide the return day"
    text: 'Clear *Plan a return visit*. *Return day* has `conditional.hide`, so Preact removes its component. An island would have to unmount its React root now.'
    check: { kind: state, field: return_day, property: hidden, equals: true }
  - title: "Show it again"
    text: 'Tick *Plan a return visit* again. A new component is mounted. It shows 9 April because the value is in the form''s data, not in the component.'
    check: { kind: state, field: return_day, property: hidden, equals: false }
  - title: "Draw it twice"
    text: 'In the **Field** list, pick *Return day*, then click **Editor canvas**. The canvas draws the same field, with the same component and the same field id, while the preview keeps its own. Two mounts, one id: the case that broke the production bridges.'
    check: { kind: selected, field: return_day }
---

# React inside Preact, one root per field

Form.js renders every field with **Preact**. Sometimes a team already has a big React widget (a date picker, a searchable dropdown, a table) and wants it inside a form. A React component cannot be a Form.js renderer, but it can live in an **island**: a Preact renderer draws a `div`, and React renders into it. This lesson is about the three moments when an island breaks, and the bridge that survives them. It is optional.

## What you will do

- Use two instances of one field type.
- Hide a field and show it again.
- Draw one field twice, on the editor canvas and in the preview.

The lab's *Date & time* is a Preact component (`src/formjs/fields/datetime.ts#L1-L17`). In the production project it was a React island. The lab runs the three moments that broke those islands; a bridge you write must pass the same test with a clean console.

## Why React cannot be the renderer

Form.js imports `preact`, `preact/hooks` and `preact/compat` (upstream `@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L5-L12`), and it calls your renderer as a Preact component. React hooks need React's renderer: a React function component used as a renderer throws `Invalid hook call` at its first hook. See [the issue](/issues/react-inside-preact). The Field Guide writes every renderer in Preact with `htm` (`src/formjs/fields/core.ts#L1-L23`), and it replaced five React islands with one Preact control (`src/formjs/fields/dropdown.ts#L13-L18`). Try that first.

## The bridge that works

The production project's newest bridge, for the built-in select, follows three rules (`src/formjs/fieldTypes/select/render/SelectFieldRenderer.js#L54-L89`), shortened:

```js
import React from 'react';
import { createRoot } from 'react-dom/client';
import { useLayoutEffect, useRef } from 'preact/hooks';

function SelectField(props) {
  const host = useRef(null);
  const root = useRef(null);

  useLayoutEffect(() => {                  // 1. one root per mount, from a ref
    const r = createRoot(host.current);
    root.current = r;
    return () => {
      root.current = null;
      setTimeout(() => r.unmount(), 0);    // 3. after Preact is done with the node
    };
  }, []);

  useLayoutEffect(() => {                  // 2. every render: fresh props and callbacks
    root.current?.render(React.createElement(MyDropdown, {
      value: props.value,
      disabled: props.disabled,
      readOnly: props.readonly,
      onChangeValue: (value) => props.onChange({ value })
    }));
  });

  return html`<div ref=${host}></div>`;    // html: htm bound to Preact's h
}
```

1. **One root per mount.** The root belongs to this component instance and is found through its own ref. Nothing is looked up by id.
2. **Render on every Preact render.** The island gets the newest `value` and the newest `onChange` each time, so no callback goes stale.
3. **Unmount later, always.** The cleanup runs while Preact is still removing the node; React must not unmount in the middle of that. A zero timeout is enough.

The real file also keeps a hidden `<input>` with the field's DOM id, so the Form.js label, the rules and "go to the first error" still find the field (`#L95-L124`).

## The bridge that broke

The older date and dropdown bridges kept every root in one page-wide `Map` (`src/formjs/fieldTypes/DateTime/render/DateTimeFieldRenderer.js#L16-L23`). The key was a container id built from the field id, found again with `document.getElementById` (`#L67-L70`, `#L87-L137`). Each lab step hits one weakness:

- **Two mounts, one id.** The editor canvas and the preview draw the same field id at the same time. With a key built from the field id alone, the two collided. The project history records the fix: an instance counter was added to the key ([the issue](/issues/react-inside-preact)).
- **Hide.** A hidden field renders a placeholder instead of its component, so the component unmounts (upstream viewer `#L2152-L2156`). The old cleanup waits 150 ms and unmounts **only if the container is still in the DOM** (`#L140-L174`; the dropdown does the same, `src/formjs/fieldTypes/dropdown/render/DropdownFieldRenderer.js#L214-L243`). After a hide it is gone, so the root is dropped from the map but never unmounted, and the widget's own effects never clean up (derived from the code).
- **Two instances.** Every instance needs its own root and its own value. Keep the value in the form's data, as the lab does, never only inside the widget.

Article 9 describes a generation counter that guards the unmount. There is none in the source: only the 150 ms delay and the DOM check above.

## What to remember

- A Form.js renderer is a Preact component. React can only live inside it, in its own root.
- Create the root once per mount from a ref, render on every Preact render, unmount in a timeout.
- Test an island with two instances, a hide and show, and the canvas and preview at once.

## Next

[15 · The provider contract](/book/15-the-provider-contract): Part 3, the Properties Panel.
