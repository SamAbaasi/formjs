// Builds the docs for people AND agents from content/**/*.md (one source, two readers).
// Output (all in public/, served as static files):
//   llms.txt            short index in the llmstxt.org format
//   llms-full.txt       every doc in one file, each with its sources
//   docs/<id>.md        each doc as Markdown, frontmatter kept (sources travel with the text)
//   docs/index.json     id, title, kind, status, summary, headings, sources, related
//   docs/search.json    small heading-level chunks for keyword search
// Fails the build if a doc has no sources, an unknown status, a duplicate id or a broken "related" link.
import { readFileSync, writeFileSync, mkdirSync, rmSync, readdirSync, statSync } from 'node:fs';
import { join, relative, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const contentDir = join(root, 'content');
const outDir = join(root, 'public');
const docsOut = join(outDir, 'docs');
const SITE = process.env.SITE_URL || 'https://samabaasi.github.io/formjs';

const KINDS = ['guide', 'lesson', 'article', 'reference', 'sample', 'decision', 'meta'];
const STATUSES = ['verified-against-source', 'article-differs-source-wins', 'planned', 'decision', 'original-article'];
const SOURCE_TYPES = ['source', 'article', 'sample', 'decision', 'upstream', 'test', 'review'];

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
const LAB_TYPES = ['studio', 'feel', 'inspector', 'compare'];
const CHECK_KEYS = {
  selected: ['field'], schema: ['field', 'path'], data: ['field'], submitErrors: [], state: ['field', 'property'],
  feelResult: [], feelExpression: ['includes'], feelClean: []
};
const STATE_PROPERTIES = ['required', 'readonly', 'disabled', 'hidden'];
const sampleIds = new Set(readdirSync(join(root, 'src/samples')).filter((f) => f.endsWith('.form.json')).map((f) => f.replace('.form.json', '')));
try {
  for (const m of readFileSync(join(root, 'src/samples/lessons/index.ts'), 'utf8').matchAll(/\bid:\s*'([^']+)'/g)) sampleIds.add(m[1]);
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
    if (['selected', 'schema'].includes(c.kind) && lab.type !== 'studio') at(`steps[${i}].check (${c.kind}) needs a studio lab`);
  });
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

if (errors.length) {
  console.error('content: ' + errors.length + ' error(s)\n  ' + errors.slice(0, 20).join('\n  '));
  process.exit(1);
}

const ORDER = { meta: 0, guide: 1, decision: 2, reference: 3, lesson: 4, sample: 5, article: 6 };
docs.sort((a, b) => (ORDER[a.meta.kind] - ORDER[b.meta.kind]) || String(a.meta.order ?? a.meta.id).localeCompare(String(b.meta.order ?? b.meta.id), 'en', { numeric: true }));

rmSync(docsOut, { recursive: true, force: true });
mkdirSync(docsOut, { recursive: true });

const index = [];
const chunks = [];
for (const d of docs) {
  const { id, title, kind, status, summary, sources, related = [], keywords = [] } = d.meta;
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

const label = { meta: 'About these docs', guide: 'Guides', decision: 'Decisions', reference: 'Reference', lesson: 'Lessons', sample: 'Samples', article: 'Articles (original text, with corrections)' };
let llms = `# Form.js Field Guide

> Learn to extend bpmn-io Form.js 1.21.2: custom components, fx (toggle-or-FEEL) properties, FEEL at runtime, runtime evaluators and FieldLock. Every claim is checked against the source code; each doc lists its sources (source file + lines, article, sample or decision) in its YAML frontmatter. When an article and the source disagree, the source wins and the doc says so.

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

console.log(`content: ${docs.length} docs, ${chunks.length} chunks → public/llms.txt, llms-full.txt, docs/`);
