import { lazy, Suspense, useEffect, useRef } from 'react';
import { Link, useRouter } from './router';
import Home from './pages/Home';
import Docs from './pages/Docs';
import { SiteSearch } from './search/SiteSearch';
import { AskButton } from './assistant/AskButton';
import { PageLoading, shapeFor } from './components/Loading';
import { loadDocsIndex } from './docsIndex';
import { dropStatic, staticText } from './static';

// Pages are split out and loaded on demand (the Studio and the labs bring Form.js with them).
// Pointing at a menu entry already starts its download, so the click feels immediate.
const PAGES = {
  '/check': () => import('./pages/Check'),
  '/studio': () => import('./pages/Studio'),
  '/logic': () => import('./pages/Logic'),
  '/feel': () => import('./pages/Feel'),
  '/book': () => import('./pages/Book'),
  '/learn': () => import('./pages/Learn'),
  '/articles': () => import('./pages/Articles'),
  '/components': () => import('./pages/Components'),
  '/issues': () => import('./pages/Issues')
};
const warm = (to: string) => { PAGES[to as keyof typeof PAGES]?.().catch(() => { /* offline: the click shows it */ }); };
const Check = lazy(PAGES['/check']);
const Studio = lazy(PAGES['/studio']);
const Logic = lazy(PAGES['/logic']);
const Feel = lazy(PAGES['/feel']);
const Book = lazy(PAGES['/book']);
const Learn = lazy(PAGES['/learn']);
const Articles = lazy(PAGES['/articles']);
const Components = lazy(PAGES['/components']);
const Issues = lazy(PAGES['/issues']);

// Read and practice first, then the tools.
const NAV = [
  { to: '/learn', label: 'Learn', also: ['/book'] },
  { to: '/articles', label: 'Articles', also: ['/docs/article/'] },
  { to: '/docs', label: 'Reference', also: ['/reference', '/agents'] },
  { to: '/components', label: 'Components', also: [] },
  { to: '/issues', label: 'Issues', also: [] },
  { to: '/check', label: 'Check', also: [] },
  { to: '/studio', label: 'Studio', also: [] },
  { to: '/logic', label: 'Logic', also: [] },
  { to: '/feel', label: 'FEEL', also: [] }
];
const NAME = 'Form.js Field Guide';
/** The tab title follows the page (each published page also has its own in the HTML). */
function usePageTitle(path: string) {
  useEffect(() => {
    if (staticText(path) !== null) return; // opened directly: the HTML already has the full title
    dropStatic();
    const section = NAV.find((n) => path === n.to)?.label;
    document.title = section ? `${section} | ${NAME}` : NAME;
    if (!/^\/(issues|book|articles|docs)\/./.test(path)) return;
    let live = true;
    loadDocsIndex().then((docs) => {
      const d = docs.find((x) => x.url === path || `/docs/${x.id}` === path);
      if (live && d) document.title = `${d.title.replace(/`/g, '')} | ${NAME}`;
    }).catch(() => { /* the section title stays */ });
    return () => { live = false; };
  }, [path]);
}
const isOn = (path: string, n: (typeof NAV)[number]) => {
  if (n.to === '/docs' && path.startsWith('/docs/article/')) return false;
  return path.startsWith(n.to) || n.also.some((p) => path.startsWith(p));
};

export default function App() {
  const { path } = useRouter();
  usePageTitle(path);
  // on a phone the menu is one row that scrolls: the page you are on is in view
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    const on = nav.current?.querySelector('.on');
    if (!on) return;
    const [box, link] = [nav.current!.getBoundingClientRect(), on.getBoundingClientRect()];
    if (link.left < box.left || link.right > box.right) nav.current!.scrollLeft += link.left - box.left - (box.width - link.width) / 2;
  }, [path]);
  let page;
  if (path === '/' || path === '') page = <Home />;
  else if (path.startsWith('/check')) page = <Check />;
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
        <nav className="nav" aria-label="Main" ref={nav}>
          {NAV.map((n) => (
            <Link key={n.to} to={n.to} className={isOn(path, n) ? 'on' : undefined} aria-current={isOn(path, n) ? 'page' : undefined} onPointerEnter={() => warm(n.to)} onFocus={() => warm(n.to)}>{n.label}</Link>
          ))}
        </nav>
        <span className="spacer" />
        <SiteSearch />
        <AskButton />
        <a className="star-link" href="https://github.com/SamAbaasi/formjs" target="_blank" rel="noreferrer" aria-label="Star this repo on GitHub" data-testid="star-link"><span className="star-icon" aria-hidden="true">☆</span><span className="star-text">Star<span className="star-more"> this repo</span></span></a>
        <Link to="/agents" className={'agent-link' + (path === '/agents' ? ' on' : '')} title="Docs for AI agents: llms.txt, Markdown, JSON index" data-testid="agent-link">For agents</Link>
      </header>
      <main className="page" data-region="page">
        <Suspense fallback={<PageLoading shape={shapeFor(path)} />}>{page}</Suspense>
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
