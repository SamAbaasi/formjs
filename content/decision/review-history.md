---
id: decision/review-history
title: Review history
kind: decision
status: decision
summary: "How the plan was checked — the source audit, the per-article review, the forms review, the blueprint approved by Claude Fable 5.2 after one round of fixes, the owner's answers to decisions 3, 5 and 6, and the open points settled while writing these docs."
keywords: [review, history, blueprint, approval, Claude Fable 5.2, source audit, article review, forms review, decisions, verify, upstream checks]
order: 8
sources:
  - type: review
    ref: "Blueprint review by Claude Fable 5.2 (approved after one round of fixes)"
  - type: decision
    ref: "Field Guide blueprint §16 (Decisions: 3, 5 and 6 answered)"
  - type: decision
    ref: "Field Guide blueprint §2 (open points: six marked confirm in phase 1)"
  - type: review
    ref: "Source audit of src/formjs (Field Guide working notes)"
  - type: review
    ref: "Article-vs-source review (Field Guide working notes)"
  - type: review
    ref: "Forms review: teaching examples and truth tables (Field Guide working notes)"
  - type: upstream
    ref: "field-guide/node_modules: @bpmn-io/form-js-viewer and form-js-editor 1.21.2, didi 11.0.1, feelin 4.6.0, @bpmn-io/feelin 6.1.1 (checks made while writing the reference docs)"
related: [decision/scope-and-audience, decision/phases, meta/sources, reference/properties-panel-providers, reference/modules-and-di, reference/events, reference/validation]
---

# Review history

## 1 · Inputs that were reviewed

| Review | What it covered | Main results |
|---|---|---|
| Source audit | The extension source, `src/formjs` (186 files) | Architecture, the split static/expression schema keys, the evaluator contract, the side-key convention, 12 live JavaScript-evaluation sites, private Form.js internals in use, 18 behaviour bugs, private names to remove. |
| Article review | The 21 local drafts and parts 22–23 against the source | Most drafts describe an older version of the code; per-article mismatches; a proposed curriculum. |
| Forms review | 160 form versions, 2,908 FEEL expressions | 20 teaching examples, the traps people fell into, 82 truth-table cases. |

The working notes stay private because they quote private names. Their results are published in the `reference/*`, `article/*`, `sample/*` and FEEL docs.

## 2 · The blueprint

- Written on 21 Dec 2026 as "Form.js Field Guide — Blueprint for review".
- Reviewed by **Claude Fable 5.2**. One round of fixes was made, then the blueprint was **approved**.
- The owner answered three of its six questions:
  - **3 · Code licence and repo:** MIT in `SamAbaasi/formjs`; Form.js stays under the bpmn.io licence with its watermark (`decision/licence`).
  - **5 · Footer quote:** Imam Ali's wording, «زكاة العلم نشره», "The zakat of knowledge is spreading it".
  - **6 · Where to start:** phase 1 + 2 first, with the agent docs and the automated tests, then a review stop (`decision/phases`).
- Questions 1 (keep neutral schema keys), 2 (service-desk sample domain) and 4 (site name "Form.js Field Guide", footer "Sami") were suggestions; the build follows them.

## 3 · Open points settled while writing these docs

The blueprint marked six upstream points "confirm in phase 1", because the source project had no `node_modules`. The reference docs checked them against the installed packages:

| Point | Result | Where |
|---|---|---|
| Properties-panel priority direction | A higher priority runs first; the default provider registers at 1000; equal priorities keep registration order. | `reference/properties-panel-providers` |
| Does the `changed` payload carry a `field`? | No. So the date/time evaluator's per-field gate never filters. | `reference/events`, `reference/validation` |
| feelin and unknown variables | An unknown name gives `null`; it does not throw. | `reference/feel-engine-and-fallbacks` |
| Which of two same-named services wins in didi | The later definition. So the image-list properties provider is never built. | `reference/modules-and-di` |
| Does the Required evaluator's schema write reach the validator? | Yes: the schema in state holds the same field objects. | `reference/evaluator-required` |
| Is `isDefaultVisible` consulted for custom entries? | No: custom entries are added after the default provider's filter. | `reference/properties-panel-providers` |

Other corrections found on the way (the audit was a lead, not proof): `table` is a built-in Form.js type, so the source has 4 new field types and 8 overrides; Required re-runs 50 ms after `changed`; the record-autofill evaluator releases its guard after 100 ms and never reaches its `current_record` behaviour; the `form.validate` patches form one chain (grid around date/time) rather than stacking. Each is cited in its reference doc.
