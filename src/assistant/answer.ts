/**
 * Finds the passage of this site that answers a question: BM25 over the heading-level chunks
 * the content build writes (public/docs/search.json), with light stemming and a small list of
 * words people use for the same thing. No model and no server: the question stays in the page.
 */
import type { Chunk, SearchDoc } from '../search/searchIndex';

const STOP = new Set(('a an the i my me we our you your it its is are was be been am do does did how can could should would will to of in on at for with and or but so if then than that this these those what which who whom where when why from by as into about there here not no yes any some use using used get gets got make makes want need needs please help work works working way field fields form forms js formjs').split(' '));
/** what people type -> the words the docs use */
const SAME: Record<string, string> = {
  greyed: 'disabled', grayed: 'disabled', grey: 'disabled', inactive: 'disabled', uneditable: 'readonly', editable: 'readonly', lock: 'readonly', locked: 'readonly',
  mandatory: 'required', obligatory: 'required', invisible: 'hide', visible: 'hide', visibility: 'hide', conditional: 'hide condition', compute: 'computed', calculate: 'computed', calculated: 'computed', calculation: 'computed', formula: 'computed feel',
  freeze: 'loop', freezes: 'loop', frozen: 'loop', hangs: 'loop', infinite: 'loop', slow: 'big scoped', performance: 'big scoped', sidebar: 'panel', inspector: 'panel', combobox: 'dropdown', autocomplete: 'searchable', upload: 'files upload', attachment: 'files', attachments: 'files', picture: 'image', photo: 'image',
  tests: 'testing', test: 'testing', unit: 'testing', prod: 'production', minified: 'minify', spreadsheet: 'excel', csv: 'excel', repeat: 'dynamic list', repeatable: 'dynamic list', rows: 'rows list', javascript: 'javascript', expression: 'feel expression', formulae: 'feel', prefill: 'autofill', automatically: 'autofill', autofill: 'autofill',
  api: 'api async data', fetch: 'fetch api async', remote: 'api async', message: 'error', messages: 'error', errors: 'error', widget: 'component', element: 'component', plugin: 'module', extension: 'module', extend: 'module extension', container: 'group', nested: 'nested group', section: 'group', icon: 'icon palette', toolbox: 'palette', called: 'runs', fires: 'event', fire: 'event', triggered: 'event runs', undefined: 'undefined missing', missing: 'missing', lost: 'missing', empty: 'empty', blank: 'blank empty', install: 'install lockfile', upgrade: 'version lockfile'
};
const stem = (w: string) => (w.length < 5 ? w : w.replace(/(ization|isation)$/, 'ize').replace(/(ations?|ators?)$/, 'ate').replace(/ies$/, 'y').replace(/(ing|ed|es|s)$/, '').replace(/(.)\1$/, '$1').replace(/e$/, ''));
/** fieldLock, read-only, date & time -> comparable words */
export function tokens(text: string): string[] {
  const t = text.replace(/read[- ]only/gi, 'readonly').replace(/build[- ]in|built[- ]in/gi, 'builtin').replace(/auto[- ]?fill/gi, 'autofill').replace(/date ?(&|and) ?time/gi, 'datetime')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase();
  return (t.match(/[\p{L}\p{N}]+/gu) || []).filter((w) => w.length > 1 || /\d/.test(w)).map(stem);
}
const queryTokens = (q: string) => {
  const raw = (q.replace(/read[- ]only/gi, 'readonly').replace(/built[- ]in/gi, 'builtin').replace(/auto[- ]?fill/gi, 'autofill').replace(/date ?(&|and) ?time/gi, 'datetime').replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase().match(/[\p{L}\p{N}]+/gu) || []);
  const out = new Map<string, number>();
  for (const w of raw) {
    if (STOP.has(w)) continue;
    out.set(stem(w), 1);
    for (const s of (Object.hasOwn(SAME, w) ? SAME[w] : '').split(' ').filter(Boolean)) if (!out.has(stem(s))) out.set(stem(s), 0.7);
  }
  return out;
};

export interface Passage { doc: SearchDoc; heading: string | null; score: number }
export interface AnswerIndex {
  find: (question: string, limit?: number) => Passage[];
  /** The share of the question's own words that the site uses at all: low for a question about something else. */
  knows: (question: string) => number;
  /** From 0 to 1: how likely the first of these passages is about the question. */
  sure: (question: string, found: Passage[]) => number;
}
/** Below this, the first page is one of several candidates, not the answer. */
export const SURE = 0.25;
/** Below this, no page is about it. */
export const MAYBE = 0.05;
/** of the sum behind `sure`: a constant, then the three measures */
const WEIGHTS = [-9.78, 2.25, 1.75, 3.03];
/** Words of nearly every report; they say nothing about what it is about. */
const COMMON = new Set('bpmn io try trying like also have has had'.split(' '));

const KIND: Record<string, number> = { issue: 1.05, lesson: 1.05, component: 1.1, reference: 1, guide: 0.7, article: 0.6, decision: 0.5, sample: 0.5, meta: 0.4 };
/** "how do I …" wants a lesson, "it does not …" wants an issue, "what is …" wants the reference */
const LEAN = (q: string): Record<string, number> => (/^(how (do|can|to|does|should)|can i|make|create|add|build|show|hide)\b/i.test(q.trim()) ? { lesson: 1.25 }
  : /^(what|which|difference|is there|list)\b/i.test(q.trim()) ? { reference: 1.15, lesson: 1.15 } : { issue: 1.3 });
const flat = (t: string) => ` ${(t.toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).join(' ')} `;

export function buildIndex(docs: SearchDoc[], chunks: Chunk[]): AnswerIndex {
  const byId = new Map(docs.map((d) => [d.id, d]));
  type Row = { doc: SearchDoc; heading: string | null; tf: Map<string, number>; len: number };
  const rows: Row[] = [];
  const df = new Map<string, number>(), names = new Set<string>();
  const add = (doc: SearchDoc, heading: string | null, body: string, first: boolean) => {
    const tf = new Map<string, number>();
    const put = (text: string, weight: number) => { for (const w of tokens(text)) tf.set(w, (tf.get(w) || 0) + weight); };
    put(doc.title, first ? 6 : 2.5);
    if (first) { put(doc.summary || '', 2); put((doc.keywords || []).join(' '), 2.5); }
    if (heading) put(heading, 2.5);
    put(body, 1);
    let len = 0;
    for (const [w, n] of tf) { len += n; if (doc.small) names.add(w); else df.set(w, (df.get(w) || 0) + 1); }
    rows.push({ doc, heading, tf, len });
  };
  const seen = new Set<string>();
  for (const c of chunks) {
    const doc = byId.get(c.doc);
    if (!doc) continue;
    const first = !seen.has(doc.id);
    seen.add(doc.id);
    add(doc, first ? null : c.heading, c.text, first);
  }
  for (const d of docs) if (!seen.has(d.id)) add(d, null, '', true);
  const counted = rows.filter((r) => !r.doc.small), avg = counted.reduce((n, r) => n + r.len, 0) / Math.max(1, counted.length);
  const idf = (w: string) => Math.log(1 + (counted.length - (df.get(w) || 0) + 0.5) / ((df.get(w) || 0) + 0.5));

  const find = (question: string, limit = 4): Passage[] => {
    const q = queryTokens(question);
    if (!q.size) return [];
    const lean = LEAN(question);
    // three words in a row that are also in a title or keyword: an error text or a name was pasted
    const w3 = flat(question).trim().split(' ');
    const phrases = w3.slice(0, -2).map((_, i) => ` ${w3.slice(i, i + 3).join(' ')} `).filter((p) => p.trim().split(' ').some((x) => !STOP.has(x)));
    const best = new Map<string, { top: Row; score: number; sum: number }>();
    for (const r of rows) {
      let s = 0;
      let hit = 0;
      for (const [w, weight] of q) {
        const n = r.tf.get(w);
        if (!n) continue;
        if (weight === 1) hit++;
        s += weight * idf(w) * ((n * 2.2) / (n + 1.2 * (0.35 + 0.65 * (r.len / avg))));
      }
      if (!s) continue;
      const own = [...q.values()].filter((v) => v === 1).length;
      s *= (0.55 + 0.45 * (own ? hit / own : 1)) * (KIND[r.doc.kind] ?? 1);
      const b = best.get(r.doc.id);
      if (!b) best.set(r.doc.id, { top: r, score: s, sum: s });
      else { b.sum += s; if (s > b.score) { b.score = s; b.top = r; } }
    }
    return [...best.values()].map((b) => {
      const name = flat(`${b.top.doc.title} | ${(b.top.doc.keywords || []).join(' | ')}`);
      const quoted = phrases.filter((p) => name.includes(p)).length;
      return { doc: b.top.doc, heading: b.top.heading, score: (b.score + 0.12 * (b.sum - b.score)) * (lean[b.top.doc.kind] ?? 1) * (1 + 0.35 * Math.min(quoted, 3)) };
    })
      .sort((a, b) => b.score - a.score).slice(0, limit);
  };
  /** the share of the question's own words this site uses at all (off-topic questions score low) */
  const knows = (question: string) => {
    // "calculate" is known through "computed"
    const alias = new Map(Object.entries(SAME).map(([w, s]) => [stem(w), s.split(' ').map(stem)]));
    const seenOften = (w: string) => [w, ...(alias.get(w) || [])].some((x) => (df.get(x) || 0) >= 4 || names.has(x));
    const own = [...queryTokens(question)].filter(([, v]) => v === 1).map(([w]) => w);
    // a word the site hardly uses weighs more: it is probably what the question is about
    const total = own.reduce((n, w) => n + idf(w), 0);
    return own.length ? own.filter(seenOften).reduce((n, w) => n + idf(w), 0) / total : 0;
  };
  const heads = new Map(docs.map((d) => [d.id, new Set(tokens([d.title, ...(d.keywords || []), d.symptom || '', d.summary || ''].join(' ')))]));
  const measure = (question: string, found: Passage[]) => {
    const own = [...new Set((question.match(/\S+/g) || []).filter((w) => !STOP.has(w.toLowerCase()) && !COMMON.has(w.toLowerCase())).flatMap(tokens))].filter((w) => !STOP.has(w));
    const total = own.reduce((n, w) => n + idf(w), 0);
    const head = heads.get(found[0].doc.id)!;
    return {
      /** the share of the question that the title, keywords and summary of the page talk about; a rare word counts more */
      cover: total ? own.filter((w) => head.has(w)).reduce((n, w) => n + idf(w), 0) / total : 0,
      /** how far the first page is ahead of the second */
      lead: found[1] ? found[0].score / found[1].score : 2,
      /** a long question collects more points by chance */
      score: found[0].score / Math.sqrt(own.length || 1)
    };
  };
  // The weights come from questions of this guide and real form-js reports; tests/unit/assistant.pick.test.ts keeps the result.
  const sure = (question: string, found: Passage[]) => {
    if (!found.length) return 0;
    const m = measure(question, found);
    return 1 / (1 + Math.exp(-(WEIGHTS[0] + WEIGHTS[1] * m.cover + WEIGHTS[2] * Math.log(m.lead) + WEIGHTS[3] * Math.log(m.score))));
  };
  return { find, knows, sure };
}

/** The part of a document (Markdown) that answers: the section under `heading`, or the start; short enough for a chat bubble. */
export function excerpt(markdown: string, heading: string | null, kind: string): { title: string | null; md: string } {
  const body = markdown.replace(/^---\n[\s\S]*?\n---\n?/, '').replace(/^# .+\n+/, '').trim();
  const sections = body.split(/^(?=## )/m).filter((s) => s.trim());
  const named = (name: string) => sections.find((s) => s.match(/^## (.+)$/m)?.[1].trim().toLowerCase() === name.toLowerCase());
  // for an issue the fix is the answer, whichever part matched
  const section = (kind === 'issue' && named('The fix')) || (heading && named(heading)) || sections[0] || '';
  const title = section.match(/^## (.+)$/m)?.[1].trim() || null;
  const blocks: string[] = [];
  for (const part of section.replace(/^## .+\n+/, '').split(/(```[\s\S]*?```)/)) {
    if (part.startsWith('```')) blocks.push(part);
    else blocks.push(...part.split(/\n{2,}/).map((x) => x.trim()).filter((x) => x && !x.startsWith('#')));
  }
  const out: string[] = [];
  let size = 0;
  for (const b of blocks) {
    const code = b.startsWith('```');
    const text = code && b.split('\n').length > 18 ? b.split('\n').slice(0, 16).join('\n') + '\n// …\n```' : b;
    if (out.length && size + text.length > 1000) break;
    out.push(text);
    size += text.length;
    if (code) break;
    if (out.length >= 4) break;
  }
  return { title, md: out.join('\n\n') };
}
