/**
 * /docs (also /reference)  the reference home: search, the ways in, every group
 * /docs/<id>, /agents      one reference page: sidebar, content, "On this page", sources
 * Renders the same Markdown files agents read (/docs/<id>.md), so people and agents see one
 * source. Articles live at /articles and lessons at /learn; this is the reference.
 */
import { PageLoading, DocLoading } from '../components/Loading';
import { useEffect, useMemo, useRef, useState } from 'react';
import { BASE, Link, useRouter } from '../router';
import { loadDocsIndex, type Entry } from '../docsIndex';
import { routeLinks } from '../markdown';
import { Film, useFilm, type FilmFile } from '../components/Film';
import { localKey } from '../local/chatgpt';
import { CopyMarkdown, NotChecked, Sources, StatusChip, Toc, useDocMarkdown, useHeadings } from '../docs/reader';
import '../docs/docs.css';

type Group = { title: string; blurb: string; docs: Entry[] };
const START = ['agents', 'chatgpt', 'guide/curriculum', 'meta/sources', 'meta/lesson-format'];
const REF_GROUPS: [string, string][] = [
  ['FEEL', 'The context a rule sees, the engine, 20 real examples and their traps.'],
  ['Runtime evaluators', 'FieldLock and the evaluators that change the running form.'],
  ['Properties Panel', 'Providers, the fx toggle and every schema key.'],
  ['Architecture', 'Modules, events, components, validation and known risks.']
];

export function groupsOf(docs: Entry[]): Group[] {
  const by = (ids: string[]) => ids.map((id) => docs.find((d) => d.id === id)).filter((d): d is Entry => !!d);
  return [
    { title: 'Start here', blurb: 'How these docs work, for people and for AI agents.', docs: by(START) },
    ...REF_GROUPS.map(([title, blurb]) => ({ title, blurb, docs: docs.filter((d) => d.kind === 'reference' && d.group === title).sort((a, b) => (a.groupOrder ?? 99) - (b.groupOrder ?? 99)) })),
    { title: 'Samples', blurb: 'Real forms with neutral names, and what each one shows.', docs: docs.filter((d) => d.kind === 'sample') },
    { title: 'Decisions', blurb: 'What was decided for this site, and why.', docs: docs.filter((d) => d.kind === 'decision') }
  ].filter((g) => g.docs.length);
}

const isReference = (d: Entry) => d.kind !== 'article' && d.kind !== 'lesson' && d.kind !== 'issue';

export default function Docs({ path }: { path: string }) {
  const id = path === '/agents' ? 'agents' : decodeURIComponent(path.replace(/^\/(docs|reference)\/?/, '').replace(/\/$/, ''));
  const [index, setIndex] = useState<Entry[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { loadDocsIndex().then(setIndex).catch((e) => setErr(String(e.message || e))); }, []);
  if (err) return <div className="wrap fg-empty" role="alert">Could not load the docs: {err}</div>;
  if (!index) return <PageLoading shape="doc" />;
  if (!id) return <ReferenceHome docs={index} />;
  const entry = index.find((d) => d.id === id);
  if (!entry) return <div className="wrap"><h1>Not found</h1><p><Link to="/docs">The reference</Link></p></div>;
  return <DocPage key={entry.id} entry={entry} docs={index} />;
}

function matches(d: Entry, needle: string) {
  return `${d.title} ${d.summary || ''} ${(d as Entry & { keywords?: string[] }).keywords?.join(' ') || ''} ${d.id}`.toLowerCase().includes(needle);
}

function ReferenceHome({ docs }: { docs: Entry[] }) {
  const [q, setQ] = useState('');
  const groups = useMemo(() => groupsOf(docs), [docs]);
  const needle = q.trim().toLowerCase();
  const results = needle ? docs.filter((d) => matches(d, needle)).slice(0, 30) : [];
  const articles = docs.filter((d) => d.kind === 'article').length;
  const lessons = docs.filter((d) => d.kind === 'lesson').length;
  return (
    <div className="wrap wide ref-home" data-testid="docs-index">
      <p className="eyebrow">Reference</p>
      <h1 className="hero-title">How Form.js and the extension really work</h1>
      <p className="lead">Every page is checked against the source code and lists where each claim comes from. The same files are published as Markdown for AI agents.</p>
      <label className="search big">
        <span className="sr-only">Search everything</span>
        <input type="search" placeholder="Search: requiredExpression, FieldLock, null, hide…" value={q} onChange={(e) => setQ(e.target.value)} data-testid="docs-search" />
      </label>
      {needle && (
        <section className="search-results" aria-live="polite" data-testid="docs-results">
          <p className="small">{results.length ? `${results.length}${results.length === 30 ? '+' : ''} result${results.length > 1 ? 's' : ''}` : 'Nothing found. Try a schema key, an event name or a field property.'}</p>
          <ul className="doclist">
            {results.map((d) => <li key={d.id}><span className={'kind k-' + d.kind}>{d.kind}</span><Link to={d.url}>{d.title}</Link>{d.summary && <p>{d.summary}</p>}</li>)}
          </ul>
        </section>
      )}
      {!needle && (
        <>
          <div className="ways">
            <Link to="/articles" className="way"><span className="way-k">Read</span><b>Articles</b><span>{articles} articles, each with its corrections from the source</span></Link>
            <Link to="/learn" className="way"><span className="way-k">Practise</span><b>Lessons</b><span>{lessons} lessons, each with a live lab</span></Link>
            <Link to="/agents" className="way"><span className="way-k">Automate</span><b>For AI agents</b><span>llms.txt, Markdown files, a JSON index and search chunks</span></Link>
          </div>
          <div className="ref-groups">
            {groups.map((g) => (
              <section key={g.title} className="ref-group" data-testid={`ref-group-${g.title.toLowerCase().replace(/[^a-z]+/g, '-')}`}>
                <h2>{g.title}</h2>
                <p className="small">{g.blurb}</p>
                <ul className="doclist">
                  {g.docs.map((d) => <li key={d.id}><Link to={d.url}>{d.title}</Link></li>)}
                </ul>
              </section>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function Sidebar({ docs, current }: { docs: Entry[]; current: string }) {
  const [q, setQ] = useState('');
  const groups = useMemo(() => groupsOf(docs), [docs]);
  const needle = q.trim().toLowerCase();
  const list = (where: string) => (
    <div className="side-inner">
      <label className="search small-search">
        <span className="sr-only">Filter the reference</span>
        <input type="search" placeholder="Filter" value={q} onChange={(e) => setQ(e.target.value)} data-testid={`ref-filter-${where}`} />
      </label>
      {groups.map((g) => {
        const shown = g.docs.filter((d) => !needle || matches(d, needle));
        if (!shown.length) return null;
        return (
          <div key={g.title} className="side-group">
            <p className="side-title">{g.title}</p>
            <ul>
              {shown.map((d) => <li key={d.id}><Link to={d.url} className={d.id === current ? 'on' : undefined} aria-current={d.id === current ? 'page' : undefined}>{d.title}</Link></li>)}
            </ul>
          </div>
        );
      })}
      <div className="side-group">
        <p className="side-title">Elsewhere</p>
        <ul><li><Link to="/articles">Articles</Link></li><li><Link to="/learn">Lessons</Link></li></ul>
      </div>
    </div>
  );
  return (
    <nav className="ref-side" aria-label="Reference" data-testid="ref-sidebar">
      <details className="side-mobile"><summary>Browse the reference</summary>{list('mobile')}</details>
      <div className="side-desktop">{list('desktop')}</div>
    </nav>
  );
}

const CHATGPT_FILM: FilmFile = { src: `${BASE}/video/your-own-chatgpt.mp4`, poster: `${BASE}/video/your-own-chatgpt.jpg`, length: '1:53', title: 'Say the rule, then ask your own ChatGPT.' };

/** The program on the reader's computer comes without this video: who sees the page there has already started it. */
function ChatGPTFilm() {
  const film = useFilm();
  return localKey() ? null : <div className="doc-film" data-testid="doc-film" data-length={CHATGPT_FILM.length}><Film film={film} file={CHATGPT_FILM} /></div>;
}

function DocPage({ entry, docs }: { entry: Entry; docs: Entry[] }) {
  const { go } = useRouter();
  const body = useRef<HTMLDivElement>(null);
  const { html, raw, loading, error } = useDocMarkdown(entry);
  const { headings, active } = useHeadings(body, html);
  useEffect(() => {
    if (!html || !location.hash) return;
    document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView();
  }, [html]);
  const related = (entry.related || []).map((id) => docs.find((d) => d.id === id)).filter((d): d is Entry => !!d);
  const group = groupsOf(docs).find((g) => g.docs.includes(entry))?.title;
  return (
    <div className="ref-layout" data-testid="doc-page">
      <Sidebar docs={docs.filter(isReference)} current={entry.id} />
      <article className="ref-main">
        <p className="eyebrow"><Link to="/docs">Reference</Link>{group ? ` · ${group}` : ''}</p>
        <h1>{entry.title}</h1>
        <p className="byline"><StatusChip status={entry.status} /><span className="small">{entry.sources.length} source{entry.sources.length > 1 ? 's' : ''}</span></p>
        <NotChecked entry={entry} />
        {entry.summary && <p className="dek">{entry.summary}</p>}
        {entry.id === 'chatgpt' && <ChatGPTFilm />}
        <details className="toc-inline">
          <summary>On this page</summary>
          <Toc headings={headings} active={active} testid="doc-toc-inline" />
        </details>
        {error && <p role="alert" className="fg-empty">Could not load this page: {error}</p>}
        {loading && <DocLoading />}
        <div ref={body} className="prose" dangerouslySetInnerHTML={{ __html: html }} onClick={routeLinks(go)} />
        {related.length > 0 && (
          <section className="reader-section">
            <h2>Related</h2>
            <ul className="related-chips">
              {related.map((d) => <li key={d.id}><Link to={d.url}><span className={'kind k-' + d.kind}>{d.kind}</span>{d.title}</Link></li>)}
            </ul>
          </section>
        )}
        <Sources entry={entry} />
      </article>
      <aside className="reader-side">
        <Toc headings={headings} active={active} testid="doc-toc">
          <CopyMarkdown raw={raw} md={entry.md} />
        </Toc>
      </aside>
    </div>
  );
}
