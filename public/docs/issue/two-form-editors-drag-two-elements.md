---
id: issue/two-form-editors-drag-two-elements
title: "Two form editors on one page: dragging shows two elements and throws"
kind: issue
status: verified-against-source
order: 37
area: Rendering
symptom: "With two FormEditor instances on a page, one drag shows two moving elements, and the drop throws Cannot read properties of undefined (reading 'components')."
seen: "1 GitHub issue, still open"
summary: "Every form editor reacts to a drag in any other editor on the page. Keep only the active one attached: call detach() on the rest, then attachTo()."
keywords: ["two editors", "multiple instances", "more than one FormEditor", "drag and drop", "dragging two elements", "Cannot read properties of undefined (reading 'components')", "detach", "attachTo", "tabs", "dragula", "draggle"]
sources:
  - type: community
    ref: "Drag and drop with more than one instance (bpmn-io/form-js#1317, open)"
    url: "https://github.com/bpmn-io/form-js/issues/1317"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@1.21.2 dist/index.es.js#L1968-L2100 (createDragulaInstance; isContainer at L1981 only looks at CSS classes)"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@1.21.2 dist/index.es.js#L2541-L2590 (detach destroys the drag instance, attach creates it again)"
related: [issue/floating-versions-no-lockfile, issue/palette-entry-problems]
---

# Two form editors on one page: dragging shows two elements and throws

## What you see

- You have two editors, for example in two tabs. You drag a field in one, and two copies follow the mouse.
- The field lands in the right place, but the console shows `Cannot read properties of undefined (reading 'components')`.

## Why it happens

Each editor starts its own drag and drop for the whole document. To decide if an element belongs to it, it looks only at CSS class names, and these are the same in every editor. So both editors react to one drag. The second editor then looks for the field in its own schema and does not find it. The check is still the same in form-js 2.3.0.

An editor that is only hidden with CSS also reacts.

## The fix

Keep one editor attached at a time. `detach()` stops its drag and drop and keeps the schema and the undo history:

```js
// active-editor.js
export function createSwitcher(editors) {
  // editors: { name: { editor, container } }
  return function show(name) {
    for (const [key, { editor }] of Object.entries(editors)) {
      if (key !== name) editor.detach();
    }
    editors[name].editor.attachTo(editors[name].container);
  };
}
```

```js
const show = createSwitcher({
  first: { editor: editorA, container: containerA },
  second: { editor: editorB, container: containerB }
});
show('first');
```

If both must be visible, keep one editor and show the other schema with the form viewer. The viewer has no drag and drop.

## How to check

Drag a field while the page has two editors, and count the moving copies: `document.querySelectorAll('.gu-mirror').length`. In Chrome with form-js-editor 1.21.2 we got 2 copies and the error with both attached, and 1 copy and no error with one detached. After switching, the second editor accepted a drop as normal.

## Asked in the community

- [Drag and drop with more than one instance](https://github.com/bpmn-io/form-js/issues/1317) (open)
