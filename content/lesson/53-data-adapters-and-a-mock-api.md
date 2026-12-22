---
id: lesson/53-data-adapters-and-a-mock-api
title: "Data adapters and a mock API"
kind: lesson
status: verified-against-source
order: 53
part: 8
tracks: [data]
minutes: 12
summary: "A field that reads options from a server needs a contract: what it sends (search, page, filters, ids) and what it gets back (items and a total). The Field Guide's mock API runs in the page with one fixed contract and stores the option id. The source adapted to each real API with a list of keys and stored the label. Parent filters make cascading lists: no request without the parent, and a new parent clears the child."
keywords: [Dropdown+, mock API, data adapter, endpoint, request, response, items, total, search, page, size, filters, ids, cascading, parent filter, filter_options, api_endpoint, search_key, page_key, offset_key, first_page, page_size_key, result_key, total_key, label, value, option id, label lookup]
sources:
  - type: source
    ref: "src/formjs/fields/mockApi.ts#L1-L17 (Field Guide)"
    note: "the contract: { search, page, size, filters, ids } in, { items, total, page, size } out"
  - type: source
    ref: "src/formjs/fields/mockApi.ts#L43-L49 (Field Guide)"
    note: "the endpoints: teams, regions, sites (filter region), assets (filter site, region, kind), categories"
  - type: source
    ref: "src/formjs/fields/mockApi.ts#L69-L117 (Field Guide)"
    note: "a request: logged, a delay, optional failure; ids, filters, search, then one page"
  - type: source
    ref: "src/formjs/fields/dropdown.ts#L62-L114 (Field Guide)"
    note: "useOptions: requests only while the list is open; no request while a parent is empty (Choose X first.); paging"
  - type: source
    ref: "src/formjs/fields/dropdown.ts#L116-L131 (Field Guide)"
    note: "a stored id whose label is unknown is looked up with an ids request"
  - type: source
    ref: "src/formjs/fields/dropdown.ts#L175-L181 (Field Guide)"
    note: "cascading: when a parent filter value changes, the chosen value is cleared"
  - type: source
    ref: "src/formjs/fields/panel.ts#L182-L227, #L278-L307 (Field Guide)"
    note: "the Options group (Options come from, Endpoint) and the Parent filters list"
  - type: source
    ref: "src/pages/Components.tsx#L260-L299 (Field Guide)"
    note: "the Mock API tab of a component page: delay, fail next request, request log"
  - type: source
    ref: "src/formjs/fieldTypes/dropdown/render/DropdownFieldRenderer.js#L351-L386"
    note: "the source's adapter: keys per API; the value is the label field; parent filters"
  - type: source
    ref: "src/formjs/components/FormApiSingleSelectDropdown/FormApiSingleSelectDropdown.tsx#L110-L133"
    note: "no request while disabled, read-only or a parent is empty"
  - type: source
    ref: "src/formjs/components/FormApiSingleSelectDropdown/FormApiSingleSelectDropdown.tsx#L145-L197"
    note: "page, offset or default paging; filters and the search key as query parameters"
  - type: source
    ref: "src/formjs/components/FormApiSingleSelectDropdown/FormApiSingleSelectDropdown.tsx#L206-L252"
    note: "rows from result_key or values/data/items/results; total from total_key or count/total; a failure empties the list"
  - type: source
    ref: "src/formjs/components/FormApiSingleSelectDropdown/FormApiSingleSelectDropdown.tsx#L263-L299"
    note: "a parent change clears the value"
  - type: source
    ref: "src/formjs/components/ApiSchema.md#L18-L21, #L25-L32, #L90-L117"
    note: "the source's API contract: label and value must be the same; page from 1; count, results, current_page, next_page, missing"
  - type: sample
    ref: "src/samples/lessons/53-mock-api.form.json (Field Guide lesson sample)"
related: [reference/components, issue/value-shape-mismatch, lesson/10-values-onchange-and-value-shape, lesson/56-cache-cancel-and-stale-responses, lesson/58-dropdown-five-data-sources]
lab:
  type: studio
  sample: 53-mock-api
steps:
  - title: "Three fields, one API"
    text: '*Team*, *Region* and *Site* are Dropdown+ fields on the mock API. *Site* has a parent filter: it sends the chosen region as `region`. Nothing is requested until you open a list.'
  - title: "Pick a team"
    text: 'Open *Team* and pick **Network**. The form stores the option id, `team-2`, not the label.'
    check: { kind: data, field: team, equals: "team-2" }
  - title: "A list that waits for its parent"
    text: '*Site* says "Choose region first.": no request without the parent. Pick **North** in *Region*, then **North-02** in *Site*.'
    check: { kind: data, field: site, equals: "north-02" }
  - title: "Change the parent"
    text: 'Pick **South** in *Region*. *Site* is cleared: North-02 is not a site of the south.'
    check: { kind: data, field: site, equals: null }
  - title: "Point Team at another endpoint"
    text: 'Pick *Team* in the field list. In **Options**, set **Endpoint** to `/assets`. The stored `team-2` stays, and the field shows it as `team-2`: the new endpoint does not know it.'
    check: { kind: schema, field: team, path: dropdown_config.api_endpoint, equals: "/assets" }
  - title: "Search on the server"
    text: 'Open *Team*, type `AS-0042` and pick **Printer AS-0042**. 480 assets are never loaded at once: the search goes to the API.'
    check: { kind: data, field: team, equals: "AS-0042" }
---

# Data adapters and a mock API

A static list lives in the schema. A list of 480 assets, or of the sites of one region, lives on a server. The field asks for a page of it, with a search and filters. This lesson shows the contract between field and server, using the Field Guide's mock API, and how the original project adapted to each real API.

## What you will do

- Pick options from an API and see what the form stores.
- Build a cascade: a list that waits for its parent and clears when the parent changes.
- Point a field at another endpoint, and search a large list on the server.

## The contract

The mock API runs in the page: no server, no service worker (`src/formjs/fields/mockApi.ts#L1-L17`).

```text
request   { search?, page?, size?, filters?: { region: "north" }, ids?: ["team-2"] }
response  { items: [{ id, label, ...more }], total, page, size }
```

Five endpoints have neutral data: `/teams`, `/regions`, `/sites` (filter `region`), `/assets` (480, filters `site`, `region`, `kind`) and `/categories` (`#L43-L49`). A request is logged, waits for a delay (350 ms by default), and then applies `ids`, the filters and the search, and cuts one page (`#L69-L117`).

The Dropdown+ side (`src/formjs/fields/dropdown.ts#L62-L114`):

- It asks only while the list is **open**. A closed field costs nothing.
- If a parent filter is empty, it does not ask at all and says "Choose region first."
- It asks for page 0 first and for the next page when you scroll near the end ("25 of 480: scroll for more").
- It stores the option **id**. To show the label of a stored id it has not seen, it sends one `ids` request (`#L116-L131`). That is why step 5 showed `team-2`: `/assets` has no such id, so the label falls back to the id.

To try the delay, a failure and the request log, open the **Mock API** tab of the [Dropdown+ page](/components/dropdown) (`src/pages/Components.tsx#L260-L299`). Set the delay to 1200 ms, arm **Fail next request**, open a list: you get the error and a **Retry** button.

## Cascading

A parent filter is `{ fieldKey: "region", filterKey: "region" }` in `dropdown_config.filter_options`. The **Parent filters** list in the panel writes it (`src/formjs/fields/panel.ts#L278-L307`). The value of the parent field is sent as the filter. When it changes, the child value is cleared, because it belonged to the old list (`dropdown.ts#L175-L181`). That was step 4.

## The source: one adapter per API

The original project talked to real APIs, each with its own shape. Its field config held an adapter: which query keys to use and where to find things in the answer (`src/formjs/fieldTypes/dropdown/render/DropdownFieldRenderer.js#L351-L386`):

| Key | Meaning |
|---|---|
| `search_key` | the query parameter for the search text |
| `page_key`, `first_page`, `page_size_key` | page paging, from 0 or from 1 |
| `offset_key` | offset paging instead |
| `result_key` | where the rows are; else `values`, `data`, `items` or `results` |
| `total_key` | where the total is (a nested path); else `count` or `total` |
| `labelField` | the label, and also the **value** |

The dropdown component builds the query from these keys, with a fixed page size of 20, plus the parent filters and the search (`src/formjs/components/FormApiSingleSelectDropdown/FormApiSingleSelectDropdown.tsx#L145-L197`). It reads the rows and the total with the fallbacks above (`#L206-L248`). Like the Field Guide, it sends nothing while a parent is empty, and clears its value when a parent changes (`#L110-L133`, `#L263-L299`).

Two choices differ:

- **The value.** The adapter sets `value: labelField` (`DropdownFieldRenderer.js#L362`), and the project's API contract says "label and value must be the same" (`src/formjs/components/ApiSchema.md#L18-L21`). The form stores "Network", not an id. Rename the team on the server, and every stored form points at nothing. The Field Guide stores the id and looks the label up. See [A select shows nothing because the value has the wrong shape](/issues/value-shape-mismatch).
- **A failure.** The source catches the error and shows an empty list (`#L250-L252`); the user cannot tell "no options" from "the server failed". The Field Guide shows the error and a Retry button.

## What to remember

- A server list needs a contract: search, page, size, filters and ids in; items and a total out.
- Store the option id, and look labels up; a label as value breaks when the label changes.
- A parent filter means: no request without the parent, and a new parent clears the child.

## Next

[54 · What actually gets submitted](/book/54-what-actually-gets-submitted): which of these values reach the submit.
