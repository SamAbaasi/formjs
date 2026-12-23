/**
 * Site-wide search: the docs index (titles, summaries, keywords), the heading-level chunks
 * the content build writes for agents (public/docs/search.json) and the component pages.
 * Plain keyword scoring, no library: every term must match somewhere in a page; a match in
 * the title counts most, then keywords, then a heading, then the text.
 */
import { slugify } from '../markdown';

export type SearchDoc = { id: string; title: string; kind: string; url: string; summary?: string; keywords?: string[]; /** what the reader sees, on an issue page */ symptom?: string; /** who has checked the page */ status?: string; /** the form-js issues the page is about */ reports?: number[]; /** a line of a long list: found, but not counted when Ask learns which words are rare */ small?: boolean };
export type Chunk = { id: string; doc: string; heading: string; text: string };
export type Hit = { doc: SearchDoc; url: string; heading: string | null; snippet: string; score: number };

/** The form-js issues that a page of the guide names as its sources. */
export const reportsOf = (d: { sources?: { url?: string }[] }) => (d.sources || []).flatMap((s) => { const n = s.url?.match(/github\.com\/bpmn-io\/form-js\/issues\/(\d+)/)?.[1]; return n ? [Number(n)] : []; });

export const KIND_LABEL: Record<string, string> = {
  lesson: 'Lesson', article: 'Article', reference: 'Reference', issue: 'Issue', component: 'Component',
  guide: 'Guide', decision: 'Decision', meta: 'About', sample: 'Sample'
};

/** "requiredExpression fieldLock" -> ["requiredexpression", "fieldlock"]; quotes keep a phrase. */
export function terms(query: string) {
  const out: string[] = [];
  query.toLowerCase().replace(/"([^"]+)"|(\S+)/g, (_m, phrase, word) => {
    const t = (phrase || word).replace(/^[^\p{L}\p{N}_=$.-]+|[^\p{L}\p{N}_=$.-]+$/gu, '');
    if (t.length >= 2 || /^\d$/.test(t)) out.push(t);
    return '';
  });
  return [...new Set(out)];
}

const count = (hay: string, t: string) => { let n = 0, i = hay.indexOf(t); while (i >= 0 && n < 5) { n++; i = hay.indexOf(t, i + t.length); } return n; };

export function search(query: string, docs: SearchDoc[], chunks: Chunk[], limit = 30): Hit[] {
  const ts = terms(query);
  if (!ts.length) return [];
  const byDoc = new Map<string, Chunk[]>();
  for (const c of chunks) (byDoc.get(c.doc) || byDoc.set(c.doc, []).get(c.doc)!).push(c);
  const hits: Hit[] = [];
  for (const doc of docs) {
    const title = doc.title.toLowerCase();
    const keys = (doc.keywords || []).join(' ').toLowerCase();
    const summary = (doc.summary || '').toLowerCase();
    const parts = byDoc.get(doc.id) || [];
    let score = 0;
    let all = true;
    for (const t of ts) {
      let best = 0;
      if (title.includes(t)) best = title.split(/\s+/).some((w) => w.startsWith(t)) ? 12 : 9;
      if (keys.includes(t)) best = Math.max(best, 7);
      if (summary.includes(t)) best = Math.max(best, 4);
      for (const c of parts) {
        if (c.heading.toLowerCase().includes(t)) best = Math.max(best, 5);
        const n = count(c.text.toLowerCase(), t);
        if (n) best = Math.max(best, 1 + Math.min(n, 4) * 0.5);
      }
      if (!best) { all = false; break; }
      score += best;
    }
    if (!all) continue;
    // the section that covers most terms (the first one on a tie) becomes the link
    let chunk: Chunk | null = null;
    let cover = 0;
    for (const c of parts) {
      const hay = (c.heading + ' ' + c.text).toLowerCase();
      const k = ts.filter((t) => hay.includes(t)).length;
      if (k > cover) { cover = k; chunk = c; }
    }
    const index = chunk ? Number(chunk.id.split('#')[1]) : 0;
    const heading = chunk && index > 0 ? chunk.heading : null;
    hits.push({
      doc,
      url: heading ? `${doc.url}#${slugify(heading)}` : doc.url,
      heading,
      snippet: snippet(chunk?.text || doc.summary || '', ts),
      // a component's own page is the canonical answer for its name; issues and lessons come next
      score: score + (doc.kind === 'component' ? 1 : doc.kind === 'issue' || doc.kind === 'lesson' ? 0.5 : 0)
    });
  }
  return hits.sort((a, b) => b.score - a.score || a.doc.title.localeCompare(b.doc.title)).slice(0, limit);
}

/** About 160 characters around the first match. */
export function snippet(text: string, ts: string[]) {
  const low = text.toLowerCase();
  const at = ts.map((t) => low.indexOf(t)).filter((i) => i >= 0).sort((a, b) => a - b)[0] ?? 0;
  let start = Math.max(0, at - 60);
  if (start > 0) { const space = text.indexOf(' ', start); if (space >= 0 && space < at) start = space + 1; }
  let end = Math.min(text.length, start + 170);
  if (end < text.length) { const space = text.lastIndexOf(' ', end); if (space > at) end = space; }
  const clean = text.slice(start, end).replace(/(^|\s)>(?=\s|$)/g, '$1').replace(/[#*`|]/g, '').replace(/\s+/g, ' ').trim();
  return (start > 0 ? '…' : '') + clean + (end < text.length ? '…' : '');
}

/** Split text into plain and matched parts, for highlighting without innerHTML. */
export function marks(text: string, ts: string[]): { text: string; hit: boolean }[] {
  if (!ts.length) return [{ text, hit: false }];
  const re = new RegExp(`(${ts.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi');
  return text.split(re).filter(Boolean).map((p) => ({ text: p, hit: ts.includes(p.toLowerCase()) }));
}
