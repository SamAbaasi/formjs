// The docs index (public/docs/index.json, built by scripts/build-content.mjs), loaded once.
import { BASE } from './router';
import type { Lab, Step } from './book/checks';

export type Source = { type: string; ref: string; url?: string; note?: string; commit?: string };
export type Entry = {
  id: string; title: string; kind: string; status: string; summary?: string; url: string; md: string;
  sources: Source[]; related?: string[]; headings?: string[];
  /** the Markdown file in the repository */
  file?: string;
  // lessons and articles
  order?: number; minutes?: number;
  // lessons only
  part?: number; tracks?: string[]; lab?: Lab; steps?: Step[];
  // articles only: topic, how many corrections the source made, the lessons built on it
  topic?: string; author?: string; corrections?: number; lessons?: number[];
  // reference only: sidebar group
  group?: string; groupOrder?: number;
};
export type IssueEntry = Entry & { area: string; symptom: string; seen: string; order: number };
export const issuesOf = (docs: Entry[]) => docs.filter((d): d is IssueEntry => d.kind === 'issue').sort((a, b) => a.order - b.order);
export const issueSlug = (d: Entry) => d.id.replace(/^issue\//, '');
export type ArticleEntry = Entry & { order: number; topic: string; minutes: number; corrections: number; lessons: number[] };
export type PlannedLesson = { order: number; title: string; articles: string[]; lab: string; optional: boolean; url?: string };
export type Part = { part: number; title: string; lessons: PlannedLesson[] };
export type LessonEntry = Entry & { order: number; tracks: string[]; lab: Lab; steps: Step[] };

let cache: Promise<Entry[]> | null = null;
export const loadDocsIndex = () => (cache ??= fetch(BASE + '/docs/index.json').then((r) => {
  if (!r.ok) throw new Error('docs index missing');
  return r.json();
}).then((j) => j.docs as Entry[]));

export const lessonsOf = (docs: Entry[]) => docs.filter((d): d is LessonEntry => d.kind === 'lesson' && !!d.lab).sort((a, b) => a.order - b.order);
export const lessonSlug = (d: Entry) => d.id.replace(/^lesson\//, '');
export const articlesOf = (docs: Entry[]) => docs.filter((d): d is ArticleEntry => d.kind === 'article').sort((a, b) => a.order - b.order);
export const articleSlug = (d: Entry) => d.id.replace(/^article\//, '');

let curriculumCache: Promise<Part[]> | null = null;
export const loadCurriculum = () => (curriculumCache ??= fetch(BASE + '/docs/curriculum.json').then((r) => {
  if (!r.ok) throw new Error('curriculum missing');
  return r.json();
}).then((j) => j.parts as Part[]));
