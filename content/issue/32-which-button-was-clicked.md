---
id: issue/which-button-was-clicked
title: "Cancel, Save draft, Approve: find out which button was clicked"
kind: issue
status: verified-against-source
order: 32
area: Event bus
symptom: "A form has several buttons, but the submit event does not say which one was clicked, and the action can only be submit or reset."
seen: "4 GitHub issues and 1 forum thread, 2021 to 2026"
summary: "The form-js submit event has no button name. Read event.submitter from the browser event, or use signal buttons in form-js 2.3.0 and newer."
keywords: ["button", "cancel button", "save draft", "approve", "reject", "custom action", "submit event", "which button", "submitter", "signal", "call API on click", "action"]
sources:
  - type: community
    ref: "Submit which button was clicked (bpmn-io/form-js#223, closed: signal buttons are the feature)"
    url: "https://github.com/bpmn-io/form-js/issues/223"
  - type: community
    ref: "Support a close or cancel button (bpmn-io/form-js#201, open)"
    url: "https://github.com/bpmn-io/form-js/issues/201"
  - type: community
    ref: "Let a form throw custom events (bpmn-io/form-js#8, open)"
    url: "https://github.com/bpmn-io/form-js/issues/8"
  - type: community
    ref: "A button action that emits an event (bpmn-io/form-js#1552, closed)"
    url: "https://github.com/bpmn-io/form-js/issues/1552"
  - type: community
    ref: "Connect a form button to an API (forum.bpmn.io)"
    url: "https://forum.bpmn.io/t/form-button-to-some-api/10104"
    note: "unverified: read from a search excerpt only; a secondary source, no claim on this page rests on it"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L1729-L1765 (Button writes action into the HTML type attribute)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L9642-L9670 (submit returns data, errors and files)"
  - type: upstream
    ref: "bpmn-io/form-js CHANGELOG.md 2.3.0 (signal buttons) and packages/form-js-viewer/src/Form.js at v2.3.0 (_signal)"
related: [issue/listener-never-runs, issue/values-missing-at-submit, lesson/06-lifecycle-events]
---

# Cancel, Save draft, Approve: find out which button was clicked

## What you see

- The form has the buttons Approve and Reject. Both fire `submit` with the same data.
- You want a Cancel or Save draft button that does not validate the form. The editor offers only Submit and Reset.

## Why it happens

A button has no value. form-js writes its `action` into the `type` attribute of the HTML button and leaves the rest to the browser. The `submit` event has `data`, `errors` and `files`, but nothing about the button. The id of the button is not in the HTML either.

## The fix

**form-js 2.3.0 or newer** has signal buttons for this. A button with `action: 'signal'` and a signal name fires the form event `signal` with that name and the data. We ran this in Chrome with form-js 2.3.0:

```json
{ "type": "button", "label": "Reject", "action": "signal", "signal": { "name": "reject" } }
```

```js
form.on('signal', ({ name, data }) => {
  if (name === 'reject') reject(data);
});
```

A signal fires even when a required field is empty. Add `"validate": true` to the `signal` object, and it fires only when the form is valid. The `submit` event does not fire for these buttons.

**Older versions:** the browser's own submit event knows the button. Listen on the container in the capture phase, so that you hear it before form-js does. The button is found by its label, so every label must be different.

```js
// buttons.js
export function onButton(form, container, schema, handlers) {
  const find = (node, label) => {
    for (const c of node.components || []) {
      if (c.type === 'button' && c.label === label) return c;
      const inner = find(c, label);
      if (inner) return inner;
    }
    return null;
  };

  let clicked = null;
  container.addEventListener('submit', (event) => {
    clicked = find(schema, event.submitter?.textContent);
  }, true);

  form.on('submit', ({ data, errors }) => {
    const button = clicked;
    clicked = null;
    handlers.submit?.({ id: button?.id ?? null, data, errors });
  });

  // buttons with "action": "button" do not submit
  container.addEventListener('click', (event) => {
    const element = event.target.closest?.('.fjs-button');
    const button = element?.type === 'button' ? find(schema, element.textContent) : null;
    if (button) handlers.click?.({ id: button.id, data: form._getState().data });
  });
}
```

The buttons in the schema:

```json
[
  { "type": "button", "id": "approve", "label": "Approve", "action": "submit" },
  { "type": "button", "id": "reject", "label": "Reject", "action": "submit" },
  { "type": "button", "id": "cancel", "label": "Cancel", "action": "button" }
]
```

```js
onButton(form, container, schema, {
  submit({ id, data, errors }) {
    if (Object.keys(errors).length) return;
    if (id === 'reject') reject(data);
    else approve(data);
  },
  click({ id }) {
    if (id === 'cancel') closeDialog();
  }
});
```

- `"action": "button"` works because form-js copies the value into the `type` attribute. The editor does not offer it, so set it in the schema by hand.
- If the user presses Enter in a text field, the browser uses the **first** submit button. Put the safe one first.
- If your code calls `form.submit()`, the id is `null`.
- A label with a template, such as `{{name}}`, is not found this way.

## How to check

Click each button and log the id. We ran Reject, Approve, Cancel, Enter and `form.submit()` in Chrome with form-js 1.21.2.

## In this site

[Lifecycle events](/book/06-lifecycle-events) lists the events of a form and their data.

## Asked in the community

- [Submit which button was clicked](https://github.com/bpmn-io/form-js/issues/223) (closed: signal buttons are the feature for this)
- [Support a close or cancel button](https://github.com/bpmn-io/form-js/issues/201) (open)
- [Let a form throw custom events](https://github.com/bpmn-io/form-js/issues/8) (open)
- [A button action that emits an event](https://github.com/bpmn-io/form-js/issues/1552) (closed)
- [Connect a form button to an API](https://forum.bpmn.io/t/form-button-to-some-api/10104) (forum thread, state not checked)
