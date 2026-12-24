import { createContext, useContext, useEffect, useState, type ReactNode, type MouseEvent } from 'react';

// Tiny History-API router. BASE is "/" locally and "/formjs/" on GitHub Pages.
export const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');

function currentPath(): string {
  const p = window.location.pathname;
  const rel = p.startsWith(BASE) ? p.slice(BASE.length) : p;
  // GitHub Pages serves /page/index.html at /page/ (a redirect adds the slash): drop it.
  // Check once linked to /issues/52-name, the name of the file: the page is /issues/name.
  const clean = rel.replace(/(.)\/+$/, '$1').replace(/^\/issues\/\d+-/, '/issues/');
  // the gallery was on the page of the own component once: ?form=, ?show=
  if (clean === '/components/your-own' && /[?&](form|show)=/.test(window.location.search)) {
    window.history.replaceState(window.history.state, '', BASE + '/components' + window.location.search);
    return '/components';
  }
  if (clean !== rel) {
    window.history.replaceState(window.history.state, '', BASE + clean + window.location.search + window.location.hash);
    return clean;
  }
  return rel || '/';
}

const RouterCtx = createContext<{ path: string; go: (to: string) => void }>({ path: '/', go: () => {} });

export function RouterProvider({ children }: { children: ReactNode }) {
  const [path, setPath] = useState(currentPath());
  useEffect(() => {
    const onPop = () => setPath(currentPath());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  const go = (to: string) => {
    if (to === path) return;
    window.history.pushState({}, '', BASE + to);
    // the same page with another question: the page reads it as after "Back"
    if (to.split(/[?#]/)[0] === path) window.dispatchEvent(new PopStateEvent('popstate'));
    setPath(to.split('?')[0].split('#')[0]);
    window.scrollTo(0, 0);
    const hash = to.split('#')[1];
    if (hash) scrollToWhenReady(decodeURIComponent(hash));
  };
  return <RouterCtx.Provider value={{ path, go }}>{children}</RouterCtx.Provider>;
}

export const useRouter = () => useContext(RouterCtx);

/** Pages load their content after the route changes: wait (up to 3 s) for the #target, then scroll. */
function scrollToWhenReady(id: string, until = Date.now() + 3000) {
  const el = document.getElementById(id);
  if (el) el.scrollIntoView({ block: 'start' });
  else if (Date.now() < until) setTimeout(() => scrollToWhenReady(id, until), 60);
}

export function Link({ to, className, children, ...rest }: { to: string; className?: string; children: ReactNode; [k: string]: unknown }) {
  const { go } = useRouter();
  const onClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    go(to);
  };
  return <a href={BASE + to} className={className} onClick={onClick} {...rest}>{children}</a>;
}
