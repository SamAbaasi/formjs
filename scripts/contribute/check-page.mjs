// Checks one Markdown file of content/ and says in plain words what is wrong: which field, what is
// expected, what was found. Used by scripts/build-content.mjs, on every build and on pull requests.
import { basename } from 'node:path';
import { marked } from 'marked';
import YAML from 'yaml';
import { AREAS, TOPICS } from '../../src/docs/contribute.mjs';

/** The one link that may start a program: the button that adds this guide's own MCP server to VS Code, and nothing else in it. */
export function startsOwnServer(href) {
  if (!href.startsWith('vscode:mcp/install?')) return false;
  try {
    const { name, command, args, ...more } = JSON.parse(decodeURIComponent(href.slice('vscode:mcp/install?'.length)));
    return name === 'formjs' && command === 'npx' && !Object.keys(more).length && args.length === 2 && args[0] === '-y' && /^https:\/\/samabaasi\.github\.io\/formjs\/mcp\/formjs-field-guide\.tgz#\d+\.\d+\.\d+$/.test(args[1]);
  } catch { return false; }
}

export const KINDS = ['guide', 'lesson', 'article', 'reference', 'sample', 'decision', 'meta', 'issue'];
export const STATUSES = ['verified-against-source', 'article-differs-source-wins', 'planned', 'decision', 'original-article', 'community-reported'];
export const SOURCE_TYPES = ['source', 'article', 'sample', 'decision', 'upstream', 'test', 'review', 'community', 'history'];
const GROUPS = ['FEEL', 'Runtime evaluators', 'Properties Panel', 'Architecture'];
/** HTML that a page may use. Everything else could run code in the reader's browser. */
const HTML = /^<\/?(br|kbd|sub|sup|details|summary|x)\s*\/?>$/i;

/** how many letters differ (Levenshtein) */
function distance(a, b) {
  let row = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) row = row.reduce((out, up, j) => [...out, j ? Math.min(up + 1, out[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)) : i], []);
  return row[b.length];
}
/** the entry that somebody probably meant, also when only one word of it was written */
export function closest(word, list) {
  const w = String(word).toLowerCase();
  const best = list.flatMap((x) => [x, ...x.split(/[^\p{L}\p{N}]+/u).filter((part) => part.length > 4)].map((part) => [distance(w, part.toLowerCase()), x])).sort((a, b) => a[0] - b[0])[0];
  return best && best[0] <= Math.max(1, Math.floor(w.length / 3)) ? best[1] : null;
}
const show = (v) => { const s = JSON.stringify(v) ?? String(v); return s.length > 80 ? `${s.slice(0, 79)}…` : s; };
const text = (v) => typeof v === 'string' && v.trim() !== '';

/**
 * @param {string} file path from the repository root, for example content/issue/42-my-page.md
 * @returns {{ meta?: any, body?: string, raw: string, errors: string[], todos: string[] }}
 */
export function checkPage(file, input) {
  const raw = input.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n'); // files from Windows editors are fine
  const errors = [];
  const say = (msg) => errors.push(`${file}: ${msg}`);
  const m = raw.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) { say('the header is missing. Expected: the first line is ---, then the fields (id, title, …), then a line with --- again'); return { raw, errors, todos: [] }; }
  let meta;
  try { meta = YAML.parse(m[1]); } catch (e) {
    const line = e.linePos?.[0]?.line;
    say(`the header cannot be read${line ? `, line ${line + 1}` : ''} (${e.message.split('\n')[0].replace(/ at line \d+, column \d+:?$/, '')}). Text with a colon, a # or quotes needs "double quotes" around it`);
    return { raw, errors, todos: [] };
  }
  if (!meta || typeof meta !== 'object' || Array.isArray(meta)) { say('the header is empty. Expected: lines such as title: "My page"'); return { raw, errors, todos: [] }; }
  const body = m[2].trim();

  const missing = (k, expected) => {
    const near = closest(k, Object.keys(meta).filter((x) => !FIELDS.has(x)));
    say(`"${k}" is missing. Expected: ${expected}${near ? `. You wrote "${near}": is it a typing mistake?` : ''}`);
  };
  const oneOf = (k, list) => {
    if (meta[k] === undefined || meta[k] === null) return missing(k, `one of ${list.join(' | ')}`);
    if (list.includes(meta[k])) return;
    const near = closest(meta[k], list);
    say(`"${k}" is ${show(meta[k])}. Expected one of: ${list.join(' | ')}${near ? `. Did you mean "${near}"?` : ''}`);
  };
  const needText = (k, expected) => {
    if (meta[k] === undefined || meta[k] === null) missing(k, expected);
    else if (!text(meta[k])) say(`"${k}" is ${show(meta[k])}. Expected: ${expected}`);
  };
  const needNumber = (k, expected) => {
    if (meta[k] === undefined || meta[k] === null) missing(k, expected);
    else if (typeof meta[k] !== 'number') say(`"${k}" is ${show(meta[k])}. Expected: ${expected}`);
  };
  const list = (k, expected) => {
    if (meta[k] !== undefined && meta[k] !== null && !Array.isArray(meta[k])) { say(`"${k}" is ${show(meta[k])}. Expected a list: ${expected}`); meta[k] = []; }
    if (meta[k] === null) delete meta[k];
  };

  // every page
  const [, folder, name] = file.match(/^content\/([^/]+)\/(.+)\.md$/) || [];
  needText('title', 'the title, in "double quotes"');
  oneOf('kind', KINDS);
  oneOf('status', STATUSES);
  if (folder && KINDS.includes(meta.kind) && meta.kind !== folder) say(`"kind" is "${meta.kind}", but the file is in content/${folder}. Expected: ${folder}`);
  const id = name && (folder === 'issue' ? `issue/${name.replace(/^\d+-/, '')}` : `${folder}/${name}`);
  const before = errors.length;
  if (meta.id === undefined || meta.id === null) missing('id', id || 'kind/name-of-the-page');
  else if (!/^[a-z0-9-]+(\/[a-z0-9-]+)?$/.test(meta.id)) say(`"id" is ${show(meta.id)}. Expected: ${id && /^[a-z0-9-]+\/[a-z0-9-]+$/.test(id) ? id : 'kind/name-of-the-page'} (small letters, digits and hyphens; the file has the same name)`);
  else if (['issue', 'article'].includes(folder) && meta.id !== id) say(`"id" is "${meta.id}", but the file is ${basename(file)}. Expected: ${id}`);
  if (errors.length > before) meta.id = id || file; // so that the checks between pages can go on
  list('related', '[issue/some-page, reference/another-page]');
  list('keywords', '["a word", "an error text"]');

  // where every claim comes from
  const example = '- type: community, ref: "Title of the report (owner/repo#12, 2026)", url: "https://…"';
  if (meta.sources === undefined || meta.sources === null) missing('sources', `a list with at least one source, for example ${example}`);
  else if (!Array.isArray(meta.sources) || !meta.sources.length) say(`"sources" is ${show(meta.sources)}. Expected: a list with at least one source, for example ${example}`);
  meta.sources = Array.isArray(meta.sources) ? meta.sources : [];
  meta.sources.forEach((s, i) => {
    const at = `source ${i + 1}`;
    if (!s || !text(s.type) || !text(s.ref)) return say(`${at} needs "type" and "ref", for example ${example}`);
    if (!SOURCE_TYPES.includes(s.type)) say(`${at}: "type" is "${s.type}". Expected one of: ${SOURCE_TYPES.join(' | ')}`);
    if (s.url !== undefined && !/^https:\/\/[^\s"<>]+$/.test(s.url)) say(`${at}: "url" is ${show(s.url)}. Expected: an address that starts with https://`);
    if (s.type === 'community' && !s.url) say(`${at}: a community source needs its "url", so that people can read it (${s.ref})`);
  });

  if (meta.kind === 'issue') {
    oneOf('area', AREAS);
    needText('symptom', 'one line: what you see, with the exact error text');
    needText('seen', 'how often it was reported, and where, for example "2 GitHub issues, both open"');
    needText('summary', 'the cause and the fix, in one or two sentences');
    needNumber('order', 'the number at the start of the file name, without quotes');
    for (const h of ['## What you see', '## Why it happens', '## The fix']) if (!`\n${body}\n`.includes(`\n${h}\n`)) say(`the section "${h}" is missing. Expected: this heading on a line of its own`);
  }
  if (meta.kind === 'article') {
    oneOf('topic', TOPICS);
    needText('summary', 'what the reader can do after this article, in one or two sentences');
    needNumber('order', 'the number of the article, the same as in the file name, without quotes');
    if (meta.status === 'community-reported') needText('author', 'the name to show under the title');
  }
  if (meta.kind === 'reference') oneOf('group', GROUPS);

  // the page is shown as HTML: nothing in it may run code
  marked.walkTokens(marked.lexer(body), (t) => {
    if (t.type === 'html') for (const tag of t.raw.match(/<[^>]*>?/g) || []) if (!HTML.test(tag)) say(`the HTML ${show(tag)} is not allowed on a page. Use Markdown, or put it in \`code\` marks to show it`);
    if ((t.type === 'link' || t.type === 'image') && !/^(https?:\/\/|\/(?!\/)|#)/i.test(t.href) && !startsOwnServer(t.href)) say(`the link ${show(t.href)} is not allowed. Expected: https://…, a page of this site such as /issues/… or #a-heading`);
  });

  const todos = [...raw.replace(/^```[\s\S]*?^```/gm, (c) => c.replace(/[^\n]/g, '')).split('\n').entries()]
    .filter(([, l]) => /\bTODO\b/.test(l)).map(([i]) => `${file}: line ${i + 1} still has a TODO from the skeleton. Write the text or delete the line`);
  if (/\/(\d+-)?my-(problem|article)$/.test(meta.id)) todos.push(`${file}: the page still has its example name. Choose a short name of your own for the file and for "id"`);
  return { meta, body, raw, errors, todos };
}
const FIELDS = new Set(['id', 'title', 'kind', 'status', 'order', 'area', 'symptom', 'seen', 'summary', 'keywords', 'sources', 'related', 'topic', 'author', 'group', 'group_order', 'part', 'minutes', 'lab', 'steps', 'tracks']);

/** Two pages with the same number still work, so this only warns: two pull requests can take the same number. */
export function sameNumbers(pages) {
  const out = [];
  for (const kind of ['issue', 'article']) {
    const of = pages.filter((p) => p.meta.kind === kind && typeof p.meta.order === 'number');
    const next = Math.max(0, ...of.map((p) => p.meta.order)) + 1;
    of.forEach((p, i) => { const first = of.findIndex((x) => x.meta.order === p.meta.order); if (first < i) out.push(`${p.file}: "order" ${p.meta.order} is also the number of ${of[first].file}. The next free number is ${next}`); });
  }
  return out;
}

/** GitHub shows these lines beside the file in the pull request. */
export function annotation(level, message) {
  const esc = (s) => s.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
  const [, file, rest] = message.match(/^(content\/\S+\.md): ([\s\S]*)$/) || [];
  const line = rest?.match(/\bline (\d+)/)?.[1];
  return file ? `::${level} file=${esc(file).replace(/:/g, '%3A').replace(/,/g, '%2C')}${line ? `,line=${line}` : ''}::${esc(rest)}` : `::${level}::${esc(message)}`;
}
