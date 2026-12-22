---
id: reference/feel-engine-and-fallbacks
title: FEEL engine and the JavaScript fallbacks
kind: reference
group: "FEEL"
group_order: 1
status: verified-against-source
summary: The source evaluates FEEL with feelin through a small FeelEngine wrapper, but 12 live code paths (plus 2 orphans) re-run the same text as JavaScript with new Function or eval when FEEL throws or returns null; this doc lists every site, the null-versus-error rule of each, why FEEL text breaks as JavaScript, and why the Field Guide is FEEL-only.
keywords: [FeelEngine, feelin, new Function, eval, JavaScript fallback, FEEL null, SyntaxError, CSP, unsafe-eval, XSS, FEEL only, _looksLikeJavaScript, truthiness]
sources:
  - type: source
    ref: "src/formjs/extention/FeelEngine.js#L1-L53"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/DisabledEvaluator.js#L161-L244"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/ReadonlyEvaluator.js#L88-L134"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/RequiredEvaluator.js#L245-L322"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/HideEvaluator.js#L185-L259"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/PersistentEvaluator.js#L208-L282"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/ShowLatestValueEvaluator.js#L205-L279"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/BindingEvaluator.js#L526-L634"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/LatestBindingEvaluator.js#L235-L280"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js#L991-L1053"
  - type: source
    ref: "src/formjs/utils/conditionalRules.js#L113-L184"
  - type: source
    ref: "src/formjs/components/FormStaticSelectDropdown/FormStaticSelectDropdown.tsx#L45-L107"
  - type: source
    ref: "src/formjs/components/FormStaticTable/FormStaticTable.tsx#L182-L191"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/FeelValidator.js#L189-L210"
  - type: source
    ref: "src/formjs/logics/Useformlogicengine1.ts#L541-L563"
  - type: upstream
    ref: "feelin 4.6.0 (field-guide/node_modules): unknown name → null, number = string → null, some syntax errors throw, others return null"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer 1.21.2 dist/index.es.js#L15 (form-js itself evaluates with @bpmn-io/feelin, not feelin)"
  - type: article
    ref: "A3 FEEL at runtime"
    note: "source wins (blueprint §8): no shared base class; boolean rules fall back to JavaScript when FEEL returns null"
  - type: decision
    ref: "Field Guide blueprint §3 (FEEL only) and §10 (behaviour we change on purpose)"
related: [reference/feel-context, reference/known-risks, reference/evaluator-disabled, reference/evaluator-readonly, reference/evaluator-required, reference/evaluator-binding, reference/evaluator-latest-binding, reference/feel-traps, article/03-feel-at-runtime]
---

# FEEL engine and the JavaScript fallbacks

The source runs schema expressions with [feelin](https://github.com/nikku/feelin). Most evaluators first try FEEL. When FEEL fails, they run the **same text again as JavaScript** with `new Function`. This doc lists every place that does this, so a reader knows exactly which rules are FEEL and which are not.

**Names.** The record autofill evaluator is called RecordAutoFill here; its source file name is in the ref paths.

## At a glance

| Fact | Ref |
|---|---|
| `FeelEngine.js` is a 53-line wrapper: `evaluate(type, expression, context)` and `parse(type, expression, context)` for the types `expression` and `unaryTests`, over feelin's `evaluate`, `unaryTest`, `parseExpression`, `parseUnaryTests`. An unknown type throws. It also re-exports feelin's `SyntaxError`. | `src/formjs/extention/FeelEngine.js#L1-L53` |
| There is no shared base class and no shared pipeline. Every evaluator strips a leading `=`, builds a context and calls `evaluate('expression', …)` itself. | `src/formjs/extention/FeelRuntimeEvaluator/DisabledEvaluator.js#L161-L196`, `src/formjs/extention/FeelRuntimeEvaluator/ReadonlyEvaluator.js#L88-L116` |
| The extension uses the npm package `feelin` (pinned `^4.5` in the source project). form-js 1.21.2 evaluates its own expressions (`conditional.hide`, `readonly: "=…"`, `expression` fields) with `@bpmn-io/feelin`, a separate engine. | `src/formjs/extention/FeelEngine.js#L1-L6`; upstream `@bpmn-io/form-js-viewer dist/index.es.js#L15` |
| 12 live code paths can run schema text as JavaScript; 2 more sit in orphaned files. | table below |

## What feelin returns (checked with feelin 4.6.0)

These results decide when a fallback fires.

| Expression | Context | feelin result |
|---|---|---|
| `foo` | `{}` | `null` (unknown names are `null`, they do not throw) |
| `foo = "x"` | `{}` | `false` |
| `a = "5"` | `{ a: 5 }` | `null` (number compared with string) |
| `a > 1` | `{ a: null }` | `null` |
| `a != "x"` | `{ a: null }` | `true` |
| `a === 1` | `{ a: 1 }` | `null` (no exception) |
| `(`, `a +`, `if a then` | any | throws `SyntaxError` |
| `a && b`, `a \|\| b`, `(() => 1)()` | any | throws `SyntaxError` |

So "invalid" FEEL sometimes throws and sometimes quietly returns `null`. Upstream: feelin 4.6.0 in `field-guide/node_modules`, probed directly.

## Every dynamic-code site

"FEEL null → JS" means a successful FEEL result of `null`/`undefined` also triggers the fallback.

| # | Site | When JS runs | JS wrapper | Status | Ref |
|---|---|---|---|---|---|
| 1 | DisabledEvaluator | FEEL throws **or** returns `null`/`undefined` | `new Function(...keys, "'use strict'; try { return (expr) } catch { return false }")` | live | `src/formjs/extention/FeelRuntimeEvaluator/DisabledEvaluator.js#L174-L191`, `#L205-L229` (call at `#L221`) |
| 2 | ReadonlyEvaluator | throws or `null`/`undefined` | `new Function(...keys, "'use strict'; return (expr);")`, outer try → `false` | live | `src/formjs/extention/FeelRuntimeEvaluator/ReadonlyEvaluator.js#L95-L115` (call at `#L107`) |
| 3 | RequiredEvaluator | throws or `null`/`undefined` | same as Disabled | live | `src/formjs/extention/FeelRuntimeEvaluator/RequiredEvaluator.js#L256-L270`, `#L284-L307` (call at `#L299`) |
| 4 | HideEvaluator | throws or `null`/`undefined` | same as Disabled | live | `src/formjs/extention/FeelRuntimeEvaluator/HideEvaluator.js#L185-L212`, `#L222-L245` (call at `#L237`) |
| 5 | PersistentEvaluator | throws or `null`/`undefined` | same as Disabled | live | `src/formjs/extention/FeelRuntimeEvaluator/PersistentEvaluator.js#L208-L235`, `#L245-L268` (call at `#L260`) |
| 6 | ShowLatestValueEvaluator | throws or `null`/`undefined` | same as Disabled | live | `src/formjs/extention/FeelRuntimeEvaluator/ShowLatestValueEvaluator.js#L205-L232`, `#L242-L265` (call at `#L257`) |
| 7 | BindingEvaluator | FEEL **throws** only, or the text *looks like* JS (starts with `(()`, `(function`, `(async`, `function`, `async function`, `async ()`, `async(`); a FEEL `null` is kept | `new Function('__ctx__', prelude + "try { return (expr) } catch { return undefined }")`, one `const k = __ctx__["k"]` per identifier-safe key; temporals passed as form strings | live | `src/formjs/extention/FeelRuntimeEvaluator/BindingEvaluator.js#L526-L569`, `#L583-L634` (call at `#L617`) |
| 8 | LatestBindingEvaluator | FEEL throws or returns `undefined`; a FEEL `null` is kept | `new Function(...keys, "'use strict'; try { return (expr) } catch { return null }")` | live | `src/formjs/extention/FeelRuntimeEvaluator/LatestBindingEvaluator.js#L251-L280` (call at `#L272`) |
| 9 | RecordAutoFill evaluator | throws or `null`/`undefined` | like Disabled, catch → `undefined` | live | `src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js#L991-L1021`, `#L1030-L1053` (call at `#L1045`) |
| 10 | `utils/conditionalRules.js` (radio/checklist rules) | FEEL **throws** only; a FEEL result is turned into `!!result` | like Disabled | live | `src/formjs/utils/conditionalRules.js#L113-L184` (call at `#L169`) |
| 11 | `FormStaticSelectDropdown` (static dropdown rules) | FEEL throws only | like Disabled | live | `src/formjs/components/FormStaticSelectDropdown/FormStaticSelectDropdown.tsx#L45-L107` (call at `#L98`) |
| 12 | `FormStaticTable` (`table_config.conditional_rules`) | **always** — no FEEL attempt at all | `new Function(...Object.keys(data), "return " + expr)`, no `'use strict'`; try/catch → `false` | live | `src/formjs/components/FormStaticTable/FormStaticTable.tsx#L182-L191`, used at `#L254-L266` |
| — | `FeelValidator` | like Disabled | `new Function` | orphan (never registered) | `src/formjs/extention/FeelRuntimeEvaluator/FeelValidator.js#L189-L210` (call at `#L204`) |
| — | `Useformlogicengine1.ts` | always | `eval()` after a regex rewrite of field names | orphan (no importer) | `src/formjs/logics/Useformlogicengine1.ts#L541-L563` (call at `#L559`) |

The vendored properties panel (`propertiesPanel.js`) contains no `new Function` or `eval`. `src/formjs/propertiesPanel.js#L1-L4420`

## How the result becomes a boolean

After FEEL or JS, each boolean evaluator converts the value with its own `_interpretAsBoolean`. They differ:

| Evaluator | `true`/`false` | string | number | other | Ref |
|---|---|---|---|---|---|
| Disabled, Hide, Persistent, ShowLatestValue | as is | `"true"` → true, `"false"` → false, **any other non-empty string → true** | `!== 0` | false | `src/formjs/extention/FeelRuntimeEvaluator/DisabledEvaluator.js#L231-L244`, `src/formjs/extention/FeelRuntimeEvaluator/HideEvaluator.js#L247-L259` |
| Required | as is | same as Disabled | `!== 0` | `!!value` (objects, lists → true) | `src/formjs/extention/FeelRuntimeEvaluator/RequiredEvaluator.js#L309-L322` |
| Readonly | as is | **only** `"true"` → true | `!== 0` | false | `src/formjs/extention/FeelRuntimeEvaluator/ReadonlyEvaluator.js#L127-L134` |

## Why FEEL text breaks as JavaScript

| FEEL text | As JavaScript | Effect | Ref |
|---|---|---|---|
| `a and b`, `x or y`, `not(x)` with `in` | syntax error when the function is built | caught → `false` (Binding: `undefined`) | `src/formjs/extention/FeelRuntimeEvaluator/DisabledEvaluator.js#L225-L228` |
| `status = "closed"` | an **assignment** to the parameter `status` | returns `"closed"`, a non-empty string → **true** in Disabled/Hide/Required/Persistent/ShowLatest | `src/formjs/extention/FeelRuntimeEvaluator/DisabledEvaluator.js#L211-L222`, `#L234-L238` |
| same, in Binding | assignment to a `const` | throws inside the body → `undefined`, nothing is written | `src/formjs/extention/FeelRuntimeEvaluator/BindingEvaluator.js#L613-L626`, `#L164-L167` |
| a key such as `2g_site_count` | an invalid parameter name | the whole function fails to build → `false` | `src/formjs/extention/FeelRuntimeEvaluator/DisabledEvaluator.js#L205-L229` |

A worked case, run against the real `DisabledEvaluator` and `FeelContextProvider` files with feelin 4.6.0:

- Rule `=code = "007"` on a text field `code`. The context turns `"007"` (or `"123"`) into a number (see `reference/feel-context`).
- FEEL compares a number with a string and returns `null`.
- The fallback runs `code = "007"` as JS: an assignment that returns `"007"`.
- Disabled reads the non-empty string as `true`. **The field is disabled for every value of `code`.** Readonly, which accepts only `"true"`, gives `false` for the same rule.

The fallback exists for older schemas that hold JavaScript (for example a date-difference IIFE as a Binding). The Binding test file covers that case. `src/formjs/extention/BindingEvaluator.date.test.ts#L45-L93`

## Why the Field Guide removes them (decision)

- **Security.** Schema text from a form author runs as page JavaScript with access to the page. If schemas can come from someone else (import, shared samples, a reader's own form), this is a script-injection path.
- **CSP.** `new Function` and `eval` need `unsafe-eval` in a Content-Security-Policy. A static site should not need it.
- **Correctness.** A FEEL `null` is a valid answer ("unknown"), but most evaluators treat it as failure and re-run the text in another language with other rules (assignment, `&&`, string truthiness). The `"007"` case above shows the result.
- **Decision:** the public site runs **FEEL only**, through feelin. No JavaScript evaluation of anything a reader types or imports. All 12 live sites are rebuilt FEEL-only, with one truthiness rule for all evaluators. (Blueprint §3 "FEEL only", §10 "Behaviour we change on purpose".)
- Date-difference logic that older schemas wrote as a JS IIFE can be written in FEEL. For example, `floor((date and time(b) - date and time(a)) / duration("PT1M"))` gives the minutes between two date-time strings (checked with feelin 4.6.0: `150` for 10:00 → 12:30). See `reference/feel-examples`.
