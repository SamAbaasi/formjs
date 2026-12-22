---
id: issue/form-with-several-steps
title: "Split a long form into steps with Next and Back"
kind: issue
status: verified-against-source
order: 46
area: Rendering
symptom: "A form has too many fields for one page. form-js has no pages or wizard, and hiding the other steps with Hide if loses their values at submit."
seen: "1 GitHub issue, open since 2026"
summary: "form-js has no multi-page form yet. Make one group per step and show one group at a time with CSS. Do not use Hide if for this, because hidden fields are not submitted. A small helper gives you Next with validation, and Back."
keywords: ["multi-page", "multipage", "wizard", "steps", "stepper", "pages", "next", "back", "long form", "onboarding", "progress", "group", "tabs"]
sources:
  - type: community
    ref: "Support multi-page forms via a page container (bpmn-io/form-js#1551, open)"
    url: "https://github.com/bpmn-io/form-js/issues/1551"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L9978-L10013 (validate checks every field that is not hidden)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L10176-L10196 (submit data without the fields that Hide if hides)"
related: [issue/values-missing-at-submit, issue/first-error-out-of-view, issue/which-button-was-clicked, lesson/47-groups-dynamic-lists-and-scope]
---

# Split a long form into steps with Next and Back

## What you see

You want "Account", then "Company", then "Summary", with Next and Back. form-js draws all components on one page.

A first idea is a variable `step` and **Hide if** `=step != 1` on every field. It looks right, but the submit has only the values of the last step.

## Why it happens

form-js has no page component. It is a [feature request](https://github.com/bpmn-io/form-js/issues/1551), still open in December 2026.

Hide if is not made for this. A hidden field is not part of the form any more: it is not validated, and its value is not in the submit data. For steps you need the opposite: out of sight, but still in the form.

## The fix

Put the fields of each step into a **Group**. Then show one group at a time with CSS.

```js
// steps.js
/** Shows one group of the form at a time. The other groups stay in the form, so their values are submitted. */
export function createSteps(form, groupIds) {
  let current = 0;
  const rowOf = (id) => form._container.querySelector(`[id$="-${id}"]`)?.closest('.fjs-layout-row'); // none: hidden by its own rule
  const idsIn = (field) => [field.id, ...(field.components || []).flatMap(idsIn)];

  const draw = () => groupIds.forEach((id, i) => rowOf(id)?.toggleAttribute('data-step-off', i !== current));
  const go = (by) => {
    let i = current + by;
    while (groupIds[i] && !rowOf(groupIds[i])) i += by; // skip a step that "Hide if" has hidden
    if (groupIds[i]) current = i;
    draw();
    return current;
  };

  // form-js checks the whole form; keep only the errors of this step
  const errorsHere = () => {
    const mine = idsIn(form.get('formFieldRegistry').get(groupIds[current]));
    const errors = Object.fromEntries(Object.entries(form.validate()).filter(([id]) => mine.includes(id)));
    form._setState({ errors });
    return errors;
  };

  form.on('changed', () => requestAnimationFrame(draw)); // an answer can show or hide a step
  draw();
  return {
    next: () => (Object.keys(errorsHere()).length ? current : go(1)),
    back: () => go(-1)
  };
}
```

```css
[data-step-off] { display: none !important; }
```

Call it after `importSchema`, with the ids of the groups. The buttons are normal buttons of your page:

```js
await form.importSchema(schema, data);
const steps = createSteps(form, ['Group_account', 'Group_company', 'Group_summary']);

nextButton.addEventListener('click', () => steps.next());
backButton.addEventListener('click', () => steps.back());
```

- **Next** checks only the fields of the current step and stays there if one is wrong. Both functions return the number of the step, starting at 0, so you can draw "Step 2 of 3".
- **Skip a step:** put Hide if on the whole group, for example `=kind != "business"` on "Company". Next and Back then jump over it. Its fields are not submitted, and here that is what you want.
- Put the **Submit** button into the last group.
- Each group must have a row of its own. If something stands beside a group, it disappears with it.
- If the user can press Enter in an early step, the browser submits the form. Your `submit` listener gets `errors` with the ids of later steps. Do nothing in that case.

The helper reads `form._container` and calls `form._setState`. Neither is a public API, so check them after an upgrade.

## How to check

We ran this in Chrome with form-js 1.21.2 and 2.3.0, with three steps and Hide if on the second:

- Next with an empty required field stays on the step and shows one error.
- "Private" goes from step 1 to step 3, "Business" goes to step 2.
- Back shows the typed values again.
- The submit has the values of all three steps.

With Hide if instead of CSS, the submit had only the field of the step on the screen.

## Asked in the community

- [Support multi-page forms via a page container](https://github.com/bpmn-io/form-js/issues/1551) (open)
