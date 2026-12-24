/**
 * /book/<slug>: a lesson with its lab beside it (blueprint §6 S2). The steps are checked
 * against the running lab (src/book/checks.ts); progress stays in this browser.
 */
import { DocLoading, PageLoading } from '../components/Loading';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { BASE, Link, useRouter } from '../router';
import { lessonSlug, lessonsOf, loadDocsIndex, type Entry, type LessonEntry } from '../docsIndex';
import { renderInline, renderMarkdown, routeLinks, stripFrontmatter } from '../markdown';
import { ImprovePage, SourceRef } from '../docs/reader';
import { stepsDone, type CheckContext } from '../book/checks';
import { LessonLab } from '../book/labs';
import { clearLesson, readProgress, saveSteps } from '../book/progress';
import { trackById } from '../book/tracks';
import Learn from './Learn';
import '../book/book.css';

export default function Book({ path }: { path: string }) {
  const slug = decodeURIComponent(path.replace(/^\/book\/?/, '')).replace(/\/$/, '');
  const [docs, setDocs] = useState<Entry[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { loadDocsIndex().then(setDocs).catch((e) => setErr(String(e.message || e))); }, []);
  if (!slug) return <Learn path="/learn" />;
  if (err) return <div className="wrap fg-empty" role="alert">Could not load the lessons: {err}</div>;
  if (!docs) return <PageLoading shape="lesson" />;
  const lessons = lessonsOf(docs);
  const entry = lessons.find((l) => lessonSlug(l) === slug);
  if (!entry) return <div className="wrap"><h1>Lesson not found</h1><p><Link to="/learn">All learning paths</Link></p></div>;
  return <Lesson key={entry.id} entry={entry} lessons={lessons} />;
}

function Lesson({ entry, lessons }: { entry: LessonEntry; lessons: LessonEntry[] }) {
  const { go } = useRouter();
  const trackId = useMemo(() => new URLSearchParams(window.location.search).get('track') || entry.tracks[0], [entry]);
  const track = trackById(trackId);
  const inTrack = track ? lessons.filter((l) => l.tracks.includes(track.id)) : lessons;
  const at = inTrack.indexOf(entry);
  const prev = at > 0 ? inTrack[at - 1] : null;
  const next = at >= 0 && at < inTrack.length - 1 ? inTrack[at + 1] : null;
  const href = (l: LessonEntry) => `/book/${lessonSlug(l)}${track ? `?track=${track.id}` : ''}`;

  const [html, setHtml] = useState('');
  useEffect(() => {
    let live = true;
    fetch(BASE + entry.md).then((r) => r.text()).then((md) => { if (live) setHtml(renderMarkdown(stripFrontmatter(md))); }).catch(() => live && setHtml('<p>Could not load the text.</p>'));
    return () => { live = false; };
  }, [entry]);

  const [ctx, setCtx] = useState<CheckContext>({});
  const update = useCallback((patch: Partial<CheckContext>) => setCtx((c) => ({ ...c, ...patch })), []);
  const [kept, setKept] = useState<Set<number>>(() => new Set(readProgress()[entry.id] || []));
  const [labKey, setLabKey] = useState(0);
  const done = useMemo(() => stepsDone(entry.steps, ctx, kept), [entry.steps, ctx, kept]);

  useEffect(() => {
    if ([...done].some((i) => !kept.has(i))) {
      const all = new Set([...kept, ...done]);
      setKept(all);
      saveSteps(entry.id, [...all]);
    }
  }, [done]);

  const markRead = (i: number) => {
    const all = new Set([...kept, i]);
    setKept(all);
    saveSteps(entry.id, [...all]);
  };
  const startOver = () => {
    clearLesson(entry.id);
    setKept(new Set());
    setCtx({});
    setLabKey((k) => k + 1);
  };

  const current = entry.steps.findIndex((_, i) => !done.has(i));
  // only the current step shows its text; the reader can open any other one
  const [open, setOpen] = useState<Set<number>>(new Set());
  const toggle = (i: number) => setOpen((o) => { const n = new Set(o); if (n.has(i)) n.delete(i); else n.add(i); return n; });
  const complete = current === -1;

  return (
    <div className="lesson" data-testid="lesson">
      <article className="lesson-text doc" onClick={routeLinks(go)}>
        <p className="eyebrow">
          {track ? <Link to={`/learn/${track.id}`}>{track.title}</Link> : <Link to="/learn">Learn</Link>}
          {' · '}Lesson {entry.order}{entry.minutes ? ` · ${entry.minutes} min` : ''}
        </p>
        {html ? <div dangerouslySetInnerHTML={{ __html: html }} data-testid="lesson-body" /> : <div aria-busy="true"><h1>{entry.title}</h1><DocLoading /></div>}
        <aside className="sources" data-testid="doc-sources">
          <h4>Sources</h4>
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            {entry.sources.map((s, i) => (
              <li key={i}><b>{s.type}</b>: <SourceRef source={s} />{s.note ? ' — ' + s.note : ''}</li>
            ))}
          </ul>
          <p style={{ margin: '8px 0 0' }}>Markdown for agents: <a href={BASE + entry.md}>{entry.md}</a></p>
          <ImprovePage entry={entry} />
        </aside>
        <nav className="lesson-nav" aria-label="Lessons">
          {prev ? <Link to={href(prev)} className="btn" data-testid="lesson-prev">← {prev.order}. {prev.title}</Link> : <span />}
          {next ? <Link to={href(next)} className="btn primary" data-testid="lesson-next">{next.order}. {next.title} →</Link> : track ? <Link to={`/learn/${track.id}`} className="btn">Back to the path</Link> : <span />}
        </nav>
      </article>

      <aside className="lesson-lab" aria-label="Lab">
        <section className="lesson-steps" data-testid="lesson-steps">
          <div className="lesson-steps-head">
            <h2>Your turn</h2>
            <span className="small" data-testid="lesson-count">{done.size} of {entry.steps.length} done</span>
            <button type="button" className="linkish" onClick={startOver} data-testid="lesson-start-over">Start over</button>
          </div>
          <ol>
            {entry.steps.map((s, i) => {
              const isDone = done.has(i);
              return (
                <li key={i} className={isDone ? 'done' : i === current ? 'current' : ''} data-testid={`step-${i}`} data-done={isDone ? 'true' : 'false'} aria-current={i === current ? 'step' : undefined}>
                  <span className="tick" aria-hidden="true">{isDone ? '✓' : i + 1}</span>
                  <div className="step-body">
                    {i === current || !s.text
                      ? <b>{s.title}</b>
                      : <button type="button" className="step-title" aria-expanded={open.has(i)} onClick={() => toggle(i)}>{s.title}</button>}
                    {isDone && <span className="sr-only"> (done)</span>}
                    {s.text && (i === current || open.has(i)) && <div className="step-text" dangerouslySetInnerHTML={{ __html: renderInline(s.text) }} />}
                    {' '}{!s.check && !isDone && <button type="button" className="linkish" onClick={() => markRead(i)} data-testid={`step-${i}-read`}>Got it</button>}
                    {s.hint && i === current && <details className="step-hint"><summary>Hint</summary><span dangerouslySetInnerHTML={{ __html: renderInline(s.hint) }} /></details>}
                  </div>
                </li>
              );
            })}
          </ol>
          {complete && (
            <div className="lesson-complete" role="status" data-testid="lesson-complete">
              Lesson done.{next ? <> Next: <Link to={href(next)}>{next.title}</Link></> : track ? <> You finished <Link to={`/learn/${track.id}`}>{track.title}</Link>.</> : null}
            </div>
          )}
        </section>
        <div className="lesson-lab-body" key={labKey}>
          <LessonLab lab={entry.lab} update={update} />
        </div>
      </aside>
    </div>
  );
}
