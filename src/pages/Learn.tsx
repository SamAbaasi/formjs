/** /learn and /learn/<track>: the learning paths and their lessons, with this browser's progress. */
import { PageLoading } from '../components/Loading';
import { useEffect, useState } from 'react';
import { Link } from '../router';
import { lessonSlug, lessonsOf, loadCurriculum, loadDocsIndex, type LessonEntry, type Part } from '../docsIndex';
import { lessonStatus, readProgress } from '../book/progress';
import { TRACKS, trackById } from '../book/tracks';
import { BOOK_LEANPUB, BOOK_PDF } from '../book/pdf';
import '../book/book.css';

const LAB_NAMES: Record<string, string> = { studio: 'Studio lab', feel: 'FEEL lab', inspector: 'Logic lab', compare: 'Compare lab' };

export default function Learn({ path }: { path: string }) {
  const id = path.replace(/^\/learn\/?/, '').replace(/\/$/, '');
  const [lessons, setLessons] = useState<LessonEntry[] | null>(null);
  const [parts, setParts] = useState<Part[]>([]);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { loadDocsIndex().then((d) => setLessons(lessonsOf(d))).catch((e) => setErr(String(e.message || e))); }, []);
  useEffect(() => { loadCurriculum().then(setParts).catch(() => setParts([])); }, []);
  if (err) return <div className="wrap fg-empty" role="alert">Could not load the lessons: {err}</div>;
  if (!lessons) return <PageLoading shape="cards" />;
  const progress = readProgress();
  const of = (trackId: string) => lessons.filter((l) => l.tracks.includes(trackId));
  const firstOpen = (list: LessonEntry[]) => list.find((l) => !lessonStatus(l, progress).complete) || list[0];

  if (!id) {
    const ready = TRACKS.filter((t) => of(t.id).length);
    const coming = TRACKS.filter((t) => !of(t.id).length);
    return (
      <div className="wrap wide learn" data-testid="learn">
        <p className="eyebrow">Learn</p>
        <h1 className="hero-title">Learn by doing</h1>
        <p className="lead">Short lessons, each with the real editor or the FEEL playground beside the text. Every step is checked against the running form, and your progress stays in this browser.</p>
        <h2 className="learn-h">Learning paths</h2>
        <div className="grid g2">
          {ready.map((t) => {
            const list = of(t.id);
            const finished = list.filter((l) => lessonStatus(l, progress).complete).length;
            return (
              <div key={t.id} className="card track-card" data-testid={`track-${t.id}`}>
                <h2>{t.title}</h2>
                <p>{t.summary}</p>
                <p className="small">Lessons {t.lessons} · {list.length} {list.length === 1 ? 'lesson' : 'lessons'} · {finished} done</p>
                <div className="track-bar" role="progressbar" aria-label={`${t.title} progress`} aria-valuemin={0} aria-valuemax={list.length || 1} aria-valuenow={finished}><span style={{ width: `${list.length ? (finished / list.length) * 100 : 0}%` }} /></div>
                <p className="track-actions">
                  <Link to={`/learn/${t.id}`} className="btn">See the lessons</Link>
                  <Link to={`/book/${lessonSlug(firstOpen(list))}?track=${t.id}`} className="btn primary" data-testid={`track-${t.id}-go`}>{finished === list.length ? 'Review' : finished ? 'Continue' : 'Start'}</Link>
                </p>
              </div>
            );
          })}
        </div>
        {coming.length > 0 && (
          <div className="coming" data-testid="tracks-coming">
            {coming.map((t) => (
              <div key={t.id} className="coming-card" data-testid={`track-${t.id}`}>
                <span className="tag">Being written</span>
                <b>{t.title}</b>
                <span className="small">{t.summary}</span>
              </div>
            ))}
          </div>
        )}

        <h2 className="learn-h" id="book">The book</h2>
        <p className="small learn-sub">{parts.reduce((n, p) => n + p.lessons.length, 0) || 71} lessons in {parts.length || 10} parts. Every lesson opens with its live lab. To read offline, <a href={BOOK_PDF} rel="noreferrer" data-testid="book-pdf">download the whole book as a PDF</a>: free under CC BY 4.0, no sign-up. It is also free <a href={BOOK_LEANPUB} rel="noreferrer" data-testid="book-leanpub">on Leanpub</a>.</p>
        <div className="book-toc" data-testid="book-toc">
          {parts.map((p, _i, all) => {
            // open the part with the reader's next lesson (the first not finished); the rest stay folded
            const next = all.find((q) => q.lessons.some((l) => { const x = lessons.find((y) => y.order === l.order); return x && !lessonStatus(x, progress).complete; }));
            const readyCount = p.lessons.filter((l) => l.url).length;
            return (
              <details key={p.part} className="book-part" open={readyCount > 0 && p.part === (next || all[0]).part} data-testid={`book-part-${p.part}`}>
                <summary>
                  <span className="part-num">Part {p.part}</span>
                  <span className="part-title">{p.title}</span>
                  <span className={'part-count' + (readyCount ? ' some' : '')}>{readyCount ? `${readyCount} of ${p.lessons.length} ready` : `${p.lessons.length} lessons · coming`}</span>
                </summary>
                <ol>
                  {p.lessons.map((l) => {
                    const lesson = lessons.find((x) => x.order === l.order);
                    const st = lesson ? lessonStatus(lesson, progress) : null;
                    return (
                      <li key={l.order} className={(l.url ? 'ready' : 'planned') + (st?.complete ? ' done' : '')}>
                        <span className="tick" aria-hidden="true">{st?.complete ? '✓' : l.order}</span>
                        <span className="row-title">
                          {l.url ? <Link to={l.url}>{l.title}</Link> : <span>{l.title}</span>}
                          {st?.complete && <span className="sr-only"> (done)</span>}
                          {l.optional && <span className="opt">optional</span>}
                        </span>
                        <span className="row-meta">
                          {l.articles.map((a) => <Link key={a} to={`/articles/${a.replace(/^article\//, '')}`} className="art-chip" title={`Based on article ${Number(a.slice(8, 10))}`}>A{Number(a.slice(8, 10))}</Link>)}
                          <span className="lab">{l.lab}</span>
                        </span>
                      </li>
                    );
                  })}
                </ol>
              </details>
            );
          })}
        </div>
      </div>
    );
  }

  const track = trackById(id);
  if (!track) return <div className="wrap"><h1>Path not found</h1><p><Link to="/learn">All learning paths</Link></p></div>;
  const list = of(track.id);
  return (
    <div className="wrap" data-testid="learn-track">
      <p className="eyebrow"><Link to="/learn">Learn</Link> · Lessons {track.lessons}</p>
      <h1>{track.title}</h1>
      <p className="lead">{track.summary}</p>
      {list.length === 0 && <p className="fg-empty">The lessons of this path are being written.</p>}
      <ol className="track-list">
        {list.map((l) => {
          const st = lessonStatus(l, progress);
          return (
            <li key={l.id} className={st.complete ? 'done' : ''} data-testid={`track-lesson-${l.order}`}>
              <span className="tick" aria-hidden="true">{st.complete ? '✓' : l.order}</span>
              <div>
                <Link to={`/book/${lessonSlug(l)}?track=${track.id}`}><b>{l.title}</b></Link>
                {st.complete && <span className="sr-only"> (done)</span>}
                {l.summary && <p>{l.summary}</p>}
                <p className="small">{LAB_NAMES[l.lab.type] || 'Lab'} · {l.steps.length} steps{l.minutes ? ` · ${l.minutes} min` : ''}{st.done && !st.complete ? ` · ${st.done} of ${st.total} done` : ''}</p>
              </div>
            </li>
          );
        })}
      </ol>
      {list.length > 0 && <p><Link to={`/book/${lessonSlug(firstOpen(list))}?track=${track.id}`} className="btn primary" data-testid="track-start">{list.some((l) => lessonStatus(l, progress).done) ? 'Continue' : 'Start the path'}</Link></p>}
    </div>
  );
}
