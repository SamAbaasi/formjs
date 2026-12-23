/**
 * /articles          the article series: topic filters, search, what you have read
 * /articles/<slug>   one article: reading view with "On this page", the corrections box,
 *                    the lessons built on it, previous / next and its sources
 */
import { PageLoading, DocLoading } from '../components/Loading';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useRouter } from '../router';
import { articleSlug, articlesOf, loadCurriculum, loadDocsIndex, type ArticleEntry, type Entry, type Part } from '../docsIndex';
import { routeLinks } from '../markdown';
import { TOPICS, articlePage, formUrl, newPageUrl, nextNumber } from '../docs/contribute.mjs';
import { CopyMarkdown, NotChecked, ReadingProgress, Sources, StatusChip, Toc, markReading, readState, useDocMarkdown, useHeadings } from '../docs/reader';
import '../docs/docs.css';

const SERIES = 'https://dev.to/samabaasi/series/39072';
const pad = (n: number) => String(n).padStart(2, '0');
const topicId = (t: string) => t.toLowerCase().replace(/[^a-z]+/g, '-').replace(/-$/, '');

export default function Articles({ path }: { path: string }) {
  const slug = decodeURIComponent(path.replace(/^\/(docs\/article|articles)\/?/, '').replace(/\/$/, ''));
  const [docs, setDocs] = useState<Entry[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { loadDocsIndex().then(setDocs).catch((e) => setErr(String(e.message || e))); }, []);
  if (err) return <div className="wrap fg-empty" role="alert">Could not load the articles: {err}</div>;
  if (!docs) return <PageLoading shape="cards" />;
  const articles = articlesOf(docs);
  if (!slug) return <SeriesIndex articles={articles} />;
  const article = articles.find((a) => articleSlug(a) === slug);
  if (!article) return <div className="wrap"><h1>Article not found</h1><p><Link to="/articles">All articles</Link></p></div>;
  return <ArticleReader key={article.id} article={article} articles={articles} docs={docs} />;
}

function SeriesIndex({ articles }: { articles: ArticleEntry[] }) {
  const [topic, setTopic] = useState<string>('all');
  const [q, setQ] = useState('');
  const state = useMemo(readState, []);
  const readCount = articles.filter((a) => state.read[a.id]).length;
  const last = articles.find((a) => a.id === state.last);
  const next = last && state.read[last.id] ? articles.find((a) => a.order > last.order && !state.read[a.id]) : last;
  const hours = Math.round(articles.reduce((s, a) => s + a.minutes, 0) / 60);
  const corrections = articles.reduce((s, a) => s + a.corrections, 0);
  const blank = useMemo(() => newPageUrl('article', articlePage({ title: 'TODO: the title', slug: 'my-article', order: nextNumber(articles.map((a) => ({ file: a.file || '', text: `order: ${a.order}` }))) })), [articles]);
  const needle = q.trim().toLowerCase();
  const shown = articles.filter((a) => (topic === 'all' || a.topic === topic)
    && (!needle || `${a.order} ${a.title} ${a.summary} ${a.topic}`.toLowerCase().includes(needle)));

  return (
    <div className="wrap wide series" data-testid="articles-index">
      <section className="series-hero">
        <div>
          <p className="eyebrow">Article series</p>
          <h1 className="hero-title">Extending Form.js beyond its limits</h1>
          <p className="lead">{articles.length} articles from building a production form builder on bpmn-io Form.js. Each one is kept as it was published, with a box at the top that says where the source code disagrees. The source wins.</p>
          <ul className="series-stats" aria-label="The series in numbers">
            <li><b>{articles.length}</b> articles</li>
            <li><b>~{hours} h</b> of reading</li>
            <li><b>{corrections}</b> corrections from the source</li>
            <li><b>{readCount}</b> read in this browser</li>
          </ul>
        </div>
        <div className="series-next card">
          {next ? (
            <>
              <p className="small">{last && next.id === last.id ? 'Continue reading' : 'Up next'}</p>
              <p className="series-next-num">Article {next.order}</p>
              <h2>{next.title}</h2>
              <Link to={next.url} className="btn primary" data-testid="series-continue">{last && next.id === last.id ? 'Continue' : 'Read it'}</Link>
            </>
          ) : (
            <>
              <p className="small">Start here</p>
              <p className="series-next-num">Article 1</p>
              <h2>{articles[0]?.title}</h2>
              <Link to={articles[0]?.url || '/articles'} className="btn primary" data-testid="series-continue">Start reading</Link>
            </>
          )}
          <p className="small">Originally on <a href={SERIES} rel="noreferrer">dev.to</a>. Want to practice? Each article lists the lessons built on it.</p>
        </div>
      </section>

      <div className="series-tools">
        <div className="chips" role="group" aria-label="Filter by topic">
          {['all', ...TOPICS].map((t) => {
            const count = t === 'all' ? articles.length : articles.filter((a) => a.topic === t).length;
            return <button key={t} type="button" className="chip" aria-pressed={topic === t} onClick={() => setTopic(t)} data-testid={`topic-${t === 'all' ? 'all' : topicId(t)}`}>{t === 'all' ? 'All' : t} <span>{count}</span></button>;
          })}
        </div>
        <div className="series-find">
          <label className="search">
            <span className="sr-only">Search the articles</span>
            <input type="search" placeholder="Search the articles" value={q} onChange={(e) => setQ(e.target.value)} data-testid="articles-search" />
          </label>
          <a className="btn" href={formUrl('article')} target="_blank" rel="noreferrer" data-testid="write-article">Write an article</a>
        </div>
      </div>

      {shown.length === 0 && <p className="fg-empty" data-testid="articles-empty">No article matches. <button type="button" className="linkish" onClick={() => { setQ(''); setTopic('all'); }}>Show all</button></p>}
      <ol className="article-grid">
        {shown.map((a) => (
          <li key={a.id}>
            <Link to={a.url} className={'article-card' + (state.read[a.id] ? ' read' : '')} data-testid={`article-card-${a.order}`}>
              <span className="num" aria-hidden="true">{pad(a.order)}</span>
              <span className="topic">{a.topic}</span>
              <h3>{a.title}</h3>
              <p>{(a.summary || '').replace(/, with corrections.*$|; corrections.*$/i, '.')}</p>
              <span className="meta">
                <span>{a.minutes} min</span>
                {a.status === 'community-reported' ? <span className="tag differs">Not checked yet</span> : a.corrections ? <span className="tag differs">{a.corrections} correction{a.corrections > 1 ? 's' : ''}</span> : <span className="tag ok">Checked</span>}
                {a.lessons.length ? <span>{a.lessons.length} lesson{a.lessons.length > 1 ? 's' : ''}</span> : null}
                {state.read[a.id] && <span className="tag read">✓ Read</span>}
              </span>
            </Link>
          </li>
        ))}
      </ol>
      <p className="contribute-line">Solved something that others will meet too? <a href={formUrl('article')} target="_blank" rel="noreferrer">Tell us the idea or paste your text</a>, or <a href={blank} target="_blank" rel="noreferrer" data-testid="write-article-file">start the page yourself</a> on GitHub.</p>
    </div>
  );
}

function ArticleReader({ article, articles, docs }: { article: ArticleEntry; articles: ArticleEntry[]; docs: Entry[] }) {
  const { go } = useRouter();
  const body = useRef<HTMLDivElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const { html, raw, loading, error } = useDocMarkdown(article);
  const { headings, active } = useHeadings(body, html);
  const [parts, setParts] = useState<Part[]>([]);
  const [finished, setFinished] = useState(() => !!readState().read[article.id]);
  useEffect(() => { loadCurriculum().then(setParts).catch(() => setParts([])); }, []);
  useEffect(() => { markReading(article.id); }, [article.id]);
  useEffect(() => {
    if (!html || !end.current) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { markReading(article.id, true); setFinished(true); } });
    io.observe(end.current);
    return () => io.disconnect();
  }, [html, article.id]);
  useEffect(() => {
    if (!html || !location.hash) return;
    document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView();
  }, [html]);

  const i = articles.indexOf(article);
  const prev = articles[i - 1];
  const next = articles[i + 1];
  const lessons = parts.flatMap((p) => p.lessons).filter((l) => l.articles.includes(article.id));
  const related = (article.related || []).map((id) => docs.find((d) => d.id === id)).filter((d): d is Entry => !!d && d.kind !== 'article');
  const original = article.sources.find((s) => s.type === 'article' && s.url)?.url;

  return (
    <div className="reader-page" data-testid="article-page">
      <ReadingProgress />
      <div className="reader-grid">
        <article className="reader">
          <header className="reader-head">
            <p className="eyebrow"><Link to="/articles">Articles</Link> · {article.order} of {articles.length} · {article.topic}</p>
            <h1>{article.title}</h1>
            <p className="dek">{(article.summary || '').replace(/, with corrections.*$|; corrections.*$/i, '.')}</p>
            <p className="byline">
              <span>By {article.author || 'Sami'}</span><span>{article.minutes} min read</span>
              <StatusChip status={article.status} />
              {original && <a href={original} rel="noreferrer">Original on dev.to ↗</a>}
            </p>
            <NotChecked entry={article} />
          </header>
          <details className="toc-inline">
            <summary>On this page</summary>
            <Toc headings={headings} active={active} testid="article-toc-inline" />
          </details>
          {error && <p role="alert" className="fg-empty">Could not load this article: {error}</p>}
          {loading && <DocLoading />}
          <div ref={body} className="prose" dangerouslySetInnerHTML={{ __html: html }} onClick={routeLinks(go)} />
          <div ref={end} className="reader-end" data-testid="article-end">
            {finished ? <p className="done-note">✓ You have read this article.</p> : <p className="small">End of article {article.order}.</p>}
          </div>

          {lessons.length > 0 && (
            <section className="reader-section" data-testid="article-lessons">
              <h2>Practice it</h2>
              <p className="small">Lessons built on this article, each with a live lab.</p>
              <ul className="lesson-chips">
                {lessons.map((l) => (
                  <li key={l.order}>{l.url ? <Link to={l.url} className="lesson-chip">Lesson {l.order} · {l.title}</Link> : <span className="lesson-chip planned" title="Not written yet">Lesson {l.order} · {l.title} <em>soon</em></span>}</li>
                ))}
              </ul>
            </section>
          )}
          {related.length > 0 && (
            <section className="reader-section">
              <h2>Reference</h2>
              <ul className="related-list">
                {related.map((d) => <li key={d.id}><Link to={d.url}>{d.title}</Link>{d.summary && <span className="small"> {d.summary.slice(0, 140)}{d.summary.length > 140 ? '…' : ''}</span>}</li>)}
              </ul>
            </section>
          )}
          <nav className="prev-next" aria-label="More articles">
            {prev ? <Link to={prev.url} className="pn prev" data-testid="article-prev"><span className="small">← Article {prev.order}</span><b>{prev.title}</b></Link> : <span />}
            {next ? <Link to={next.url} className="pn next" data-testid="article-next"><span className="small">Article {next.order} →</span><b>{next.title}</b></Link> : <span />}
          </nav>
          <Sources entry={article} />
        </article>
        <aside className="reader-side">
          <Toc headings={headings} active={active} testid="article-toc">
            <CopyMarkdown raw={raw} md={article.md} />
          </Toc>
        </aside>
      </div>
    </div>
  );
}
