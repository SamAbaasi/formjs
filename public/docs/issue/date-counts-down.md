---
id: issue/date-counts-down
title: "A date field counts down by itself"
kind: issue
status: verified-against-source
order: 55
area: Validation & data
symptom: "The form opens with a date from the data. The date in the field goes back one day after the other, quickly and without an end. Colleagues in Europe do not see it."
seen: "2 GitHub issues, fixed in form-js 1.9.1"
summary: "Before form-js 1.9.1, a Date field read 2024-07-24 as midnight UTC. In America that is still the day before, so the field saved the day before, read it again, and so on. Update form-js. If you cannot, for example in Camunda 7, use the subtype Date & Time."
keywords: ["date counts down", "countdown", "descending date", "endless loop", "wrong day", "one day off", "day before", "US time zone", "Central Time", "America", "Camunda 7", "Tasklist", "7.21", "7.22", "7.23", "7.24"]
sources:
  - type: community
    ref: "Date only field endless countdown when form initialized with data (bpmn-io/form-js#1223, closed)"
    url: "https://github.com/bpmn-io/form-js/issues/1223"
  - type: community
    ref: "Date field rapidly descending value (bpmn-io/form-js#1331, closed)"
    url: "https://github.com/bpmn-io/form-js/issues/1331"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L3125-L3129 (a Date value is now read as a local day)"
  - type: upstream
    ref: "form-js changelog, 1.9.1 (ensure dates are parsed timezone agnostically)"
related: [issue/datetime-value-empty-or-shifted, issue/feel-dates-null-after-upgrade, issue/changed-setstate-loop]
---

# A date field counts down by itself

## What you see

A field of the type Date & Time with the subtype **Date** gets the value `2024-07-24` from the data. The field shows 23 July, then 22, then 21, and it does not stop. With a time zone in Europe, the same form works.

## Why it happens

Old versions read the value with `Date.parse("2024-07-24")`. JavaScript takes such a text as midnight in **UTC**. In Chicago it is then still the evening of 23 July.

The field wrote that local day back into the form. That was a new value, so it read it again, and lost another day. East of Greenwich the local day is the right one, so nothing changes there.

form-js 1.9.1 reads the text as a local day.

## The fix

Update to form-js 1.9.1 or newer.

**In Camunda 7** you cannot choose the version. The web apps bring their own form-js, and these versions have the mistake:

| Camunda 7 | form-js in its web apps | In America |
| --- | --- | --- |
| 7.21.0 | 1.7.0 | two days are lost, then it stops |
| 7.22.0, 7.23.0, 7.24.0 | 1.8.7 | it counts down without an end |

There, use the subtype **Date & Time** and pass the day with a time:

```json
{
  "type": "datetime",
  "key": "day",
  "subtype": "datetime",
  "dateLabel": "Day",
  "timeLabel": "Time",
  "timeSerializingFormat": "no_timezone"
}
```

```js
const value = `${day}T00:00`;        // "2024-07-24" -> "2024-07-24T00:00"
const dayAgain = value.slice(0, 10); // after the submit
```

The user sees a time next to the date, but the day stays right.

**Read only does not help enough.** The value stays, but the field shows the day before.

## How to check

You need a time zone in America. In Chrome, open DevTools, then **More tools → Sensors**, and choose San Francisco as the location. Then load the form with a date in its data.

We ran the releases in Chrome with the time zone America/Chicago and the value `2024-07-24`, and read the value four times in about a second:

| form-js | Values |
| --- | --- |
| 1.7.0 | 22 July, and it stays |
| 1.8.7, 1.8.8, 1.9.0 | a new date each time, between 6 and 8 days earlier than the last |
| 1.9.1, 1.10.0 | 24 July, and it stays |

In São Paulo, 1.9.0 counted down too. In London, Berlin and Auckland it did not. The way with Date & Time kept its value in 1.7.0 and 1.8.7. We tested form-js itself, not the Camunda Tasklist.

## Asked in the community

- [Date only field endless countdown when form initialized with data](https://github.com/bpmn-io/form-js/issues/1223) (closed)
- [Date field rapidly descending value](https://github.com/bpmn-io/form-js/issues/1331) (closed)
