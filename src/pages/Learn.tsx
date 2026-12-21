/** /learn and /learn/<track>: the learning paths and their lessons, with this browser's progress. */
import { useEffect, useState } from 'react';
import { Link } from '../router';
import { lessonSlug, lessonsOf, loadDocsIndex, type LessonEntry } from '../docsIndex';
import { lessonStatus, readProgress } from '../book/progress';
import { TRACKS, trackById } from '../book/tracks';
import '../book/book.css';

const LAB_NAMES: Record<string, string> = { studio: 'Studio lab', feel: 'FEEL lab', inspector: 'Logic lab', compare: 'Compare lab' };

export default function Learn({ path }: { path: string }) {
  const id = path.replace(/^\/learn\/?/, '').replace(/\/$/, '');
  const [lessons, setLessons] = useState<LessonEntry[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { loadDocsIndex().then((d) => setLessons(lessonsOf(d))).catch((e) => setErr(String(e.message || e))); }, []);
  if (err) return <div className="wrap fg-empty" role="alert">Could not load the lessons: {err}</div>;
  if (!lessons) return <div className="wrap fg-empty">Loading…</div>;
  const progress = readProgress();
  const of = (trackId: string) => lessons.filter((l) => l.tracks.includes(trackId));
  const firstOpen = (list: LessonEntry[]) => list.find((l) => !lessonStatus(l, progress).complete) || list[0];

  if (!id) {
    return (
      <div className="wrap" data-testid="learn">
        <p className="eyebrow">Learn</p>
        <h1>Learning paths</h1>
        <p className="lead">Short lessons, each with the real editor or the FEEL playground beside the text. Every step is checked against the running form.</p>
        <div className="grid g2">
          {TRACKS.map((t) => {
            const list = of(t.id);
            const finished = list.filter((l) => lessonStatus(l, progress).complete).length;
            return (
              <div key={t.id} className="card track-card" data-testid={`track-${t.id}`}>
                <h2>{t.title}</h2>
                <p>{t.summary}</p>
                <p className="small">Lessons {t.lessons} · {list.length} lessons · {finished} done</p>
                <div className="track-bar" role="progressbar" aria-label={`${t.title} progress`} aria-valuemin={0} aria-valuemax={list.length || 1} aria-valuenow={finished}><span style={{ width: `${list.length ? (finished / list.length) * 100 : 0}%` }} /></div>
                <p className="track-actions">
                  <Link to={`/learn/${t.id}`} className="btn">See the lessons</Link>
                  {list.length > 0 && <Link to={`/book/${lessonSlug(firstOpen(list))}?track=${t.id}`} className="btn primary" data-testid={`track-${t.id}-go`}>{finished === list.length ? 'Review' : finished ? 'Continue' : 'Start'}</Link>}
                </p>
              </div>
            );
          })}
        </div>
        <p className="small" style={{ marginTop: 24 }}>The whole plan is in the <Link to="/docs/guide/curriculum">curriculum</Link>. Lessons are also published as Markdown for AI agents.</p>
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
