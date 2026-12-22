---
id: lesson/22-cascading-config-with-async-data
title: "Cascading config with async data"
kind: lesson
status: verified-against-source
order: 22
part: 3
tracks: []
minutes: 12
summary: "When a setting's choices come from a server, the entry needs its own state: fetch in an effect, show loading, and let the parent's value decide what to fetch. A change of the parent must clear what depends on it, in the same editField call. The source's record auto-fill chain does this, but has no guard against a late answer and fetches again on every mount; the Field Guide keeps the panel list local and puts the async cascade, with a stale-answer guard, in the running Dropdown+."
keywords: [cascading, dependent select, async options, fetch, useEffect, loading, stale response, race, latest request, AbortController, cancelled flag, cache, reset dependents, one editField call, parent filter, filter_options, mock API, endpoint, region, site]
sources:
  - type: article
    ref: "A12 Cascading configuration UI"
    note: "the article matches the source; this lesson adds the stale-answer and refetch problems the source has"
  - type: source
    ref: "src/formjs/fieldTypes/common/propertiesPanel/[record auto-fill provider].js#L416-L470"
    note: "onChange: a new behaviour, type or phase clears what depends on it, then one editField call"
  - type: source
    ref: "src/formjs/fieldTypes/common/propertiesPanel/[record auto-fill provider].js#L788-L830"
    note: "the type list: own state, fetched once on mount"
  - type: source
    ref: "src/formjs/fieldTypes/common/propertiesPanel/[record auto-fill provider].js#L893-L948"
    note: "the phase list: fetched again when the type changes, no guard against a late answer"
  - type: source
    ref: "src/formjs/fieldTypes/common/propertiesPanel/AutoFillPropertiesProvider.js#L424-L506"
    note: "the API auto-fill entry: fetches the API list on mount and clears the mapping when the API changes"
  - type: source
    ref: "src/formjs/fields/panel.ts#L182-L227 (Field Guide)"
    note: "the Dropdown+ panel: Endpoint from a local list, Parent filters for an endpoint with filters"
  - type: source
    ref: "src/formjs/fields/panel.ts#L277-L307 (Field Guide)"
    note: "Parent filters: a list of { fieldKey, filterKey }; a new one starts with the endpoint's first filter"
  - type: source
    ref: "src/formjs/fields/mockApi.ts#L43-L49 (Field Guide)"
    note: "the mock API's endpoints and their filters"
  - type: source
    ref: "src/formjs/fields/dropdown.ts#L61-L91 (Field Guide)"
    note: "useOptions: the latest-request guard drops a late answer; no request while a parent is empty"
  - type: source
    ref: "src/formjs/fields/dropdown.ts#L175-L181 (Field Guide)"
    note: "when a parent value changes, the chosen child value is cleared"
  - type: sample
    ref: "src/samples/lessons/22-cascading-sites.form.json (Field Guide lesson sample)"
related: [article/12-cascading-configuration-ui, reference/autofill, reference/components, lesson/19-show-entries-conditionally-3-patterns, lesson/23-a-searchable-select-in-the-panel, lesson/56-cache-cancel-and-stale-responses, lesson/58-dropdown-five-data-sources]
lab:
  type: studio
  sample: 22-cascading-sites
  mode: extended
  select: site
steps:
  - title: "Two fields, one static"
    text: '*Site* is selected. It has a static list with one option. *Region* already loads its four regions from the lab''s mock API.'
  - title: "Point Site at the API"
    text: 'In **Options**, set **Options come from** to **The mock API**. An **Endpoint** entry appears.'
    check: { kind: schema, field: site, path: dropdown_config.data_source, equals: "api" }
  - title: "Pick an endpoint with a filter"
    text: 'Set **Endpoint** to **/sites**. A **Parent filters** group appears, because this endpoint can filter by region.'
    check: { kind: schema, field: site, path: dropdown_config.api_endpoint, equals: "/sites" }
  - title: "Make it depend on Region"
    text: 'In **Parent filters**, click **+** (Create new list item) and set **Parent field** to **Region (region)**. The preview now says *Choose region first.*'
    check: { kind: schema, field: site, path: dropdown_config.filter_options.0.fieldKey, equals: "region" }
  - title: "Use the cascade"
    text: 'In the preview, choose **North** in *Region*, then **North-02** in *Site*. Only the six northern sites are offered.'
    check: { kind: data, field: site, equals: "north-02" }
  - title: "Change the parent"
    text: 'Choose **South** in *Region*. *Site* is cleared: North-02 is not a southern site.'
    check: { kind: data, field: site, equals: null }
---

# Cascading config with async data

A `SelectEntry` gets its options from `getOptions(element)`, a plain function that returns a list. That is fine for a fixed set of choices. Some settings need choices from a server, and each one depends on the one before: a record type, then its phases, then the fields of a phase. This lesson shows what such a chain needs, and where to put it.

## What you will do

- Turn a static Dropdown+ into one that depends on another field.
- Watch the running form fetch, filter and clear.

## An entry with its own state

An async entry is a component with state: a list, a loading flag, an error. It fetches in an effect, and the parent setting is in the effect's dependencies. The source's record auto-fill chain has three levels built like this (`src/formjs/fieldTypes/common/propertiesPanel/[record auto-fill provider].js#L893-L948`, shortened, names made neutral):

```js
const [phases, setPhases] = useState([]);
const [loading, setLoading] = useState(false);
useEffect(() => {
  if (!recordType) { setPhases([]); return; }
  setLoading(true);
  api.get(`/types/${encodeURIComponent(recordType)}/phases`)
    .then((res) => setPhases(res.data.phases.map(toOption)))
    .finally(() => setLoading(false));
}, [recordType]);
```

## Clear what depends on the parent

When the record type changes, the old phase and field no longer mean anything. The source clears them in the same change, so there is one `editField` call and one undo step (`#L456-L468`, shortened):

```js
const next = { ...config, [key]: value };
if (key === 'recordType') { next.recordPhase = ''; next.fieldName = ''; }
if (key === 'recordPhase') { next.fieldName = ''; }
editField(field, 'autoFill', next);
```

A second `editField` for the reset would need two Undos, and the first would leave a phase of the wrong type. The API auto-fill entry does the same: a new API clears the old mapping (`src/formjs/fieldTypes/common/propertiesPanel/AutoFillPropertiesProvider.js#L462-L477`).

## Two things the source misses

**A late answer wins.** Pick type A, then quickly type B. Both requests run. If A's answer arrives last, the effect sets A's phases under type B. Guard every async effect:

```js
useEffect(() => {
  let current = true;
  api.get(url(recordType)).then((res) => { if (current) setPhases(res.data.phases.map(toOption)); });
  return () => { current = false; };   // a newer type, or the entry went away
}, [recordType]);
```

An `AbortController` does the same and also stops the request.

**Every mount fetches again.** An entry's id contains the field id, so selecting another field mounts a new component (lesson 15). The type list is fetched on mount with `[]` (`[record auto-fill provider].js#L792-L830`): select field A, then B, then A, and it is fetched three times. Keep a small cache outside the component, keyed by the request, and the list comes back at once.

## The Field Guide: local config, async runtime

The Field Guide's panel has no server to ask. The Endpoint entry lists the mock API's endpoints from a local table (`src/formjs/fields/mockApi.ts#L43-L49`), so a plain `SelectEntry` is enough. The table also says which filters each endpoint takes, so the panel shows **Parent filters** only for those (`src/formjs/fields/panel.ts#L278-L282`). A new filter starts with the endpoint's first filter, here `region` (`#L289`), so step 4 only needs the parent field.

The async part is in the running Dropdown+, and it follows the same two rules (`src/formjs/fields/dropdown.ts#L61-L91`, shortened):

```js
const missingParent = filterOptions.find((f) => isEmpty(data[f.fieldKey]));   // no request yet
const load = (page) => {
  const req = mockApi.query(endpoint, { search, page, filters });
  latest.current = req.id;
  req.done.then((res) => {
    if (latest.current !== req.id) return;    // a newer request was sent: drop this answer
    setApi({ items: res.items, loading: false });
  });
};
```

And when a parent changes, the chosen value is cleared, as in step 6 (`#L175-L181`):

```js
useEffect(() => {
  if (firstFilters.current === filtersKey) return;     // not on mount
  firstFilters.current = filtersKey;
  if (values.length) change(multi ? [] : null);
}, [filtersKey]);
```

[Lesson 56](/book/56-cache-cancel-and-stale-responses) goes further: cache, cancel and the mock API's log of stale answers.

## In the panel or in the form?

| Question | Where |
|---|---|
| The choices for a setting come from a server | an entry with state, a guarded effect, a cache |
| A setting depends on another setting | clear the dependents in the same `editField` call |
| The field's options depend on another field | the field's renderer, at runtime, as the Dropdown+ does |

## What to remember

- An async entry is a component: state, an effect with the parent value in its dependencies, and a loading state.
- Clear what depends on a setting in the same `editField` call as the setting itself.
- Guard every async effect against a late answer, and cache what you fetch on mount.

## Next

[23 · A searchable select in the panel](/book/23-a-searchable-select-in-the-panel): a select that can search a long list.
