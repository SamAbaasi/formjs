import { useMemo } from 'react';
import { FeelPlayground } from '../feel/FeelPlayground';
import { FEEL_FILM, WithFilm } from '../components/Film';

/** /feel — the FEEL playground. ?example=E01, or ?sample=<form>&expr=<FEEL>. */
export default function Feel() {
  const q = useMemo(() => new URLSearchParams(window.location.search), []);
  return (
    <div className="wrap wide" data-testid="feel">
      <WithFilm file={FEEL_FILM}>
        <p className="eyebrow">FEEL playground</p>
        <h1>Write a FEEL rule and watch the field react</h1>
        <p className="lead">The same engine and the same context the form rules use. Take a real example (names changed), solve a practice task, or click a rule together, then open it on a field in the Studio.</p>
      </WithFilm>
      <FeelPlayground example={q.get('example')} sample={q.get('sample')} expression={q.get('expr')} practice={q.get('practice')} syncUrl />
    </div>
  );
}
