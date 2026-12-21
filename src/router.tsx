import { createContext, useContext, useEffect, useState, type ReactNode, type MouseEvent } from 'react';

// Tiny History-API router. BASE is "/" locally and "/formjs/" on GitHub Pages.
export const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');

function currentPath(): string {
  const p = window.location.pathname;
  const rel = p.startsWith(BASE) ? p.slice(BASE.length) : p;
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
    setPath(to.split('?')[0].split('#')[0]);
    window.scrollTo(0, 0);
  };
  return <RouterCtx.Provider value={{ path, go }}>{children}</RouterCtx.Provider>;
}

export const useRouter = () => useContext(RouterCtx);

export function Link({ to, className, children, ...rest }: { to: string; className?: string; children: ReactNode; [k: string]: unknown }) {
  const { go } = useRouter();
  const onClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    go(to);
  };
  return <a href={BASE + to} className={className} onClick={onClick} {...rest}>{children}</a>;
}
