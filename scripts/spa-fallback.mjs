// GitHub Pages has no SPA routing, and search engines should not need JavaScript. After the build:
// 1. Every page gets its own dist/<route>/index.html: its own title, description, canonical URL and
//    structured data, and its text as plain HTML inside #root. Readers see that text until the app
//    has started (src/static.ts keeps it on screen); crawlers and AI agents read it as it is.
// 2. sitemap.xml lists every page once, under its canonical address (with the slash Pages adds).
// 3. 404.html catches the rest: it saves the requested path and loads index.html, which restores
//    it (see src/main.tsx).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { Marked } from 'marked';
import { createServer } from 'vite';

const base = (process.env.BASE_PATH || '/').replace(/\/?$/, '/');
const SITE = (process.env.SITE_URL || 'https://samabaasi.github.io/formjs').replace(/\/$/, '');
const NAME = 'Form.js Field Guide';
const shell = readFileSync('dist/index.html', 'utf8');
const { docs } = JSON.parse(readFileSync('dist/docs/index.json', 'utf8'));
const { parts } = JSON.parse(readFileSync('dist/docs/curriculum.json', 'utf8'));

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const plain = (s) => String(s ?? '').replace(/`/g, '').replace(/\*\*/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/\s+/g, ' ').trim();
const cut = (s, n) => (s.length <= n ? s : s.slice(0, s.lastIndexOf(' ', n - 1)) + '…');
const marked = new Marked({ gfm: true });
/** site links get the base path */
const local = (html) => html.replace(/(href|src)="\/(?!\/)/g, `$1="${base}`);
const link = (to, text) => `<a href="${base}${to.replace(/^\//, '')}">${esc(text)}</a>`;
const NOT_CHECKED = '<p>Sent in by a reader. Nobody has checked this page against the code yet, so try it before you rely on it.</p>';
const text = (d) => (d.status === 'community-reported' ? NOT_CHECKED : '') + local(marked.parse(readFileSync(join('dist', d.md), 'utf8').replace(/^---\n[\s\S]*?\n---\n?/, '').replace(/^\s*# .+\n+/, '')));
const list = (items) => `<ul>${items.map((d) => `<li>${link(d.url, plain(d.title))}${d.symptom || d.summary ? ` — ${esc(plain(d.symptom || d.summary))}` : ''}</li>`).join('')}</ul>`;
const of = (kind) => docs.filter((d) => d.kind === kind).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

const catalog = readFileSync('src/components/catalog.ts', 'utf8');
const components = [...catalog.matchAll(/^    slug: '([a-z0-9-]+)'[\s\S]*?^    title: '((?:[^'\\]|\\.)*)'[\s\S]*?^    summary: '((?:[^'\\]|\\.)*)'/gm)]
  .map(([, slug, title, summary]) => ({ url: `/components/${slug}`, title: title.replace(/\\'/g, "'"), summary: summary.replace(/\\'/g, "'") }));
const slugs = [...catalog.matchAll(/^    slug: '([a-z0-9-]+)'/gm)].length;
if (components.length !== slugs) throw new Error(`spa-fallback: read ${components.length} of ${slugs} components from the catalogue`);

/** route -> { title, description, body, canonical?, type? } */
const pages = new Map();
const page = (route, p) => pages.set(route.replace(/^\//, ''), p);

// Home is the page itself, drawing and all: nothing moves when the app takes over
const vite = await createServer({ appType: 'custom', logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true, include: [] } });
const home = (await vite.ssrLoadModule('/src/prerender.tsx')).home();
// /r/<name>.json: what `npx shadcn@latest add …/r/star-rating.json` reads (see src/own)
const own = { ...(await vite.ssrLoadModule('/src/own/shadcn.ts')), ...(await vite.ssrLoadModule('/src/own/hosted.ts')), ...(await vite.ssrLoadModule('/src/own/ready/index.ts')) };
mkdirSync('dist/r/shadcn', { recursive: true });
for (const name of own.SHADCN) writeFileSync(`dist/r/shadcn/${name}.json`, own.shadcnItem(name));
for (const r of own.READY) writeFileSync(`dist/r/${r.name}.json`, await own.readyItem(r));
mkdirSync('dist/r/forms', { recursive: true });
const forms = await vite.ssrLoadModule('/src/own/forms.ts');
for (const w of forms.WHOLE) writeFileSync(`dist/r/forms/${w.slug}.json`, forms.wholeItem(w));
const ready = [...forms.WHOLE.map((w) => ({ url: `/components?form=${w.slug}`, title: `${w.name}: a whole form`, summary: w.say })), ...own.READY.map(({ name, label, say }) => ({ url: `/components/your-own?take=${name}`, title: label, summary: say }))];
await vite.close();
page('', { title: `${NAME}: extend bpmn-io Form.js with the real editor`, description: 'Learn to extend bpmn-io Form.js: custom components, fx properties, FEEL at runtime and your own evaluators, with the real editor, Properties Panel and live preview.', whole: home });
page('issues', { title: 'Common Form.js issues: causes and fixes', description: `${of('issue').length} problems people hit when they extend bpmn-io Form.js: error messages, a properties panel that disappears, disabled that does nothing. Cause and fix for each.`, body: list(of('issue')) });
const book = parts.map((p) => `<h2>Part ${p.part}: ${esc(p.title)}</h2>${list(p.lessons.filter((l) => l.url))}`).join('');
const pdf = '<p><a href="https://github.com/SamAbaasi/formjs/releases/latest/download/formjs-field-guide.pdf">Download the whole book as a free PDF</a></p>';
page('learn', { title: 'Learn to extend Form.js: lessons with live labs', description: `${of('lesson').length} short lessons on extending bpmn-io Form.js. Each one has a live lab with the real editor, and steps that are checked while you work.`, body: pdf + book });
page('book', { title: 'The Form.js Field Guide, all lessons in order', description: 'Every lesson of the Form.js Field Guide in reading order, from embedding a form to custom components, FEEL, evaluators and testing.', body: pdf + book, canonical: 'learn' });
page('articles', { title: 'Articles on extending bpmn-io Form.js', description: 'The article series behind this guide, checked against the source code, with the corrections listed at the top of each article.', body: list(of('article')) });
page('docs', { title: 'Form.js reference: events, schema keys, FEEL context', description: 'Reference for extending Form.js: events, modules and dependency injection, properties panel providers, schema keys, the FEEL context and its traps.', body: list(of('reference')) });
page('reference', { ...pages.get('docs'), canonical: 'docs' });
page('components', { title: `${own.READY.length} custom components for Form.js, live`, description: 'Components for bpmn-io Form.js that run in the page: signature, car damage, pain map, IBAN, star rating, file upload and whole forms. Try one, then take it with one command.', body: `${list(ready)}<p>${link('/components/your-own', 'Use your own React component')}</p><h2>Fields with rules and data</h2>${list(components)}` });
page('components/your-own', { title: 'Use your own React component in Form.js', description: 'Choose a React component file, or one from shadcn/ui. You get a short field file for bpmn-io Form.js, with its icon and its settings for the Properties Panel.', body: `<p>Choose the file of your React component, or take a slider, switch, select, toggle group, calendar, checkbox, one-time code or textarea from shadcn/ui. You get a folder for your project: your component as it is, and a short field file with its name, its icon and its settings for the Properties Panel. The file is read in your browser and goes nowhere.</p><p>${link('/components', `Or take one of ${own.READY.length} ready components`)}</p>` });
for (const c of components) page(c.url, { title: `${c.title}: a custom Form.js component`, description: cut(plain(c.summary), 158), body: `<p>${esc(plain(c.summary))}</p><p>${link('/components', 'All components')}</p>` });
page('check', { title: 'Check a Form.js form: find mistakes and repair them', description: 'Open a bpmn-io Form.js form and see its mistakes, with a repair for most of them. Click a field to learn why it is hidden, locked or refused. The file stays in your browser.', body: '<p>Open a .form file. The page tries its rules in many situations and lists what cannot work: a rule that never applies, a value that is no option, limits that refuse everything. Most of it is repaired with one click.</p><p>The form runs beside the list, with its hidden fields in their places. Click a field to read why it is hidden, locked, required or refused, and what would change that. You can also get test cases for the rules, and see what plain Form.js does not know.</p><p>The file is read in the browser. It is not stored and not sent.</p>' });
page('studio', { title: 'Form Studio: the real Form.js editor with extensions', description: 'The real bpmn-io Form.js editor, Properties Panel and preview in the browser, with fx properties and runtime rules. See schema, data, events and code change.', body: '<p>The real Form.js editor, Properties Panel and live preview, with the schema, data, events and registration code below it. It needs JavaScript.</p>' });
page('feel', { title: 'FEEL playground for Form.js: practice and test rules', description: 'Write FEEL expressions for Form.js and see the field react. Twelve practice tasks with checks, real examples, a rule builder and a linter for common traps.', body: '<p>Write a FEEL rule on real values, solve twelve practice tasks, or click a rule together. It needs JavaScript.</p>' });
page('logic', { title: 'Why is this Form.js field disabled or read-only?', description: 'See what locks a Form.js field: the form, a static switch or a FEEL rule. Change each one and watch the real form and the explanation change together.', body: '<p>A field can be locked by its own switch, by a FEEL rule, or by the whole form being read-only. Change each one and watch the form. It needs JavaScript.</p>' });
for (const t of new Set(docs.flatMap((d) => d.tracks || []))) page(`learn/${t}`, { title: `Learning path: ${t}`, description: `The lessons of the ${t} path of the Form.js Field Guide, in order, each with a live lab.`, body: list(of('lesson').filter((d) => (d.tracks || []).includes(t))) });
for (const d of docs) {
  const p = { title: plain(d.title), description: cut(plain(d.summary || d.symptom), 158), body: text(d), md: d.md, type: 'TechArticle' };
  page(d.url, p);
  if (`/docs/${d.id}` !== d.url && d.kind !== 'lesson') page(`docs/${d.id}`, { ...p, canonical: d.url.replace(/^\//, '') });
}

{ // the header links to /agents, a short address for the agents doc
  const agents = pages.get('docs/agents');
  if (!agents) throw new Error('spa-fallback: no page docs/agents');
  page('agents', { ...agents, canonical: 'docs/agents' });
}

const address = (route) => `${SITE}/${route ? `${route}/` : ''}`;
function html(route, p) {
  const url = address(p.canonical ?? route);
  const title = route === '' ? p.title : p.title.includes(NAME) ? p.title : `${p.title} | ${NAME}`;
  const data = p.type ? `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': p.type, headline: p.title, description: p.description, url, inLanguage: 'en', isAccessibleForFree: true, license: 'https://opensource.org/license/mit', isPartOf: { '@type': 'WebSite', name: NAME, url: `${SITE}/` } }).replace(/</g, '\\u003c')}</script>` : '';
  const head = [`<title>${esc(title)}</title>`, `<meta name="description" content="${esc(p.description)}" />`, `<link rel="canonical" href="${url}" />`,
    `<meta property="og:title" content="${esc(p.title)}" />`, `<meta property="og:description" content="${esc(p.description)}" />`, `<meta property="og:url" content="${url}" />`, `<meta property="og:type" content="${p.type ? 'article' : 'website'}" />`, `<meta property="og:site_name" content="${NAME}" />`, '<meta name="twitter:card" content="summary" />',
    ...(p.md ? [`<link rel="alternate" type="text/markdown" href="${base}${p.md.replace(/^\//, '')}" />`] : []), data].filter(Boolean).join('\n    ');
  const nav = [['learn', 'Learn'], ['articles', 'Articles'], ['docs', 'Reference'], ['components', 'Components'], ['issues', 'Issues'], ['check', 'Check'], ['studio', 'Studio'], ['logic', 'Logic'], ['feel', 'FEEL']].map(([to, t]) => link(to, t)).join('');
  const body = p.whole ? `<div data-static="/${route}"><div class="loading-bar"></div>${p.whole}</div>`
    : `<div class="app"><header class="topbar">${link('', NAME).replace('<a ', '<a class="brand" ').replace(`>${NAME}`, `><span class="mark"></span>${NAME}`)}<nav class="nav">${nav}</nav></header><main class="page"><div class="wrap static-page" data-static="/${route}"><article class="doc"><h1>${esc(p.title)}</h1>${p.body}</article></div></main></div>`;
  return shell.replace(/<title>[\s\S]*?<\/title>/, () => head).replace(/\s*<meta name="description"[^>]*>/, (m, at) => (at < shell.indexOf('<title>') ? '' : m))
    .replace(/<div id="root">[\s\S]*?<\/div>\s*(?=<\/body>|<script)/, () => `<div id="root">${body}</div>\n    `);
}

for (const [route, p] of pages) {
  if (!p.title || !p.description) throw new Error(`spa-fallback: "${route}" has no title or description`);
  const file = join('dist', route, 'index.html');
  mkdirSync(dirname(file), { recursive: true });
  const out = html(route, p);
  if ((out.match(/<title>/g) || []).length !== 1 || (out.match(/name="description"/g) || []).length !== 1 || !out.includes('data-static=')) throw new Error(`spa-fallback: the shell did not take the head of "${route}"`);
  writeFileSync(file, out);
}
const canonical = [...pages].filter(([, p]) => p.canonical === undefined).map(([route]) => address(route)).sort();
writeFileSync('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${canonical.map((u) => `  <url><loc>${u}</loc></url>`).join('\n')}\n</urlset>\n`);
writeFileSync('dist/404.html', `<!doctype html><meta charset="utf-8"><meta name="robots" content="noindex"><title>${NAME}</title><script>sessionStorage.setItem('spa-redirect', location.pathname + location.search + location.hash);location.replace('${base}');</script>`);
console.log(`spa-fallback: ${pages.size} pages with their own text, ${canonical.length} in sitemap.xml, dist/404.html`);
