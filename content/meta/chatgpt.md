---
id: chatgpt
title: Your own ChatGPT or Claude
kind: meta
status: verified-against-source
summary: How to let your own ChatGPT plan answer in the chat of this guide, how to use the guide from Claude, what is sent, and how to remove it.
order: 1
keywords: [chatgpt, claude, openai, anthropic, sign in with chatgpt, subscription, plan, local, download, npx, install, privacy, mcp]
sources:
  - type: source
    ref: "local/start.mjs, local/server.mjs, local/account.mjs, local/model.mjs (Field Guide)"
  - type: test
    ref: "local/test/local.test.mjs, local/test/browser.mjs (Field Guide)"
related: [agents]
---

# Your own ChatGPT or Claude

**Ask** on this site answers by itself: nothing you type is sent. It knows this guide and it can read rules, but it is not a language model. When it has no answer, your own assistant can help. There are three ways.

| You have | What you can do | Where the answer appears |
|---|---|---|
| **Any chat**, also a free one | [Copy a prompt and paste the answer back](#with-any-chat-and-no-download), here on the website | Every rule in the answer is checked in the guide |
| **ChatGPT** with a paid plan | [Start the guide on your computer](#chatgpt-in-the-chat-of-the-guide) and connect your plan | In the chat of the guide |
| **Claude** Desktop or Claude Code | [Connect the guide to Claude](#claude) | In Claude |

## With any chat, and no download

1. Open **Ask**, choose **Add a rule**, and open your form.
2. Open **Ask your own ChatGPT or Claude, and check its answer here**, and write what you want.
3. Press **Copy and open ChatGPT**. Paste the prompt into the chat and send it. Claude, Gemini or another chat works too.
4. Copy the whole answer, come back, and press **Paste the answer**. Every rule in it is checked and tried on your form before you can add it.

This page sends nothing: you carry the text yourself. The prompt has your sentence, the keys, types and option values of the fields, a label where a key says nothing, and the rules in the form. Parts without a value, such as a text, a picture or a group, go with their id and their name or first words. No data of a filled in form is in it. You can read it first under **What is in it**, for example when the form is an internal one. The page reads your clipboard only when you press **Paste the answer**, and your browser may ask you first.

## ChatGPT in the chat of the guide

A small free program shows this guide on your own computer, at an address that only your computer can reach. There, **Ask** has a button **Continue with ChatGPT**. The guide still answers first. What it cannot answer goes to your ChatGPT, and under **Add a rule** you can give it a sentence for the form you opened. Every rule it writes is checked before you can add it.

Why not here, on the website? [OpenAI's terms](https://openai.com/policies/sign-in-with-chatgpt-terms/) want such a sign-in to stay on your own computer, not on a server of ours. You do not have to type an address: the program opens your browser at an address like `127.0.0.1:4870`. `127.0.0.1` means "this computer".

You need ChatGPT Go, Plus, Pro or Business; in a Business workspace an admin has to allow it ([OpenAI explains it here](https://help.openai.com/en/articles/20001542-using-your-chatgpt-plan-in-other-apps-and-sites)). The answers count toward your plan; this guide costs nothing. OpenAI decides in which countries it works.

### With one line in the terminal

For everyone who has [Node](https://nodejs.org) 20 or newer, on macOS, Windows and Linux:

```bash
npx -y https://github.com/SamAbaasi/formjs/releases/download/local-v0.1.3/formjs-field-guide-local.tgz
```

The browser opens with the guide. Stop it with Ctrl+C.

### With a download and a double click

Nothing else to install. Node is inside, so each file has about 50 MB. They are at GitHub, not on this site.

| Your computer | File |
|---|---|
| Mac with an M chip | [formjs-field-guide-mac-apple-silicon.zip](https://github.com/SamAbaasi/formjs/releases/download/local-v0.1.3/formjs-field-guide-mac-apple-silicon.zip) |
| Mac with an Intel chip | [formjs-field-guide-mac-intel.zip](https://github.com/SamAbaasi/formjs/releases/download/local-v0.1.3/formjs-field-guide-mac-intel.zip) |
| Windows 10 or 11, 64 bit | [formjs-field-guide-windows.zip](https://github.com/SamAbaasi/formjs/releases/download/local-v0.1.3/formjs-field-guide-windows.zip) |

Your computer will warn you the first time. The warning means that nobody paid Apple or Microsoft for a signature of this program. It does not say that something is wrong with it, and it does not say that all is well: [look at it yourself](#is-it-safe) first.

- **macOS:** open the ZIP and double-click **Start Field Guide.command**. macOS stops it, for example with "cannot be opened because it is from an unidentified developer". Close that message, then:
  - **macOS 15 or newer:** open **System Settings → Privacy & Security**, scroll down and press **Open Anyway**. macOS asks once more: confirm it ([Apple describes it here](https://support.apple.com/en-us/102445)).
  - **macOS 14 or older:** in Finder, hold **Control** and click the file, choose **Open**, and press **Open** in the next message ([Apple describes it here](https://support.apple.com/guide/mac-help/open-a-mac-app-from-an-unidentified-developer-mh40616/14.0/mac/14.0)).
- **Windows:** right-click the ZIP, choose **Extract All…**, then double-click **Start Field Guide.cmd** in the new folder. At "Windows protected your PC" choose **More info**, then **Run anyway**.

A window with the address opens, and the browser with the guide. Close that window to stop it.

### What is sent, and what stays

Without **Continue with ChatGPT**, nothing is sent. After it, these things go from your computer to OpenAI, and to nobody else:

- **When you sign in:** the name of this guide and a random number for this installation. You sign in on the page of OpenAI; the guide never sees your password. It gets your e-mail address, to show which account is connected.
- **When ChatGPT answers:** your question, the address of the page of the guide you are on, and up to four questions before it in the same chat that ChatGPT answered, with those answers. The guide sends a question when it has no answer itself, or when you press **Ask ChatGPT**. In **Add a rule** it is only sent when you press the button.
- **From a form you opened:** ChatGPT asks for what it needs, and the program sends that part of the file: labels, keys, options, limits, default values, rules, and the texts written in the form, such as headings and explanations. So look at those texts first if the form is an internal one. ChatGPT never gets what somebody typed into the running form.

The request asks OpenAI not to store the answer (`store: false`). What OpenAI does with it is in the [terms](https://openai.com/policies/sign-in-with-chatgpt-terms/) and the [privacy policy](https://openai.com/policies/privacy-policy/) of OpenAI, and in the settings of your account.

What stays on your computer: the sign-in, in the folder `.config/formjs-field-guide` in your user folder, in a file that only you can read. **Sign out** takes the sign-in out of that file and ends it at OpenAI; your e-mail address stays in the file, so that you can come back, until you delete the folder. The people who make this guide get nothing: there is no server of theirs in between, and no statistics.

You can see and limit the use in the [settings of ChatGPT](https://chatgpt.com/settings/usage).

### Is it safe?

You do not have to believe it:

- The source is in the folder [local](https://github.com/SamAbaasi/formjs/tree/main/local) of the repository, a few short files.
- The start file in the ZIP is text. Open it with an editor: it only runs `start.mjs` with the Node beside it. That Node is the one of nodejs.org, with its signature: `codesign -dv node` on a Mac, **Properties → Digital Signatures** of `node.exe` on Windows.
- The files are built at GitHub from the public source, not on somebody's computer. GitHub signs which commit and which workflow they came from. With the [GitHub CLI](https://cli.github.com) you can check a download: `gh attestation verify formjs-field-guide-windows.zip --repo SamAbaasi/formjs`. That proves where the file comes from, not that the source has no mistakes.
- The program listens on `127.0.0.1` only, and other web pages cannot use it. As with every program that keeps a sign-in, other programs you run under your name could read its file.

### Update and remove

The window shows the version; the newest one is on the [page of releases](https://github.com/SamAbaasi/formjs/releases). For the terminal line, take the new line from this page.

To remove it, choose **Sign out**, close the window, and delete the folder you unpacked and `.config/formjs-field-guide` in your user folder. The terminal line leaves a copy in the cache of npm: `npm cache clean --force` and deleting the folder `_npx` in it takes that away too. In the settings of ChatGPT you can disconnect the guide.

## Claude

Claude cannot answer inside the chat of this guide: Anthropic [does not allow other programs](https://code.claude.com/docs/en/legal-and-compliance) to use the plan of a Claude account. It works the other way around: you connect the guide to Claude, and Claude gets the same tools for forms.

1. [Connect it](/agents): one file for Claude Desktop, one line for Claude Code.
2. Give Claude your `.form` file and say the logic: "Use the Form.js Field Guide. Show the catering note only when the room is the hall, check the rule, and give me the changed form as a file."
3. Open the new file here under [Check](/check), or in the Studio, and try it.

Your question and the form go to Anthropic then, as everything you give to Claude. To remove the guide, take it out of the list of extensions in the settings of Claude Desktop; in Claude Code run `claude mcp remove formjs`.

---

ChatGPT is a product of OpenAI, Claude is a product of Anthropic. Neither company made this guide, checked it or recommends it.
