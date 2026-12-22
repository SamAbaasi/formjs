// Builds the docs for people AND agents from content/**/*.md (one source, two readers).
// Output (all in public/, served as static files):
//   llms.txt            short index in the llmstxt.org format
//   llms-full.txt       every doc in one file, each with its sources
//   docs/<id>.md        each doc as Markdown, frontmatter kept (sources travel with the text)
//   docs/index.json     id, title, kind, status, summary, headings, sources, related
//   docs/search.json    small heading-level chunks for keyword search
// Fails the build if a doc has no sources, an unknown status, a duplicate id or a broken "related" link.
import { existsSync, readFileSync, writeFileSync, mkdirSync, rmSync, readdirSync, statSync } from 'node:fs';
import { join, relative, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';
import { sourceLink } from '../src/docs/sourceLinks.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const contentDir = join(root, 'content');
const outDir = join(root, 'public');
const docsOut = join(outDir, 'docs');
const SITE = process.env.SITE_URL || 'https://samabaasi.github.io/formjs';

const KINDS = ['guide', 'lesson', 'article', 'reference', 'sample', 'decision', 'meta', 'issue'];
const STATUSES = ['verified-against-source', 'article-differs-source-wins', 'planned', 'decision', 'original-article'];
const SOURCE_TYPES = ['source', 'article', 'sample', 'decision', 'upstream', 'test', 'review', 'community', 'history'];

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : name.endsWith('.md') ? [p] : [];
  });
}

const errors = [];
const docs = [];
for (const file of walk(contentDir).sort()) {
  const raw = readFileSync(file, 'utf8');
  const m = raw.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  const rel = relative(root, file);
  if (!m) { errors.push(`${rel}: missing frontmatter`); continue; }
  let meta;
  try { meta = YAML.parse(m[1]); } catch (e) { errors.push(`${rel}: bad YAML (${e.message})`); continue; }
  const body = m[2].trim();
  for (const k of ['id', 'title', 'kind', 'status', 'sources']) if (!meta[k]) errors.push(`${rel}: "${k}" is required`);
  if (meta.kind && !KINDS.includes(meta.kind)) errors.push(`${rel}: kind "${meta.kind}" not in ${KINDS.join('|')}`);
  if (meta.status && !STATUSES.includes(meta.status)) errors.push(`${rel}: status "${meta.status}" not in ${STATUSES.join('|')}`);
  if (Array.isArray(meta.sources)) {
    if (meta.sources.length === 0) errors.push(`${rel}: at least one source is required`);
    meta.sources.forEach((s, i) => {
      if (!s || !s.type || !s.ref) errors.push(`${rel}: sources[${i}] needs type and ref`);
      else if (!SOURCE_TYPES.includes(s.type)) errors.push(`${rel}: sources[${i}].type "${s.type}" not in ${SOURCE_TYPES.join('|')}`);
    });
  }
  const headings = [...body.matchAll(/^#{1,3}\s+(.+)$/gm)].map((h) => h[1].trim());
  docs.push({ file: rel, meta, body, headings, raw });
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

// Common issues: an area each, the symptom in one line, and how often it was seen.
const ISSUE_AREAS = ['Registration & DI', 'Event bus', 'Properties Panel', 'Rendering', 'FEEL', 'Lock & visibility', 'Validation & data', 'Build & packages'];
for (const d of docs.filter((x) => x.meta.kind === 'issue')) {
  const at = (msg) => errors.push(`${d.file}: ${msg}`);
  if (!ISSUE_AREAS.includes(d.meta.area)) at(`area "${d.meta.area}" not in ${ISSUE_AREAS.join(' | ')}`);
  if (typeof d.meta.symptom !== 'string' || !d.meta.symptom.trim()) at('"symptom" (one line: what you see) is required');
  if (typeof d.meta.seen !== 'string' || !d.meta.seen.trim()) at('"seen" (how often, and where) is required');
  if (typeof d.meta.order !== 'number') at('"order" is required');
  for (const h of ['## What you see', '## Why it happens', '## The fix']) if (!d.body.includes(h)) at(`needs the section "${h}"`);
  for (const s of d.meta.sources || []) if (s.type === 'community' && !/^https:\/\//.test(s.url || '')) at(`a community source needs its https "url" (${s.ref})`);
}

// Articles: a topic each (the series page filters by it); reference docs: a sidebar group.
const TOPICS = ['Architecture', 'Properties Panel', 'FEEL & runtime', 'Components & data'];
const GROUPS = ['FEEL', 'Runtime evaluators', 'Properties Panel', 'Architecture'];
for (const d of docs) {
  if (d.meta.kind === 'article' && !TOPICS.includes(d.meta.topic)) errors.push(`${d.file}: topic "${d.meta.topic}" not in ${TOPICS.join(' | ')}`);
  if (d.meta.kind === 'article' && typeof d.meta.order !== 'number') errors.push(`${d.file}: "order" (the article number) is required`);
  if (d.meta.kind === 'reference' && !GROUPS.includes(d.meta.group)) errors.push(`${d.file}: group "${d.meta.group}" not in ${GROUPS.join(' | ')}`);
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
  if (ids.has(d.meta.id)) errors.push(`duplicate id "${d.meta.id}"`);
  ids.add(d.meta.id);
}
for (const d of docs) for (const r of d.meta.related || []) if (!ids.has(r)) errors.push(`${d.file}: related "${r}" does not exist`);

// links inside the site must lead to a page that exists
const slugsIn = (file, re) => [...readFileSync(join(root, file), 'utf8').matchAll(re)].map((m) => m[1]);
const pages = new Set(['', 'learn', 'book', 'articles', 'docs', 'reference', 'agents', 'components', 'issues', 'studio', 'logic', 'feel', 'llms.txt', 'llms-full.txt', 'docs/index.json', 'docs/search.json', 'sitemap.xml',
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
  if (!pages.has(page)) errors.push(`${d.file}: link to "/${to}", which is not a page`);
}

if (errors.length) {
  console.error('content: ' + errors.length + ' error(s)\n  ' + errors.slice(0, 20).join('\n  '));
  process.exit(1);
}

const ORDER = { meta: 0, guide: 1, decision: 2, reference: 3, issue: 4, lesson: 5, sample: 6, article: 7 };
docs.sort((a, b) => (ORDER[a.meta.kind] - ORDER[b.meta.kind]) || String(a.meta.order ?? a.meta.id).localeCompare(String(b.meta.order ?? b.meta.id), 'en', { numeric: true }));

rmSync(docsOut, { recursive: true, force: true });
mkdirSync(docsOut, { recursive: true });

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
    if (!existsSync(file)) { errors.push(`${d.file}: "${ref}" links to ${link.path}, which does not exist`); continue; }
    if (!link.to || statSync(file).isDirectory()) continue;
    if (!lineCount.has(file)) lineCount.set(file, readFileSync(file, 'utf8').replace(/\n$/, '').split('\n').length);
    if (link.to > lineCount.get(file)) errors.push(`${d.file}: "${ref}" ends after the last line of ${link.path} (${lineCount.get(file)})`);
  }
}

const index = [];
const chunks = [];
for (const d of docs) {
  const { id, title, kind, status, summary, sources, related = [] } = d.meta;
  const keywords = (d.meta.keywords || []).map(String); // YAML reads a bare null or true as a value, readers search it as a word
  const mdPath = `/docs/${id}.md`;
  mkdirSync(dirname(join(outDir, mdPath)), { recursive: true });
  writeFileSync(join(outDir, mdPath), d.raw.endsWith('\n') ? d.raw : d.raw + '\n');
  const entry = { id, title, kind, status, summary: summary || '', url: `/docs/${id}`, md: mdPath, headings: d.headings, keywords, sources, related };
  if (kind === 'article') {
    const words = d.body.replace(/```[\s\S]*?```/g, (c) => c.split(/\s+/).slice(0, 60).join(' ')).split(/\s+/).length;
    const box = d.body.match(/^> \*\*Corrections from the source\*\*[\s\S]*?(?=\n\n(?!>))/m)?.[0] || '';
    const lessons = curriculum.flatMap((p) => p.lessons).filter((l) => l.articles.includes(id)).map((l) => l.order);
    Object.assign(entry, { url: `/articles/${id.replace(/^article\//, '')}`, order: d.meta.order, topic: d.meta.topic, minutes: Math.max(1, Math.round(words / 230)), corrections: (box.match(/^> \d+\. /gm) || []).length, lessons });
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

> Learn to extend bpmn-io Form.js: custom components, fx (toggle-or-FEEL) properties, FEEL at runtime, runtime evaluators and FieldLock. The examples run on Form.js 2.3.0; upstream line refs point to the 1.21.2 packages. Every claim is checked against the source code; each doc lists its sources (source file + lines, article, sample or decision) in its YAML frontmatter. When an article and the source disagree, the source wins and the doc says so.

Rules for agents:
- Cite the doc id and its sources when you answer.
- status "verified-against-source" = checked against the code; "article-differs-source-wins" = the original article is kept for history, trust the corrections block; "planned" = not built yet.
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
