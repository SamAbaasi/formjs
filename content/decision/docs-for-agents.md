---
id: decision/docs-for-agents
title: Docs for agents (one source, two readers)
kind: decision
status: decision
summary: "Every lesson, article, reference page and decision is written once as Markdown with a frontmatter header; the site renders it for people and agents read the same files through llms.txt, llms-full.txt, /docs/<id>.md, index.json and search.json, each with its sources."
keywords: [agents, AI, llms.txt, llms-full.txt, Markdown, frontmatter, sources, index.json, search.json, citations, status, MCP server]
order: 7
sources:
  - type: decision
    ref: "Field Guide blueprint §15 (Docs for AI agents)"
  - type: decision
    ref: "Field Guide blueprint §14 phase 1 (Markdown content pipeline)"
  - type: review
    ref: "Blueprint review (approved after one round of fixes)"
related: [agents, meta/sources, decision/naming-and-privacy, decision/testing-rule, decision/ai-assistant]
---

# Docs for agents

One content source, two readers. Every lesson, article, reference page and decision is written once, as Markdown with a small header. The site renders it for people; agents read the same files as plain text, search them and cite them. Every piece says where it came from.

## What agents can open

| Path | Content |
|---|---|
| `/llms.txt` | Short index of everything, grouped by kind ([llmstxt.org](https://llmstxt.org) format). |
| `/llms-full.txt` | All docs in one file; each starts with a comment line naming its id, kind, status and Markdown URL. |
| `/docs/<id>.md` | Each doc as Markdown, frontmatter kept. |
| `/docs/index.json` | id, title, kind, status, summary, URL, headings, keywords, sources, related. |
| `/docs/search.json` | Small heading-level text chunks for keyword search. |

Every HTML doc page shows its sources and links its Markdown copy.

## The header

Each file's frontmatter lists:
- `id`, `title`, `kind` (guide, lesson, article, reference, sample, decision, meta) and `summary` + `keywords` for search.
- `status`: `verified-against-source`, `article-differs-source-wins`, `original-article`, `community-reported`, `planned` or `decision`.
- `sources`: each with a `type` — a source file and lines (`src/formjs/…#L40-L72`), an article (number + dev.to link), a renamed sample (neutral id only), a decision in the blueprint, an upstream package, a test or a review.
- `related`: ids of other docs. The build fails if one does not exist.

`docs/index.json` adds `file`: the Markdown file in the repository, for the link "Improve this page".

`meta/sources` lists every origin once. `agents` explains how to read and cite.

## What goes in

All 23 articles (original text, with a "Corrections from the source" box where they differ) · every lesson · the reference (schema keys, events, services, evaluators, FEEL context) · the 20 FEEL examples and their traps · the samples · the decisions and the review results · the test results. Private names never go in: the privacy check runs on the docs before every build (`decision/naming-and-privacy`).

## Build

`npm run content` (`scripts/build-content.mjs`) reads `content/**/*.md`, validates the headers and writes everything into `public/`. It fails on a missing source, an unknown kind, status or source type, a duplicate id, or a `related` id that does not exist.

## Later (not v1)

A tiny MCP server with `search_docs` and `get_doc` over the same files, so an agent can use the docs as a tool. See `decision/ai-assistant`.
