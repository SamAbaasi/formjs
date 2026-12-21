// The docs index (public/docs/index.json, built by scripts/build-content.mjs), loaded once.
import { BASE } from './router';
import type { Lab, Step } from './book/checks';

export type Source = { type: string; ref: string; url?: string; note?: string; commit?: string };
export type Entry = {
  id: string; title: string; kind: string; status: string; summary?: string; url: string; md: string;
  sources: Source[]; related?: string[]; headings?: string[];
  // lessons only
  order?: number; part?: number; tracks?: string[]; minutes?: number; lab?: Lab; steps?: Step[];
};
export type LessonEntry = Entry & { order: number; tracks: string[]; lab: Lab; steps: Step[] };

let cache: Promise<Entry[]> | null = null;
export const loadDocsIndex = () => (cache ??= fetch(BASE + '/docs/index.json').then((r) => {
  if (!r.ok) throw new Error('docs index missing');
  return r.json();
}).then((j) => j.docs as Entry[]));

export const lessonsOf = (docs: Entry[]) => docs.filter((d): d is LessonEntry => d.kind === 'lesson' && !!d.lab).sort((a, b) => a.order - b.order);
export const lessonSlug = (d: Entry) => d.id.replace(/^lesson\//, '');
