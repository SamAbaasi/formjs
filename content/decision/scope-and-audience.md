---
id: decision/scope-and-audience
title: Scope and audience
kind: decision
status: decision
summary: "What the Form.js Field Guide is (an independent, interactive handbook for extending bpmn-io Form.js in the real editor), who it is for, its three promises, the four learning paths and the product rules it follows."
keywords: [scope, audience, Form.js community, Camunda community, real editor, learning paths, promises, static site, FEEL only, English UI, site map]
order: 1
sources:
  - type: decision
    ref: "Field Guide blueprint §1 (The idea)"
  - type: decision
    ref: "Field Guide blueprint §2 (What we have → what we do)"
  - type: decision
    ref: "Field Guide blueprint §3 (Decisions)"
  - type: decision
    ref: "Field Guide blueprint §4 (Site map) and §5 (Learning flows)"
  - type: review
    ref: "Blueprint review (approved after one round of fixes)"
related: [decision/naming-and-privacy, decision/licence, decision/not-in-v1, decision/phases, guide/curriculum, meta/sources]
---

# Scope and audience

## What it is

The Form.js Field Guide is an independent, interactive handbook for the Form.js and Camunda community. It teaches how to extend bpmn-io Form.js. The text, the labs and the tests are for Form.js **2.3.0**; the extension it started from uses 1.21.2.

Every lesson runs the real Form.js editor, the real Properties Panel and a live preview, laid out like the form-builder page of a production app. The reader changes something, sees what it did to the schema and to the running form, and then gets the exact code that makes it work.

It is not affiliated with bpmn.io or Camunda.

## Who it is for

Developers who embed Form.js and need more than it ships with: custom fields, properties that can be static or FEEL, FEEL at runtime, and their own runtime rules. The reader knows JavaScript; Preact, didi and FEEL are taught.

## Four learning paths

| Path | What the reader builds |
|---|---|
| Build a component | Renderer, palette entry, properties provider and module registration, one layer at a time. |
| Add an fx property | Any property made static or a FEEL expression, with the schema change shown. |
| Run FEEL at runtime | Context, types and results, using conditions taken from real production forms. |
| Build an evaluator | A new runtime rule from scratch: register it, test it, take the code home. |

Two more paths cover the Properties Panel and Data & AutoFill. The lesson numbers are in `guide/curriculum`.

## Three promises

1. **Nothing pretends.** If it looks like the editor, it is the editor.
2. **Everything shows its code.** Every interactive thing shows its code, its registration and how to install it.
3. **It stays simple.** One idea per lesson, no setup, no account.

## Product rules

| Rule | What it means |
|---|---|
| Real tools, not pictures | The Studio and labs use @bpmn-io/form-js 2.3.0: the real FormEditor, Palette, Properties Panel and Form viewer, plus the Field Guide's extension modules. |
| Learning first | Interactivity exists only to teach. A lab loads only the modules its lesson needs. |
| Neutral names everywhere | No company, product, operator or person names. See `decision/naming-and-privacy`. |
| FEEL only | Expressions run through feelin only. Nothing a reader types or imports is run as JavaScript. See `reference/feel-engine-and-fallbacks`. |
| Static site | Vite + React + TypeScript, deployable as static files (e.g. GitHub Pages). API-backed components talk to an in-browser mock API with controllable delay and errors. |
| English UI, simple UX | English content. One idea per lesson, steps with real checks, a "Get the code" button on every lab. |
| Follow the real editor's rules | Palette groups are fixed by Form.js (Input, Selection, Presentation, Containers, Action). Custom fields go into those groups with a small "ext" badge. |
| Readers edit, they don't program freely | Labs change properties, FEEL and guided templates. Code is generated from trusted templates, shown read-only and exported. Free code editing waits for a sandbox (see `decision/not-in-v1`). |

## Where the content comes from

| Material | Role |
|---|---|
| The extension source (`src/formjs`, 186 files) | Source of truth. Behaviour is rebuilt in clean, neutral modules; each lesson's code is based on a specific source file. |
| Production forms (160 versions of 41 forms, ~5,700 components, 2,908 FEEL expressions, 160 distinct) | Teaching material, renamed into a neutral service-desk domain. See `reference/feel-examples` and the `sample/*` docs. |
| 23 articles of the series "Extending bpmn-io Form-JS Beyond Its Limits" | The backbone of the curriculum, corrected where the source disagrees. See the `article/*` docs. |
| The host form-builder page | The UX model: Palette · Canvas · Properties Panel · Preview. |

Full list of origins: `meta/sources`.

## Site areas

Home · Learning paths (`/learn`) · The book (`/book`) · Form Studio (`/studio`) · Components (`/components`) · Form Logics lab (`/logic`) · FEEL playground (`/feel`) · Evaluator workshop (`/build/evaluator`) · Architecture (`/architecture`) · Real samples (`/samples`) · Reference (`/reference`) · About (`/about`). These are planned areas (blueprint §4); `decision/phases` says when each arrives.
