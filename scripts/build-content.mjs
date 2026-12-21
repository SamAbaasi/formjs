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
  index.push({ id, title, kind, status, summary: summary || '', url: `/docs/${id}`, md: mdPath, headings: d.headings, keywords, sources, related });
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
