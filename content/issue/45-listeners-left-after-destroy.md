---
id: issue/listeners-left-after-destroy
title: "Clicks in the rest of the page stop working after a form was destroyed"
kind: issue
status: verified-against-source
order: 45
area: Event bus
symptom: "After form.destroy(), mousedown and focus listeners stay on the document. Other parts of the page, such as a table that listens for row clicks, behave strangely."
seen: "1 GitHub issue, 2025"
summary: "Before form-js 1.20.0, a form with a date field left two listeners of the date picker on the document after destroy(). Upgrade to 1.20.0 or newer, or destroy the date pickers yourself first."
keywords: ["destroy", "detach", "memory leak", "event listener", "mousedown", "focus", "document", "flatpickr", "date picker", "Angular", "PrimeNG", "onRowSelect", "ngOnDestroy", "cleanup"]
sources:
  - type: community
    ref: "Event listeners are not cleaned up after destroying the form viewer (bpmn-io/form-js#1403, closed)"
    url: "https://github.com/bpmn-io/form-js/issues/1403"
  - type: upstream
    ref: "form-js changelog, 1.20.0: ensure datepicker event listeners are cleaned up on datetime formField unmount"
    url: "https://github.com/bpmn-io/form-js/blob/develop/packages/form-js/CHANGELOG.md"
related: [issue/form-renders-twice-in-react, issue/listener-never-runs, lesson/06-lifecycle-events]
---

# Clicks in the rest of the page stop working after a form was destroyed

## What you see

Your page opens a form and removes it later with `form.destroy()`. After that, another component on the same page misses events. In the report, a table in an Angular app no longer fired its row selection.

The developer tools show listeners for `mousedown` and `focus` on the document, although no form is left.

## Why it happens

The date picker of form-js is flatpickr. It listens on the whole document, because a click outside must close the calendar. Before form-js 1.20.0, nobody told flatpickr to stop when the form went away. Every opened form with a date field left two more listeners.

A form without a date field does not have this problem.

## The fix

**Upgrade to form-js 1.20.0 or newer.** Then `form.destroy()` is enough.

**On an older version,** stop the date pickers first:

```js
// close-form.js
export function closeForm(form, container) {
  container.querySelectorAll('.flatpickr-input').forEach((input) => input._flatpickr?.destroy());
  form.destroy();
}
```

Call it where your framework removes the component: `ngOnDestroy` in Angular, the cleanup function of `useEffect` in React, `onUnmounted` in Vue.

## How to check

We counted the listeners on `document` in Chrome, before and after `form.destroy()`:

| Form | 1.19.0 | 1.19.0 with the code above | 1.21.2 and 2.3.0 |
| --- | --- | --- | --- |
| without a date field | none | none | none |
| with a date field | `mousedown` and `focus` stay | none | none |

In your own page, run `getEventListeners(document)` in the console of Chrome before you open the form and after you close it. The two lists must be the same.

## Asked in the community

- [Event listeners are not cleaned up after destroying the form viewer](https://github.com/bpmn-io/form-js/issues/1403) (closed)
