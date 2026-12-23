/**
 * /issues          Common issues: the problems that come back when you extend Form.js
 * /issues/<slug>   one issue: what you see, why it happens, the fix, how to check, sources
 * Each issue is a Markdown file in content/issue (kind: issue), checked against the code.
 */
import { PageLoading, DocLoading } from '../components/Loading';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useRouter } from '../router';
import { issueSlug, issuesOf, loadDocsIndex, type Entry, type IssueEntry } from '../docsIndex';
import { routeLinks } from '../markdown';
import { AREAS, formUrl, issuePage, newPageUrl, nextNumber } from '../docs/contribute.mjs';
import { CopyMarkdown, NotChecked, Sources, StatusChip, Toc, useDocMarkdown, useHeadings } from '../docs/reader';
import '../docs/docs.css';
import '../docs/issues.css';

const areaSlug = (a: string) => a.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '');

export default function Issues({ path }: { path: string }) {
  const slug = decodeURIComponent(path.replace(/^\/issues\/?/, ''));
  const [index, setIndex] = useState<Entry[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { loadDocsIndex().then(setIndex).catch((e) => setErr(String(e.message || e))); }, []);
  if (err) return <div className="wrap fg-empty" role="alert">Could not load the issues: {err}</div>;
  if (!index) return <PageLoading shape="cards" />;
  const issues = issuesOf(index);
  if (!slug) return <IssuesHome issues={issues} />;
  const entry = issues.find((d) => issueSlug(d) === slug);
  if (!entry) return <div className="wrap"><h1>Not found</h1><p><Link to="/issues">All common issues</Link></p></div>;
  return <IssuePage key={entry.id} entry={entry} issues={issues} docs={index} />;
}

function IssuesHome({ issues }: { issues: IssueEntry[] }) {
  const [q, setQ] = useState(() => new URLSearchParams(window.location.search).get('q') || ''); // from the search on Home
  const [area, setArea] = useState<string | null>(null);
  const needle = q.trim().toLowerCase();
  const shown = issues.filter((d) => (!area || d.area === area) && (!needle || `${d.title} ${d.symptom} ${d.summary} ${((d as IssueEntry & { keywords?: string[] }).keywords || []).join(' ')}`.toLowerCase().includes(needle)));
  const areas = AREAS.filter((a) => issues.some((d) => d.area === a));
  const unchecked = issues.some((d) => d.status === 'community-reported');
  const blank = useMemo(() => newPageUrl('issue', issuePage({ title: 'TODO: the problem in a few words', slug: 'my-problem', order: nextNumber(issues.map((d) => ({ file: d.file || '', text: `order: ${d.order}` }))) })), [issues]);
  return (
    <div className="wrap issues-home" data-testid="issues-index">
      <header className="issues-hero">
        <p className="eyebrow">Common issues</p>
        <h1>When it breaks, it usually breaks the same way</h1>
        <p className="dek">The problems that come back again and again when you extend Form.js: in real project history and in community threads. Each one says what you see, why it happens and the fix, checked against the code{unchecked ? ', or marked when nobody has checked it yet' : ''}.</p>
      </header>
      <div className="issues-tools">
        <div className="issues-find">
          <label className="search"><input type="search" placeholder="Search a symptom or an error message" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search the issues" data-testid="issues-search" /></label>
          <a className="btn" href={formUrl('problem')} target="_blank" rel="noreferrer" data-testid="add-issue">Add an issue</a>
        </div>
        <div className="chips" role="group" aria-label="Area">
          <button type="button" className={'chip' + (!area ? ' on' : '')} aria-pressed={!area} onClick={() => setArea(null)} data-testid="area-all">All <span className="n">{issues.length}</span></button>
          {areas.map((a) => (
            <button key={a} type="button" className={'chip' + (area === a ? ' on' : '')} aria-pressed={area === a} onClick={() => setArea(area === a ? null : a)} data-testid={`area-${areaSlug(a)}`}>{a} <span className="n">{issues.filter((d) => d.area === a).length}</span></button>
          ))}
        </div>
      </div>
      {shown.length ? (
        <ol className="issue-list">
          {shown.map((d) => (
            <li key={d.id}>
              <Link to={d.url} className="issue-card" data-testid={`issue-${issueSlug(d)}`}>
                <span className="issue-n" aria-hidden="true">{String(d.order).padStart(2, '0')}</span>
                <span className="issue-body">
                  <span className="issue-top"><span className={'area a-' + areaSlug(d.area)}>{d.area}</span><span className="seen">{d.seen}</span>{d.status === 'community-reported' && <span className="status differs">Not checked yet</span>}</span>
                  <b>{d.title}</b>
                  <span className="symptom">{d.symptom}</span>
                </span>
              </Link>
            </li>
          ))}
        </ol>
      ) : (
        <div className="fg-empty" data-testid="issues-empty">No issue matches. <button type="button" className="linkish" onClick={() => { setQ(''); setArea(null); }}>Show all</button> or <a href={formUrl('problem', { title: q.trim().slice(0, 200) })} target="_blank" rel="noreferrer" data-testid="add-issue-search">add it as a new issue</a>.</div>
      )}
      <p className="issues-foot">Found a problem that is not here? It probably has a cousin above: search the error text. If not, <a href={formUrl('problem')} target="_blank" rel="noreferrer">fill in a short form</a>, or <a href={blank} target="_blank" rel="noreferrer" data-testid="write-issue">write the page yourself</a> on GitHub. The <Link to="/docs/reference/known-risks">known risks</Link> list what is still open.</p>
    </div>
  );
}

function IssuePage({ entry, issues, docs }: { entry: IssueEntry; issues: IssueEntry[]; docs: Entry[] }) {
  const { go } = useRouter();
  const { html, raw, loading, error } = useDocMarkdown(entry);
  const body = useRef<HTMLDivElement>(null);
  const { headings, active } = useHeadings(body, html);
  const i = issues.indexOf(entry);
  const related = useMemo(() => (entry.related || []).map((id) => docs.find((d) => d.id === id)).filter((d): d is Entry => !!d), [entry, docs]);
  return (
    <div className="reader-page issue-reader" data-testid="issue-page">
      <div className="reader-grid">
      <article className="reader">
        <header className="reader-head">
          <p className="eyebrow"><Link to="/issues">Common issues</Link> · {entry.area}</p>
          <h1>{entry.title}</h1>
          <p className="byline issue-byline"><StatusChip status={entry.status} /><span className="issue-seen">{entry.seen}</span></p>
          <NotChecked entry={entry} />
          <p className="issue-symptom" data-testid="issue-symptom"><b>What you see.</b> {entry.symptom}</p>
        </header>
        <details className="toc-inline">
          <summary>On this page</summary>
          <Toc headings={headings} active={active} testid="issue-toc-inline" />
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
        <nav className="prev-next" aria-label="More issues">
          {issues[i - 1] ? <Link to={issues[i - 1].url} className="pn prev" data-testid="issue-prev"><span className="small">← Previous issue</span><b>{issues[i - 1].title}</b></Link> : <span />}
          {issues[i + 1] ? <Link to={issues[i + 1].url} className="pn next" data-testid="issue-next"><span className="small">Next issue →</span><b>{issues[i + 1].title}</b></Link> : <span />}
        </nav>
        <Sources entry={entry} />
      </article>
      <aside className="reader-side">
        <Toc headings={headings} active={active} testid="issue-toc">
          <CopyMarkdown raw={raw} md={entry.md} />
        </Toc>
      </aside>
      </div>
    </div>
  );
}
