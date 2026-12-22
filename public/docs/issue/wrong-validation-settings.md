---
id: issue/wrong-validation-settings
title: "A wrong validation setting shows up only when a user fills in the form"
kind: issue
status: verified-against-source
order: 52
area: Validation & data
symptom: "Submit does nothing, a user reads \"Min validation value is not a valid number.\", or the form stays empty. The mistake is in the schema, but importSchema gave no warning."
seen: "1 GitHub issue, 2026"
summary: "form-js does not check min, max, pattern or increment when it imports a form. A broken pattern stops the submit without a message, and a wrong increment leaves the whole form empty. A function of 25 lines finds these mistakes before the import."
keywords: ["invalid pattern", "Invalid regular expression", "Min validation value is not a valid number", "Max validation value is not a valid number", "Invalid number", "check schema", "lint form", "increment", "decimalDigits", "regex", "wrong limit"]
sources:
  - type: community
    ref: "Surface invalid validation configuration errors at import time rather than at runtime (bpmn-io/form-js#1493, open)"
    url: "https://github.com/bpmn-io/form-js/issues/1493"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L8710-L8745 (runPresetValidation: new RegExp and Big run at validation time)"
related: [issue/number-limits-saved-as-text, issue/required-only-sometimes, lesson/41-required-at-runtime-and-validation]
---

# A wrong validation setting shows up only when a user fills in the form

## What you see

A pattern has no closing bracket, and the editor accepts it. Or somebody writes the JSON by hand, and a limit says `1O`, with the letter O, instead of `10`. `importSchema` gives no warning. The mistake reaches the person who fills in the form.

## Why it happens

form-js reads these settings at the moment it needs them. What happens then depends on the setting:

| In the schema | What the user gets |
| --- | --- |
| `"min": "1O"` or `"min": ""` | the error `Min validation value is not a valid number.` next to the field, for every value |
| `"minLength": "x"` or `"maxLength": "x"` | nothing, the limit is not used |
| `"max": "=limit"`, and `limit` is unknown | nothing, the limit is not used |
| `"pattern": "[A-Z"` | as soon as the field has a text, Submit does nothing. The console shows `Invalid regular expression` |
| `"pattern": "/^[a-z]+$/"` | an error for every text, because the slashes count as part of the pattern |
| `"increment": "abc"` or `"decimalDigits": "two"` | an empty page: no field of the form is drawn. The console shows `[big.js] Invalid number` |

## The fix

Check the schema yourself, before the import:

```js
// check-validation.js
const isRule = (value) => typeof value === 'string' && value.trim().startsWith('=');

/** The limits in a schema that form-js cannot use, one line for each. */
export function checkValidation(field, problems = []) {
  const { pattern, min, max, minLength, maxLength } = field.validate ?? {};
  const { increment, decimalDigits, components = [] } = field;
  const say = (text) => problems.push(`${field.key ?? field.id}: ${text}`);

  const numbers = { min, max, minLength, maxLength, increment, decimalDigits };
  for (const [name, value] of Object.entries(numbers)) {
    if (value === undefined || isRule(value)) continue;
    if (value === '' || Number.isNaN(Number(value))) say(`${name} is "${value}", not a number`);
  }
  if (Number(min) > Number(max)) say(`min ${min} is higher than max ${max}`);
  if (Number(minLength) > Number(maxLength)) say(`minLength ${minLength} is higher than maxLength ${maxLength}`);
  if (/^\/.*\/[gimsuy]*$/.test(pattern)) say('pattern has slashes around it, remove them');
  try {
    new RegExp(pattern);
  } catch (error) {
    say(error.message);
  }
  for (const child of components) checkValidation(child, problems);
  return problems;
}
```

```js
const problems = checkValidation(schema);
if (problems.length) throw new Error(problems.join('\n'));
await form.importSchema(schema, data);
```

It also looks into groups and dynamic lists. The best place for it is where the form is saved, or a test that reads all your form files. Then the author of the form sees the message, not the user.

It does not calculate FEEL rules. A limit such as `=limit` is fine for the check, so make sure that `limit` is in the data.

## How to check

We opened a form for every row of the table in Chrome, with form-js 1.21.2 and 2.3.0. Both versions behaved the same. For a schema with six mistakes, three of them inside a group, the function returned this:

```text
age: min is "1O", not a number
code: Invalid regular expression: /[A-Z/: Unterminated character class
pc: pattern has slashes around it, remove them
len: minLength 9 is higher than maxLength 3
amount: decimalDigits is "two", not a number
rate: min 10 is higher than max 5
```

## Asked in the community

- [Surface invalid validation configuration errors at import time rather than at runtime](https://github.com/bpmn-io/form-js/issues/1493) (open)
