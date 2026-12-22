---
id: issue/first-error-out-of-view
title: "Submit does nothing visible: the first error is out of view"
kind: issue
status: verified-against-source
order: 47
area: Validation & data
symptom: "In a long form you click Submit and nothing seems to happen. The errors are there, but above the part of the page you see."
seen: "1 GitHub issue, 2026"
summary: "form-js shows errors next to the fields and does not scroll or move the focus. A module of about 15 lines listens to submit, scrolls to the first field with an error and puts the focus into it."
keywords: ["validation error", "scroll to error", "first error", "focus", "submit does nothing", "long form", "accessibility", "keyboard", "scrollIntoView", "fjs-has-errors"]
sources:
  - type: community
    ref: "Bring the first validation error into view on submit (bpmn-io/form-js#1597, open)"
    url: "https://github.com/bpmn-io/form-js/issues/1597"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L9904-L9922 (submit validates and fires the event; it does not move the focus)"
related: [issue/custom-validation-errors-not-shown, issue/form-with-several-steps, issue/select-and-screen-readers]
---

# Submit does nothing visible: the first error is out of view

## What you see

The Submit button is at the end of a long form. A required field near the top is empty. You click Submit, and the page stays as it is. Only when you scroll up do you find the red text.

With the keyboard it is worse: the focus stays on the button.

## Why it happens

`form.submit()` validates, marks the fields and fires `submit` with the errors. It leaves the scrolling and the focus to you. The request to build this into form-js is open.

## The fix

```js
// first-error.js
class FirstErrorFocus {
  constructor(eventBus, form) {
    eventBus.on('submit', ({ errors }) => {
      if (!Object.keys(errors).length) return;
      setTimeout(() => { // the error texts are drawn after this event
        const field = form._container.querySelector('.fjs-form-field.fjs-has-errors');
        field?.scrollIntoView({ block: 'center' });
        field?.querySelector('input, textarea, button')?.focus({ preventScroll: true });
      });
    });
  }
}
FirstErrorFocus.$inject = ['eventBus', 'form'];

export const firstErrorFocusModule = {
  __init__: ['firstErrorFocus'],
  firstErrorFocus: ['type', FirstErrorFocus]
};
```

```js
const form = new Form({ container, additionalModules: [firstErrorFocusModule] });
```

"First" means first on the page, so it is also right for fields side by side, in groups and in dynamic lists. A field that Hide if hides has no error and is never the target. If the form is valid, the focus does not move.

If the field is a Select, the focus opens its list. That is how form-js handles focus on a Select.

## How to check

We used a form with 14 fields between the errors and the button, in Chrome with form-js 1.21.2 and 2.3.0. Without the module, the first error was outside the window after Submit, and the focus was on the button.

With the module, we corrected one field after the other. Each Submit went to the next error: a text field, a select, a checklist, a date, and a field inside a group. In a second form it went to the second row of a dynamic list.

## Asked in the community

- [Bring the first validation error into view on submit](https://github.com/bpmn-io/form-js/issues/1597) (open)
