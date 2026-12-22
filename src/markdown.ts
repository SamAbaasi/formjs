// One Markdown renderer for docs, articles and lessons. Site links ("/docs/…", "/feel") get the
// base path (the site runs under /formjs/ on GitHub Pages) and are routed in the app.
// Extras for reading: headings get ids (for the "On this page" list and #links), code blocks get
// a language label and a Copy button, and the boxes the articles open with become callouts.
import type { MouseEvent } from 'react';
import { Marked, type Tokens } from 'marked';
import hljs from 'highlight.js/lib/core';
import javascript from 'highlight.js/lib/languages/javascript';
import typescript from 'highlight.js/lib/languages/typescript';
import json from 'highlight.js/lib/languages/json';
import yaml from 'highlight.js/lib/languages/yaml';
import bash from 'highlight.js/lib/languages/bash';
import diff from 'highlight.js/lib/languages/diff';
import xml from 'highlight.js/lib/languages/xml';
import { BASE } from './router';
import { sourceLink } from './docs/sourceLinks.mjs';
import './styles/code.css';

// FEEL (the expression language of Form.js rules): keywords, built-in functions, literals.
function feel(): import('highlight.js').Language {
  return {
    name: 'FEEL',
    case_insensitive: false,
    keywords: {
      keyword: 'if then else for in return some every satisfies and or not between instance of function',
      literal: 'true false null',
      built_in: 'date time duration string number boolean list contains count sum min max mean all any append concatenate '
        + 'index of distinct values flatten sort reverse sublist substring before after upper case lower case matches '
        + 'replace split string length starts with ends with abs floor ceiling decimal round now today day of week '
        + 'month year get value get entries is defined'
    },
    contains: [
      hljs.C_LINE_COMMENT_MODE,
      hljs.C_BLOCK_COMMENT_MODE,
      { scope: 'string', begin: '"', end: '"', contains: [hljs.BACKSLASH_ESCAPE] },
      { scope: 'number', begin: /\b\d+(\.\d+)?\b/ },
      { scope: 'operator', begin: /!=|<=|>=|[=<>+\-*\/]/ }
    ]
  };
}

// Only the languages the content uses (see content/**/*.md fences).
for (const [name, lang] of Object.entries({ javascript, typescript, json, yaml, bash, diff, xml })) hljs.registerLanguage(name, lang);
hljs.registerLanguage('feel', feel);
const LANG_NAMES: Record<string, string> = { javascript: 'JavaScript', js: 'JavaScript', jsx: 'JSX', typescript: 'TypeScript', ts: 'TypeScript', tsx: 'TSX', json: 'JSON', yaml: 'YAML', yml: 'YAML', bash: 'Shell', sh: 'Shell', diff: 'Diff', html: 'HTML', xml: 'XML', feel: 'FEEL' };
const LANG_ALIAS: Record<string, string> = { js: 'javascript', jsx: 'javascript', ts: 'typescript', tsx: 'typescript', yml: 'yaml', sh: 'bash', shell: 'bash', html: 'xml' };
const FOLD_LINES = 26;

function highlight(text: string, lang: string) {
  const name = LANG_ALIAS[lang] || lang;
  if (!name || !hljs.getLanguage(name)) return esc(text);
  try { return hljs.highlight(text, { language: name, ignoreIllegals: true }).value; } catch { return esc(text); }
}

/** Code theme for every block on the site: "night" (dark, the default) or "paper" (light); kept in this browser. */
const THEME_KEY = 'fg-code-theme';
export function applyCodeTheme(theme?: string) {
  let t = theme;
  if (!t) { try { t = localStorage.getItem(THEME_KEY) || 'night'; } catch { t = 'night'; } }
  document.documentElement.dataset.codeTheme = t;
  try { localStorage.setItem(THEME_KEY, t); } catch { /* private mode */ }
  return t;
}

let usedIds = new Map<string, number>();
export const slugify = (text: string) => text.toLowerCase().replace(/<[^>]+>/g, '').replace(/&[a-z#0-9]+;/g, '')
  .replace(/[`*_~]/g, '').replace(/[^a-z0-9\s-]/g, '').trim().replace(/\s+/g, '-').slice(0, 64) || 'section';
function uniqueId(text: string) {
  const base = slugify(text);
  const n = usedIds.get(base) || 0;
  usedIds.set(base, n + 1);
  return n ? `${base}-${n}` : base;
}
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const CALLOUTS: [RegExp, string, string][] = [
  [/^<p><strong>Corrections from the source<\/strong><\/p>\s*/, 'corrections', 'Corrections from the source'],
  [/^<p><strong>Checked against the source<\/strong><\/p>\s*/, 'verified', 'Checked against the source'],
];

const md = new Marked({
  walkTokens(token) {
    if (token.type !== 'link') return;
    if (token.href.startsWith('/') && !token.href.startsWith('//')) token.href = BASE + token.href;
    for (const t of token.tokens || []) if (t.type === 'codespan') (t as Tokens.Codespan & { linked?: boolean }).linked = true;
  },
  renderer: {
    heading({ tokens, depth }: Tokens.Heading) {
      const html = this.parser.parseInline(tokens);
      if (depth > 3) return `<h${depth}>${html}</h${depth}>\n`;
      const id = uniqueId(html);
      return `<h${depth} id="${id}"><a class="anchor" href="#${id}" aria-hidden="true" tabindex="-1">#</a>${html}</h${depth}>\n`;
    },
    // `src/formjs/…#L4-L20` opens that file on GitHub, at those lines
    codespan(token: Tokens.Codespan) {
      const code = `<code>${esc(token.text)}</code>`;
      const link = (token as { linked?: boolean }).linked ? null : sourceLink(token.text);
      return link ? `<a class="src-link" href="${esc(link.url)}" target="_blank" rel="noreferrer" title="${link.kind === 'rebuilt' ? 'Open the rebuilt version on GitHub' : 'Open on GitHub'}">${code}</a>` : code;
    },
    code({ text, lang }: Tokens.Code) {
      const language = (lang || '').split(/\s/)[0].toLowerCase();
      const label = LANG_NAMES[language] || (language && !['text', 'plaintext', 'txt'].includes(language) ? language : 'Text');
      const lines = text.split('\n').length;
      const fold = lines > FOLD_LINES;
      return `<figure class="codeblock${fold ? ' foldable folded' : ''}" data-lang="${esc(language || 'text')}">`
        + `<div class="codebar"><span class="dots" aria-hidden="true"><i></i><i></i><i></i></span><span class="lang">${esc(label)}</span>`
        + `<span class="code-actions"><button type="button" data-code-theme-toggle aria-label="Switch code colours (light or dark)" title="Light or dark code">◐</button><button type="button" class="copy" data-copy>Copy</button></span></div>`
        + `<pre tabindex="0"><code class="hljs${language ? ` language-${esc(language)}` : ''}">${highlight(text, language)}</code></pre>`
        + (fold ? `<button type="button" class="code-more" data-code-more aria-expanded="false">Show all ${lines} lines</button>` : '')
        + `</figure>\n`;
    },
    blockquote({ tokens }: Tokens.Blockquote) {
      const body = this.parser.parse(tokens);
      for (const [re, cls, title] of CALLOUTS) {
        if (!re.test(body)) continue;
        const rest = body.replace(re, '');
        const count = cls === 'corrections' ? (rest.match(/<li>/g) || []).length : 0;
        return `<details class="callout ${cls}" open><summary><span>${title}</span>${count ? `<span class="count">${count}</span>` : ''}</summary><div class="callout-body">${rest}</div></details>\n`;
      }
      if (/^<p><em>/.test(body)) return `<aside class="callout note">${body}</aside>\n`;
      return `<blockquote>\n${body}</blockquote>\n`;
    }
  }
});

export const renderMarkdown = (text: string) => {
  usedIds = new Map();
  return md.parse(text, { async: false }) as string;
};
export const renderInline = (text: string) => md.parseInline(text, { async: false }) as string;

export function stripFrontmatter(text: string) {
  return text.startsWith('---') ? text.slice(text.indexOf('\n---', 3) + 4).replace(/^\s+/, '') : text;
}

/** Drops the first "# Title" line, for pages that show the title in their own header. */
export const stripTitle = (text: string) => text.replace(/^#\s+.+\n+/, '');

/**
 * onClick for a container of rendered Markdown: a site page opens in the app, a file (.md, .txt,
 * .json) loads normally, a #link scrolls, and a code block's Copy button copies its code.
 */
export function routeLinks(go: (to: string) => void) {
  return (e: MouseEvent) => {
    const target = e.target as HTMLElement;
    const more = target.closest<HTMLButtonElement>('button[data-code-more]');
    if (more) {
      const block = more.closest('.codeblock');
      const folded = !!block?.classList.toggle('folded');
      const open = !folded;
      more.setAttribute('aria-expanded', String(open));
      more.textContent = open ? 'Show less' : `Show all ${block?.querySelector('code')?.textContent?.split('\n').length} lines`;
      if (!open) block?.scrollIntoView({ block: 'nearest' });
      return;
    }
    if (target.closest('button[data-code-theme-toggle]')) {
      applyCodeTheme(document.documentElement.dataset.codeTheme === 'night' ? 'paper' : 'night');
      return;
    }
    const copy = target.closest<HTMLButtonElement>('button[data-copy]');
    if (copy) {
      const code = copy.closest('.codeblock')?.querySelector('code')?.textContent || '';
      navigator.clipboard?.writeText(code).then(() => flash(copy, 'Copied'), () => flash(copy, 'Select and copy'));
      return;
    }
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    const a = target.closest('a');
    const href = a?.getAttribute('href');
    if (!a || !href || a.target) return;
    if (href.startsWith('#')) {
      e.preventDefault();
      const el = document.getElementById(decodeURIComponent(href.slice(1)));
      if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); history.replaceState(history.state, '', href); }
      return;
    }
    if (!href.startsWith(BASE + '/')) return;
    const to = href.slice(BASE.length);
    if (/\.[a-z]+($|[?#])/i.test(to.split('/').pop() || '')) return;
    e.preventDefault();
    go(to);
  };
}

function flash(button: HTMLButtonElement, text: string) {
  const old = button.textContent;
  button.textContent = text;
  setTimeout(() => { button.textContent = old; }, 1400);
}
