// The free book: every lesson in reading order plus the common issues, as one PDF.
//   npm run content && npm run book      → dist-book/formjs-field-guide.pdf
// It renders with the site's own Markdown and code colours (src/markdown.ts), prints with Chrome
// twice (the second time with page numbers in the table of contents) and needs python3 + pypdf
// for reading those numbers. The PDF goes to GitHub Releases, not into the repository.
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createServer } from 'vite';
import { chromium } from '@playwright/test';
import { parse } from 'yaml';

const SITE = 'https://samabaasi.github.io/formjs';
const OUT = 'dist-book';
const AUTHOR = 'Saman Abbasi'; // the author's own choice for the book; the site itself signs as Sami
const EDITION = process.env.EDITION || new Date().toISOString().slice(0, 10);
mkdirSync(OUT, { recursive: true });

const vite = await createServer({ cacheDir: 'node_modules/.vite-book', server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } });
const { renderMarkdown, renderInline } = await vite.ssrLoadModule('/src/markdown.ts');

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const read = (dir) => readdirSync(`content/${dir}`).filter((f) => f.endsWith('.md')).sort().map((f) => {
  const raw = readFileSync(`content/${dir}/${f}`, 'utf8');
  const end = raw.indexOf('\n---', 3);
  const front = parse(raw.slice(4, end));
  return { ...front, slug: front.id.replace(/^[a-z]+\//, ''), md: raw.slice(end + 4).replace(/^\s+/, '').replace(/^#\s+.+\n+/, '') };
});
const lessons = read('lesson').sort((a, b) => a.order - b.order);
// pages that nobody has checked yet stay on the site, where a page can still change
const issues = read('issue').filter((i) => i.status !== 'community-reported').sort((a, b) => (a.order ?? 99) - (b.order ?? 99) || a.title.localeCompare(b.title));
const { parts } = JSON.parse(readFileSync('public/docs/curriculum.json', 'utf8'));
const reference = JSON.parse(readFileSync('public/docs/index.json', 'utf8')).docs.filter((d) => d.kind === 'reference');

const anchors = new Map([
  ...lessons.flatMap((l) => [[`/book/${l.slug}`, `l${l.order}`], [`/docs/lesson/${l.slug}`, `l${l.order}`]]),
  ...issues.flatMap((i) => [[`/issues/${i.slug}`, `i-${i.slug}`], [`/docs/issue/${i.slug}`, `i-${i.slug}`]])
]);
/** ids stay unique in one file; links to pages that are in the book stay in the book, the rest go to the site */
const place = (html, prefix) => html
  .replace(/<a class="anchor"[^>]*>#<\/a>/g, '')
  .replace(/ id="([^"]+)"/g, ` id="${prefix}-$1"`)
  .replace(/href="#([^"]+)"/g, `href="#${prefix}-$1"`)
  .replace(/href="(\/[^"]*)"/g, (_, to) => {
    const inBook = anchors.get(to.replace(/[?#].*$/, '').replace(/(.)\/$/, '$1'));
    return `href="${inBook ? `#${inBook}` : SITE + to}"`;
  })
  .replace(/<span class="code-actions">[\s\S]*?<\/span>/g, '').replace(/<span class="dots"[\s\S]*?<\/span>/g, '')
  .replace(/<button type="button" class="code-more"[\s\S]*?<\/button>/g, '').replace(/ foldable folded/g, '')
  .replace(/ tabindex="0"/g, '');
const body = (md, prefix) => place(renderMarkdown(md), prefix);
const inline = (s, prefix) => place(renderInline(String(s ?? '')), prefix);
const bare = (s) => String(s).replace(/`/g, '');

function lesson(l) {
  const steps = (l.steps || []).map((s) => `<li><b>${inline(s.title, `l${l.order}`)}</b> ${inline(s.text, `l${l.order}`)}</li>`).join('');
  const url = `${SITE}/book/${l.slug}/`;
  return `<section class="lesson" style="page:l${l.order}"><p class="kicker">Lesson ${l.order}${l.minutes ? ` · ${l.minutes} min` : ''}</p>
<h1 id="l${l.order}">${esc(bare(l.title))}</h1><p class="summary">${inline(l.summary, `l${l.order}`)}</p>
${body(l.md, `l${l.order}`)}
${steps ? `<aside class="lab"><p class="lab-title">Do it live</p><p>The page of this lesson has the running lab. It checks each step while you work: <a href="${url}">${url.replace('https://', '')}</a></p><ol>${steps}</ol></aside>` : ''}</section>`;
}
const issue = (i) => `<section class="issue"><h2 id="i-${i.slug}">${esc(bare(i.title))}</h2>${i.symptom ? `<p class="summary">${inline(i.symptom, `i-${i.slug}`)}</p>` : ''}
${body(i.md, `i-${i.slug}`).replace(/<(\/?)h3/g, '<$1h4').replace(/<(\/?)h2/g, '<$1h3')}</section>`;

const row = (id, label, n, cls = '') => `<li class="${cls}"><a href="#${id}"><span class="t">${esc(bare(label))}</span><span class="dots"></span><span class="n">${n.get(id) ?? ''}</span></a></li>`;
const toc = (n) => `<section class="toc" style="page:front"><h1 id="contents"><a href="#contents">Contents</a></h1><ul>${row('about', 'About this book', n)}</ul>
${parts.map((p) => `<h2 class="toc-part"><a href="#p${p.part}">Part ${p.part}. ${esc(p.title)}</a></h2><ul>${lessons.filter((l) => l.part === p.part).map((l) => row(`l${l.order}`, `${l.order}. ${l.title}`, n)).join('')}</ul>`).join('')}
<h2 class="toc-part"><a href="#issues">Appendix</a></h2><ul>${row('issues', 'Common issues and their fixes', n)}${issues.map((i) => row(`i-${i.slug}`, i.title, n, 'sub')).join('')}${row('more', 'The reference and the tools online', n)}</ul></section>`;

const headers = lessons.map((l) => `@page l${l.order}{@top-left{content:"${l.order}. ${bare(l.title).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"}}`).join('\n');
const coverPage = `<section class="cover"><img src="cover-a4.png" alt="Form.js Field Guide. Custom components, fx properties, FEEL and evaluators for bpmn-io Form.js. ${AUTHOR}."></section>`;
const page = (n) => `<!doctype html><html lang="en" data-code-theme="paper"><head><meta charset="utf-8"><title>Form.js Field Guide</title><meta name="author" content="${AUTHOR}">
<style>${readFileSync('src/styles/code.css', 'utf8')}
${readFileSync('scripts/book/book.css', 'utf8')}
${headers}</style></head><body>
${coverPage}
<section class="colophon" style="page:plain"><div><p class="quote">“The zakat of knowledge is spreading it.”<br><span>Imam Ali ibn Abi Talib</span></p>
<p><b>Form.js Field Guide</b>, edition of ${EDITION}. Written for Form.js 2.3.0.</p>
<p>The live site, with the labs, the FEEL playground and the Studio: <a href="${SITE}/">${SITE.replace('https://', '')}</a><br>Source: <a href="https://github.com/SamAbaasi/formjs">github.com/SamAbaasi/formjs</a></p>
<p>© 2026 ${AUTHOR}. The text of this book is free to share and adapt, also commercially, under the Creative Commons Attribution 4.0 licence (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>). Name the author and the book, link to the site and to the licence, and say what you changed. The code in the book is under the MIT licence.</p>
<p>This is an independent guide. It is not made or endorsed by bpmn.io or Camunda; Form.js, bpmn.io and Camunda are names of their owners. Form.js itself comes with its own licence.</p>
<p>Found a mistake? Please open an issue: <a href="https://github.com/SamAbaasi/formjs/issues">github.com/SamAbaasi/formjs/issues</a></p><p>Made with love by Sami ♥</p></div></section>
${toc(n)}
<section style="page:front"><h1 id="about">About this book</h1>
<p>Form.js is the form editor and viewer of bpmn.io. It is easy to embed. The hard questions start one day later: how do I add my own field, my own group in the Properties Panel, a rule that hides a field, a value that is calculated from other fields? This book answers them in small steps.</p>
<h2>Who it is for</h2><p>For developers who put Form.js into a product. You should know JavaScript and have seen a component library such as React. You do not need to know Preact, FEEL or the inside of bpmn.io.</p>
<h2>How to read it</h2><p>Parts 1 and 2 build the base: what the editor writes, how services find each other, and your first component. After that you can take the parts in any order: the Properties Panel (3), FEEL (4), fx properties (5) and evaluators that run rules while the form is open (6). Part 9 is optional: it takes six components apart. The appendix lists common problems by their error message.</p>
<p>Every lesson ends with <b>Do it live</b>: the steps of its lab. The lab itself runs on the site, with the real editor, and checks each step.</p>
<h2>What it is based on</h2><p>The lessons come from a working extension of Form.js and from the source code of Form.js 2.3.0. Where an earlier article and the code disagreed, the code won, and the text says so. References such as <code>dist/index.es.js#L10151</code> point to the exact lines in the published package; “source” means the extension this guide started from, and “Field Guide” means the code in the repository.</p>
<p>Line numbers and private services belong to version 2.3.0. If you use another version, check them first. The extension this guide started from uses 1.21.2; where the two versions behave differently, the text says so.</p></section>
${parts.map((p) => `<section class="part" id="p${p.part}" style="page:plain"><p class="kicker">Part ${p.part}</p><p class="part-title">${esc(p.title)}</p><ul>${lessons.filter((l) => l.part === p.part).map((l) => `<li><a href="#l${l.order}">${l.order}. ${esc(bare(l.title))}</a></li>`).join('')}</ul></section>${lessons.filter((l) => l.part === p.part).map(lesson).join('\n')}`).join('\n')}
<section style="page:issues"><p class="kicker">Appendix</p><h1 id="issues">Common issues and their fixes</h1><p>Search this list for your error message. Each entry says what you see, why it happens and what to change. All of them were run again on Form.js 2.3.0; where a part was not run, the entry says so.</p>${issues.map(issue).join('\n')}</section>
<section style="page:issues"><h1 id="more">The reference and the tools online</h1><p>These pages change with Form.js, so they live on the site and not in the book.</p><ul>
<li><a href="${SITE}/studio/">Form Studio</a>: the real editor, panel and preview, with schema, data, events and code.</li><li><a href="${SITE}/feel/">FEEL playground</a>: write a rule, watch the field react, solve the practice tasks.</li><li><a href="${SITE}/logic/">Logic</a>: why a field is locked, and what decides.</li><li><a href="${SITE}/components/">Components</a>: the finished components, with source.</li></ul><h2>Reference pages</h2><ul>${reference.map((r) => `<li><a href="${SITE}${r.url}/">${esc(bare(r.title))}</a></li>`).join('')}</ul></section>
</body></html>`;

const missing = lessons.filter((l) => !parts.some((p) => p.part === l.part));
if (missing.length) throw new Error(`book: no part for ${missing.map((l) => l.slug)}`);
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'chrome' });
const file = `${OUT}/formjs-field-guide.pdf`;
async function print(n) {
  writeFileSync(`${OUT}/book.html`, page(n));
  const tab = await browser.newPage();
  await tab.goto(`file://${process.cwd()}/${OUT}/book.html`);
  await tab.evaluate(() => document.fonts.ready);
  await tab.pdf({ path: file, preferCSSPageSize: true, printBackground: true, tagged: true, timeout: 240000 });
  await tab.close();
  // page numbers from the named destinations Chrome writes for the links in the table of contents
  const out = execFileSync('python3', ['-c', `import sys,json
from pypdf import PdfReader
r=PdfReader(sys.argv[1]); d=r.named_destinations
print(json.dumps({"pages":len(r.pages),"at":{k.lstrip('/'):r.get_destination_page_number(v)+1 for k,v in d.items()}}))`, file], { maxBuffer: 1e8 });
  const { pages, at } = JSON.parse(out);
  return { pages, at: new Map(Object.entries(at)) };
}
// The cover is a picture in the PDF too: macOS Preview draws a soft shadow as a hard dark box.
const cover = readFileSync('scripts/book/cover.html', 'utf8').replace('{{author}}', AUTHOR).replace('{{lessons}}', String(lessons.length));
async function picture(path, height, scale) {
  const tab = await browser.newPage({ viewport: { width: 1400, height }, deviceScaleFactor: scale });
  await tab.setContent(`<!doctype html><meta charset="utf-8"><body style="margin:0">${cover}<style>.cover{height:${height}px}</style></body>`);
  await tab.locator('.cover').screenshot({ path });
  await tab.close();
}
await picture(`${OUT}/cover.png`, 2000, 1.5); // for the pages that list the book
await picture(`${OUT}/cover-a4.png`, 1980, 2); // page 1
const first = await print(new Map());
const second = await print(first.at);
// bookmarks (part → lesson, appendix → issue) and the document's own title and author
const marks = [
  { title: 'Contents', id: 'contents' }, { title: 'About this book', id: 'about' },
  ...parts.map((p) => ({ title: `Part ${p.part}. ${p.title}`, id: `p${p.part}`, kids: lessons.filter((l) => l.part === p.part).map((l) => ({ title: `${l.order}. ${bare(l.title)}`, id: `l${l.order}` })) })),
  { title: 'Common issues and their fixes', id: 'issues', kids: issues.map((i) => ({ title: bare(i.title), id: `i-${i.slug}` })) }, { title: 'The reference and the tools online', id: 'more' }
];
execFileSync('python3', ['-c', `import sys,json
from pypdf import PdfReader,PdfWriter
r=PdfReader(sys.argv[1]); w=PdfWriter(clone_from=r); at={k.lstrip('/'):r.get_destination_page_number(v) for k,v in r.named_destinations.items()}
for m in json.load(sys.stdin):
    parent=w.add_outline_item(m['title'],at[m['id']],is_open=False)
    for k in m.get('kids',[]): w.add_outline_item(k['title'],at[k['id']],parent=parent)
w.add_metadata({'/Title':'Form.js Field Guide','/Author':'${AUTHOR}','/Subject':'Extending bpmn-io Form.js: custom components, fx properties, FEEL and evaluators','/Keywords':'form-js, bpmn-io, Camunda, FEEL, properties panel, custom components','/Creator':'${SITE}'})
w.write(sys.argv[1])`, file], { input: JSON.stringify(marks) });
execFileSync('python3', [new URL('pack.py', import.meta.url).pathname, file]);
const wanted = ['about', ...lessons.map((l) => `l${l.order}`), 'issues', ...issues.map((i) => `i-${i.slug}`), 'more'];
const wrong = wanted.filter((id) => !second.at.get(id) || second.at.get(id) !== first.at.get(id));
await browser.close();
await vite.close();
if (wrong.length) throw new Error(`book: page numbers moved or are missing for ${wrong.slice(0, 5).join(', ')}`);
console.log(`book: ${second.pages} pages, ${lessons.length} lessons, ${issues.length} issues, ${(statSync(file).size / 1048576).toFixed(1)} MB → ${file}`);
