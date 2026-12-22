---
id: lesson/56-cache-cancel-and-stale-responses
title: "Cache, cancel and stale responses"
kind: lesson
status: article-differs-source-wins
order: 56
part: 8
tracks: [data]
minutes: 12
summary: "Every field that asks a server has three timing problems: too many requests (debounce), the same request twice (cache the promise, not the value), and an old answer after a new question (keep only the latest, or cancel). Dropdown+ waits 220 ms after typing, drops any answer that is not the latest, and shows errors only for the latest request. Record AutoFill caches the lookup promise and checks the picker again before it writes. The source cancelled in its dropdowns, but its auto-fill cached values and dropped changes instead of answers."
keywords: [cache, cancel, stale response, race condition, debounce, latest request, AbortController, useLatestRequest, promise cache, in-flight request, duplicate requests, markStale, request log, Retry, Fail next request, delay, Dropdown+, Record AutoFill, lookup, picker changed while waiting, label cache, ids]
sources:
  - type: article
    ref: "A20 Async AutoFill With Caching"
    note: "source wins (blueprint §8): the cache holds resolved values, so concurrent lookups are not de-duplicated; there is no stale-answer guard"
  - type: source
    ref: "src/formjs/fields/dropdown.ts#L62-L91 (Field Guide)"
    note: "load: a request id per request, older answers dropped and marked stale; errors only for the latest; 220 ms debounce while searching"
  - type: source
    ref: "src/formjs/fields/dropdown.ts#L53-L55, #L116-L131 (Field Guide)"
    note: "a page-wide label cache per endpoint and id; unknown ids looked up once"
  - type: source
    ref: "src/formjs/fields/dropdown.ts#L175-L181 (Field Guide)"
    note: "a new parent value clears the child"
  - type: source
    ref: "src/formjs/fields/mockApi.ts#L52-L98 (Field Guide)"
    note: "delay, fail next, the log and markStale"
  - type: source
    ref: "src/pages/Components.tsx#L260-L299 (Field Guide)"
    note: "the Mock API tab: delay 0/350/1200/3000 ms, Fail next request, the log with stale answers"
  - type: source
    ref: "src/formjs/runtime/RecordAutoFillEvaluator.ts#L100, #L109, #L124-L127 (Field Guide)"
    note: "the lookup promise is cached per id, so two fields share one lookup; the cache is emptied when the record context changes"
  - type: source
    ref: "src/formjs/runtime/RecordAutoFillEvaluator.ts#L178-L184 (Field Guide)"
    note: "after the wait: the picker may have changed, so check before writing"
  - type: source
    ref: "src/formjs/components/FormApiSingleSelectDropdown/FormApiSingleSelectDropdown.tsx#L107-L113, #L203-L204"
    note: "the source dropdown cancels the request still running (AbortController) and ignores an aborted answer"
  - type: source
    ref: "src/formjs/components/FormApiSingleSelectDropdown/FormApiSingleSelectDropdown.tsx#L250-L252, #L304-L314"
    note: "a failure empties the list without a message; search waits 600 ms"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js#L14, #L512-L544"
    note: "the source auto-fill cache: a resolved value is stored after the request, so two dependents ask twice"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js#L42-L54, #L244-L249"
    note: "no answer guard; changes are skipped while a lookup runs and for 100 ms after"
  - type: sample
    ref: "src/samples/lessons/56-cache-cancel-stale.form.json (Field Guide lesson sample)"
related: [article/20-async-autofill-caching, reference/components, reference/autofill, issue/changed-setstate-loop, lesson/53-data-adapters-and-a-mock-api, lesson/55-record-autofill-watch-map-fill, lesson/69-api-autofill-from-host-hook-to-module]
lab:
  type: studio
  sample: 56-cache-cancel-stale
steps:
  - title: "A site and 480 assets"
    text: '*Asset* is searched and paged on the server and filtered by *Site*. Each open, search, scroll or new site is a request.'
  - title: "Pick a site"
    text: 'Pick **North-01 (main office)** in *Site*. *Asset* stops saying "Choose site first."'
    check: { kind: data, field: site, equals: "north-01" }
  - title: "Search, then pick"
    text: 'Open *Asset* and type `25`. One request goes out 220 ms after your last key, with the site as a filter. Pick **Laptop AS-0025**.'
    check: { kind: data, field: asset, equals: "AS-0025" }
  - title: "Change the site"
    text: 'Pick **North-02** in *Site*. The asset is cleared: it belonged to the old answer.'
    check: { kind: data, field: asset, equals: null }
  - title: "Pick from the new answer"
    text: 'Open *Asset* again. The list is asked for again, now with `site=north-02`. Pick **Printer AS-0026**.'
    check: { kind: data, field: asset, equals: "AS-0026" }
---

# Cache, cancel and stale responses

A field that asks a server is fast on a developer's machine and wrong on a slow network. Three things go wrong: it asks too often, it asks the same thing twice, and an old answer comes back after a new question. This lesson shows how the Field Guide handles each, and what the original project did.

## What you will do

- Search and pick in a list that is filtered by another field.
- Change the parent and see the child cleared and asked again.
- Learn which answer each field keeps, and where to watch the requests.

## Too many requests: debounce

Typing `Laptop` is six changes. Dropdown+ waits until you stop: a search request goes out 220 ms after the last key, and each new key cancels the waiting timer (`src/formjs/fields/dropdown.ts#L86-L91`). Opening the list without a search asks at once. The source waited 600 ms (`src/formjs/components/FormApiSingleSelectDropdown/FormApiSingleSelectDropdown.tsx#L304-L314`).

## An old answer after a new question: keep the latest

A debounce does not stop races. Type `Lap`, wait, type `top`: two requests are on their way, and on a real network the first may come back last. If it is shown, the list says "Lap" results under the word "Laptop".

Dropdown+ gives every request an id and remembers the latest (`dropdown.ts#L69-L84`):

```ts
const req = mockApi.query(endpoint, { search, page, size, filters });
latest.current = req.id;
req.done.then((res) => {
  if (latest.current !== req.id) { mockApi.markStale(req.id); return; }  // an older question
  setApi({ items: res.items, total: res.total, ... });
}, (err) => {
  if (latest.current !== req.id) return;                                 // an older failure
  setApi({ error: String(err.message) });
});
```

An old answer is dropped, and so is an old error: a failed old request must not hide a good new list. The same rule covers step 4. The new site changes the filters, so the next request is a new question. The old list and the chosen asset are thrown away (`#L175-L181`).

The source dropdown **cancels** instead: a new request aborts the one still running with an `AbortController`, and an aborted answer is ignored (`FormApiSingleSelectDropdown.tsx#L107-L113`, `#L203-L204`). Cancel saves the network; keep-the-latest works with any promise. Both protect the list. The source then hid failures: an error emptied the list without a message (`#L250-L252`). Dropdown+ shows the error and a **Retry** button.

To watch all of this, open the [Dropdown+ page](/components/dropdown) and its **Mock API** tab (`src/pages/Components.tsx#L260-L299`). Set the delay to 3000 ms, type `Lap`, wait a second, type `top`. The log shows two requests, and the first one turns **stale** when it arrives. Arm **Fail next request** and open a list to see the error and Retry.

## The same question twice: cache the promise

A cache that stores the **answer** only works once the answer is there. Two fields that need the same record at the same moment both miss it and both ask. Record AutoFill caches the **promise** of the lookup, so the second field waits for the first request (`src/formjs/runtime/RecordAutoFillEvaluator.ts#L100`, `#L124-L127`):

```ts
private lookup(id: string) {
  if (!this.cache.has(id)) this.cache.set(id, this.records.findRecord(id));
  return this.cache.get(id)!;
}
```

In lesson 55, *Resolution of that record* and *Status of that record* shared one lookup of `REC-0999`. The cache is emptied when the host sets a new record context (`#L109`), because the records may have changed.

A cache does not make an answer current. After the wait, the evaluator checks the picker again and writes nothing if it holds another id by now (`#L178-L184`). Dropdown+ labels use a page-wide cache by endpoint and id, so a stored id is looked up once (`dropdown.ts#L53-L55`, `#L116-L131`).

## The source auto-fill

The original record auto-fill stored the **resolved** value after each request (`src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js#L14`, `#L512-L544`), so dependents looked up at the same time sent the same request twice. Article 20 says its cache prevents duplicate requests; it does not. It had no check of the answer either. It used a guard on the evaluator: while a lookup ran, and for 100 ms after, every change was skipped (`#L42-L54`, `#L244-L249`). So it never wrote an old record, but a record picked in that window was never filled.

| Problem | Dropdown+ | Record AutoFill | Source dropdown | Source auto-fill |
|---|---|---|---|---|
| too many requests | 220 ms debounce | one lookup per new id | 600 ms debounce | every change |
| same question twice | label cache | promise cache | none | value cache (asks twice) |
| old answer | dropped by request id | id checked after the wait | request aborted | changes dropped |
| failure | error and Retry | nothing written | empty list | nothing written |

## What to remember

- Debounce what the user types; a debounce does not prevent races.
- Keep only the latest answer (or cancel the older request), and drop old errors too.
- Cache the promise, not the value, and check again after the wait that the answer still fits.

## Next

[57 · Files: from selection to upload](/book/57-files-from-selection-to-upload): data that is not JSON.
