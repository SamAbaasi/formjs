# The guide on your computer, answered by your own ChatGPT

It runs on this computer only (`127.0.0.1`). How to get it, with or without Node, is on the page [Your own ChatGPT or Claude](https://samabaasi.github.io/formjs/docs/chatgpt).

```bash
npx -y https://github.com/SamAbaasi/formjs/releases/download/local-v0.1.1/formjs-field-guide-local.tgz
```

The browser opens. The guide answers by itself first, and your ChatGPT only what the guide cannot. Choose **Ask**, then **Continue with ChatGPT**. You sign in on the page of OpenAI, not here.

- **Plan:** by the documentation of OpenAI, ChatGPT Go, Plus, Pro or Business. Answers count toward that plan. You can set a limit at <https://chatgpt.com/settings/usage>.
- **What is sent to OpenAI:** your question, up to four questions that ChatGPT answered before in this chat, with the answers, the address of the page of the guide you are on, and what the tools read from the opened form when ChatGPT asks for it: labels, keys, options, limits, default values, rules and the texts in the form. In “Add a rule” nothing is sent before you press **Ask ChatGPT**.
- **What stays here:** the sign-in, in `~/.config/formjs-field-guide/chatgpt.json`, readable for you only. **Sign out** ends it here and at OpenAI; the e-mail address and the number of the account stay in the file until you delete it. Any program that runs under your name on this computer could read that file, as with other programs that keep a sign-in.
- **Rules** that ChatGPT writes are checked by the guide before there is a button to add them.
- Without a sign-in, or when the limit is reached, the guide answers by itself as on the site.

## From the source

```bash
npm ci && npm ci --prefix mcp
node local/build.mjs          # local/dist: start.mjs, site/, licenses.txt
node local/dist/start.mjs
```

| File | What it does |
|---|---|
| `start.mjs` | starts the server and opens the browser |
| `server.mjs` | serves the guide on `127.0.0.1` and refuses questions from other pages |
| `account.mjs` | Sign in with ChatGPT, and the file with the tokens |
| `model.mjs`, `instructions.ts` | the question to ChatGPT, and what it is told |
| `tools.ts` | the tools of the guide that ChatGPT may use |
| `pack.mjs` | makes the files of the release |

Tests, with a made-up OpenAI on this computer: `node local/test/local.test.mjs` and `node local/test/browser.mjs`. The environment variables `FIELD_GUIDE_TEST_*` are for them; only an address at `127.0.0.1` is taken.

A release is made by the workflow [local.yml](../.github/workflows/local.yml): it builds the files from this repository, tries them on macOS and Windows, and attests where they come from.
