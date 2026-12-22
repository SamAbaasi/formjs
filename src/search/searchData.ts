/** The data behind the search and the assistant: loaded once, on first use. */
import { BASE } from '../router';
import { loadDocsIndex } from '../docsIndex';
import { reportsOf, type Chunk, type SearchDoc } from './searchIndex';

export type SearchData = { docs: SearchDoc[]; chunks: Chunk[] };
let cache: Promise<SearchData> | null = null;
export const loadSearchData = (): Promise<SearchData> => (cache ??= Promise.all([
  loadDocsIndex(),
  fetch(BASE + '/docs/search.json').then((r) => (r.ok ? r.json() : { chunks: [] })).catch(() => ({ chunks: [] })),
  import('../components/catalog').then((m) => m.COMPONENTS).catch(() => [])
]).then(([docs, s, components]) => ({
  docs: [
    ...docs.filter((d) => d.kind !== 'meta' || d.id === 'meta/sources').map((d: any) => ({ id: d.id, title: d.title, kind: d.kind, url: d.url, summary: d.summary, keywords: d.keywords, symptom: d.symptom, status: d.status, reports: reportsOf(d) })),
    ...components.map((c: any) => ({
      id: `component/${c.slug}`, title: c.title, kind: 'component', url: `/components/${c.slug}`,
      summary: c.summary, keywords: [c.type, ...c.adds, ...c.variants.map((v: any) => v.title)]
    }))
  ],
  chunks: (s.chunks || []) as Chunk[]
})));
