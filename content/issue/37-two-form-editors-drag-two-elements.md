---
id: issue/two-form-editors-drag-two-elements
title: "Two form editors on one page: dragging shows two elements and throws"
kind: issue
status: verified-against-source
order: 37
area: Rendering
symptom: "With two FormEditor instances on a page, one drag shows two moving elements, and the drop throws Cannot read properties of undefined (reading 'components') or adds the field to both forms."
seen: "1 GitHub issue, still open"
summary: "Every form editor reacts to a drag in any other editor on the page. Keep only the active one attached: wait until the editors are rendered, call detach() on the rest, then attachTo()."
keywords: ["two editors", "multiple instances", "more than one FormEditor", "drag and drop", "dragging two elements", "Cannot read properties of undefined (reading 'components')", "detach", "attachTo", "tabs", "dragula", "draggle"]
sources:
  - type: community
    ref: "Drag and drop with more than one instance (bpmn-io/form-js#1317, open)"
    url: "https://github.com/bpmn-io/form-js/issues/1317"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L6667-L6812 (createDragulaInstance; isContainer at L6680-L6682 only looks at CSS classes)"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L7269-L7318 (the drag instance is created after the first render; detach destroys it, attach creates it again; the rendered event)"
related: [issue/floating-versions-no-lockfile, issue/palette-entry-problems]
---

# Two form editors on one page: dragging shows two elements and throws

## What you see

- You have two editors, for example in two tabs. You drag a field in one, and two copies follow the mouse.
- You drop a new field from the palette. It lands in the right place, but the console shows `Cannot read properties of undefined (reading 'components')`.
- If both forms have the same form `id`, for example because one is a copy, there is no error. The new field is then added to **both** forms.

## Why it happens

Each editor starts its own drag and drop for the whole document. To decide if an element belongs to it, it looks only at CSS class names, and these are the same in every editor. So both editors react to one drag. At the drop, the second editor looks in its own schema for the id of the place where you dropped, for example the id of the form. If it does not find the id, it throws. If its own form has the same id, it adds a field there too. This is the same in 1.21.2 and 2.3.0.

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
async function openEditor(container, schema) {
  const editor = new FormEditor({ container });
  const rendered = new Promise((resolve) => editor.on('rendered', () => resolve()));
  await editor.importSchema(schema);
  await rendered;
  return { editor, container };
}

const first = await openEditor(containerA, schemaA);
const second = await openEditor(containerB, schemaB);
const show = createSwitcher({ first, second });
show('first');
```

Do not leave out the wait for `rendered`. The editor starts its drag and drop a moment after `importSchema`. A `detach()` before that removes the editor from the page, but its drag and drop still starts, and you have the same problem again without a second copy to see. Listen for the event before you import: it fires only once.

If both must be visible, keep one editor and show the other schema with the form viewer. The viewer has no drag and drop.

## How to check

Drag a field while the page has two editors, and count the moving copies: `document.querySelectorAll('.gu-mirror').length`. Also compare the schemas of both editors after the drop: only one may change. In Chrome with form-js-editor 2.3.0 and 1.21.2 we got 2 copies and the error with both attached, or a field in both forms when the ids were the same. With the code above we got 1 copy, no error, and a field in one form only. After switching, the second editor accepted a drop as normal.

If you see two copies during a drag, press Escape before you let go. Since form-js 2.2.0 this cancels the drag in both editors.

## Asked in the community

- [Drag and drop with more than one instance](https://github.com/bpmn-io/form-js/issues/1317) (open)
