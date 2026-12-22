---
id: issue/typed-text-disappears
title: "Typed text disappears, or validation comes late"
kind: issue
status: verified-against-source
order: 27
area: Validation & data
symptom: "Characters vanish from a text field while typing, or the error message and the changed event come about 300 ms late."
seen: "3 GitHub issues, 2023 to 2024"
summary: "Text, textarea and number fields wait 300 ms before saving input. A re-render in that time deletes it: pass debounce: false to the form to stop this."
keywords: ["debounce", "300 ms", "validation delay", "typed text lost", "cannot type", "input resets", "changed event late", "textfield", "setProperty", "_setState", "form options"]
sources:
  - type: community
    ref: "Remove the validation delay (bpmn-io/form-js#1127, closed)"
    url: "https://github.com/bpmn-io/form-js/issues/1127"
  - type: community
    ref: "Document the form options, such as debouncing (bpmn-io/form-js#1130, open)"
    url: "https://github.com/bpmn-io/form-js/issues/1130"
  - type: community
    ref: "Debounce the input fields of the viewer (bpmn-io/form-js#958, closed)"
    url: "https://github.com/bpmn-io/form-js/issues/958"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L1315-L1350 (useFlushDebounce: 300 ms by default, config.debounce)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L5168-L5215 (Textfield reads target.value when the timer ends; blur and Enter flush)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L9838-L9844 (_setState)"
related: [issue/changed-setstate-loop, issue/select-options-from-api, lesson/45-scheduling-guards-and-loops, issue/read-only-form-still-changes]
---

# Typed text disappears, or validation comes late

## What you see

- The user types, and the text jumps back to the old value.
- The message "Field is required." or your `changed` listener comes a moment after the last key.
- A test types into a field, submits at once, and the value is missing.

## Why it happens

Text, textarea and number fields do not save every key. They wait until the user has stopped for 300 ms. Leaving the field or pressing Enter saves at once. Checkboxes and selects do not wait.

During the wait, the new text exists only in the DOM input. If your code changes the form in that time, the form renders again and puts the old value back into the input. When the timer ends, it reads the input and finds the old value. The typed text is gone. These calls all cause it:

- `form.setProperty(...)`
- `form.submit()` or `form.validate()` from your own code or a keyboard shortcut
- `form._setState(...)`
- a timer or a socket message that calls any of them

## The fix

Turn the wait off when your code writes to the form:

```js
const form = new Form({ container, debounce: false });
```

`debounce` also takes a number of milliseconds, for example `debounce: 50`. A smaller number makes the problem less likely but does not remove it.

Without the wait, `changed` fires on every key. If your listener is slow, wait inside the listener instead:

```js
let timer;
form.on('changed', ({ data }) => {
  clearTimeout(timer);
  timer = setTimeout(() => saveDraft(data), 300);
});
```

To keep the wait and still submit from code, leave the field first. That saves the text:

```js
document.activeElement?.blur();
form.submit();
```

## How to check

Add `setInterval(() => form.setProperty('tick', Date.now()), 200)` and type a word. In Chrome with form-js 1.21.2, the word disappears with the default setting and stays with `debounce: false`. The file with the wait is the same in 2.3.0.

If text disappears and none of your code writes to the form, this is a different problem. Check for [two copies of Preact](/issues/duplicate-preact-hooks-crash) and for a React component that creates the form again on [every render](/issues/form-renders-twice-in-react).

## In this site

[Scheduling, guards and loops](/book/45-scheduling-guards-and-loops) shows how the rules on this site avoid writing while nothing has changed.

## Asked in the community

- [Remove the validation delay](https://github.com/bpmn-io/form-js/issues/1127) (closed)
- [Document the form options, such as debouncing](https://github.com/bpmn-io/form-js/issues/1130) (open)
- [Debounce the input fields of the viewer](https://github.com/bpmn-io/form-js/issues/958) (closed)
