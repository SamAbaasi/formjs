import { useMemo } from 'react';
import { FeelPlayground } from '../feel/FeelPlayground';

/** /feel — the FEEL playground. ?example=E01, or ?sample=<form>&expr=<FEEL>. */
export default function Feel() {
  const q = useMemo(() => new URLSearchParams(window.location.search), []);
  return (
    <div className="wrap wide" data-testid="feel">
      <p className="eyebrow">FEEL playground</p>
      <h1>Try a FEEL rule on real values</h1>
      <p className="lead">The same engine and the same context the form rules use. Pick a real example from a production form (names changed), build a rule, or ask your own AI, then open it on a field in the Studio.</p>
      <FeelPlayground example={q.get('example')} sample={q.get('sample')} expression={q.get('expr')} syncUrl />
    </div>
  );
}
