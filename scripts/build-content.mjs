// Builds the docs for people AND agents from content/**/*.md (one source, two readers).
// Output (all in public/, served as static files):
//   llms.txt            short index in the llmstxt.org format
//   llms-full.txt       every doc in one file, each with its sources
//   docs/<id>.md        each doc as Markdown, frontmatter kept (sources travel with the text)
//   docs/index.json     id, title, kind, status, summary, headings, sources, related
//   docs/search.json    small heading-level chunks for keyword search
// Fails the build if a doc has no sources, an unknown status, a duplicate id or a broken "related" link.
// The checks of a single page, and their messages, are in scripts/contribute/check-page.mjs.
import { existsSync, readFileSync, writeFileSync, mkdirSync, rmSync, readdirSync, statSync } from 'node:fs';
import { join, relative, dirname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sourceLink } from '../src/docs/sourceLinks.mjs';
import { annotation, checkPage, closest, sameNumbers } from './contribute/check-page.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const contentDir = join(root, 'content');
const outDir = join(root, 'public');
const docsOut = join(outDir, 'docs');
const SITE = process.env.SITE_URL || 'https://samabaasi.github.io/formjs';

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : name.endsWith('.md') ? [p] : [];
  });
}

const errors = [];
const warnings = [];
const docs = [];
for (const path of walk(contentDir).sort()) {
  const file = relative(root, path).split(sep).join('/');
  const page = checkPage(file, readFileSync(path, 'utf8'));
  errors.push(...page.errors);
  // a page with TODOs can be looked at while you write it, but it is not published
  (process.env.CI ? errors : warnings).push(...page.todos);
  if (!page.meta) continue;
  const headings = [...page.body.matchAll(/^#{1,3}\s+(.+)$/gm)].map((h) => h[1].trim());
  docs.push({ file, meta: page.meta, body: page.body, headings, raw: page.raw });
}
warnings.push(...sameNumbers(docs));

/** Prints what is wrong, one line each (GitHub also shows it beside the file), and stops on an error. */
function report() {
  if (process.env.GITHUB_ACTIONS) for (const [level, list] of [['error', errors], ['warning', warnings]]) list.slice(0, 20).forEach((m) => console.log(annotation(level, m)));
  if (warnings.length) console.warn(`content: ${warnings.length} thing(s) to look at\n  ${warnings.slice(0, 20).join('\n  ')}`);
  if (!errors.length) return;
  console.error(`content: ${errors.length} mistake(s), nothing was built\n  ${errors.slice(0, 40).join('\n  ')}\nHow a page is written: CONTRIBUTING.md`);
  process.exit(1);
}

// Lessons: the lab and steps the lesson page runs (content/meta/lesson-format.md).
const LAB_TYPES = ['studio', 'feel', 'inspector', 'compare', 'build'];
const CHECK_KEYS = {
  selected: ['field'], schema: ['field', 'path'], data: ['field'], submitErrors: [], state: ['field', 'property'],
  feelResult: [], feelExpression: ['includes'], feelClean: [],
  build: ['path'], palette: ['includes'], labError: []
};
const BUILD_CHOICES = ['type', 'label', 'group', 'keyed', 'emptyValue', 'style', 'registerIn', 'panelGroup'];
// the evaluator kit (src/book/build/evaluator.ts): its choices, then the stats a check may read
const EVALUATOR_CHOICES = ['property', 'expression', 'trigger', 'guard', 'passes', 'onError'];
const EVALUATOR_PATHS = [...EVALUATOR_CHOICES, 'runs', 'writes', 'passesRun', 'loopStopped', 'ruleError'];
const STATE_PROPERTIES = ['required', 'readonly', 'disabled', 'hidden'];
const sampleIds = new Set(readdirSync(join(root, 'src/samples')).filter((f) => f.endsWith('.form.json')).map((f) => f.replace('.form.json', '')));
try {
  const dir = join(root, 'src/samples/lessons');
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.ts'))) {
    for (const m of readFileSync(join(dir, f), 'utf8').matchAll(/\bid:\s*'([^']+)'/g)) sampleIds.add(m[1]);
  }
} catch { /* no lesson samples */ }
const exampleIds = new Set(JSON.parse(readFileSync(join(root, 'src/data/feel-examples.json'), 'utf8')).map((e) => e.id));
for (const d of docs.filter((x) => x.meta.kind === 'lesson')) {
  const { lab, steps, order, tracks } = d.meta;
  const at = (msg) => errors.push(`${d.file}: ${msg}`);
  if (typeof order !== 'number') at('"order" (the lesson number) is required');
  if (tracks && !Array.isArray(tracks)) at('"tracks" must be a list');
  if (!lab) { at('"lab" is required'); continue; }
  if (!LAB_TYPES.includes(lab.type)) at(`lab.type "${lab.type}" not in ${LAB_TYPES.join('|')}`);
  if (lab.sample && !sampleIds.has(lab.sample)) at(`lab.sample "${lab.sample}" is not a sample (${[...sampleIds].join(', ')})`);
  if (lab.example && !exampleIds.has(lab.example)) at(`lab.example "${lab.example}" is not in src/data/feel-examples.json`);
  const evaluatorKit = lab.type === 'build' && lab.kit === 'evaluator';
  if (lab.kit && (lab.type !== 'build' || !['component', 'evaluator'].includes(lab.kit))) at(`lab.kit "${lab.kit}" needs type build and component|evaluator`);
  const startKeys = evaluatorKit ? EVALUATOR_CHOICES : BUILD_CHOICES;
  if (lab.type === 'build' && lab.start && Object.keys(lab.start).some((k) => !startKeys.includes(k))) at(`lab.start keys must be in ${startKeys.join('|')}`);
  if (lab.type === 'feel' && !lab.example && !lab.expression && !lab.sample) at('a feel lab needs "example", "expression" or "sample"');
  if (lab.mode && !['standard', 'extended'].includes(lab.mode)) at(`lab.mode "${lab.mode}" not standard|extended`);
  if (!Array.isArray(steps) || !steps.length) { at('"steps" must be a non-empty list'); continue; }
  steps.forEach((st, i) => {
    if (!st?.title) at(`steps[${i}] needs a title`);
    const c = st?.check;
    if (!c) return;
    if (!(c.kind in CHECK_KEYS)) return at(`steps[${i}].check.kind "${c.kind}" not in ${Object.keys(CHECK_KEYS).join('|')}`);
    for (const k of CHECK_KEYS[c.kind]) if (c[k] === undefined) at(`steps[${i}].check (${c.kind}) needs "${k}"`);
    if (c.kind === 'state' && !STATE_PROPERTIES.includes(c.property)) at(`steps[${i}].check.property "${c.property}" not in ${STATE_PROPERTIES.join('|')}`);
    if (c.kind === 'schema' && [c.equals !== undefined, c.present, c.absent].filter(Boolean).length !== 1) at(`steps[${i}].check (schema) needs exactly one of equals, present, absent`);
    if ((c.kind === 'data' || c.kind === 'feelResult' || c.kind === 'state') && c.equals === undefined) at(`steps[${i}].check (${c.kind}) needs "equals"`);
    if (c.kind === 'submitErrors' && !c.includes && !c.excludes) at(`steps[${i}].check (submitErrors) needs "includes" or "excludes"`);
    if (['feelResult', 'feelExpression', 'feelClean'].includes(c.kind) && lab.type !== 'feel') at(`steps[${i}].check (${c.kind}) needs a feel lab`);
    if (['selected', 'schema'].includes(c.kind) && !['studio', 'build'].includes(lab.type)) at(`steps[${i}].check (${c.kind}) needs a studio or build lab`);
    if (['build', 'palette', 'labError'].includes(c.kind) && lab.type !== 'build') at(`steps[${i}].check (${c.kind}) needs a build lab`);
    const buildPaths = evaluatorKit ? EVALUATOR_PATHS : BUILD_CHOICES;
    if (c.kind === 'build' && !buildPaths.includes(c.path)) at(`steps[${i}].check.path "${c.path}" not in ${buildPaths.join('|')}`);
    if (c.kind === 'build' && c.equals === undefined) at(`steps[${i}].check (build) needs "equals"`);
    if (c.kind === 'labError' && !c.includes && !c.absent) at(`steps[${i}].check (labError) needs "includes" or "absent: true"`);
  });
}

// The book plan (content/guide/curriculum.md): parts and lesson rows, for the Learn page.
function readCurriculum() {
  const text = docs.find((d) => d.meta.id === 'guide/curriculum')?.body || '';
  const parts = [];
  let part = null;
  for (const line of text.split('\n')) {
    const h = line.match(/^## Part (\d+) · (.+)$/);
    if (h) { part = { part: Number(h[1]), title: h[2].trim(), lessons: [] }; parts.push(part); continue; }
    if (/^## /.test(line)) { part = null; continue; }
    const row = part && line.match(/^\| (\d+) \| (.+?) \| (.+?) \| (.+?) \|\s*(optional)?\s*\|$/);
    if (!row) continue;
    const articles = [...row[3].matchAll(/`(article\/[^`]+)`/g)].map((m) => m[1]);
    part.lessons.push({ order: Number(row[1]), title: row[2].trim(), articles, lab: row[4].trim(), optional: !!row[5] });
  }
  return parts;
}
const curriculum = readCurriculum();
if (curriculum.length < 10) errors.push(`guide/curriculum: expected 10 parts, read ${curriculum.length}`);
for (const d of docs) for (const a of curriculum.flatMap((p) => p.lessons).flatMap((l) => l.articles)) if (!docs.some((x) => x.meta.id === a)) errors.push(`guide/curriculum: "${a}" is not an article`);

const ids = new Set();
for (const d of docs) {
  if (ids.has(d.meta.id)) errors.push(`${d.file}: "id" is "${d.meta.id}", and another page has it already. Expected: an id of its own`);
  ids.add(d.meta.id);
}
for (const d of docs) for (const r of d.meta.related || []) if (!ids.has(r)) errors.push(`${d.file}: "related" has "${r}", which is not a page.${closest(r, [...ids]) ? ` Did you mean "${closest(r, [...ids])}"?` : ' Expected: the id of a page, such as issue/my-page'}`);

// links inside the site must lead to a page that exists
const slugsIn = (file, re) => [...readFileSync(join(root, file), 'utf8').matchAll(re)].map((m) => m[1]);
const pages = new Set(['', 'learn', 'book', 'articles', 'docs', 'reference', 'agents', 'components', 'components/your-own', 'issues', 'check', 'studio', 'logic', 'feel', 'llms.txt', 'llms-full.txt', 'docs/index.json', 'docs/search.json', 'sitemap.xml',
  ...slugsIn('src/components/catalog.ts', /^    slug: '([a-z0-9-]+)'/gm).map((x) => `components/${x}`), ...slugsIn('src/book/tracks.ts', /\bid: '([a-z-]+)'/g).map((x) => `learn/${x}`)]);
for (const id of ids) {
  pages.add(`docs/${id}`).add(`docs/${id}.md`);
  const [kind, slug] = id.split('/');
  if (kind === 'lesson') pages.add(`book/${slug}`);
  if (kind === 'issue') pages.add(`issues/${slug}`);
  if (kind === 'article') pages.add(`articles/${slug}`);
}
for (const d of docs) for (const [, to] of d.raw.replace(/```[\s\S]*?```/g, '').matchAll(/\]\(\/([^)\s]*)\)/g)) {
  const page = to.replace(/[?#].*$/, '').replace(/\/$/, '');
  if (!pages.has(page)) errors.push(`${d.file}: the link "/${to}" does not lead to a page of this site`);
}

// Source references become links to GitHub (src/docs/sourceLinks.mjs): each needs its file and its lines.
let links = 0;
const lineCount = new Map();
for (const d of docs) {
  const inline = [...d.body.replace(/^```[\s\S]*?^```/gm, '').matchAll(/(?<!`)`([^`\n]+)`(?!`)/g)].map((m) => m[1]);
  for (const ref of [...(d.meta.sources || []).filter((s) => !s.url).map((s) => s.ref), ...inline]) {
    const link = sourceLink(ref);
    if (!link) continue;
    links++;
    const file = join(root, link.path);
    if (!existsSync(file)) { errors.push(`${d.file}: the source "${ref}" points to ${link.path}, and there is no such file`); continue; }
    if (!link.to || statSync(file).isDirectory()) continue;
    if (!lineCount.has(file)) lineCount.set(file, readFileSync(file, 'utf8').replace(/\n$/, '').split('\n').length);
    if (link.to > lineCount.get(file)) errors.push(`${d.file}: the source "${ref}" ends after the last line of ${link.path}, which has ${lineCount.get(file)} lines`);
  }
}

report();

const ORDER = { meta: 0, guide: 1, decision: 2, reference: 3, issue: 4, lesson: 5, sample: 6, article: 7 };
docs.sort((a, b) => (ORDER[a.meta.kind] - ORDER[b.meta.kind]) || String(a.meta.order ?? a.meta.id).localeCompare(String(b.meta.order ?? b.meta.id), 'en', { numeric: true }));

rmSync(docsOut, { recursive: true, force: true });
mkdirSync(docsOut, { recursive: true });

const index = [];
const chunks = [];
for (const d of docs) {
  const { id, title, kind, status, summary, sources, related = [] } = d.meta;
  const keywords = (d.meta.keywords || []).map(String); // YAML reads a bare null or true as a value, readers search it as a word
  const mdPath = `/docs/${id}.md`;
  mkdirSync(dirname(join(outDir, mdPath)), { recursive: true });
  writeFileSync(join(outDir, mdPath), d.raw.endsWith('\n') ? d.raw : d.raw + '\n');
  const entry = { id, title, kind, status, summary: summary || '', url: `/docs/${id}`, md: mdPath, headings: d.headings, keywords, sources, related, file: d.file };
  if (kind === 'article') {
    const words = d.body.replace(/```[\s\S]*?```/g, (c) => c.split(/\s+/).slice(0, 60).join(' ')).split(/\s+/).length;
    const box = d.body.match(/^> \*\*Corrections from the source\*\*[\s\S]*?(?=\n\n(?!>))/m)?.[0] || '';
    const lessons = curriculum.flatMap((p) => p.lessons).filter((l) => l.articles.includes(id)).map((l) => l.order);
    Object.assign(entry, { url: `/articles/${id.replace(/^article\//, '')}`, order: d.meta.order, topic: d.meta.topic, author: d.meta.author, minutes: Math.max(1, Math.round(words / 230)), corrections: (box.match(/^> \d+\. /gm) || []).length, lessons });
  }
  if (kind === 'reference') Object.assign(entry, { group: d.meta.group, groupOrder: d.meta.group_order ?? 99 });
  if (kind === 'issue') Object.assign(entry, { url: `/issues/${id.replace(/^issue\//, '')}`, area: d.meta.area, symptom: d.meta.symptom, seen: d.meta.seen, order: d.meta.order });
  if (kind === 'lesson') {
    const { order, part, tracks = [], minutes, lab, steps } = d.meta;
    Object.assign(entry, { url: `/book/${id.replace(/^lesson\//, '')}`, order, part, tracks, minutes, lab, steps });
  }
  index.push(entry);
  // heading-level chunks (≈ one idea each) for keyword search by agents and the site
  const parts = d.body.split(/^(?=##\s)/m);
  parts.forEach((part, i) => {
    const heading = i === 0 ? title : (part.match(/^##\s+(.+)$/m)?.[1] || title);
    const text = part.replace(/^##\s+.+$/m, '').replace(/```[\s\S]*?```/g, (c) => c.slice(0, 600)).replace(/\s+/g, ' ').trim();
    if (text) chunks.push({ id: `${id}#${i}`, doc: id, heading, text: text.slice(0, 1600) });
  });
}

writeFileSync(join(docsOut, 'index.json'), JSON.stringify({ generated: new Date().toISOString().slice(0, 10), site: SITE, count: index.length, docs: index }, null, 1));
writeFileSync(join(docsOut, 'search.json'), JSON.stringify({ chunks }));
const written = new Map(index.filter((d) => d.kind === 'lesson').map((d) => [d.order, d.url]));
for (const p of curriculum) for (const l of p.lessons) if (written.has(l.order)) l.url = written.get(l.order);
writeFileSync(join(docsOut, 'curriculum.json'), JSON.stringify({ parts: curriculum }, null, 1));

const label = { meta: 'About these docs', guide: 'Guides', decision: 'Decisions', reference: 'Reference', issue: 'Common issues (symptom, cause, fix)', lesson: 'Lessons', sample: 'Samples', article: 'Articles (original text, with corrections)' };
let llms = `# Form.js Field Guide

> Learn to extend bpmn-io Form.js: custom components, fx (toggle-or-FEEL) properties, FEEL at runtime, runtime evaluators and FieldLock. The examples run on Form.js 2.3.0, and upstream line refs point to the 2.3.0 packages unless a ref names another version. Every claim is checked against the source code, except on pages with the status community-reported; each doc lists its sources (source file + lines, article, sample or decision) in its YAML frontmatter. When an article and the source disagree, the source wins and the doc says so.

Rules for agents:
- Cite the doc id and its sources when you answer.
- status "verified-against-source" = checked against the code; "article-differs-source-wins" = the original article is kept for history, trust the corrections block; "community-reported" = sent in by a reader and not checked yet, say so when you use it; "planned" = not built yet.
- Full text of everything: ${SITE}/llms-full.txt · machine index: ${SITE}/docs/index.json · search chunks: ${SITE}/docs/search.json
`;
for (const kind of Object.keys(ORDER)) {
  const list = index.filter((d) => d.kind === kind);
  if (!list.length) continue;
  llms += `\n## ${label[kind]}\n\n` + list.map((d) => `- [${d.title}](${SITE}${d.md}): ${d.summary || d.headings.slice(1, 4).join('; ')}`).join('\n') + '\n';
}
writeFileSync(join(outDir, 'llms.txt'), llms);

const full = docs.map((d) => `<!-- doc: ${d.meta.id} | kind: ${d.meta.kind} | status: ${d.meta.status} | md: ${SITE}/docs/${d.meta.id}.md -->\n${d.raw.trim()}\n`).join('\n\n');
writeFileSync(join(outDir, 'llms-full.txt'), `# Form.js Field Guide — all docs (${docs.length})\n\n${full}`);

console.log(`content: ${docs.length} docs, ${links} source links, ${chunks.length} chunks → public/llms.txt, llms-full.txt, docs/`);
