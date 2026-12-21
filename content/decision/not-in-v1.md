---
id: decision/not-in-v1
title: Not in v1
kind: decision
status: decision
summary: "What the first version leaves out and why — AI assistant, free code execution, CLI and npm packages, CI-built ZIP exports, a full BPMN modeler, accounts and sync, dark theme and other locales."
keywords: [not in v1, scope, AI assistant, sandbox, free code, CLI, npm package, ZIP export, BPMN modeler, accounts, IndexedDB, dark theme, locale]
order: 4
sources:
  - type: decision
    ref: "Field Guide blueprint §13 (Not in v1)"
  - type: decision
    ref: "Field Guide blueprint §2 (Specs & handoffs: platform extras move to Not in v1)"
related: [decision/scope-and-audience, decision/phases, decision/ai-assistant, decision/docs-for-agents]
---

# Not in v1

These items come from the earlier platform spec. They are not dropped forever; they wait until the learning core works.

| Feature | Why it waits | What v1 does instead |
|---|---|---|
| AI assistant | Needs a server, keys, consent and redaction. | The deterministic "Why is this field locked?" inspector covers most of the need. See `decision/ai-assistant` for the later plan. |
| Running code the reader writes freely | Needs a sandboxed runner on a separate origin. | Readers edit trusted templates and change config and FEEL, which is safe. |
| CLI and npm packages | Only after the public API of the modules settles. | Copy per file, and a project ZIP. |
| ZIP exports built and tested in CI | Needs a CI build of every export. | Exports are the same files the lab runs. |
| Full BPMN modeler and task-engine simulation | Large, and not needed to learn forms. | One read-only diagram of the incident flow (Report → Work → Confirm), with the form linked to each task and the variables it passes on. |
| Accounts, sync, IndexedDB workspaces, EPUB/print | Not needed to learn. | Progress is kept in `localStorage`. |
| Dark theme, other locales | Content must be stable first. | The layout is ready for both. |

Also left out of the rebuild: orphaned source files (unused table variants, duplicate providers, the old logic engine, a broken viewer component). They are listed once in the architecture lesson as "dead code we found" (blueprint §9). See `reference/known-risks`.
