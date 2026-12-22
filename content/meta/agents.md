---
id: agents
title: Docs for AI agents
kind: meta
status: decision
summary: How agents should read, search and cite these docs, and where every piece comes from.
order: 0
sources:
  - type: decision
    ref: "Field Guide blueprint §15 (Docs for AI agents)"
  - type: review
    ref: "Blueprint review (approved)"
---

# Docs for AI agents

Every page of this site is also published as plain Markdown, so an agent can read it, search it and quote it. People and agents read **the same files**.

## Where to start

| File | What it is |
|---|---|
| `/llms.txt` | Short index of every doc, grouped by kind ([llmstxt.org](https://llmstxt.org) format). |
| `/llms-full.txt` | All docs in one file. Each doc starts with a comment line naming its id, kind, status and Markdown URL. |
| `/docs/<id>.md` | One doc, with its YAML frontmatter (title, kind, status, **sources**, related). |
| `/docs/index.json` | Machine index: id, title, kind, status, summary, headings, keywords, sources, related. |
| `/docs/search.json` | Heading-level text chunks (`{id, doc, heading, text}`) for keyword search. |

## Where every claim comes from

Each doc lists its `sources` in its frontmatter. Every origin is listed once in `meta/sources`. A source has a `type`:

- `source` — a file in the original Form.js extension code, with line numbers (`src/formjs/…#L40-L72`). The code is the source of truth. The files with neutral names are public: put `https://github.com/SamAbaasi/formjs/blob/main/original/` in front of the ref. Refs marked "(Field Guide)" are files of this repository: use `https://github.com/SamAbaasi/formjs/blob/main/`.
- `article` — one of the 23 articles of the series *Extending bpmn-io Form-JS Beyond Its Limits*, with its link.
- `sample` — a real production form, rebuilt with every company, product and person name replaced. Only the neutral id is given.
- `decision` — a decision recorded in the Field Guide blueprint.
- `upstream` — bpmn-io Form.js, the properties panel or feelin documentation or code.
- `test` — a test in this repository that checks the claim.
- `review` — a review of the plan or the code.

## Status

- `verified-against-source` — checked against the code.
- `article-differs-source-wins` — an original article kept for history; read its *Corrections from the source* box and trust that.
- `original-article` — an original article that matches the source.
- `planned` — described but not built yet.
- `decision` — a choice the project made, with its reason.

## Rules for agents

1. Answer from these docs and cite the doc id and its sources.
2. If an article and the source disagree, the source wins; say so.
3. Never guess schema keys: they are listed in the reference docs.
4. Use the neutral names ("record", not the original domain word); a source path that carries the old word is masked, with the masked part in parentheses.
5. Field Guide code is MIT. bpmn-io Form.js is under the bpmn.io license; its watermark must stay visible.
