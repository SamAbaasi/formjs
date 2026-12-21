// One Markdown renderer for docs and lessons. Site links ("/docs/…", "/feel") get the base
// path (the site runs under /formjs/ on GitHub Pages) and are routed in the app.
import type { MouseEvent } from 'react';
import { Marked } from 'marked';
import { BASE } from './router';

const md = new Marked({
  walkTokens(token) {
    if (token.type === 'link' && token.href.startsWith('/') && !token.href.startsWith('//')) token.href = BASE + token.href;
  }
});

export const renderMarkdown = (text: string) => md.parse(text, { async: false }) as string;
export const renderInline = (text: string) => md.parseInline(text, { async: false }) as string;

export function stripFrontmatter(text: string) {
  return text.startsWith('---') ? text.slice(text.indexOf('\n---', 3) + 4).replace(/^\s+/, '') : text;
}

/** onClick for a container of rendered Markdown: a site page opens in the app, a file (.md, .txt, .json) loads normally. */
export function routeLinks(go: (to: string) => void) {
  return (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    const a = (e.target as HTMLElement).closest('a');
    const href = a?.getAttribute('href');
    if (!a || !href || a.target || !href.startsWith(BASE + '/')) return;
    const to = href.slice(BASE.length);
    if (/\.[a-z]+($|[?#])/i.test(to.split('/').pop() || '')) return;
    e.preventDefault();
    go(to);
  };
}
