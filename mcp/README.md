# Form.js Field Guide as an MCP server

Search and read the guide, list the fields of a `.form` file, check a FEEL rule on it, run cases, and add a checked rule. It runs on your computer over stdio; nothing is stored, and forms are not sent anywhere. The docs are read from the public site, or from a folder when `FIELD_GUIDE_DOCS` is set.

How to connect it: [Docs for AI agents](https://samabaasi.github.io/formjs/agents).

```bash
npm ci && npm ci --prefix mcp      # once, in the root of the repository
npm test --prefix mcp              # builds mcp/dist/formjs-field-guide.mjs and calls every tool
```

The checks are the same code the site uses (`src/assistant`, `src/formjs`), so an answer here and an answer in **Ask** agree.
