---
id: reference/feel-traps
title: "FEEL traps found in real forms"
kind: reference
group: "FEEL"
group_order: 3
status: verified-against-source
summary: "The FEEL mistakes found in production forms, each with the broken and the fixed expression and a truth table: not in parsing, list equality, contains on lists, date() dropping the time, option-value case, JavaScript-only duration bindings, digit-first keys, a double =, an in that swallows the and after it, and a Hide rule on an empty field."
keywords: ["FEEL", "traps", "not in", "list equality", "list contains", "contains", "date()", "date and time", "case-sensitive", "option value", "duration", "JavaScript binding", "IIFE", "digit key", "unary test"]
sources:
  - type: review
    ref: "Forms review: traps found in 2,908 expressions, with truth tables (Field Guide working notes)"
  - type: decision
    ref: "Field Guide blueprint §10 (traps) and §11 (problems found in the real data)"
  - type: upstream
    ref: "feelin 4.6.0 and @bpmn-io/feelin 6.1.1 (field-guide/node_modules): every case below run when this doc was generated"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/BindingEvaluator.js#L556-L630"
  - type: source
    ref: "src/formjs/extention/BindingEvaluator.date.test.ts#L1-L146"
  - type: source
    ref: "src/formjs/extention/FeelContextProvider.js#L56-L61"
  - type: sample
    ref: "sample/field-visit-accept"
  - type: sample
    ref: "sample/incident-work-step"
related: [reference/feel-examples, reference/feel-context, reference/feel-engine-and-fallbacks, reference/evaluator-binding, reference/validation, sample/field-visit-accept, sample/incident-work-step]
---

# FEEL traps found in real forms

Every expression in the production forms was parsed and run with the real FEEL engine. These are the mistakes people really made. Each trap shows the expression as written, why it fails, and the fix, with truth tables run on feelin 4.6.0 (and checked on @bpmn-io/feelin 6.1.1, the engine inside form-js-viewer 1.21.2; a unit test runs them on 7.3.0, the engine inside 2.3.0). Counts ("seen in 5 rules") come from the forms review.

Two traps come from the source, not from the forms:
- The source's context turns every number-like string into a number, so `"007"` becomes `7` and `code = "007"` compares a number with a string, which FEEL answers with `null` (`src/formjs/extention/FeelContextProvider.js#L56-L61`; see `reference/feel-context`).
- A boolean evaluator that gets `null` re-runs the text as JavaScript, where FEEL `=` is an assignment. See `reference/feel-engine-and-fallbacks`.

## 1 · `x not in (...)` is always false

Seen in 5 rules of one live form: `=request_type not in ("Modify Access", "New Account")` as a hide rule (example E19).

FEEL names may contain spaces, so `request_type not` is read as one unknown name. The rule never compares anything and is always false, so the field is never hidden. Write `not(x in (...))` instead.

As written in the forms:

| Case | Input | Expected | feelin 4.6.0 |
|---|---|---|---|
| `E19-original` | `{"request_type":"Revoke All Access"}` | `false` | `false` |
| `E19-original` | `{"request_type":"Modify Access"}` | `false` | `false` |

Fixed:

| Case | Input | Expected | feelin 4.6.0 |
|---|---|---|---|
| `E19` | `{"request_type":"Revoke All Access"}` | `true` | `true` |
| `E19` | `{"request_type":"Modify Access"}` | `false` | `false` |


## 2 · List equality on a multi-select

Seen as `=decline_reasons = ["other"]` (example E09): "require a comment when Other is chosen".

A checklist or tag list value is a list. `=` compares the whole list, so the rule is true only when "Other" is the **only** choice; with two choices feelin returns `null`. Test membership with `list contains(list, item)`, and guard `null` first.

As written in the forms:

| Case | Input | Expected | feelin 4.6.0 |
|---|---|---|---|
| `E09-original` | `{"decline_reasons":["Other"]}` | `true` | `true` |
| `E09-original` | `{"decline_reasons":["Busy","Other"]}` | `null` | `null` |
| `E09-original` | `{"decline_reasons":null}` | `false` | `false` |

Fixed:

| Case | Input | Expected | feelin 4.6.0 |
|---|---|---|---|
| `E09` | `{"decline_reasons":["Other"]}` | `true` | `true` |
| `E09` | `{"decline_reasons":["Busy","Other"]}` | `true` | `true` |
| `E09` | `{"decline_reasons":["Busy"]}` | `false` | `false` |
| `E09` | `{"decline_reasons":null}` | `false` | `false` |


## 3 · `contains()` on a list, and `not contains`

Seen as `=contains(current_processors, "VENDOR_")` and `=not contains(...)` on a host list (example E10; public name `assigned_groups`).

`contains()` is a string function. On a one-element list it happens to work; on a longer list it returns `null`. `not contains` is parsed as a function name that does not exist. Use a quantifier: `some g in assigned_groups satisfies starts with(g, "VENDOR_")`.

As written in the forms:

| Case | Input | Expected | feelin 4.6.0 |
|---|---|---|---|
| `E10-original` | `{"assigned_groups":["VENDOR_A"]}` | `true` | `true` |
| `E10-original` | `{"assigned_groups":["SERVICE_DESK","VENDOR_A"]}` | `null` | `null` |
| `E10-not-contains` | `{"assigned_groups":["SERVICE_DESK"]}` | `null` | `null` |

Fixed:

| Case | Input | Expected | feelin 4.6.0 |
|---|---|---|---|
| `E10` | `{"assigned_groups":["SERVICE_DESK","VENDOR_A"]}` | `true` | `true` |
| `E10` | `{"assigned_groups":["SERVICE_DESK"]}` | `false` | `false` |
| `E10` | `{"assigned_groups":[]}` | `false` | `false` |
| `E10` | `{"assigned_groups":null}` | `false` | `false` |


## 4 · `date()` drops the time

Seen 7 times, e.g. `=date(resolved_at) > date(incident_started_at)` as a date rule (example E15).

`date()` keeps only the calendar day. A record resolved later on the same day fails the rule. Compare `date and time(...)` values. If the host already turns date-time fields into FEEL temporals (the source's context provider does), you can also compare the fields directly.

Careful outside the Field Guide: in plain FEEL, `date and time(x)` returns `null` when `x` is already a date-time, so with the source's context provider `date and time(resolved_at)` is `null`. The Field Guide accepts both forms (see `reference/feel-context`, "In the Field Guide rebuild").

In Form.js' own properties since 2.1.0, `date()` of a date-time string that ends in `Z` is `null`, not the day (`issue/feel-dates-null-after-upgrade`).

As written in the forms:

| Case | Input | Expected | feelin 4.6.0 |
|---|---|---|---|
| `E15-original` | `{"resolved_at":"2026-01-01T18:00:00Z","incident_started_at":"2026-01-01T08:00:00Z"}` | `false` | `false` |

Fixed:

| Case | Input | Expected | feelin 4.6.0 |
|---|---|---|---|
| `E15` | `{"resolved_at":"2026-01-01T18:00:00Z","incident_started_at":"2026-01-01T08:00:00Z"}` | `true` | `true` |
| `E15` | `{"resolved_at":"2026-01-01T07:00:00Z","incident_started_at":"2026-01-01T08:00:00Z"}` | `false` | `false` |
| `E15-not-future` | `{"incident_started_at":"2026-01-01T08:00:00Z"}` | `true` | `true` |
| `E15-not-future` | `{"incident_started_at":"2099-01-01T08:00:00Z"}` | `false` | `false` |


## 5 · The values of options: case and drift

Seen in 13 conditions, e.g. `=needs_monitoring_check != "yes"` while the option's value is `"Yes"` (example E20; also `"other"` vs `"Other"` in E09).

String comparison is case-sensitive, and conditions are not updated when an option's value changes. A rule that compares against a value no option has is constant: some fields end up always hidden. Compare against the exact `value` of the option, not its label.

As written in the forms:

| Case | Input | Expected | feelin 4.6.0 |
|---|---|---|---|
| `E20-original` | `{"needs_monitoring_check":"Yes"}` | `true` | `true` |

Fixed:

| Case | Input | Expected | feelin 4.6.0 |
|---|---|---|---|
| `E20` | `{"needs_monitoring_check":"Yes"}` | `false` | `false` |
| `E20` | `{"needs_monitoring_check":"No"}` | `true` | `true` |


## 6 · Duration bindings written in JavaScript

Seen 86 times: an fx binding written as a JavaScript function (an IIFE) that subtracts two dates.

This is not FEEL. In the source it works only because Binding sends text that looks like JavaScript straight to `new Function` (`src/formjs/extention/FeelRuntimeEvaluator/BindingEvaluator.js#L556-L630`; tested in `src/formjs/extention/BindingEvaluator.date.test.ts#L1-L146`). The Field Guide runs FEEL only, so such bindings stop working. FEEL has durations: subtract two `date and time` values, and divide by `duration("PT1M")` for minutes (example E14).

Fixed:

| Case | Input | Expected | feelin 4.6.0 |
|---|---|---|---|
| `E14-string` | `{"incident_started_at":"2026-01-01T08:00:00Z","last_restored_at":"2026-01-02T09:30:00Z"}` | `"P1DT1H30M"` | `"P1DT1H30M"` |
| `E14-string` | `{"incident_started_at":null,"last_restored_at":"2026-01-02T09:30:00Z"}` | `""` | `""` |
| `E14-minutes` | `{"incident_started_at":"2026-01-01T08:00:00Z","last_restored_at":"2026-01-02T09:30:00Z"}` | `1530` | `1530` |


## 7 · Keys that start with a digit

Seen on 24 keys, e.g. a key like `2g_site_count`.

A FEEL name cannot start with a digit, so `2g_site_count > 0` is a syntax error or `null`. Rename the key (e.g. `site_count_2g`) before using it in an expression.

Fixed:

| Case | Input | Expected | feelin 4.6.0 |
|---|---|---|---|
| `KEYNAME-digit` | `{"2g_site_count":5}` | `error or null` | `error: Unrecognized token in <Comparison>` |


## 8 · A double `=`

Seen as `==if resolved_at != null then resolved_at else restored_at` in a schema.

The schema's first `=` marks FEEL; the second one stays in the text. feelin then reads it as a unary test and returns a function, not a value. Keep exactly one leading `=`.

Fixed:

| Case | Input | Expected | feelin 4.6.0 |
|---|---|---|---|
| `DOUBLE-EQ` | `{"resolved_at":"x","restored_at":"y"}` | `error or null` | `a function (parsed as a unary test, not a value)` |


## 9 · `in` swallows the `and` after it

`change_type in ["Upgrade", "Relocation"] and minutes > 5` looks right and is never true. After `in`, FEEL reads one test, and that test is everything up to the end: `["Upgrade", "Relocation"] and minutes > 5`. The result is `null` or `false`. The same happens with one value in round brackets: `change_type in ("Upgrade") or minutes > 5`.

Put brackets around the `in` part, or put it last:

| Expression | Input | Result |
|---|---|---|
| `change_type in ["Upgrade", "Relocation"] and minutes > 5` | `{"change_type":"Upgrade","minutes":9}` | `null` |
| `change_type in ("Upgrade") or minutes > 5` | `{"change_type":"Upgrade","minutes":9}` | `false` |
| `(change_type in ["Upgrade", "Relocation"]) and minutes > 5` | `{"change_type":"Upgrade","minutes":9}` | `true` |
| `change_type in ("Upgrade", "Relocation") and minutes > 5` | `{"change_type":"Upgrade","minutes":9}` | `true` |
| `minutes > 5 and change_type in ["Upgrade", "Relocation"]` | `{"change_type":"Upgrade","minutes":9}` | `true` |

Run on feelin 4.6.0 and @bpmn-io/feelin 7.3.0. Two or more values in round brackets are safe, because FEEL reads them as a list of tests.


## 10 · Hide a field while another one is empty

`=minutes > 5` in Hide if should hide the field from 6 minutes on. It also hides it while `minutes` is empty. A comparison with an empty field is `null`, and Form.js runs Hide if as a unary test, where `null` counts as a match.

| Hide if | `minutes` empty | `minutes` 1 | `minutes` 9 |
|---|---|---|---|
| `=minutes > 5` | **hidden** | shown | hidden |
| `=minutes != null and minutes > 5` | shown | shown | hidden |

Run in Chrome on Form.js 1.21.2 and 2.3.0. A rule that reads a field that does not exist (`=missing > 5`) hides for the same reason. `=` and `in` are safe, because they give `false` for an empty field.


## In the Field Guide rebuild

Decisions, not source facts (blueprint §10–§11):
- The FEEL playground and the rule builder flag these patterns before a rule is saved (a trap linter).
- Expressions run through feelin only. Traps 6 and 8 become visible errors instead of silently running as JavaScript.
- Each trap becomes a "fix it" exercise in lesson 29 ("Real conditions from real forms").
