---
id: lesson/32-fx-toggle-static-or-expression
title: "The fx toggle: static or expression"
kind: lesson
status: article-differs-source-wins
order: 32
part: 5
tracks: [fx]
minutes: 10
summary: "One panel entry, two schema keys: a static switch (readonly: true) or a FEEL rule (readonlyExpression). The fx button moves the value between them; the Field Guide makes each move one undo step and stops leftover text from switching the property on."
keywords: [fx, toggle, FeelToggleSwitchEntry, feel optional, static, expression, readonly, readonlyExpression, disabledExpression, requiredExpression, persistentExpression, showLatestValueExpression, fxPatch, staticBoolean, editField, undo, Form Logics group]
sources:
  - type: article
    ref: "A7 Toggle-or-FEEL"
    note: "source wins (blueprint §8): five dual-path properties, not four; read-only has its own expression key; no createToggleOrFeelEntry factory; fx back to static turned leftover text into true; one switch was two edits"
  - type: source
    ref: "src/formjs/extention/DisabledEntry/DisabledEntry.js#L42-L73"
  - type: source
    ref: "src/formjs/extention/ReadonlyEntry/ReadonlyEntry.js#L46-L72"
  - type: source
    ref: "src/formjs/propertiesPanel.js#L2246-L2263"
    note: "the vendored FeelEntry: fx on sends '=' + value, fx off sends the text after '='"
  - type: source
    ref: "src/formjs/editor/fxProperties.ts#L35-L46 (Field Guide)"
    note: "the five fx properties and their two keys"
  - type: source
    ref: "src/formjs/editor/fxProperties.ts#L83-L119 (Field Guide)"
    note: "readFx, staticBoolean, staticPatch, fxPatch"
  - type: source
    ref: "src/formjs/editor/entries.ts#L55-L74 (Field Guide)"
    note: "FxEntry: one editField call with the whole patch"
  - type: source
    ref: "src/formjs/runtime/BooleanRuleEvaluator.ts#L81-L90 (Field Guide)"
    note: "at runtime the expression wins over the static flag"
  - type: upstream
    ref: "@bpmn-io/properties-panel@3.62.0 dist/index.esm.js#L3267-L3276"
    note: "handleFeelToggle in the package the Field Guide uses: same rule as the vendored copy"
  - type: sample
    ref: "sample/starter-service-request"
  - type: decision
    ref: "Field Guide blueprint §10 (fx switching: kept, two fixes)"
related: [article/07-toggle-or-feel, reference/fx-toggle-pattern, reference/schema-keys, reference/evaluator-readonly, sample/starter-service-request, lesson/30-what-formjs-does-natively-with-feel, lesson/33-required-static-to-fx]
lab:
  type: studio
  sample: starter-service-request
  mode: extended
  select: minutes_spent
steps:
  - title: "Find the Form Logics group"
    text: '*Minutes spent* is selected. Open **Form Logics**, the group right after **General**. It has no rule yet.'
  - title: "Switch Read only on"
    text: 'Turn on the **Read only** switch. This is the static form: one boolean key.'
    check: { kind: schema, field: minutes_spent, path: readonly, equals: true }
  - title: "Click fx"
    text: 'Click **fx** next to Read only. The switch becomes an expression box that holds `true`. The schema now has `readonlyExpression: "=true"`.'
    check: { kind: schema, field: minutes_spent, path: readonlyExpression, equals: "=true" }
  - title: "The static key is gone"
    text: 'Look at the schema again: `readonly` was removed in the same step. Only one of the two keys is set at a time.'
    check: { kind: schema, field: minutes_spent, path: readonly, absent: true }
  - title: "Write the rule"
    text: 'Replace `true` with `status = "closed"`.'
    check: { kind: schema, field: minutes_spent, path: readonlyExpression, equals: '=status = "closed"' }
  - title: "Watch it work"
    text: 'In the preview, set **Status** to Closed. *Minutes spent* becomes read-only, like the approver note.'
    check: { kind: state, field: minutes_spent, property: readonly, equals: true }
  - title: "Click fx again"
    text: 'Click **fx** once more to go back to the switch. The rule text is not `true` or `false`, so the switch comes back **off**, and both keys are gone.'
    check: { kind: schema, field: minutes_spent, path: readonlyExpression, absent: true }
---

# The fx toggle: static or expression

Some properties are a plain yes/no most of the time, but sometimes depend on other answers: "read-only when the request is closed". The **fx toggle** lets one panel entry hold either. This lesson shows what it writes into the schema.

## What you will do

- Switch Read only on, turn it into a FEEL rule, and go back.
- Watch which schema keys change at each click.

## Two keys, one entry

Each fx property stores its two forms under **two different keys** (`src/formjs/editor/fxProperties.ts#L35-L46`):

| Property | Static key | Expression key |
|---|---|---|
| Disabled | `disabled` | `disabledExpression` |
| Read only | `readonly` | `readonlyExpression` |
| Required | `validate.required` | `requiredExpression` |
| Persistent | `persistent` | `persistentExpression` |
| Show latest value | `showLatestValue` | `showLatestValueExpression` |

Article 7 lists four such properties and keeps read-only in one `readonly` path. The source has five, and read-only has its own `readonlyExpression` (`src/formjs/extention/ReadonlyEntry/ReadonlyEntry.js#L46-L72`). The article also shows a shared factory for these entries; in the source each entry is written by hand.

The entry is a `FeelToggleSwitchEntry` with `feel: 'optional'` (`src/formjs/editor/entries.ts#L55-L74`). Two small functions do the work:

- **getValue** shows the expression if there is one, otherwise the static boolean (`readFx`, `src/formjs/editor/fxProperties.ts#L83-L90`).
- **setValue** gets one value back. A string that starts with `=` goes to the expression key and switches the static key off. Anything else goes to the static key and removes the expression (`fxPatch`, `#L114-L119`).

## What the fx button sends

The panel's FEEL entry does not know about two keys. It only changes the value it holds (`src/formjs/propertiesPanel.js#L2252-L2263`; the same rule in `@bpmn-io/properties-panel@3.62.0 dist/index.esm.js#L3267-L3276`):

- **switch → fx**: it sends `"=" + value`. A switch that is on becomes the text `"=true"`.
- **fx → switch**: it sends the text after `=`.

So the schema goes through these states in the lab:

```json
{ "key": "minutes_spent", "readonly": true }
{ "key": "minutes_spent", "readonlyExpression": "=true" }
{ "key": "minutes_spent", "readonlyExpression": "=status = \"closed\"" }
{ "key": "minutes_spent" }
```

## Two fixes over the source

**1. One click, one undo step.** The source called `editField` twice per click: first the expression key, then the static key (`src/formjs/extention/DisabledEntry/DisabledEntry.js#L54-L73`). Each call is one command on the editor's undo stack, so one Undo left a half-switched field. The Field Guide builds one patch object with every changed key and passes it to **one** `editField` call (`src/formjs/editor/entries.ts#L67`).

**2. Going back does not switch the property on.** The source wrote `!!value` for the static key. Going back from fx sends the text after `=`, so `"=false"` became the string `"false"`, and `!!"false"` is `true`. A rule like `status = "closed"` also came back as **on**. The Field Guide keeps the meaning of a literal `true` or `false` and treats any other text as off (`staticBoolean`, `src/formjs/editor/fxProperties.ts#L93-L97`). It also removes a static key that is off, instead of writing `false` (`#L100-L107`), so the schema stays small.

## At runtime: the expression wins

Stock Form.js ignores the `…Expression` keys. In Extended mode each evaluator first looks for a non-empty expression and uses the static key only when there is none (`src/formjs/runtime/BooleanRuleEvaluator.ts#L81-L90`). The editor never writes both keys. A hand-written schema can have both; then the evaluator uses the rule. For Read only and Disabled, FieldLock also looks at the static key once more, which lesson 34 explains.

## What to remember

- An fx property is two schema keys: a static one and an `…Expression` one; the panel writes one and removes the other.
- fx on sends `"=" + value`, fx off sends the text after `=`; the entry's `setValue` decides which key that is.
- In the Field Guide one click is one undo step, and leftover rule text never turns a switch on.

## Next

[33 · Required: from static to fx](/book/33-required-static-to-fx): the same flow on the property that Form.js validates.
