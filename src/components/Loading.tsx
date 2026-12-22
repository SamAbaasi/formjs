/**
 * The loading states of the site. A page that is on its way shows its own outline (the shape
 * of what comes), not a lone word. It appears after 120 ms, so a fast load never flashes, and
 * a slow one says after 5 s what it is waiting for. Without motion when the reader asked for that.
 */
import { useEffect, useState } from 'react';
import { useRouter } from '../router';
import { dropStatic, staticText } from '../static';

export type LoadingShape = 'doc' | 'cards' | 'studio' | 'columns' | 'lesson';

const WHAT: Record<LoadingShape, string> = {
  doc: 'Opening the page',
  cards: 'Opening the page',
  lesson: 'Opening the lesson and its lab',
  columns: 'Starting the FEEL engine and the form',
  studio: 'Starting the real Form.js editor'
};

/** The outline that fits a route. */
export function shapeFor(path: string): LoadingShape {
  if (path.startsWith('/studio')) return 'studio';
  if (path.startsWith('/feel') || path.startsWith('/logic')) return 'columns';
  if (/^\/book\/./.test(path)) return 'lesson';
  if (/^\/(learn|components|issues|articles|docs|book)\/?$/.test(path)) return 'cards';
  return 'doc';
}

const Bar = ({ w, h = 12 }: { w: string; h?: number }) => <span className="sk" style={{ width: w, height: h }} />;
const Lines = ({ n }: { n: number }) => <>{Array.from({ length: n }, (_, i) => <Bar key={i} w={['96%', '88%', '92%', '61%'][i % 4]} />)}</>;

export function PageLoading({ shape }: { shape: LoadingShape }) {
  const { path } = useRouter();
  const [slow, setSlow] = useState(false);
  const text = staticText(path);
  useEffect(() => {
    const t = setTimeout(() => setSlow(true), 5000);
    return () => clearTimeout(t);
  }, []);
  if (text) {
    return (
      <div data-testid="page-static">
        <div className="loading-bar" aria-hidden="true" />
        <span className="sr-only" role="status">{WHAT[shape]}…</span>
        <div className="wrap static-page" dangerouslySetInnerHTML={{ __html: text }} />
      </div>
    );
  }
  return (
    <div className={`loading loading-${shape}`} data-testid="page-loading">
      <div className="loading-bar" aria-hidden="true" />
      <p className="loading-text" role="status">
        <span className="loading-mark" aria-hidden="true" />
        {WHAT[shape]}…{slow && <span className="loading-slow"> Your connection is slow, but it is still coming.</span>}
      </p>
      <div aria-hidden="true">
        {shape === 'studio' ? (
          <div className="sk-studio">
            <div className="sk-pane">{Array.from({ length: 10 }, (_, i) => <span key={i} className="sk sk-tile" />)}</div>
            <div className="sk-pane sk-stack">{Array.from({ length: 5 }, (_, i) => <span key={i} className="sk sk-field" />)}</div>
            <div className="sk-pane sk-stack"><Lines n={9} /></div>
            <div className="sk-pane sk-stack">{Array.from({ length: 4 }, (_, i) => <span key={i} className="sk sk-field" />)}</div>
          </div>
        ) : (
          <div className={shape === 'columns' ? 'wrap wide' : 'wrap'}>
            <div className="sk-stack sk-head"><Bar w="120px" h={10} /><Bar w="min(460px, 80%)" h={32} /><Bar w="min(620px, 94%)" h={16} /></div>
            {shape === 'doc' && <div className="sk-stack sk-doc"><Lines n={7} /><span className="sk sk-code" /><Lines n={4} /></div>}
            {shape === 'cards' && <div className="grid g3">{Array.from({ length: 6 }, (_, i) => <div key={i} className="card sk-stack"><Bar w="55%" h={18} /><Lines n={3} /></div>)}</div>}
            {shape === 'columns' && <div className="sk-cols">{[5, 7, 5].map((n, i) => <div key={i} className="card sk-stack"><Bar w="40%" h={16} /><Lines n={n} /></div>)}</div>}
            {shape === 'lesson' && <div className="sk-cols two"><div className="sk-stack"><Lines n={8} /></div><div className="card sk-stack"><span className="sk sk-field" /><span className="sk sk-field" /><span className="sk sk-field" /></div></div>}
          </div>
        )}
      </div>
    </div>
  );
}

/** Text of one document on its way, inside a page that is already there. */
export function DocLoading() {
  return (
    <div className="loading loading-inline" data-testid="doc-loading">
      <span className="sr-only" role="status">Loading the text…</span>
      <div className="sk-stack sk-doc" aria-hidden="true"><Lines n={6} /><span className="sk sk-code" /><Lines n={4} /></div>
    </div>
  );
}
