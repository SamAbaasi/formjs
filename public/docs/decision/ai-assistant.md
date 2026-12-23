---
id: decision/ai-assistant
title: AI help without a hosted AI chat
kind: decision
status: decision
summary: "The Field Guide does not host an AI chat. Readers get a deterministic rule builder, FEEL validator, trap linter and truth tables, a \"Copy prompt for your AI\" button and llms.txt, and, with a small program on their own computer, answers of their own ChatGPT plan. A model may only propose FEEL, which our code parses and tests on the real form."
keywords: [AI assistant, chat, LLM, local model, Ollama, OLLAMA_ORIGINS, qwen2.5-coder, BYOK, Anthropic, claude-haiku-5-5, prompt, llms.txt, rule builder, FEEL validator, trap linter, truth table, MCP, WebMCP, WebLLM]
order: 9
sources:
  - type: decision
    ref: "Field Guide blueprint §13 (Not in v1: AI assistant needs a server, keys, consent and redaction)"
  - type: decision
    ref: "Field Guide blueprint §15 (Docs for AI agents; later: MCP server)"
  - type: source
    ref: "local/model.mjs, local/server.mjs (Field Guide)"
  - type: review
    ref: "AI-assistant options review, 21 Dec 2026 (owner's question: a chat box that helps write and test form rules at the lowest cost)"
related: [chatgpt, decision/not-in-v1, decision/docs-for-agents, agents, reference/feel-examples, reference/feel-traps, reference/schema-keys, reference/feel-context]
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

## 1b · What is built: Ask

**Ask** is the round button at the bottom right of every page (and in the top bar). It has two parts, and both run in the reader's browser without a model.

**Ask a question.** A sentence such as "require the phone when priority is high" becomes a FEEL rule with the keys and option values of the form at hand, a pasted expression is checked and repaired, and any other question is answered from these docs with a link to the page.

**It says how sure it is.** Three measures decide: how much of the question the title, keywords and summary of the page talk about, how far that page is ahead of the next one, and how well its text fits. When they are high, Ask quotes the page. When they are not, it says "I am not sure" and lists up to three pages, each with one line. When no page fits, it says that.

**It knows what was reported to form-js.** You can paste the text of a problem. Ask compares it with the titles of all issues in the [form-js project](https://github.com/bpmn-io/form-js/issues) and shows up to three that fit, with a link and "fixed in 2.2.2", "added in 2.3.0", "closed" or "still open". The version comes from the form-js changelog. The list is a file on this site, read again from GitHub at least every week, so your question still stays in the browser. If a page here is about the same report, Ask goes to the page.

We asked it the first lines of 134 real reports, without their titles. These reports were not used to set the weights. Before this change Ask answered 78 of them with a page about something else; now it does that 9 times, and for 88 of the 134 it finds the right page or the report itself. For a problem nobody has reported yet, it mostly says that it has no page.

**It is a conversation.** The next message can go on from the last rule: "also when …", "but only if …", "the same for the comment", "make it required instead", "no, by train", "undo". With an opened form, "add it" puts the rule in, and Ask answers questions about that form: "what rules are there?", "when is the reason hidden?". Like the reader below, this is a list of known ways to go on (`src/assistant/talk.ts`), not a model.

**Values and options, too.** "set the total to price times pieces", "copy the phone from the customer", "offer only A and B in the plan when …" are read as rules of their own. The page shows the expression, a table of cases and what it would replace, then "Add it". A calculated value needs the Form Logics extension; `valuesExpression` is read by Form.js itself.

**In Persian.** A message in Persian is read by a parser of its own (`src/assistant/ruleReaderFa.ts`) that builds the same rules, and the answer comes back in Persian, from right to left. The names of the fields may be in either language. The docs themselves are in English. Values and calculations are read in English only.

**Add a rule.** The reader opens a `.form` or `.json` file, or uses the form on the page.

| Step | What happens |
|---|---|
| Open | The file is parsed in the tab. It is not stored and not sent. The [Check page](/check) looks for mistakes in the whole of it. |
| Say it | One box: type the rule or speak it in your own words, or start from an example made of the form's own fields. While you type, the page offers what can come next: the fields of that form, the tests that fit them, their options. |
| Read back | The page turns it into one sentence, such as "Show Screen size only when Kind of equipment is Monitor", before anything is added. Every word with a line under it can be clicked and changed: what the rule does, the field, the test ("is" too) and the value. One message may hold several rules. If a word fits two fields, or a field is not in the form, it asks and does not guess. |
| Try | The real Form.js form runs beside the sentence: only the fields of the rule, or the whole form. The "Try" buttons put the values of each case into it. |
| Check | "More" shows the result for each value in a table, and the FEEL to copy. A rule that would hide its own source, or two fields that wait for each other, are refused. |
| Take | Add the rule, undo it, open the form in the Studio, or download the file with its formatting unchanged. |

Hide, Read only and the options of a select are written to keys that Form.js 2.3 reads itself (`conditional.hide`, `readonly`, `valuesExpression`). Required and Disabled need the Form Logics extension, and the page says so. In a list row, a field of the same row is written as `this.key`.

**How it reads a sentence.** No model is involved. A small parser (`src/assistant/ruleReader.ts`) looks for the effect, the field and the condition, and matches the words with the labels, keys and options of the form. It knows "and", "or", "not", "unless", "either … or", comparisons, dates and empty fields, and it forgives small typing errors. What it cannot place, it reports.

**The Check page.** [Check](/check) opens the same file: a form that is open in Ask is open there too. The form runs at one side, with its hidden fields in their places; the other side lists what cannot work and rules that work against each other, most of them with a repair of one click. A click on a field says why it is hidden, locked, required or refused with the values that are in the form now, and which values would change that. The page also has all rules in one list, test cases to run or to download as a Vitest file, and what plain Form.js does not know. Ask answers questions such as "check my form" or "why is the phone hidden?" in short and leads there.

The page calculates what Form.js does with the values that are in the form: which fields are hidden, read-only, disabled, required or refused, and by which rule (`src/assistant/formState.ts`). A test in this repository compares that calculation with the running form on hundreds of random forms, with and without the extension. For rules that conflict it tries the options of the fields and the values the rules name. "In all cases tried" is therefore not a proof for free text, and the page says how many cases it tried.

**Speaking** uses the browser's own speech recognition, in English or Persian. The words appear in the text box while you speak; you can change them before you send. The browser sends the sound to its own speech service, so the page says that first and starts only when the reader agrees. If the browser already has a speech pack on the device (`SpeechRecognition` with `processLocally`), the reader can choose that instead: one language, and the sound stays there. The page never downloads a pack. The button is a microphone while it is off and a red square while it is on. "Microphone on" appears only when the browser really listens, with a level that moves with the sound where the browser gives one; after five silent seconds the note says that nothing is heard, and at the end it says "Microphone off". The same note says where the sound goes, and has a link that stops using the service. In "Add a rule" the button to speak and the button to send are always there and do not move; while the microphone is on, the list of what can come next stays closed.

A speech recognizer must be told its language before it listens. Chrome accepts one microphone in two recognizers at once, so there is no language to choose: an English and a Persian one both listen, and the page shows the text of the one that understood. For English speech the Persian one writes nothing, or a few English words in Persian letters ("فون" for "phone"); for Persian speech it writes common Persian words, and those decide. When only one of the two has written something, the page waits a moment for the other one. Every sentence gets two recognizers of its own: a pause of about a second ends it, and what is said later cannot change it. So the next sentence may be in the other language. In other browsers it is English, or Persian when the text in the box is already Persian.

## 2 · "Copy prompt for your AI" and llms.txt

Under "Add a rule", **Ask your own ChatGPT or Claude** does the round trip without a server or a key:

1. The reader writes a sentence and copies a prompt. It holds the keys, types and option values of the fields, the rules that are in the form now, how to write FEEL for Form.js, and links to the relevant docs. "What is in it" shows every word.
2. The reader pastes it into the assistant they already use. The site sends nothing.
3. The reader pastes the whole answer back. The page finds the rules in it (a JSON block, a whole form, or a bare expression), repairs JavaScript habits such as `==`, checks every rule against the fields of the form, and shows a table of cases. A rule can be tried in the running form, added, and downloaded with the form.
4. When something is wrong, a second button copies the correction for the assistant: which rule, and why.

The answer is text from outside, so it is treated that way: only named properties are read, nothing in it runs except as FEEL, and it is shown as plain text (`src/assistant/roundTrip.ts`).

## 3 · Optional chat with the reader's own model

**Built: the reader's own ChatGPT plan.** A small program on the reader's computer (folder `local/`) serves the guide at `127.0.0.1` and connects **Ask** with "Sign in with ChatGPT". The guide answers first; ChatGPT gets only what the guide cannot answer, or what the reader sends with a button. It works with the tools of the MCP server, and its rules go through the same checks as every other rule. The public site has no sign-in and does not talk to that program. How to start it and what is sent: [Your own ChatGPT or Claude](/docs/chatgpt).

A Claude plan cannot be used this way: Anthropic [does not allow it](https://code.claude.com/docs/en/legal-and-compliance) for other programs. Claude gets the guide as an MCP server instead.

**Ideas, not built:**

| Option | How it connects | Notes |
|---|---|---|
| Local model | An OpenAI-compatible endpoint on the reader's machine, e.g. Ollama with `qwen2.5-coder:7b` at `http://localhost:11434/v1`. | Free and private. The browser can call it only if `OLLAMA_ORIGINS` allows the site's origin. |
| Bring your own key | The Anthropic Messages API called from the browser with the reader's key, model `claude-haiku-5-5` (small and cheap). | The key stays in the reader's browser session; there is no server of ours to see it. Direct browser calls need Anthropic's browser-access header. |

**An assistant that can start programs** (Claude Code, Claude Desktop, Cursor, VS Code) can use the guide as a local MCP server: [Connect your own assistant](/agents).

## 4 · Rules for any model

1. **The model only proposes FEEL** (one expression for one property). It never edits the schema or runs code.
2. **Our code checks every proposal:** parse it with feelin, lint it, run the truth table on the real form.
3. **If a check fails,** the error and the failing case go back to the model. **At most 3 retries**, then the reader sees the best attempt and the errors.
4. **Send only what is needed:** field keys, field types, the values of the options and the rules that are there. No data of a filled in form. A label only where the key says nothing, such as `textfield_k3x9ab`: without it no model can know which field is meant.
5. The reader applies the result with one click, as one undoable change.

## Why

- A hosted chat needs a server, API keys, consent and redaction of form content (blueprint §13). The static site has no server.
- The deterministic tools give exact answers for most rules, cost nothing and work offline.
- Checking every proposal on the real form makes a small or local model good enough: the model guesses, the code decides.

## Later

- WebMCP, so an agent in the reader's browser can call the site's tools (rule builder, validator, truth table).
- WebLLM, to run a small model inside the browser with no install.
