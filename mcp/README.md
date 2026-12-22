# Form.js Field Guide as an MCP server

Check a `.form` file, find out why a field is hidden or locked, find rules that work against each other, write test cases, check and add FEEL rules, and search the guide. It runs on your computer over stdio; nothing is stored, and forms are not sent to the site. The docs are read from the public site, or from a folder when `FIELD_GUIDE_DOCS` is set.

How to connect it: [Docs for AI agents](https://samabaasi.github.io/formjs/agents).

```bash
npm ci && npm ci --prefix mcp      # once, in the root of the repository
npm test --prefix mcp              # builds mcp/dist and calls every tool, once for each file below
```

| File in `mcp/dist` | For |
|---|---|
| `formjs-field-guide.mcpb` | Claude Desktop, as an extension |
| `formjs-field-guide.tgz` | `npx -y <address>#<version>`, for every other assistant |
| `formjs-field-guide.mjs` | One file, started with `node` |

For a new version: change it in `package.json` and in `content/meta/agents.md`. The test compares the two.

The checks are the same code the site uses (`src/assistant`, `src/formjs`), so an answer here and an answer in **Ask** agree.
