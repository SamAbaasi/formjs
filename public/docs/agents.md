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

## Connect your own assistant

The guide also comes as a small [MCP](https://modelcontextprotocol.io) server: with it, your assistant can check a `.form` file, say why a field is hidden, and look things up here. It runs on your computer, next to the assistant. The forms you give it are not sent to this site; only the docs are read from here. What your assistant sends to its own model is up to that assistant.

| Assistant | How to connect |
|---|---|
| **Claude Desktop** | Download the extension [formjs-field-guide.mcpb](https://samabaasi.github.io/formjs/mcp/formjs-field-guide.mcpb). Double-click it, or open **Settings → Desktop app → Extensions → Manage → Advanced settings**, choose **Install Extension…** and pick the file ([Claude describes it here](https://support.claude.com/en/articles/10949351-getting-started-with-local-mcp-servers-on-claude-desktop)). Nothing else to install. |
| **VS Code** | [Add it to VS Code](vscode:mcp/install?%7B%22name%22%3A%22formjs%22%2C%22command%22%3A%22npx%22%2C%22args%22%3A%5B%22-y%22%2C%22https%3A%2F%2Fsamabaasi.github.io%2Fformjs%2Fmcp%2Fformjs-field-guide.tgz%230.2.0%22%5D%7D). VS Code shows what it will start and asks first. |
| **Claude Code** | Run the command below. |
| **Cursor, Gemini CLI and others** | Put the entry below into their MCP settings. |

All but Claude Desktop need [Node](https://nodejs.org) 20 or newer.

```bash
claude mcp add formjs -- npx -y https://samabaasi.github.io/formjs/mcp/formjs-field-guide.tgz#0.2.0
```

```json
{ "mcpServers": { "formjs": { "command": "npx", "args": ["-y", "https://samabaasi.github.io/formjs/mcp/formjs-field-guide.tgz#0.2.0"] } } }
```

On Windows, start `npx` through `cmd`: the command is `cmd`, and `/c`, `npx` come before `-y`. The number after `#` is the version: `npx` keeps a copy for each address, so change the number to get a newer one. This page always names the newest.

Then ask in your own words, with the file at hand: "Check this form", "Why is the phone hidden when the priority is low?", "Why can this form not be sent?", "Write test cases for its rules", "Require the phone when the priority is high, and give me the changed form as a file".

| Tool | What it does |
|---|---|
| `lint_form` | The mistakes in a form: what makes Form.js refuse the file, broken rules with a repair, wrong limits, patterns, defaults and options. |
| `explain_form` | Why a field is hidden, read-only, disabled, required or refused with the values you give, and what would change it. Without a field: why the form cannot be sent. |
| `find_conflicts` | Rules that work against each other: fields nobody can ever see, required and locked at once, Hide rules that wait for each other. |
| `make_tests` | Test cases for the rules, as a list or as a Vitest file that opens the real form. |
| `check_compatibility` | What in a form needs the Form Logics extension, what plain Form.js does with it, and what to use instead. |
| `list_fields` | The fields, option values and rules of a `.form` file. |
| `check_expression` | Checks a FEEL expression, alone or as a rule on one field, and runs it for a few cases. |
| `truth_table` | Runs an expression for the cases you give. |
| `add_rule` | Returns the form with a checked rule in it. A rule with an error is refused, with the reason. |
| `search_docs`, `read_doc` | Find and read the pages of this guide. |

Your own ChatGPT plan can also answer in the chat of this guide: see [Your own ChatGPT or Claude](/docs/chatgpt).

An assistant in the browser, such as claude.ai or ChatGPT, cannot start a program on your computer, so it cannot use this server. There, use **Ask → Add a rule → Ask your own ChatGPT or Claude**: it writes a prompt to copy and checks the answer you paste back. **Check this form** in the same place runs the same checks without any assistant.

The source of the server is in the folder `mcp` of the repository.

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
- `community-reported` — sent in by a reader; nobody has checked it against the code yet.
- `planned` — described but not built yet.
- `decision` — a choice the project made, with its reason.

## Rules for agents

1. Answer from these docs and cite the doc id and its sources.
2. If an article and the source disagree, the source wins; say so.
3. If a page is `community-reported`, say that it is not checked.
4. Never guess schema keys: they are listed in the reference docs.
5. Use the neutral names ("record", not the original domain word); a source path that carries the old word is masked, with the masked part in parentheses.
6. Field Guide code is MIT. bpmn-io Form.js is under the bpmn.io license; its watermark must stay visible.
