---
id: lesson/69-api-autofill-from-host-hook-to-module
title: "API AutoFill: from host hook to module"
kind: lesson
status: verified-against-source
order: 69
part: 10
tracks: [data]
minutes: 14
summary: "The source filled fields from an API with a React hook in the host page: it diffed each changed event, matched filterBy as the string '=' + key, re-imported the whole form to show 'Loading...', and let the slower answer win. The same job fits in a didi service: watch the source value, clear, look up through an injected client, drop stale answers, cache the promise. The lab runs the Field Guide's record auto-fill, built that way."
keywords: [API AutoFill, autoFillLogic, useFormLogicEngine, host hook, React hook, module, didi service, filterBy, mapResult, endpoint, apiClient, cache, in-flight, stale response, race, loading, importSchema, clear first, record auto-fill, recordAutoFill, another_record, RecordHistory]
sources:
  - type: source
    ref: "src/formjs/logics/useFormLogicEngine.ts#L111-L233"
    note: "the host hook: snapshot diff, string match, clear, loading, parallel GET, map, write, allSettled"
  - type: source
    ref: "src/formjs/logics/useFormLogicEngine.ts#L141-L177"
    note: "filterBy === '=' + changedKey; matching fields are cleared, and cleared again twice before the requests"
  - type: source
    ref: "src/formjs/logics/useFormLogicEngine.ts#L68-L98"
    note: "loading: the description becomes 'Loading... …' and the whole form is re-imported"
  - type: source
    ref: "src/formjs/logics/useFormLogicEngine.ts#L180-L219"
    note: "one GET per field, the response mapped, no cache, no check that the source value is still the same"
  - type: source
    ref: "src/formjs/logics/useFormLogicEngine.ts#L22-L42"
    note: "the write: _getState, then _setState with the whole state"
  - type: source
    ref: "src/formjs/runtime/RecordAutoFillEvaluator.ts#L125-L128 (Field Guide)"
    note: "one promise per record id, kept in a cache"
  - type: source
    ref: "src/formjs/runtime/RecordAutoFillEvaluator.ts#L153-L170 (Field Guide)"
    note: "the watched key, run only when the reference changed, clear first"
  - type: source
    ref: "src/formjs/runtime/RecordAutoFillEvaluator.ts#L178-L204 (Field Guide)"
    note: "the lookup: drop the answer when the picker changed meanwhile; a busy flag and recordAutoFill.done instead of a re-import"
  - type: source
    ref: "src/formjs/runtime/recordHistory.ts#L94-L102 (Field Guide)"
    note: "the injected record service the module asks (async)"
  - type: source
    ref: "src/formjs/editor/entries.ts#L112-L118 (Field Guide)"
    note: "the panel offers the form's keys for the watched field, so no string has to match by hand"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L9606-L9620"
    note: "importSchema clears the form and resets errors and initialData"
  - type: decision
    ref: "Field Guide blueprint §10 (API AutoFill moves from a host hook into a DI module)"
  - type: sample
    ref: "src/samples/lessons/69-record-lookup.form.json (Field Guide lesson sample)"
related: [reference/autofill, reference/evaluator-record-autofill, article/20-async-autofill-caching, lesson/64-feeding-host-context-and-re-evaluating, lesson/68-the-full-architecture-map]
lab:
  type: studio
  sample: 69-record-lookup
  mode: extended
  select: previous_resolution
steps:
  - title: "Fill from a lookup"
    text: 'In the preview, type `REC-0999` in **Linked record**. The resolution of that record appears below. Each key you typed was a new reference; the answers for `R`, `RE`, … were dropped.'
    check: { kind: data, field: previous_resolution, equals: "Replaced the toner." }
  - title: "Clear first"
    text: 'Change the reference to `REC-0998`. The module clears the field first, then finds no such record and writes nothing.'
    check: { kind: data, field: previous_resolution, equals: null }
  - title: "The mapping is in the schema"
    text: '*Resolution of the linked record* is selected. In **Form Logics**, set **Field of that record** to `record_status`. No code changes: the module reads the schema.'
    check: { kind: schema, field: previous_resolution, path: recordAutoFill.fieldName, equals: record_status }
  - title: "Look it up again"
    text: 'Set **Linked record** back to `REC-0999`. The field now shows that record''s status: closed.'
    check: { kind: data, field: previous_resolution, equals: closed }
---

# API AutoFill: from host hook to module

"When the user picks a site, fill in its floor." The source built this as a React hook in the host page. It worked, but only in the pages that called the hook, and with a few races. This lesson reads the hook, then writes the same feature as a didi service that travels with the form.

## What you will do

- Fill a field from a lookup, change the source, and see it cleared.
- Change the mapping in the schema, not in code.
- Compare the host hook with the module, problem by problem.

## The host hook

Four places in the host call `useFormLogicEngine(form, schema)`: the form viewer component, the preview page, the start form and the task forms. On every `changed` it compares the data with its last snapshot and, for each changed key (`src/formjs/logics/useFormLogicEngine.ts#L111-L233`):

1. finds fields whose `autoFillLogic.filterBy` is exactly the string `'=' + key`, and clears them, three times in all (`#L141-L177`);
2. shows "Loading..." by editing the field's description and re-importing the whole form (`#L68-L98`);
3. waits 50 ms, sends one GET per field in parallel, maps the response with `mapResult`, and writes it with `_setState` (`#L180-L219`, `#L22-L42`).

| Problem | Why | Module fix |
|---|---|---|
| only in hosts that call the hook | it is React code in the page | a service in `additionalModules` runs wherever the form runs |
| `= site` or `site.id` never match | `filterBy` is compared as a string (`#L145`) | read the watched key once; let the panel pick it from the form's keys (`src/formjs/editor/entries.ts#L112-L118`) |
| errors vanish, Reset goes to the wrong data | a re-import resets `errors` and `initialData` (upstream `@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L9606-L9620`) | keep a busy flag and fire an event; never re-import to show a state |
| the slower answer wins | nothing checks the source value when the answer arrives | drop an answer whose source value has changed |
| the same request again and again | the hook keeps no cache | cache the promise, so a request in flight is shared |

## The same job as a module

```js
const allFields = (list = []) => list.flatMap((c) => [c, ...allFields(c.components)]);

export class ApiAutoFill {
  static $inject = ['eventBus', 'form', 'apiClient'];
  constructor(eventBus, form, apiClient) {
    Object.assign(this, { form, api: apiClient, seen: new Map(), cache: new Map() });
    eventBus.on('changed', 100, () => { this.run(); });
  }
  run() {
    const { schema, data } = this.form._getState();
    for (const field of allFields(schema?.components)) {
      const logic = field.apiAutoFill; // { source: 'site', endpoint: '/sites', param: 'id', mapResult: 'floor' }
      if (!logic || this.seen.get(field.key) === data[logic.source]) continue;
      const value = data[logic.source];
      this.seen.set(field.key, value);
      this.write(field.key, null);                       // clear first
      if (value) this.fill(field.key, logic, value);
    }
  }
  async fill(key, logic, value) {
    const request = `${logic.endpoint}?${logic.param}=${value}`;
    if (!this.cache.has(request)) this.cache.set(request, this.api.get(logic.endpoint, { [logic.param]: value }));
    try {
      const [first] = await this.cache.get(request);
      if (this.form._getState().data[logic.source] !== value) return; // stale: drop it
      this.write(key, first?.[logic.mapResult] ?? null);
    } catch { this.cache.delete(request); }                        // do not cache a failure
  }
  write(key, value) {
    const { data } = this.form._getState();
    if (data[key] !== value) this.form._setState({ data: { ...data, [key]: value } });
  }
}

export const ApiAutoFillModule = { __init__: ['apiAutoFill'], apiAutoFill: ['type', ApiAutoFill], apiClient: ['value', myApiClient] };
```

The host gives one thing: `apiClient`, a didi value with `get(endpoint, params)` that resolves to a list. Tests can pass a fake (lesson 67). The `seen` map is the guard: the module's own write fires `changed`, and the next run finds the source unchanged (lesson 45). The block body in the listener returns nothing, so it never stops the event (lesson 66).

This code was run in a jsdom test with a fake client: it fills, shares a cached request, and drops a slow, stale answer.

## What the lab runs

The Field Guide does not rebuild the API hook. It rebuilt the other auto-fill of the source, **record auto-fill**, in exactly this shape, and the lab runs it. The field holding the reference is the source; the record service is the injected client (`src/formjs/runtime/recordHistory.ts#L94-L102`). The evaluator runs only when the reference changed and clears first (`src/formjs/runtime/RecordAutoFillEvaluator.ts#L153-L170`), keeps one promise per record (`#L124-L127`), drops an answer when the reference has changed meanwhile, and reports with a busy flag and a `recordAutoFill.done` event (`#L172-L198`). It is part of the runtime, so the scheduler runs it with the other value writers (lesson 68).

## What to remember

- Logic that changes form values belongs in a module, not in the host page: it then runs in every host, the preview and the tests.
- Clear first, cache the promise, and drop an answer whose source value has changed.
- Never re-import the form to show a loading state; inject the API client as a service.

## Next

[70 · FEEL in forms vs JUEL in gateways](/book/70-feel-in-forms-vs-juel-in-gateways): the same condition, written for the form and for the process.
