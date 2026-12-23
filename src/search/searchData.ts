/** The data behind the search and the assistant: loaded once, on first use. */
import { BASE } from '../router';
import { loadDocsIndex } from '../docsIndex';
import { reportsOf, type Chunk, type SearchDoc } from './searchIndex';

export type SearchData = { docs: SearchDoc[]; chunks: Chunk[] };
let cache: Promise<SearchData> | null = null;
export const loadSearchData = (): Promise<SearchData> => (cache ??= Promise.all([
  loadDocsIndex(),
  fetch(BASE + '/docs/search.json').then((r) => (r.ok ? r.json() : { chunks: [] })).catch(() => ({ chunks: [] })),
  import('../components/catalog').then((m) => m.COMPONENTS).catch(() => []),
  import('../own/ready').then((m) => m.READY).catch(() => []),
  import('../own/forms').then((m) => m.WHOLE).catch(() => [])
]).then(([docs, s, components, ready, forms]) => ({
  docs: [
    ...docs.filter((d) => d.kind !== 'meta' || d.id === 'meta/sources').map((d: any) => ({ id: d.id, title: d.title, kind: d.kind, url: d.url, summary: d.summary, keywords: d.keywords, symptom: d.symptom, status: d.status, reports: reportsOf(d) })),
    { id: 'component/your-own', title: 'Use your own React component', kind: 'component', url: '/components/your-own', summary: 'Choose a React component file, or one from shadcn/ui, and get the field file for Form.js.', keywords: ['react', 'shadcn', 'radix', 'import', 'custom component', 'npx'] },
    ...ready.map((r) => ({ id: `component/ready-${r.name}`, title: r.label, kind: 'component', url: `/components/your-own?take=${r.name}`, summary: r.say, keywords: [r.name, r.group], small: true })),
    ...forms.map((w) => ({ id: `component/form-${w.slug}`, title: `${w.name}: a whole form`, kind: 'component', url: `/components/your-own?form=${w.slug}`, summary: w.say, keywords: [w.slug, 'sample form', 'template', 'example form'], small: true })),
    ...components.map((c: any) => ({
      id: `component/${c.slug}`, title: c.title, kind: 'component', url: `/components/${c.slug}`,
      summary: c.summary, keywords: [c.type, ...c.adds, ...c.variants.map((v: any) => v.title)]
    }))
  ],
  chunks: (s.chunks || []) as Chunk[]
})));
