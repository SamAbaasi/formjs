---
id: issue/rtl-and-persian-calendar
title: "Right-to-left forms and a Persian (Jalali) calendar in form-js"
kind: issue
status: verified-against-source
order: 40
area: Rendering
symptom: "A form in Persian, Arabic or Hebrew is drawn from left to right, and the date field only has a Gregorian calendar."
seen: "5 GitHub issues, all open, last activity 2024 to 2026"
summary: "Put dir=\"rtl\" on the container and a form-js form turns right to left. For a Persian (Jalali) calendar, register your own field for the type datetime."
keywords: ["RTL", "right to left", "dir=\"rtl\"", "Persian", "Farsi", "Arabic", "Hebrew", "Jalali", "Shamsi", "Iranian calendar", "datetime", "date picker", "replace datepicker"]
sources:
  - type: community
    ref: "Set a form to read from right to left (bpmn-io/form-js#1205, open)"
    url: "https://github.com/bpmn-io/form-js/issues/1205"
  - type: community
    ref: "A direction property in the properties panel (bpmn-io/form-js#1185, open)"
    url: "https://github.com/bpmn-io/form-js/issues/1185"
  - type: community
    ref: "Jalali calendar for the date-time field (bpmn-io/form-js#1207, open)"
    url: "https://github.com/bpmn-io/form-js/issues/1207"
  - type: community
    ref: "Show an Iranian calendar in the date picker (bpmn-io/form-js#961, open)"
    url: "https://github.com/bpmn-io/form-js/issues/961"
  - type: community
    ref: "Use another calendar package (bpmn-io/form-js#968, open)"
    url: "https://github.com/bpmn-io/form-js/issues/968"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L6540-L6553 (FormFields.register replaces a type)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L1564-L1577 (the stored format of a date)"
related: [lesson/13-replace-a-built-in-type-date-and-time, article/17-replacing-datetime, issue/datetime-value-empty-or-shifted]
---

# Right-to-left forms and a Persian (Jalali) calendar in form-js

## What you see

- Labels, inputs and check boxes start at the left side, although the text is Persian or Arabic.
- The date field shows a Gregorian calendar, and there is no setting for another one.

## Why it happens

form-js 1.21.2 has no direction setting in the schema or the properties panel. But its layout mostly follows the direction of the page, so you can set it from outside.

The date field uses the library flatpickr with a Gregorian calendar. There is no option to pass another date picker. You can register your own component for the type `datetime`.

## The fix

**Direction:**

```html
<div id="form" dir="rtl" lang="fa"></div>
```

**Calendar:** the safe way is to keep the stored value as `YYYY-MM-DD` and change only what the user sees. This field shows the Persian date next to the browser's own date input:

```js
// persian-date.js
import { h } from 'preact';
import { Label, Errors } from '@bpmn-io/form-js-viewer';

const persian = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { dateStyle: 'long' });

function PersianDate({ field, value, errors = [], disabled, readonly, onChange, domId }) {
  return h('div', { class: 'fjs-form-field fjs-form-field-datetime' },
    h(Label, { htmlFor: domId, label: field.dateLabel, required: field.validate?.required }),
    h('input', {
      class: 'fjs-input',
      type: 'date',
      id: domId,
      value: value || '',
      disabled,
      readOnly: readonly,
      onInput: (event) => onChange({ value: event.target.value || null })
    }),
    h('output', { for: domId }, value ? persian.format(new Date(value + 'T00:00')) : ''),
    h(Errors, { id: domId + '-error-message', errors })
  );
}

PersianDate.config = {
  type: 'datetime',
  keyed: true,
  name: 'Date',
  group: 'basic-input',
  emptyValue: null,
  sanitizeValue: ({ value }) => (/^\d{4}-\d{2}-\d{2}$/.test(value || '') ? value : null),
  create: (options = {}) => ({ subtype: 'date', dateLabel: 'Date', ...options })
};

class PersianDateFields {
  constructor(formFields) {
    formFields.register('datetime', PersianDate);
  }
}
PersianDateFields.$inject = ['formFields'];

export const PersianDateModule = {
  __init__: ['persianDateFields'],
  persianDateFields: ['type', PersianDateFields]
};
```

```js
const form = new Form({ container, additionalModules: [PersianDateModule] });
```

To open a real Jalali calendar, replace the `input` with a picker of your choice and still pass `YYYY-MM-DD` to `onChange`. Then rules, validation and the server do not have to know about the calendar. This example handles dates only: a `datetime` field with a time would lose its value.

## How to check

With `2024-07-24` the field shows ۳ مرداد ۱۴۰۳. Change the date and submit: the data has the Gregorian `YYYY-MM-DD` value. We ran the field and a form with `dir="rtl"` in Chrome with form-js 1.21.2. Labels, inputs, the select arrow, check boxes and buttons all moved to the right place. We checked the viewer only, not the editor.

## In this site

[Replace a built-in type: date & time](/book/13-replace-a-built-in-type-date-and-time) puts a full date picker in place of the built-in one.

## Asked in the community

- [Set a form to read from right to left](https://github.com/bpmn-io/form-js/issues/1205) (open)
- [A direction property in the properties panel](https://github.com/bpmn-io/form-js/issues/1185) (open)
- [Jalali calendar for the date-time field](https://github.com/bpmn-io/form-js/issues/1207) (open)
- [Show an Iranian calendar in the date picker](https://github.com/bpmn-io/form-js/issues/961) (open)
- [Use another calendar package](https://github.com/bpmn-io/form-js/issues/968) (open)
