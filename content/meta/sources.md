---
id: meta/sources
title: Sources (every origin, once)
kind: meta
status: decision
summary: "Every origin behind these docs — the extension source (the workflow-management src/formjs folder, byte-identical to formjs.zip), the 23 articles with their dev.to links, the neutral samples, the blueprint and its review, the working notes, and the upstream packages with versions."
keywords: [sources, SOURCES, provenance, citations, src/formjs, formjs.zip, articles, dev.to, samples, blueprint, review, upstream, form-js 1.21.2, properties-panel, feelin, didi]
order: 1
sources:
  - type: source
    ref: "src/formjs (186 files; formjs.zip sha256 c79193fbb7ed5e0bcf49df310fbcffeeb4ff3bf7c552af9290a9507c73ccc954)"
  - type: article
    ref: "Series: Extending bpmn-io Form-JS Beyond Its Limits (23 parts)"
    url: https://dev.to/samabaasi/series/39072
  - type: decision
    ref: "Field Guide blueprint (21 Dec 2026), approved"
  - type: review
    ref: "Blueprint review (approved after one round of fixes)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer and @bpmn-io/form-js-editor 1.21.2, @bpmn-io/properties-panel 3.62.0, feelin 4.6.0, @bpmn-io/feelin 6.1.1, didi 11.0.1"
related: [agents, decision/docs-for-agents, decision/naming-and-privacy, decision/review-history, guide/curriculum]
---

# Sources

Every doc lists its own sources in its frontmatter. This page lists every origin once, so an agent can tell where a claim came from and how much to trust it.

## 1 · The extension source (source of truth)

| Item | Value |
|---|---|
| What | The Form.js extension code of a workflow-management web application: the `src/formjs` folder. |
| Size | 186 files (JS, TS/TSX, SCSS, Markdown), about 47k lines. |
| Identity | Byte-identical to the archive `formjs.zip` (checked file by file; sha256 `c79193fbb7ed5e0bcf49df310fbcffeeb4ff3bf7c552af9290a9507c73ccc954`). |
| Pinned versions | `@bpmn-io/form-js*` 1.21.2, `@bpmn-io/properties-panel` ^3.33, `feelin` ^4.5, `preact` ^10.27, `react` ^19.2. |
| Ref format | `src/formjs/<path>#Lx-Ly`, e.g. `src/formjs/extention/FieldLock/FieldLock.ts#L35-L44`. The folder name `extention` is spelled as in the source. |
| Host files | A few refs point to the host application around the folder (`src/pages/…`, `src/api/…`, `src/utils/…`) where the host owns the behaviour (submit filtering, uploads, the builder preview). |
| Rule | The code wins over any article. Docs with status `verified-against-source` were checked against it. |
| Names | Identifiers with the old domain word are renamed to "record"; in source ref paths the masked part is described in parentheses (`decision/naming-and-privacy`). |

102 of these files, with neutral names and unchanged line numbers, are in the repository under [`original/`](https://github.com/SamAbaasi/formjs/tree/main/original), and references to them on this site open the file at the right lines. The rest is not published: the host app, the image editor, the file uploader, the modified copy of the bpmn-io properties panel, the styles and the tests. The rebuilt code the site runs is in [`src/formjs`](https://github.com/SamAbaasi/formjs/tree/main/src/formjs).

## 2 · The 23 articles

Series **"Extending bpmn-io Form-JS Beyond Its Limits"** by Sami ([samabaasi on dev.to](https://dev.to/samabaasi/series/39072)). Parts 1–21 are republished from the author's drafts; parts 22–23 were fetched from dev.to on 21 Dec 2026. Each article doc keeps the original text, adds a corrections box, and notes neutralised names.

| # | Doc | Published article |
|---|---|---|
| 1 | `article/01-module-system` | [The bpmn-io Form-JS Module System: Dependency Injection Nobody Explains](https://dev.to/samabaasi/the-bpmn-io-form-js-module-system-dependency-injection-nobody-explains-41b8) |
| 2 | `article/02-custom-field-four-layers` | [Building Your First Custom Field in Form-JS: The Complete Four-Layer Architecture](https://dev.to/samabaasi/building-your-first-custom-field-in-form-js-the-complete-four-layer-architecture-5cfc) |
| 3 | `article/03-feel-at-runtime` | [FEEL at Runtime in Form-JS: Building an Expression Evaluation Pipeline from Scratch](https://dev.to/samabaasi/feel-at-runtime-in-form-js-building-an-expression-evaluation-pipeline-from-scratch-1no1) |
| 4 | `article/04-feel-context-type-coercion` | [Preparing a FEEL Context: The Type Coercion Problem Nobody Warns You About](https://dev.to/samabaasi/preparing-a-feel-context-the-type-coercion-problem-nobody-warns-you-about-44a2) |
| 5 | `article/05-properties-panel-contract` | [The Properties Panel Provider Contract: What the Official Docs Leave Out](https://dev.to/samabaasi/the-properties-panel-provider-contract-what-the-official-docs-leave-out-16n2) |
| 6 | `article/06-overriding-default-entries` | [Overriding Default Properties Panel Entries: How to Replace What Form-JS Ships With](https://dev.to/samabaasi/overriding-default-properties-panel-entries-how-to-replace-what-form-js-ships-with-135e) |
| 7 | `article/07-toggle-or-feel` | [The Toggle-or-FEEL Pattern: Properties That Can Be Static or Dynamic](https://dev.to/samabaasi/the-toggle-or-feel-pattern-properties-that-can-be-static-or-dynamic-2gcp) |
| 8 | `article/08-five-evaluators-one-pattern` | [Five Evaluators, One Pattern: Scaling Conditional Logic Across a Form](https://dev.to/samabaasi/five-evaluators-one-pattern-scaling-conditional-logic-across-a-form-3nem) |
| 9 | `article/09-react-inside-preact` | [React Inside Preact: Mounting React Components in a Form-JS Renderer](https://dev.to/samabaasi/react-inside-preact-mounting-react-components-in-a-form-js-renderer-2mjh) |
| 10 | `article/10-hooking-into-validation` | [Hooking Into Form Validation Without Breaking It: The Merge-Errors Pattern](https://dev.to/samabaasi/hooking-into-form-validation-without-breaking-it-the-merge-errors-pattern-49ka) |
| 11 | `article/11-dynamic-properties-panels` | [Dynamic Properties Panels: Three Patterns for Conditional Entry Display](https://dev.to/samabaasi/dynamic-properties-panels-three-patterns-for-conditional-entry-display-6oo) |
| 12 | `article/12-cascading-configuration-ui` | [Cascading Configuration UI: Building Dependent Selection Chains in the Properties Panel](https://dev.to/samabaasi/cascading-configuration-ui-building-dependent-selection-chains-in-the-properties-panel-1ok2) |
| 13 | `article/13-conditional-options-algorithm` | [The Conditional Options Algorithm: Priority Mode vs Merge Mode](https://dev.to/samabaasi/the-conditional-options-algorithm-priority-mode-vs-merge-mode-if4) |
| 14 | `article/14-searchable-select` | [Building a Searchable Select Component for the bpmn-io Properties Panel](https://dev.to/samabaasi/building-a-searchable-select-component-for-the-bpmn-io-properties-panel-3f5a) |
| 15 | `article/15-event-bus-communication-layer` | [Using the Form-JS Event Bus as an Application Communication Layer](https://dev.to/samabaasi/using-the-form-js-event-bus-as-an-application-communication-layer-1a7f) |
| 16 | `article/16-excel-import-export` | [Excel Import and Export in the bpmn-io Properties Panel](https://dev.to/samabaasi/excel-import-and-export-in-the-bpmn-io-properties-panel-3j01) |
| 17 | `article/17-replacing-datetime` | [Replacing a Built-In Field Type: Swapping Form-JS DateTime with rsuite DatePicker](https://dev.to/samabaasi/replacing-a-built-in-field-type-swapping-form-js-datetime-with-rsuite-datepicker-6o0) |
| 18 | `article/18-file-handling-lifecycle` | [File Handling Across the Form Lifecycle: From Selection to Camunda Task Attachment](https://dev.to/samabaasi/file-handling-across-the-form-lifecycle-from-selection-to-camunda-task-attachment-58ko) |
| 19 | `article/19-form-logics-group` | [The Form Logics Group: Building a Cross-Provider Panel Section](https://dev.to/samabaasi/the-form-logics-group-building-a-cross-provider-panel-section-3kdb) |
| 20 | `article/20-async-autofill-caching` | [Async AutoFill With Caching: Filling Form Fields From External APIs at Runtime](https://dev.to/samabaasi/async-autofill-with-caching-filling-form-fields-from-external-apis-at-runtime-2pdj) |
| 21 | `article/21-subclassing-form-and-editor` | [Subclassing Form and FormEditor: Building a Custom Runtime Foundation](https://dev.to/samabaasi/subclassing-form-and-formeditor-building-a-custom-runtime-foundation-3plg) |
| 22 | `article/22-scoped-re-evaluation` | [Scoped Re-evaluation: Preventing Unnecessary FEEL Expression Evaluation in Large Forms](https://dev.to/samabaasi/scoped-re-evaluation-preventing-unnecessary-feel-expression-evaluation-in-large-forms-4k2g) |
| 23 | `article/23-full-architecture` | [The Full Architecture: How a Form-JS Extension System Fits Together](https://dev.to/samabaasi/the-full-architecture-how-a-form-js-extension-system-fits-together-588h) |

Status `article-differs-source-wins` means the review found mismatches; `original-article` means it found none (articles 11, 12 and 17).

## 3 · Samples (neutralised)

| Doc | Origin |
|---|---|
| `sample/starter-service-request` | Synthetic, written for the Field Guide. |
| `sample/field-visit-accept` | Rebuilt from a production form. |
| `sample/incident-work-step` | Rebuilt from a production form. |
| `sample/change-request-scoping` | Rebuilt from a production form (plus one synthetic dynamic-list rule). |
| `sample/notification-recipients` | Rebuilt from a production form. |

The production forms (160 versions of 41 forms, about 5,700 components, 2,908 FEEL expressions, 160 distinct) belong to the same application and stay private. In the rebuilt samples every company, product, operator and person name is replaced; only the neutral id is cited. The JSON files are in the site source under `src/samples/`. The 20 examples in `reference/feel-examples` come from the same forms.

## 4 · Plan and reviews

| Origin | Used for |
|---|---|
| **Field Guide blueprint** (21 Dec 2026; sections §0–§16) | Every `decision/*` doc, `guide/curriculum`, the naming rules. Approved. |
| **Blueprint review** | Approved after one round of fixes (`decision/review-history`). |
| Source audit (working notes) | The leads for the `reference/*` docs. Every reference fact was re-checked against the code. |
| Article-vs-source review (working notes) | The corrections boxes in the `article/*` docs. |
| Forms review (working notes) | The 20 FEEL examples, the traps and the 82 truth-table cases. |
| AI-assistant options review (21 Dec 2026) | `decision/ai-assistant`. |

The working notes are private because they quote private names.

## 5 · Upstream

| Package | Version checked | Used for |
|---|---|---|
| `@bpmn-io/form-js-viewer`, `@bpmn-io/form-js-editor` | 2.3.0 (first written against 1.21.2) | Built-in types, events (`changed` payload), validation, EventBus priority, the default properties provider. |
| `@bpmn-io/properties-panel` | 3.62.0 (installed; the form-js editor 2.3.0 asks for ^3.55.0) | Entries, `FeelEntry`, toggle switches. |
| `feelin` | 4.6.0 | The FEEL engine the source's evaluators use; all truth tables. |
| `@bpmn-io/feelin` | 6.1.1 | The FEEL engine inside form-js-viewer 1.21.2; the truth tables give the same results. |
| `@bpmn-io/feelin` | 7.3.0 | The FEEL engine inside form-js-viewer 2.3.0; 80 of the 82 truth-table cases give the same result (`issue/feel-dates-null-after-upgrade`). |
| `didi` | 12.0.0 | Dependency injection: `$inject`, name collisions. |

Upstream refs look like `@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L8501-L8529` (line numbers in the published bundle).

The site itself runs on `@bpmn-io/form-js-viewer` and `@bpmn-io/form-js-editor` **2.3.0** since 22 December 2026. The upstream line numbers point to the 2.3.0 bundles, and all labs, components and tests run on 2.3.0. The source itself uses 1.21.2. Where the two versions behave differently, the page says so, and a ref that shows the old behaviour names 1.21.2. The original articles and the review history keep the version they were written with.

## 6 · Tests

Tests in this repository that check claims are cited with `type: test`. Truth tables in the FEEL docs were run when the docs were generated; the results are printed next to the expected values.
