---
id: issue/translate-form-js
title: "Translate \"Field is required.\" and other form-js texts"
kind: issue
status: verified-against-source
order: 31
area: Validation & data
symptom: "The labels are in your language, but messages like \"Field is required.\" and texts like \"Select\" stay English."
seen: "6 GitHub issues, 2021 to 2026"
summary: "From form-js 1.26.0 on, pass a translate module to change the English texts. Older versions have fixed texts: there, translate the messages by wrapping the validator."
keywords: ["translate", "i18n", "localization", "language", "Field is required.", "Field must be a valid email.", "Select", "validation message", "custom error message", "form-js-i18n"]
sources:
  - type: community
    ref: "Support i18n (bpmn-io/form-js#77, open)"
    url: "https://github.com/bpmn-io/form-js/issues/77"
  - type: community
    ref: "i18n for validation in the viewer (bpmn-io/form-js#443, open)"
    url: "https://github.com/bpmn-io/form-js/issues/443"
  - type: community
    ref: "Support an i18n feature (bpmn-io/form-js#1209, open)"
    url: "https://github.com/bpmn-io/form-js/issues/1209"
  - type: community
    ref: "How to translate form-js (bpmn-io/form-js#1169, closed)"
    url: "https://github.com/bpmn-io/form-js/issues/1169"
  - type: community
    ref: "Internationalization support (bpmn-io/form-js#1055, closed)"
    url: "https://github.com/bpmn-io/form-js/issues/1055"
  - type: community
    ref: "Three texts of the viewer are not translated (bpmn-io/form-js#1569, closed)"
    url: "https://github.com/bpmn-io/form-js/issues/1569"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L8674-L8765 (each message goes through translate; the English text is the key)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L4575 (SimpleSelect: translate('Select'))"
  - type: upstream
    ref: "bpmn-io/form-js CHANGELOG.md 1.26.0 (translations for viewer and editor) and 2.1.1 (missing labels)"
  - type: upstream
    ref: "@bpmn-io/form-js-i18n README at v2.3.0 (a translate module for additionalModules)"
related: [reference/validation, issue/custom-validation-errors-not-shown, lesson/50-the-merge-errors-pattern]
---

# Translate "Field is required." and other form-js texts

## What you see

You can write labels and descriptions in any language in the schema. But "Field is required.", "Field must be a valid email.", the "Select" placeholder and the texts of the editor stay English.

## Why it happens

form-js comes with English texts only. Since 1.26.0 the texts go through a `translate` service that you can replace, as in bpmn-js. Version 2.1.1 added some labels that were missing.

Until 1.25, the texts are fixed strings in the code. There is no `translate` service, so a `translate` module has no effect.

## The fix

**form-js 1.26.0 or newer:** pass a `translate` function. The key is the English text. A text that is not in your list stays English.

```js
const texts = {
  'Field is required.': 'Pflichtfeld.',
  'Field must have minimum value of {value}.': 'Mindestwert: {value}.'
};

function translate(template, replacements = {}) {
  return (texts[template] || template).replace(/{([^}]+)}/g, (_, key) => replacements[key] || '{' + key + '}');
}

const form = new Form({ container, additionalModules: [{ translate: ['value', translate] }] });
```

The same module works for the editor and for texts inside components, such as the "Select" placeholder. The package `@bpmn-io/form-js-i18n` has ready translations made by the community. Version 2.3.0 of it has English and Persian.

**Older versions:** wrap the validator and translate what it returns.

```js
// translate-errors.js
const texts = {
  'Field is required.': 'Pflichtfeld.',
  'Field must be a valid email.': 'Ungültige E-Mail.',
  'Field must have minimum value of {value}.': 'Mindestwert: {value}.',
  'Field must have maximum value of {value}.': 'Höchstwert: {value}.',
  'Field must have minimum length of {value}.': 'Mindestens {value} Zeichen.',
  'Field must have maximum length of {value}.': 'Höchstens {value} Zeichen.'
};

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const rules = Object.entries(texts).map(([from, to]) => ({
  pattern: new RegExp('^' + from.split('{value}').map(escape).join('(.+)') + '$'),
  to
}));

function translateMessage(message) {
  for (const { pattern, to } of rules) {
    const match = pattern.exec(message);
    if (match) return to.replace('{value}', match[1] ?? '');
  }
  return message;
}

class TranslateErrors {
  constructor(validator) {
    const original = validator.validateFieldInstance;
    validator.validateFieldInstance = function (...args) {
      return original.apply(this, args).map(translateMessage);
    };
  }
}
TranslateErrors.$inject = ['validator'];

export const TranslateErrorsModule = {
  __init__: ['translateErrors'],
  translateErrors: ['type', TranslateErrors]
};
```

```js
const form = new Form({ container, additionalModules: [TranslateErrorsModule] });
```

This translates validation messages only. Texts inside components, such as the "Select" placeholder, stay English before 1.26.0.

For one field with a `pattern` you need no code: `validate.patternErrorMessage` sets its message.

## How to check

Submit an empty required field. The translated text shows under the field and in `form.submit().errors`. We ran the `translate` module in Chrome with form-js 2.3.0, in the viewer and in the editor. We ran the wrapper with 1.21.2, and it also works with 2.3.0.

## In this site

Our own checks use the same place: see [The merge-errors pattern](/book/50-the-merge-errors-pattern).

## Asked in the community

- [Support i18n](https://github.com/bpmn-io/form-js/issues/77) (open)
- [i18n for validation in the viewer](https://github.com/bpmn-io/form-js/issues/443) (open)
- [Support an i18n feature](https://github.com/bpmn-io/form-js/issues/1209) (open)
- [How to translate form-js](https://github.com/bpmn-io/form-js/issues/1169) (closed)
- [Internationalization support](https://github.com/bpmn-io/form-js/issues/1055) (closed)
- [Three texts of the viewer are not translated](https://github.com/bpmn-io/form-js/issues/1569) (closed)
