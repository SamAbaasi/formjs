// GitHub Pages has no SPA routing. Two parts:
// 1. Every known page gets its own copy of index.html (dist/<route>/index.html), so a deep link
//    answers 200 with the app, for people, crawlers and AI agents alike.
// 2. 404.html catches the rest: it saves the requested path and loads index.html, which
//    restores it (see src/main.tsx).
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';

const base = (process.env.BASE_PATH || '/').replace(/\/?$/, '/');
const html = readFileSync('dist/index.html', 'utf8');
const { docs } = JSON.parse(readFileSync('dist/docs/index.json', 'utf8'));
const tracks = [...new Set(docs.flatMap((d) => d.tracks || []))];

const routes = new Set(['studio', 'logic', 'feel', 'learn', 'book', 'docs', 'agents', 'articles', 'reference', 'components', 'issues']);
// Component pages: the slugs of src/components/catalog.ts.
for (const [, slug] of readFileSync('src/components/catalog.ts', 'utf8').matchAll(/^    slug: '([a-z0-9-]+)'/gm)) routes.add(`components/${slug}`);
for (const t of tracks) routes.add(`learn/${t}`);
for (const d of docs) {
  routes.add(d.url.replace(/^\//, ''));
  if (d.kind !== 'lesson') routes.add(`docs/${d.id}`);
}
let n = 0;
for (const r of routes) {
  const file = join('dist', r, 'index.html');
  if (existsSync(file)) continue;
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, html);
  n++;
}
writeFileSync('dist/404.html', `<!doctype html><meta charset="utf-8"><title>Form.js Field Guide</title><script>sessionStorage.setItem('spa-redirect', location.pathname + location.search + location.hash);location.replace('${base}');</script>`);
console.log(`spa-fallback: ${n} route pages + dist/404.html`);
