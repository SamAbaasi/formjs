// Links and page skeletons for people who want to add something. One place for the site (the buttons),
// for `npm run new:issue` and for the weekly list of form-js problems (scripts/community).
// Every link only opens a GitHub page with some fields filled in: no login and no token on our side.
import { REPO } from './sourceLinks.mjs';

export const BRANCH = 'main';
/** the files in .github/ISSUE_TEMPLATE; a unit test checks that they exist */
export const FORMS = { problem: 'form-js-problem.yml', article: 'article.yml', site: 'site.yml' };
export const AREAS = ['Registration & DI', 'Event bus', 'Properties Panel', 'Rendering', 'FEEL', 'Lock & visibility', 'Validation & data', 'Build & packages'];
export const TOPICS = ['Architecture', 'Properties Panel', 'FEEL & runtime', 'Components & data'];

const query = (values) => Object.entries(values).filter(([, v]) => v).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');

/** @param {keyof typeof FORMS} form @param {Record<string, string>} [fields] title, or the id of a field in the form */
export const formUrl = (form, fields = {}) => `${REPO}/issues/new?${query({ template: FORMS[form], ...fields })}`;

/** the source file in GitHub's editor (people without write access get their own copy and a pull request) */
export const editUrl = (file) => `${REPO}/edit/${BRANCH}/${file.split('/').map(encodeURIComponent).join('/')}`;

/** one line of text: no line breaks, no control characters, nothing that turns the text direction around */
export const oneLine = (s) => String(s ?? '').replace(/[\p{Cc}\p{Zl}\p{Zp}\u200B\u200E\u200F\u202A-\u202E\u2060-\u2069\uFEFF]+/gu, ' ').replace(/\s+/g, ' ').trim();

/** "Cannot read '__H'" -> "cannot-read-h" (at most 60 characters, cut between words) */
export function slugify(title) {
  const all = oneLine(title).normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return all.length <= 60 ? all : all.slice(0, 61).replace(/-[^-]*$/, '').slice(0, 60);
}

/** the next free number of a folder, from the `order:` lines and the file names */
export function nextNumber(pages) {
  const numbers = pages.flatMap(({ file, text }) => [file.match(/(?:^|\/)(\d+)-/)?.[1], text?.match(/^order:\s*(\d+)/m)?.[1]]).filter(Boolean).map(Number);
  return Math.max(0, ...numbers) + 1;
}

// JSON strings are valid YAML strings in double quotes, whatever the title holds.
const yaml = (s) => JSON.stringify(oneLine(s));
const heading = (s) => oneLine(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const sourceList = (sources, todo) => (sources?.length ? sources : [todo]).map((s) => `  - type: community\n    ref: ${yaml(s.ref)}\n    url: ${yaml(s.url)}`).join('\n');

/** @param {{ title: string, order: number, slug?: string, seen?: string, sources?: { ref: string, url: string }[] }} page */
export function issuePage({ title, order, slug = slugify(title), seen, sources }) {
  return {
    file: `${String(order).padStart(2, '0')}-${slug}.md`,
    text: `---
id: issue/${slug}
title: ${yaml(title)}
kind: issue
status: community-reported
order: ${order}
area: Rendering # or: ${AREAS.filter((a) => a !== 'Rendering').join(', ')}
symptom: "TODO: what you see, in one line, with the exact error text"
seen: ${yaml(seen || 'TODO: where it was reported, for example: 1 GitHub issue, open since 2026')}
summary: "TODO: the cause and the fix, in one or two sentences"
keywords: ["TODO: words from the error message"]
sources:
${sourceList(sources, { ref: 'TODO: title of the report (owner/repo#number, year)', url: 'https://github.com/bpmn-io/form-js/issues/TODO' })}
related: []
---

# ${heading(title)}

## What you see

TODO: what happens, and with which versions.

## Why it happens

TODO: the cause, and how you know it (a link, a line of code, a test).

## The fix

TODO: the smallest change that helps.

\`\`\`js
// code or schema
\`\`\`

## How to check

TODO: how a reader sees that it works now.
`
  };
}

/** @param {{ title: string, order: number, slug?: string, sources?: { ref: string, url: string }[] }} page */
export function articlePage({ title, order, slug = slugify(title), sources }) {
  const file = `${String(order).padStart(2, '0')}-${slug}`;
  return {
    file: `${file}.md`,
    text: `---
id: article/${file}
title: ${yaml(title)}
kind: article
status: community-reported
order: ${order}
topic: Architecture # or: ${TOPICS.filter((t) => t !== 'Architecture').join(', ')}
author: "TODO: the name to show, or your GitHub name"
summary: "TODO: what the reader can do after this article, in one or two sentences"
keywords: ["TODO: words people search for"]
sources:
${sourceList(sources, { ref: 'TODO: where a reader can check this (docs, code, a report)', url: 'https://github.com/bpmn-io/form-js/TODO' })}
related: []
---

# ${heading(title)}

TODO: the problem in two or three sentences, and the form-js version you used.

## How it works

TODO: say where each claim comes from.

## The code

\`\`\`js
// the smallest code that works
\`\`\`

## What can go wrong

TODO: limits and traps.
`
  };
}

/** GitHub's "new file" page with the skeleton already in it */
export const newPageUrl = (kind, page) => `${REPO}/new/${BRANCH}/content/${kind}?${query({ filename: page.file, value: page.text })}`;
