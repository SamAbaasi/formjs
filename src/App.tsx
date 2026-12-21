import { lazy, Suspense } from 'react';
import { Link, useRouter, BASE } from './router';
import Home from './pages/Home';
import Docs from './pages/Docs';

// The Studio and the Logic lab load Form.js, so they are split out and loaded on demand.
const Studio = lazy(() => import('./pages/Studio'));
const Logic = lazy(() => import('./pages/Logic'));
const Feel = lazy(() => import('./pages/Feel'));
const Book = lazy(() => import('./pages/Book'));
const Learn = lazy(() => import('./pages/Learn'));

const NAV = [
  { to: '/learn', label: 'Learn' },
  { to: '/studio', label: 'Studio' },
  { to: '/logic', label: 'Logic' },
  { to: '/feel', label: 'FEEL' },
  { to: '/docs', label: 'Docs' },
  { to: '/agents', label: 'For agents' }
];

export default function App() {
  const { path } = useRouter();
  let page;
  if (path === '/' || path === '') page = <Home />;
  else if (path.startsWith('/studio')) page = <Studio />;
  else if (path.startsWith('/logic')) page = <Logic />;
  else if (path.startsWith('/feel')) page = <Feel />;
  else if (path.startsWith('/learn')) page = <Learn path={path} />;
  else if (path.startsWith('/book')) page = <Book path={path} />;
  else if (path.startsWith('/docs') || path.startsWith('/agents')) page = <Docs path={path} />;
  else page = <NotFound />;

  return (
    <div className="app">
      <header className="topbar">
        <Link to="/" className="brand"><span className="mark" aria-hidden="true" />Form.js Field Guide</Link>
        <nav className="nav" aria-label="Main">
          {NAV.map((n) => (
            <Link key={n.to} to={n.to} className={path.startsWith(n.to) ? 'on' : undefined} aria-current={path.startsWith(n.to) ? 'page' : undefined}>{n.label}</Link>
          ))}
        </nav>
        <span className="spacer" />
        <a className="agent-link" href={BASE + '/llms.txt'} title="Plain-text index for AI agents">llms.txt</a>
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
