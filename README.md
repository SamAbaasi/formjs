# Form.js Field Guide

Learn to extend [bpmn-io Form.js](https://bpmn.io/toolkit/form-js/) with the real editor in front of you: custom components, fx (toggle-or-FEEL) properties, FEEL at runtime, runtime evaluators and FieldLock.

- **Studio** (`/studio`): the real FormEditor, Properties Panel and a live Form preview. Bottom tabs show Schema, Diff, Input, Output, Context, Runtime state, Events and Code. *Standard* loads only official Form.js modules; *Extended* adds Form Logics.
- **Check** (`/check`): open a form, see its mistakes and repair them, and click a field to learn why it is hidden, locked or refused.
- **Logic lab** (`/logic`): "Why is this field locked?"
- **Docs** (`/docs`): Markdown docs: 71 lessons, common issues, 23 articles with corrections from the source, reference pages with source line refs, decisions and samples.

- **The book**: all lessons and common issues as one free PDF, in [Releases](https://github.com/SamAbaasi/formjs/releases/latest) and on [Leanpub](https://leanpub.com/formjs-extensions). Build it with `npm run content && npm run book` (needs Chrome, python3 and pypdf).

## The code

- [`src/formjs`](src/formjs): the extension code the site runs. Components, evaluators, FieldLock and properties-panel entries, typed and tested. Start here to copy something.
- [`original`](original): the production code the lessons and articles cite, with neutral names, for reading.

## With your own ChatGPT or Claude

The chat of the guide answers by itself in the browser. The folder [`local/`](local/README.md) holds a small program for your own computer, in which your own ChatGPT plan answers what the guide cannot. The folder `mcp/` holds a server that gives Claude and other assistants the tools of the guide. How to start them, and what is sent where: [Your own ChatGPT or Claude](https://samabaasi.github.io/formjs/docs/chatgpt).

## For AI agents

Every doc is also published as plain text: `/llms.txt` (index), `/llms-full.txt` (everything), `/docs/<id>.md` (one doc with its frontmatter), `/docs/index.json` and `/docs/search.json`. Each doc lists its `sources` (source file + lines, article, sample, decision) and a `status`. See [`content/meta/agents.md`](content/meta/agents.md).

## Run

```bash
npm install
npm run dev          # http://localhost:5173
npm run build        # docs + type check + production build (BASE_PATH=/formjs/ for GitHub Pages)
```

## Tests (all headless, all local)

```bash
npm run test:unit    # Vitest: FEEL context, FieldLock, evaluators, fx switching, tools, 82 FEEL truth-table cases
npm run test:e2e     # Playwright (installed Chrome): scenarios, seeded monkey, region isolation, layout, axe, visual
npm run privacy      # no private names in code, samples or docs (hash-based)
```

- One line per failure; details in `test-results/summary.json`.
- Replay a monkey run: `MONKEY_SEED=123 MONKEY_MS=30000 npx playwright test monkey`.
- Approve a new design: `npx playwright test visual --update-snapshots`.

## Add something

Found a form-js problem that has no page, a mistake, or a topic worth an article? Fill in [a short form](https://github.com/SamAbaasi/formjs/issues/new/choose), click **Improve this page** on any page, or write a page: `npm run new:issue -- "Title"`. [CONTRIBUTING.md](CONTRIBUTING.md) explains it step by step, also for maintainers.

## Licence

The site's own code and content: MIT (see `LICENSE`). The PDF book, by Saman Abbasi: text under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), code in it under MIT. bpmn-io Form.js is under the [bpmn.io license](https://bpmn.io/license/); its watermark stays visible.

---

Made with love by Sami · *"The zakat of knowledge is spreading it."* — Imam Ali ibn Abi Talib
