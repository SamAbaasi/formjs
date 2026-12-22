import { lazy, Suspense } from 'react';
import { Link, useRouter } from './router';
import Home from './pages/Home';
import Docs from './pages/Docs';
import { SiteSearch } from './search/SiteSearch';

// The Studio and the Logic lab load Form.js, so they are split out and loaded on demand.
const Studio = lazy(() => import('./pages/Studio'));
const Logic = lazy(() => import('./pages/Logic'));
const Feel = lazy(() => import('./pages/Feel'));
const Book = lazy(() => import('./pages/Book'));
const Learn = lazy(() => import('./pages/Learn'));
const Articles = lazy(() => import('./pages/Articles'));
const Components = lazy(() => import('./pages/Components'));
const Issues = lazy(() => import('./pages/Issues'));

// Read and practise first, then the tools.
const NAV = [
  { to: '/learn', label: 'Learn', also: ['/book'] },
  { to: '/articles', label: 'Articles', also: ['/docs/article/'] },
  { to: '/docs', label: 'Reference', also: ['/reference', '/agents'] },
  { to: '/components', label: 'Components', also: [] },
  { to: '/issues', label: 'Issues', also: [] },
  { to: '/studio', label: 'Studio', also: [] },
  { to: '/logic', label: 'Logic', also: [] },
  { to: '/feel', label: 'FEEL', also: [] }
];
const isOn = (path: string, n: (typeof NAV)[number]) => {
  if (n.to === '/docs' && path.startsWith('/docs/article/')) return false;
  return path.startsWith(n.to) || n.also.some((p) => path.startsWith(p));
};

export default function App() {
  const { path } = useRouter();
  let page;
  if (path === '/' || path === '') page = <Home />;
  else if (path.startsWith('/studio')) page = <Studio />;
  else if (path.startsWith('/logic')) page = <Logic />;
  else if (path.startsWith('/components')) page = <Components path={path} />;
  else if (path.startsWith('/issues')) page = <Issues path={path} />;
  else if (path.startsWith('/feel')) page = <Feel />;
  else if (path.startsWith('/learn')) page = <Learn path={path} />;
  else if (path.startsWith('/book')) page = <Book path={path} />;
  else if (path.startsWith('/articles') || path.startsWith('/docs/article/')) page = <Articles path={path} />;
  else if (path.startsWith('/docs') || path.startsWith('/reference') || path.startsWith('/agents')) page = <Docs path={path} />;
  else page = <NotFound />;

  return (
    <div className="app">
      <header className="topbar">
        <Link to="/" className="brand"><span className="mark" aria-hidden="true" />Form.js Field Guide</Link>
        <nav className="nav" aria-label="Main">
          {NAV.map((n) => (
            <Link key={n.to} to={n.to} className={isOn(path, n) ? 'on' : undefined} aria-current={isOn(path, n) ? 'page' : undefined}>{n.label}</Link>
          ))}
        </nav>
        <span className="spacer" />
        <SiteSearch />
        <Link to="/agents" className={'agent-link' + (path === '/agents' ? ' on' : '')} title="Docs for AI agents: llms.txt, Markdown, JSON index" data-testid="agent-link">For agents</Link>
      </header>
      <main className="page" data-region="page">
        <Suspense fallback={<div className="wrap fg-empty">Loading…</div>}>{page}</Suspense>
      </main>
      <Footer />
    </div>
  );
}

export function Footer() {
  return (
    <footer className="site" data-region="footer">
      <div>Made with love by Sami <span className="heart" aria-hidden="true">♥</span></div>
      <div><q>The zakat of knowledge is spreading it.</q> — Imam Ali ibn Abi Talib</div>
    </footer>
  );
}

function NotFound() {
  return (
    <div className="wrap">
      <h1>Page not found</h1>
      <p><Link to="/">Back to the start</Link></p>
    </div>
  );
}
