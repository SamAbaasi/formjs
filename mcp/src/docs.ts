/**
 * Where the server reads the docs from: the Markdown files and the two index files the site
 * build writes (public/docs). A folder for local use, the public site otherwise.
 */
import type { Chunk, SearchDoc } from '../../src/search/searchIndex';

export type DocEntry = SearchDoc & { md?: string; status?: string; headings?: string[] };
export interface Docs {
  index(): Promise<DocEntry[]>;
  chunks(): Promise<Chunk[]>;
  page(id: string): Promise<string | null>;
  /** the public address of the site, for links */
  site: string;
}

export const SITE = 'https://samabaasi.github.io/formjs';
const ID = /^[a-z0-9][a-z0-9-]*(\/[a-z0-9][a-z0-9-]*)*$/;
const once = <T>(load: () => Promise<T>) => { let p: Promise<T> | null = null; return () => (p ??= load().catch((e) => { p = null; throw e; })); };

/** Docs over HTTP (the published site). */
export function docsFromSite(base = SITE, get: typeof fetch = fetch): Docs {
  const root = base.replace(/\/$/, '');
  const json = async (path: string) => { const r = await get(`${root}${path}`); if (!r.ok) throw new Error(`${path}: ${r.status}`); return r.json() as Promise<any>; };
  return {
    site: root,
    index: once(async () => (await json('/docs/index.json')).docs as DocEntry[]),
    chunks: once(async () => (await json('/docs/search.json')).chunks as Chunk[]),
    async page(id) {
      if (!ID.test(id)) return null;
      const r = await get(`${root}/docs/${id}.md`);
      return r.ok ? r.text() : null;
    }
  };
}

/** Docs from a folder (public/docs of a checkout). `read` is fs.promises.readFile, handed in so this file stays free of Node. */
export function docsFromFolder(dir: string, read: (path: string, enc: 'utf8') => Promise<string>, site = SITE): Docs {
  const root = dir.replace(/\/$/, '');
  return {
    site,
    index: once(async () => JSON.parse(await read(`${root}/index.json`, 'utf8')).docs as DocEntry[]),
    chunks: once(async () => JSON.parse(await read(`${root}/search.json`, 'utf8')).chunks as Chunk[]),
    async page(id) {
      if (!ID.test(id)) return null; // ids only: no "..", no absolute path
      try { return await read(`${root}/${id}.md`, 'utf8'); } catch { return null; }
    }
  };
}
