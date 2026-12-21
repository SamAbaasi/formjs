---
id: decision/ai-assistant
title: AI help without a hosted AI chat
kind: decision
status: decision
summary: "The Field Guide does not host an AI chat. Readers get a deterministic rule builder, FEEL validator, trap linter and truth tables, a \"Copy prompt for your AI\" button and llms.txt, and optionally a chat with their own model (local Ollama or their own Anthropic key) that may only propose FEEL, which our code parses and tests on the real form."
keywords: [AI assistant, chat, LLM, local model, Ollama, OLLAMA_ORIGINS, qwen2.5-coder, BYOK, Anthropic, claude-haiku-5-5, prompt, llms.txt, rule builder, FEEL validator, trap linter, truth table, MCP, WebMCP, WebLLM]
order: 9
sources:
  - type: decision
    ref: "Field Guide blueprint §13 (Not in v1: AI assistant needs a server, keys, consent and redaction)"
  - type: decision
    ref: "Field Guide blueprint §15 (Docs for AI agents; later: MCP server)"
  - type: review
    ref: "AI-assistant options review, 21 Dec 2026 (owner's question: a chat box that helps write and test form rules at the lowest cost)"
related: [decision/not-in-v1, decision/docs-for-agents, agents, reference/feel-examples, reference/feel-traps, reference/schema-keys, reference/feel-context]
---

# AI help without a hosted AI chat

**Question.** A reader uploads a form and wants help in their own words: "make this field required when…". The help should write the FEEL, test it on the form, and fix it, at the lowest cost and ideally without an outside AI service.

**Decision.** No hosted AI chat. Most of the need is met by deterministic tools that cost nothing. An optional chat uses the **reader's own** model, and the model may only propose FEEL; our code checks every proposal on the real form.

## 1 · Deterministic tools first (no model)

| Tool | What it does |
|---|---|
| Rule builder | Pick a field, a property (hide, required, read only, disabled, binding…) and conditions from the form's own fields and their options. It writes the FEEL. |
| FEEL validator | Parses the expression with feelin and shows the error with its position. |
| Trap linter | Flags the patterns in `reference/feel-traps`: `x not in (...)`, list equality, `contains()` on a list, `date()` on date-times, comparisons with a value no option has, JavaScript in an fx field, digit-first keys, a double `=`. |
| Truth table | Runs the rule against generated cases (each option, empty, `null`) on the real form and shows the result per case. |

## 2 · "Copy prompt for your AI" and llms.txt

A button copies a prompt for any chat assistant the reader already uses. It contains the form's field keys, types and the values of the options, the property being written, the reader's sentence, and links to `llms.txt` and the relevant docs (`reference/schema-keys`, `reference/feel-context`, `reference/feel-traps`). The reader pastes the answer back; the validator, linter and truth table check it. The site sends nothing.

## 3 · Optional chat with the reader's own model

Off by default. The reader chooses one:

| Option | How it connects | Notes |
|---|---|---|
| Local model | An OpenAI-compatible endpoint on the reader's machine, e.g. Ollama with `qwen2.5-coder:7b` at `http://localhost:11434/v1`. | Free and private. The browser can call it only if `OLLAMA_ORIGINS` allows the site's origin. |
| Bring your own key | The Anthropic Messages API called from the browser with the reader's key, model `claude-haiku-5-5` (small and cheap). | The key stays in the reader's browser session; there is no server of ours to see it. Direct browser calls need Anthropic's browser-access header. |

## 4 · Rules for any model

1. **The model only proposes FEEL** (one expression for one property). It never edits the schema or runs code.
2. **Our code checks every proposal:** parse it with feelin, lint it, run the truth table on the real form.
3. **If a check fails,** the error and the failing case go back to the model. **At most 3 retries**, then the reader sees the best attempt and the errors.
4. **Send only what is needed:** field keys, field types and the values of the options. No labels, no form data, no names.
5. The reader applies the result with one click, as one undoable change.

## Why

- A hosted chat needs a server, API keys, consent and redaction of form content (blueprint §13). The static site has no server.
- The deterministic tools give exact answers for most rules, cost nothing and work offline.
- Checking every proposal on the real form makes a small or local model good enough: the model guesses, the code decides.

## Later

- An MCP server with `search_docs` and `get_doc` over the same Markdown files (blueprint §15).
- WebMCP, so an agent in the reader's browser can call the site's tools (rule builder, validator, truth table).
- WebLLM, to run a small model inside the browser with no install.
