---
id: decision/phases
title: Phases and checkpoints
kind: decision
status: decision
summary: "The build order in seven phases, each ending with a review stop; the owner chose to start with phase 1 (foundation and agent docs) and phase 2 (Form Logics core) together."
keywords: [phases, roadmap, checkpoints, review stop, foundation, Form Logics core, evaluators, FieldLock, components tiers, evaluator workshop, polish]
order: 5
sources:
  - type: decision
    ref: "Field Guide blueprint §14 (Phases & checkpoints)"
  - type: decision
    ref: "Field Guide blueprint §16 decision 6 (Where to start, answered)"
  - type: decision
    ref: "Field Guide blueprint §9 (Components: built in two tiers)"
related: [decision/testing-rule, decision/docs-for-agents, decision/not-in-v1, guide/curriculum]
---

# Phases and checkpoints

Each phase ends with a stop for the owner's review.

| # | Phase | What can be opened and checked at the end |
|---|---|---|
| 1 | Foundation | Project (Vite + React + TS), site shell and theme, the real FormEditor + Properties Panel + Preview in one lab, Schema/Input/Output tabs, the test harness, and the Markdown content pipeline that also builds the agent docs (`decision/docs-for-agents`). |
| 2 | Form Logics core | A clean, neutral rebuild of the FEEL context, the nine evaluators and FieldLock, with the fx entries in the panel. The Studio with its bottom tabs and the "what connects to what" strip. The Logic lab with "Why?". |
| 3 | First tracks | "Add an fx property" and "FEEL at runtime" complete, with the renamed real examples and the FEEL playground. |
| 4 | Components | Tier 1 (Dropdown+, Date & time, Radio/Checklist, Dynamic list, HTML, Attachment) with mock adapters, one page each, plus the "Build a component" track. Review stop. Then tier 2 (Table, Grid, Image annotation). |
| 5 | Evaluator workshop | The "Build an evaluator" track and the export of its files. |
| 6 | The book | All lessons written from the articles and the source, each with its lab; the architecture page; samples and the workflow view. |
| 7 | Polish | Search, reference, accessibility, mobile layout, performance, a final test run and a short report. |

## Where to start (decision 6)

Answered by the owner: **phase 1 + phase 2 first** (real editor + Form Logics core), together with the agent docs and the automated tests, then a stop for review.

## What phase 2 keeps and what it changes

Kept exactly: FieldLock's rules, the FEEL context order, and the static ↔ fx switching. Changed on purpose (each with a before/after lesson): FEEL only, one truthiness rule, form-scoped lookups, priority mode really applied, no extra re-render per change, evaluators that also walk dynamic lists, identifiers kept as text. See `reference/field-lock`, `reference/feel-context`, `reference/fx-toggle-pattern` and `reference/known-risks`.
