---
id: issue/datetime-value-empty-or-shifted
title: "A date field is empty, or the time moves by some hours"
kind: issue
status: verified-against-source
order: 28
area: Validation & data
symptom: "You import a date like 2024-07-24T10:00:00Z or 24.07.2024 and the field stays empty, or the submitted time has lost its time zone."
seen: "1 forum thread and 2 GitHub issues about dates, 2022 to 2024"
summary: "A date field takes only YYYY-MM-DD and a date-time field needs a T. Set timeSerializingFormat, or the submitted time loses its time zone."
keywords: ["datetime", "date", "time zone", "timezone", "UTC", "timeSerializingFormat", "utc_offset", "utc_normalized", "no_timezone", "YYYY-MM-DD", "ISO", "date field empty", "null", "hours off", "timestamp"]
sources:
  - type: community
    ref: "Format the time zone of a timestamp field on a form (forum.camunda.io)"
    url: "https://forum.camunda.io/t/help-formatting-timezone-for-a-timestamp-field-on-a-camunda-form/38363"
    note: "unverified: read from a search excerpt only; a secondary source, no claim on this page rests on it"
  - type: community
    ref: "Support other date formats (bpmn-io/form-js#733, closed)"
    url: "https://github.com/bpmn-io/form-js/issues/733"
  - type: community
    ref: "Date field counts down when the form has initial data (bpmn-io/form-js#1223, closed)"
    url: "https://github.com/bpmn-io/form-js/issues/1223"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L1656-L1669 (which strings count as a date or a date-time)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L1717-L1730 (sanitizeDateTimePickerValue returns null for the others)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L1591-L1653 (serializeTime and parseIsoTime)"
related: [issue/value-shape-mismatch, lesson/51-date-and-time-rules-in-feel, lesson/13-replace-a-built-in-type-date-and-time, issue/feel-context-types, issue/date-counts-down]
---

# A date field is empty, or the time moves by some hours

## What you see

- The database gives `2024-07-24T10:00:00Z` or `24.07.2024`, and the date field is empty.
- The user picks 10:00, the server saves 10:00 UTC, and other people see a different hour.

## Why it happens

A date-time component accepts one format for each `subtype`. Any other string becomes `null` at import, with no warning.

| subtype | Works | Becomes empty |
| --- | --- | --- |
| `date` | `2024-07-24` | `2024-07-24T10:00`, `24.07.2024`, a number |
| `datetime` | `2024-07-24T10:00`, `2024-07-24T10:00:00Z` | `2024-07-24`, `2024-07-24 10:00` |
| `time` | `10:30`, `10:30:00`, `08:30Z` | |

A time with a zone is shown in the browser's own zone, which is right. The problem is the way back. If the schema has no `timeSerializingFormat`, the value is written as local time without any zone. A server in another zone then reads the wrong moment.

## The fix

**Tell the field to write the zone:**

```json
{
  "type": "datetime",
  "subtype": "datetime",
  "key": "start",
  "dateLabel": "Date",
  "timeLabel": "Time",
  "timeSerializingFormat": "utc_normalized"
}
```

In a browser in Chicago in summer, 3:00 in the morning is submitted as:

| timeSerializingFormat | Submitted value |
| --- | --- |
| `utc_normalized` | `2024-07-24T08:00Z` |
| `utc_offset` | `2024-07-24T03:00-05:00` |
| `no_timezone`, or not set | `2024-07-24T03:00` |

**Change other formats before the import:**

```js
// dates.js
const pad = (n) => String(n).padStart(2, '0');

// any value that new Date() understands -> the value of a "date" field, in local time
export function toDateValue(input) {
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) return null;
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// 24.07.2024 -> 2024-07-24
export function fromDotted(input) {
  const match = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(input);
  return match ? `${match[3]}-${pad(match[2])}-${pad(match[1])}` : null;
}
```

Do not pass a plain `2024-07-24` through `toDateValue`. JavaScript reads it as midnight UTC, and west of London the local day is then 23 July. It is already in the right format.

## How to check

Import a value, submit without touching the field, and compare. We ran the tables above in Chrome with form-js 2.3.0 in the time zone America/Chicago, in winter and in summer time.

An older problem looks similar: [a date that counts down by itself](/issues/date-counts-down). form-js 1.9.1 fixed it.

## In this site

[Date & time rules in FEEL](/book/51-date-and-time-rules-in-feel) compares dates in rules, and [Replace a built-in type](/book/13-replace-a-built-in-type-date-and-time) puts another date picker in place of the built-in one.

## Asked in the community

- [Format the time zone of a timestamp field on a form](https://forum.camunda.io/t/help-formatting-timezone-for-a-timestamp-field-on-a-camunda-form/38363) (forum thread, state not checked)
- [Support other date formats](https://github.com/bpmn-io/form-js/issues/733) (closed)
- [Date field counts down when the form has initial data](https://github.com/bpmn-io/form-js/issues/1223) (closed)
