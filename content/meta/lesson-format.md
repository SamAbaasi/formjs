---
id: meta/lesson-format
title: How a lesson is written (format and checks)
kind: meta
status: decision
order: 2
summary: "The Markdown format of a lesson: frontmatter with its lab and its steps, the check kinds the lesson page runs against the real form, and the writing rules."
keywords: [lesson, format, lab, steps, checks, frontmatter, track, book]
sources:
  - type: decision
    ref: "Field Guide blueprint §5 (Learning flows B and C) and §6 S2 (Lesson with a lab beside it)"
  - type: decision
    ref: "Field Guide blueprint §7 (Curriculum: 71 lessons in 10 parts)"
related: [agents, guide/curriculum]
---

# How a lesson is written

A lesson is one Markdown file in `content/lesson/`. The site shows it at `/book/<slug>` with its **lab** beside the text. Agents read the same file at `/docs/lesson/<slug>.md`.

## Frontmatter

```yaml
id: lesson/33-required-static-to-fx      # "lesson/" + slug; the slug starts with the lesson number
title: "Required: from static to fx"
kind: lesson
status: verified-against-source           # or article-differs-source-wins, decision
order: 33                                 # the lesson number from guide/curriculum
part: 5                                   # the book part
tracks: [fx]                              # learning paths: fx = "Add an fx property", feel = "FEEL at runtime"
minutes: 8                                # reading + doing time
summary: "One sentence."
keywords: [...]
sources: [...]                            # same rules as every doc: source files with line ranges, articles, samples, decisions
related: [reference/fx-toggle-pattern]
lab: { ... }                              # see "Labs"
steps: [ ... ]                            # see "Steps and checks"
```

## Labs

| `lab.type` | What the reader gets | Keys |
|---|---|---|
| `studio` | The real Properties Panel and the live preview, with a field picker instead of the full canvas (the canvas is one click away). Buttons: Undo, Redo, Submit, Reset values, Open in Studio. | `sample`, `mode` (`extended` or `standard`), `select` (field key selected at start), `fields` (keys shown in the picker; default all) |
| `feel` | The FEEL playground: typed context (an object value is edited key by key; "edit as JSON" adds keys or sets a number), expression, result, linter, truth table. | `example` (an id from `reference/feel-examples`, e.g. `E01`), or `expression` + `context` (an object of values; field types are guessed from the values), or `sample` (the fields of a Studio sample) |
| `inspector` | The Form Logics lab: every rule, its result and the effective state ("Why is this field locked?"). Buttons: form editable / read-only, Status open / closed (when the form has a `status` field), Submit (refused on a read-only form, as Form.js refuses it). | `sample` (default the starter) |
| `compare` | The same form side by side: Standard (official modules only) and Extended (with Form Logics). Values are mirrored between the two; each side has its own Submit and shows the data it sends. | `sample`, `select` (the field to watch) |
| `build` | A workshop: the reader makes choices and the lab builds the real modules from them, runs them in the editor and the viewer, shows the generated files and downloads them as a zip. Two kits. **component** (the default): a Rating field; views Preview, Canvas, Palette, Code. **evaluator** (`kit: evaluator`): a Compute evaluator on an order form (Quantity, Unit price, VAT, Total); views Preview, Canvas, Files; a status line with runs, writes and passes for the last edit; a loop is stopped after 25 runs and reported. | `kit` (`component` or `evaluator`), `start` (the choices it starts with). Component choices: `type`, `label`, `group`, `keyed`, `emptyValue`, `style`, `registerIn`, `panelGroup`. Evaluator choices: `property`, `expression`, `trigger` (`changed`, `import`), `guard` (`equal`, `none`), `passes` (`stable`, `one`), `onError` (`keep`, `clear`) |

`sample` is a Studio sample id (`starter-service-request`, `incident-work-step`, `field-visit-accept`, `change-request-scoping`, `notification-recipients`) or a lesson sample from `src/samples/lessons/`.

## Steps and checks

Each step is a short instruction. Its `check` is run against the **running form**, not against clicks, so any way of reaching the state counts. A step without `check` is a reading step; the reader marks it done (it also counts as done once a later step passes).

Steps pass in order: a checked step passes only after every checked step before it. **A check must be false when the lab opens**, so the reader's action is what makes it pass. To point at something that is already true ("the result is `true`", "this field is disabled"), use a reading step without `check`. The lesson tests fail when the first checked step already passes on load. Mind `lab.select`: a `selected` check for the field the lab selects at start passes at once.

```yaml
steps:
  - title: "Switch Required on"
    text: "In **Form Logics**, turn on **Required**."
    check: { kind: schema, field: resolution, path: validate.required, equals: true }
```

| `check.kind` | Passes when | Keys |
|---|---|---|
| `selected` | the field is selected in the editor | `field` |
| `schema` | a key of the field in the editor's schema has a value | `field`, `path` (dot path), and one of `equals`, `present: true`, `absent: true` |
| `data` | the preview's data has a value | `field`, `equals` |
| `submitErrors` | the reader's last Submit reported an error for the field, or none (false until the reader submits) | `includes` or `excludes` (a field key) |
| `state` | the field's effective runtime state | `field`, `property` (`required`, `readonly`, `disabled`, `hidden`), `equals` (true or false); in a compare lab, `side` (`extended`, the default, or `standard`) |
| `feelResult` | the playground's result equals a value | `equals` |
| `feelExpression` | the playground's expression contains a text | `includes` |
| `feelClean` | the expression parses and the trap linter finds nothing | — |
| `build` | a value of the build lab: a choice, or (evaluator kit) a stat of the last edit | `path`, `equals`. Component paths: the component choices. Evaluator paths: the evaluator choices, `runs`, `writes`, `passesRun`, `loopStopped`, `ruleError` |
| `palette` | the editor's Palette shows an entry with this label (component kit) | `includes` |
| `labError` | the lab shows an error containing this text, or none | `includes`, or `absent: true` |

## Writing rules

- Plain, short English. One idea per lesson. Steps say exactly what to click or type.
- Source wins: every fact about the extension cites `src/formjs/...#Lx-Ly` in `sources` or inline; facts about Form.js itself cite the upstream file.
- Neutral names only (see `decision/naming-and-privacy`).
- Body sections: a short intro, "What you will do", the explanation with small code blocks, "What to remember" (3 bullets), and "Next".
