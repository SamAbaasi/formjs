---
id: decision/testing-rule
title: Testing rule for every page
kind: decision
status: decision
summary: "Every page gets headless Playwright scenario tests and seeded monkey runs, with error capture, invariants, \"nothing else changed\" region checks, design and accessibility checks, Vitest logic tests and a conformance suite; the runner prints only a short summary."
keywords: [testing, Playwright, headless, monkey test, seed, invariants, axe-core, accessibility, screenshots, Vitest, conformance suite, truth table, regions]
order: 6
sources:
  - type: decision
    ref: "Field Guide blueprint §14 (Testing rule for every page)"
  - type: decision
    ref: "Field Guide blueprint §3 (Drift from the source: conformance suite)"
  - type: review
    ref: "Forms review: 82 FEEL truth-table cases (Field Guide working notes)"
related: [decision/phases, reference/feel-examples, reference/feel-traps, reference/field-lock]
---

# Testing rule for every page

Every page gets headless Playwright tests, run without a visible browser.

| Check | What it does |
|---|---|
| Scenario checks | The Properties Panel opens and edits the selected field; fx switches static ↔ FEEL and the schema changes; the preview updates; forms open, close and reset; export gives the files. |
| Monkey runs | Random clicks, typing and tab switches for a fixed time with a **fixed seed**, so any failure can be replayed. |
| Error capture | Console errors, uncaught exceptions and failed requests fail the run. |
| Invariants after every step | The editor is mounted, the panel is not empty after a field is selected, the schema still parses, there is no horizontal page overflow. |
| Time cap | 30–60 seconds of monkey run per page. |
| Nothing else breaks | Each page names its regions (palette, canvas, panel, preview, bottom tabs). After every action the test records which regions changed and fails if one changed that should not have. |
| Design checks | Screenshots at 1440 px and 375 px compared with approved baselines; layout checks (no overflow, no overlap, key parts visible); an accessibility scan (axe-core). |
| Logic checks | Unit tests (Vitest) for the FEEL context, FieldLock, every evaluator and fx switching. |
| Conformance suite | The source's existing tests plus the 82 FEEL truth-table cases must pass on the rebuilt modules. |

## Tools

Playwright (headless Chromium), a small seeded monkey written for these pages, Vitest and axe-core. All free and local.

## Low token cost

The runner prints only a short summary: page, step, first error line and seed. That summary is read, the fix is made, and the run is repeated. Full logs stay on disk.

## The FEEL cases

The 82 truth-table cases are the ones shown in `reference/feel-examples` (80) and `reference/feel-traps` (2 more). They pass on feelin 4.6.0 and on @bpmn-io/feelin 6.1.1, the engine inside form-js-viewer 1.21.2. On 7.3.0, the engine inside 2.3.0, 80 of them give the same result; two date cases give `null` (`issue/feel-dates-null-after-upgrade`), and a unit test keeps that list.

## The docs

The agent docs have their own checks: the content build fails on a missing source, an unknown status, a duplicate id or a broken `related` link, and an end-to-end test checks that `llms.txt`, `docs/index.json` and every Markdown file are served and consistent. See `decision/docs-for-agents`.
