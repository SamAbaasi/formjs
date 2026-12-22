---
id: issue/feel-dates-null-after-upgrade
title: "FEEL dates give null after an upgrade to form-js 2"
kind: issue
status: verified-against-source
order: 41
area: FEEL
symptom: "After an upgrade from form-js 1.x to 2.1 or newer, a rule with date() or a duration in minutes gives null: a field stays hidden, or a calculated value is empty. There is no error."
seen: "found while this site moved from form-js 1.21.2 to 2.3.0; the division is also reported as nikku/feelin#194"
summary: "form-js 2.1.0 moved to @bpmn-io/feelin 7. There, date() of a date-time string that ends in Z is null, and so is a duration divided by a duration. Write date(date and time(x)), and add up days, hours and minutes when the division gives null."
keywords: ["upgrade", "form-js 2", "2.1.0", "2.3.0", "feelin 7", "date()", "date and time", "duration", "minutes", "division", "null", "conditional.hide", "expression field", "is not a valid date"]
sources:
  - type: upstream
    ref: "form-js changelog, 2.1.0: update to @bpmn-io/feelin@7"
    url: "https://github.com/bpmn-io/form-js/blob/develop/packages/form-js/CHANGELOG.md"
  - type: upstream
    ref: "@bpmn-io/feelin changelog, 7.0.0: temporal handling moved from luxon to Temporal"
    url: "https://github.com/bpmn-io/feelin/blob/main/CHANGELOG.md"
  - type: community
    ref: "Duration division returns null for valid operands (nikku/feelin#194, open in December 2026)"
    url: "https://github.com/nikku/feelin/issues/194"
related: [reference/feel-traps, reference/feel-engine-and-fallbacks, reference/feel-examples, issue/floating-versions-no-lockfile, lesson/28-types-numbers-ids-null-dates, sample/incident-work-step]
---

# FEEL dates give null after an upgrade to form-js 2

## What you see

A form works with form-js 1.x. After the upgrade, a field stays hidden or a calculated field is empty. The console shows no error.

We ran the same form in Chrome on both versions, with `from` = `2026-01-01T08:00:00Z` and `to` = `2026-01-02T09:30:00Z`:

| Expression | form-js 1.21.2 | form-js 2.3.0 |
| --- | --- | --- |
| `floor((date and time(to) - date and time(from)) / duration("PT1M"))` | `1530` | `null` |
| `date(to) > date(from)` | `true` | `null` |
| `date(date and time(to)) > date(date and time(from))` | `true` | `true` |
| `date and time(to) > date and time(from)` | `true` | `true` |
| `(date and time(to) - date and time(from)) > duration("PT24H")` | `true` | `true` |

## Why it happens

form-js evaluates its own properties (`conditional.hide`, the `expression` field, `valuesExpression` and others) with `@bpmn-io/feelin`. Version 2.1.0 of form-js moved to `@bpmn-io/feelin` 7, which has a new date and time implementation:

- `date("2026-01-02T09:30:00Z")` is now `null`. The `Z` is the reason: without it, or with an offset such as `+01:00`, `date()` still returns the day. A date field with `timeSerializingFormat: "utc_normalized"` always writes the `Z`.
- A duration divided by a duration is `null`. FEEL allows this division, and it is reported as a bug.
- The parts of a duration are now right. One day, one hour and 30 minutes has `.days` 1, `.hours` 1 and `.minutes` 30. Before, all three were 0.

What `null` does depends on the property. **Hide if is the surprise:** a `null` result hides the field, on both versions, because form-js runs this rule as a unary test and `null` counts as a match. An `expression` field becomes empty.

## The fix

**Compare days:** convert the string first. This works on both versions.

```
=date(date and time(to)) > date(date and time(from))
```

**A duration in minutes:** use the division when it works, and the parts when it does not. This also works on both versions, and it stays right when the division is fixed.

```
={
  d: date and time(to) - date and time(from),
  m: if d / duration("PT1M") != null
     then floor(d / duration("PT1M"))
     else d.days * 1440 + d.hours * 60 + d.minutes
}.m
```

**Only a limit?** Do not divide. Compare the duration itself: `(date and time(to) - date and time(from)) > duration("PT24H")`.

## How to check

Before the upgrade, search your saved forms for `date(` and `/ duration(`. Then open the forms you found with real dates on the new version and compare the values.

## In this site

The sample form [Incident work step](/docs/sample/incident-work-step) had the division in an `expression` field, and its text "Outage so far" disappeared with 2.3.0. It now uses the formula above. The Form Logics rules of this site run on `feelin` 4.6.0, where the division still works. A unit test runs all truth tables on both engines and names the two cases that differ.
