---
id: guide/curriculum
title: Curriculum (71 lessons in 10 parts)
kind: guide
status: planned
summary: The planned book — 71 short lessons in 10 parts, each tagged with the article it is based on (or "new"), its lab type and whether it is optional, plus the six learning paths and the article-to-lesson map.
keywords: [curriculum, lessons, book, parts, learning paths, tracks, lab types, Studio, FEEL playground, Inspector, Timeline, optional, articles to lessons]
order: 1
sources:
  - type: decision
    ref: "Field Guide blueprint §7 (Curriculum: 71 lessons in 10 parts)"
  - type: decision
    ref: "Field Guide blueprint §7 (Learning paths)"
  - type: decision
    ref: "Field Guide blueprint §8 (Articles → lessons)"
  - type: review
    ref: "Article-vs-source review (Field Guide working notes), §3 proposed curriculum"
related: [decision/scope-and-audience, decision/phases, article/01-module-system, article/02-custom-field-four-layers, article/03-feel-at-runtime, article/04-feel-context-type-coercion, article/05-properties-panel-contract, article/06-overriding-default-entries, article/07-toggle-or-feel, article/08-five-evaluators-one-pattern, article/09-react-inside-preact, article/10-hooking-into-validation, article/11-dynamic-properties-panels, article/12-cascading-configuration-ui, article/13-conditional-options-algorithm, article/14-searchable-select, article/15-event-bus-communication-layer, article/16-excel-import-export, article/17-replacing-datetime, article/18-file-handling-lifecycle, article/19-form-logics-group, article/20-async-autofill-caching, article/21-subclassing-form-and-editor, article/22-scoped-re-evaluation, article/23-full-architecture]
---

# Curriculum (71 lessons in 10 parts)

**Status: planned.** No lesson is written yet; this is the approved plan (blueprint §7). Lessons are short, one idea each.

How to read the tags:
- **A7** = based on article 7, corrected against the source (see that article's corrections box).
- **new** = taught from the source and the real forms only.
- **optional** = can be skipped on a first read. Part 9 is optional as a whole.

Lab types: **Studio** = real editor + panel + preview · **FEEL** = playground · **Context** = context inspector · **Inspector** = rule/state inspector · **Trace** = live events · **Timeline** = async/race · **B/A** = before/after · **Chain** = provider/validator chain · **Build** = guided build with export · **DI** = module sandbox · **Map** = architecture map.

## Learning paths

| Path | Lessons | Outcome |
|---|---|---|
| Build a component | 7, 8, 9, 10, 11, 14 | ends with your own field in the Palette and its own panel group |
| Add an fx property | 32, 33, 34, 35, 36 | static vs FEEL, schema diff, runtime effect |
| FEEL at runtime | 26, 27, 28, 29, 30 | context, types, 20 real examples and their traps |
| Build an evaluator | 27, 38, 40, 41, 45, 48, 66 | from the FEEL context to your own rule |
| Properties Panel | 15, 16, 17, 18, 21 | add, replace, order, group |
| Data & AutoFill | 53, 55, 56, 57, 69 | mock API, mapping, races, files |

- **Build a component:** 7 Anatomy of a field config · 8 Write a Preact renderer · 9 Register it, see it in the Palette · 10 Values, onChange and value shape · 11 Give it its own properties group · 14 React inside Preact, one root per field
- **Add an fx property:** 32 The fx toggle: static or expression · 33 Required: from static to fx · 34 Disabled vs read-only · 35 Hide: native condition vs custom rule · 36 Binding: computed values
- **FEEL at runtime:** 26 FEEL in ten minutes (feelin) · 27 Building the context · 28 Types: numbers, IDs, null, dates · 29 Real conditions from real forms · 30 What Form.js does natively with FEEL
- **Build an evaluator:** 27 Building the context · 38 Anatomy of an evaluator · 40 FieldLock: form, static and rule locks · 41 Required at runtime and validation · 45 Scheduling, guards and loops · 48 Build an evaluator from scratch · 66 Debugging with the event trace
- **Properties Panel:** 15 The provider contract · 16 Priority and ordering (corrected) · 17 Add an entry to a built-in group · 18 Replace or remove a default entry · 21 One shared "Form Logics" group
- **Data & AutoFill:** 53 Data adapters and a mock API · 55 Record AutoFill: watch, map, fill · 56 Cache, cancel and stale responses · 57 Files: from selection to upload · 69 API AutoFill: from host hook to module

## Part 1 · Start here

| # | Lesson | Based on | Lab | Optional |
|---|---|---|---|---|
| 1 | Editor, viewer and why we extend them | A21 (`article/21-subclassing-form-and-editor`) | Studio |  |
| 2 | Embed a form: import, data, submit | new | Studio |  |
| 3 | What the editor writes: schema round-trip | new | B/A |  |
| 4 | Modules and dependency injection | A1 (`article/01-module-system`) | DI |  |
| 5 | Start-up order and service name collisions | A1 (`article/01-module-system`), A10 (`article/10-hooking-into-validation`) | DI | optional |
| 6 | Lifecycle events | A15 (`article/15-event-bus-communication-layer`) | Trace |  |

## Part 2 · Build a component

| # | Lesson | Based on | Lab | Optional |
|---|---|---|---|---|
| 7 | Anatomy of a field config | A2 (`article/02-custom-field-four-layers`) | Studio |  |
| 8 | Write a Preact renderer | A2 (`article/02-custom-field-four-layers`) | Build |  |
| 9 | Register it, see it in the Palette | A2 (`article/02-custom-field-four-layers`) | Build |  |
| 10 | Values, onChange and value shape | A2 (`article/02-custom-field-four-layers`) | Studio |  |
| 11 | Give it its own properties group | A2 (`article/02-custom-field-four-layers`), A5 (`article/05-properties-panel-contract`) | Build |  |
| 12 | Wrap, don't replace: extend a built-in | new | B/A |  |
| 13 | Replace a built-in type: date & time | A17 (`article/17-replacing-datetime`) | B/A |  |
| 14 | React inside Preact, one root per field | A9 (`article/09-react-inside-preact`) | Timeline | optional |

## Part 3 · The Properties Panel

| # | Lesson | Based on | Lab | Optional |
|---|---|---|---|---|
| 15 | The provider contract | A5 (`article/05-properties-panel-contract`) | Chain |  |
| 16 | Priority and ordering (corrected) | A1 (`article/01-module-system`), A5 (`article/05-properties-panel-contract`), A6 (`article/06-overriding-default-entries`) | Chain |  |
| 17 | Add an entry to a built-in group | A5 (`article/05-properties-panel-contract`), A6 (`article/06-overriding-default-entries`) | Studio |  |
| 18 | Replace or remove a default entry | A6 (`article/06-overriding-default-entries`) | Studio |  |
| 19 | Show entries conditionally: 3 patterns | A11 (`article/11-dynamic-properties-panels`) | Studio |  |
| 20 | The entry toolkit | A5 (`article/05-properties-panel-contract`) | Studio |  |
| 21 | One shared "Form Logics" group | A19 (`article/19-form-logics-group`) | Chain |  |
| 22 | Cascading config with async data | A12 (`article/12-cascading-configuration-ui`) | Timeline | optional |
| 23 | A searchable select in the panel | A14 (`article/14-searchable-select`) | Build | optional |
| 24 | List editors: rules you add and remove | new | Studio | optional |
| 25 | Excel import & export of options | A16 (`article/16-excel-import-export`) | Studio | optional |

## Part 4 · FEEL

| # | Lesson | Based on | Lab | Optional |
|---|---|---|---|---|
| 26 | FEEL in ten minutes (feelin) | A3 (`article/03-feel-at-runtime`) | FEEL |  |
| 27 | Building the context | A4 (`article/04-feel-context-type-coercion`) | Context |  |
| 28 | Types: numbers, IDs, null, dates | A4 (`article/04-feel-context-type-coercion`), A17 (`article/17-replacing-datetime`) | B/A |  |
| 29 | Real conditions from real forms | new | FEEL |  |
| 30 | What Form.js does natively with FEEL | new | Studio |  |
| 31 | FEEL only: the JavaScript fallback story | A3 (`article/03-feel-at-runtime`) | B/A |  |

## Part 5 · fx properties

| # | Lesson | Based on | Lab | Optional |
|---|---|---|---|---|
| 32 | The fx toggle: static or expression | A7 (`article/07-toggle-or-feel`) | Studio |  |
| 33 | Required: from static to fx | A7 (`article/07-toggle-or-feel`) | Studio |  |
| 34 | Disabled vs read-only | A7 (`article/07-toggle-or-feel`) | Inspector |  |
| 35 | Hide: native condition vs custom rule | A8 (`article/08-five-evaluators-one-pattern`), A19 (`article/19-form-logics-group`) | B/A |  |
| 36 | Binding: computed values | A8 (`article/08-five-evaluators-one-pattern`) | Studio |  |
| 37 | Variable hints in fx fields | new | Studio |  |

## Part 6 · Runtime evaluators

| # | Lesson | Based on | Lab | Optional |
|---|---|---|---|---|
| 38 | Anatomy of an evaluator | A8 (`article/08-five-evaluators-one-pattern`) | Inspector |  |
| 39 | One pattern, nine evaluators | A8 (`article/08-five-evaluators-one-pattern`), A23 (`article/23-full-architecture`) | Inspector |  |
| 40 | FieldLock: form, static and rule locks | new | Inspector |  |
| 41 | Required at runtime and validation | A8 (`article/08-five-evaluators-one-pattern`) | B/A |  |
| 42 | Latest Binding: values from history | new | Timeline |  |
| 43 | Persistent and Show latest value | A8 (`article/08-five-evaluators-one-pattern`) | Trace |  |
| 44 | Conditional options: priority vs merge | A13 (`article/13-conditional-options-algorithm`) | B/A |  |
| 45 | Scheduling, guards and loops | A8 (`article/08-five-evaluators-one-pattern`) | Timeline |  |
| 46 | Scoped re-evaluation for big forms | A22 (`article/22-scoped-re-evaluation`) | B/A |  |
| 47 | Groups, dynamic lists and scope | new | B/A |  |
| 48 | Build an evaluator from scratch | new | Build |  |

## Part 7 · Validation

| # | Lesson | Based on | Lab | Optional |
|---|---|---|---|---|
| 49 | How Form.js validates | A10 (`article/10-hooking-into-validation`) | Chain |  |
| 50 | The merge-errors pattern | A10 (`article/10-hooking-into-validation`) | Chain |  |
| 51 | Date & time rules in FEEL | A17 (`article/17-replacing-datetime`), A22 (`article/22-scoped-re-evaluation`) | Studio |  |
| 52 | Grid cell validation | A2 (`article/02-custom-field-four-layers`) | Studio |  |

## Part 8 · Data & AutoFill

| # | Lesson | Based on | Lab | Optional |
|---|---|---|---|---|
| 53 | Data adapters and a mock API | new | Timeline |  |
| 54 | What actually gets submitted | A13 (`article/13-conditional-options-algorithm`), A15 (`article/15-event-bus-communication-layer`) | Trace |  |
| 55 | Record AutoFill: watch, map, fill | A20 (`article/20-async-autofill-caching`) | Timeline |  |
| 56 | Cache, cancel and stale responses | A20 (`article/20-async-autofill-caching`) | Timeline |  |
| 57 | Files: from selection to upload | A18 (`article/18-file-handling-lifecycle`) | Timeline |  |

## Part 9 · Component deep dives (optional)

| # | Lesson | Based on | Lab | Optional |
|---|---|---|---|---|
| 58 | Dropdown+: five data sources | A11 (`article/11-dynamic-properties-panels`), A12 (`article/12-cascading-configuration-ui`) | Studio | optional |
| 59 | Grid | new | Studio | optional |
| 60 | Table | new | Studio | optional |
| 61 | Dynamic list with limits | new | Studio | optional |
| 62 | HTML with data | new | Studio | optional |
| 63 | Image capture and annotation | new | Studio | optional |

## Part 10 · Host, workflow & architecture

Lessons 69–71 are appendix lessons; 69 is also part of the Data & AutoFill path.

| # | Lesson | Based on | Lab | Optional |
|---|---|---|---|---|
| 64 | Feeding host context and re-evaluating | A15 (`article/15-event-bus-communication-layer`), A23 (`article/23-full-architecture`) | Trace |  |
| 65 | Forms in a workflow: tasks and variables | new | Studio |  |
| 66 | Debugging with the event trace | new | Trace |  |
| 67 | Testing extensions with Vitest | new | Build |  |
| 68 | The full architecture map | A21 (`article/21-subclassing-form-and-editor`), A23 (`article/23-full-architecture`) | Map |  |
| 69 | API AutoFill: from host hook to module | new | Timeline |  |
| 70 | FEEL in forms vs JUEL in gateways | new | B/A |  |
| 71 | Use it in your own project | new | Build |  |

## Articles → lessons

Every article maps to at least one lesson (blueprint §8).

| Article | Lessons |
|---|---|
| 1 · `article/01-module-system` | 4, 5, 16 |
| 2 · `article/02-custom-field-four-layers` | 7, 8, 9, 10, 11, 52 |
| 3 · `article/03-feel-at-runtime` | 26, 31 |
| 4 · `article/04-feel-context-type-coercion` | 27, 28 |
| 5 · `article/05-properties-panel-contract` | 11, 15, 16, 17, 20 |
| 6 · `article/06-overriding-default-entries` | 16, 17, 18 |
| 7 · `article/07-toggle-or-feel` | 32, 33, 34 |
| 8 · `article/08-five-evaluators-one-pattern` | 35, 36, 38, 39, 41, 43, 45 |
| 9 · `article/09-react-inside-preact` | 14 |
| 10 · `article/10-hooking-into-validation` | 5, 49, 50 |
| 11 · `article/11-dynamic-properties-panels` | 19, 58 |
| 12 · `article/12-cascading-configuration-ui` | 22, 58 |
| 13 · `article/13-conditional-options-algorithm` | 44, 54 |
| 14 · `article/14-searchable-select` | 23 |
| 15 · `article/15-event-bus-communication-layer` | 6, 54, 64 |
| 16 · `article/16-excel-import-export` | 25 |
| 17 · `article/17-replacing-datetime` | 13, 28, 51 |
| 18 · `article/18-file-handling-lifecycle` | 57 |
| 19 · `article/19-form-logics-group` | 21, 35 |
| 20 · `article/20-async-autofill-caching` | 55, 56 |
| 21 · `article/21-subclassing-form-and-editor` | 1, 68 |
| 22 · `article/22-scoped-re-evaluation` | 46, 51 |
| 23 · `article/23-full-architecture` | 39, 64, 68 |
