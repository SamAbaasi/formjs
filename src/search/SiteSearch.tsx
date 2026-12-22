/**
 * The search button in the top bar and its dialog. Opens with "/" or Ctrl/⌘ K. The data
 * (docs index, search chunks, the component list) loads on the first open.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { BASE, useRouter } from '../router';
import { loadDocsIndex } from '../docsIndex';
import { KIND_LABEL, marks, search, terms, type Chunk, type SearchDoc } from './searchIndex';
import './search.css';

type Data = { docs: SearchDoc[]; chunks: Chunk[] };
let dataCache: Promise<Data> | null = null;
const loadData = () => (dataCache ??= Promise.all([
  loadDocsIndex(),
  fetch(BASE + '/docs/search.json').then((r) => (r.ok ? r.json() : { chunks: [] })).catch(() => ({ chunks: [] })),
  import('../components/catalog').then((m) => m.COMPONENTS).catch(() => [])
]).then(([docs, s, components]) => ({
  docs: [
    ...docs.filter((d) => d.kind !== 'meta' || d.id === 'meta/sources').map((d: any) => ({ id: d.id, title: d.title, kind: d.kind, url: d.url, summary: d.summary, keywords: d.keywords })),
    ...components.map((c: any) => ({
      id: `component/${c.slug}`, title: c.title, kind: 'component', url: `/components/${c.slug}`,
      summary: c.summary, keywords: [c.type, ...c.adds, ...c.variants.map((v: any) => v.title)]
    }))
  ],
  chunks: (s.chunks || []) as Chunk[]
})));

const SUGGEST = ['No provider', 'FieldLock', 'requiredExpression', 'dropdown', 'loop', 'Properties Panel'];
const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

export function SiteSearch() {
  const { go } = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);
  const [active, setActive] = useState(0);
  const button = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing(e.target) && !e.metaKey && !e.ctrlKey && !e.altKey)) {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (!open) return;
    input.current?.focus();
    input.current?.select();
    if (!data) loadData().then(setData, () => setFailed(true));
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [open]);

  const hits = useMemo(() => (data ? search(q, data.docs, data.chunks) : []), [q, data]);
  const ts = useMemo(() => terms(q), [q]);
  useEffect(() => setActive(0), [q]);
  useEffect(() => { list.current?.querySelector<HTMLElement>(`[data-i="${active}"]`)?.scrollIntoView({ block: 'nearest' }); }, [active]);

  const close = () => { setOpen(false); requestAnimationFrame(() => button.current?.focus()); };
  const choose = (url: string) => { setOpen(false); setQ(''); go(url); };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, hits.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    else if (e.key === 'Enter' && hits[active]) { e.preventDefault(); choose(hits[active].url); }
    else if (e.key === 'Tab') {
      // keep focus in the dialog: Tab cycles through its own controls
      const all = [...(e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('input, button, [tabindex="0"]')];
      const i = all.indexOf(document.activeElement as HTMLElement);
      const next = e.shiftKey ? (i <= 0 ? all.length - 1 : i - 1) : (i + 1) % all.length;
      e.preventDefault();
      all[next]?.focus();
    }
  };
  const mark = (text: string) => marks(text, ts).map((p, i) => (p.hit ? <mark key={i}>{p.text}</mark> : <span key={i}>{p.text}</span>));

  return (
    <>
      <button ref={button} type="button" className="search-btn" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-label="Search the guide" data-testid="site-search-open">
        <svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M13 13l4.5 4.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
        <span className="search-btn-text">Search</span><kbd>/</kbd>
      </button>
      {open && (
        <div className="search-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}>
          <div className="search-dialog" role="dialog" aria-modal="true" aria-label="Search the guide" onKeyDown={onKey} data-testid="site-search">
            <div className="search-field">
              <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M13 13l4.5 4.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
              <input ref={input} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search lessons, issues, components, reference…"
                role="combobox" aria-expanded={hits.length > 0} aria-controls="site-search-list" aria-autocomplete="list"
                aria-activedescendant={hits[active] ? `site-hit-${active}` : undefined} data-testid="site-search-input" spellCheck={false} />
              <button type="button" className="search-esc" onClick={close} aria-label="Esc: close the search">Esc</button>
            </div>
            <div className="search-body" tabIndex={0} aria-label="Search results">
              {failed && <p className="search-note">The search data could not be loaded.</p>}
              {!failed && !data && <p className="search-note">Loading…</p>}
              {data && !q.trim() && (
                <div className="search-start">
                  <p className="search-note">{data.docs.length} pages. Try:</p>
                  <div className="search-chips">{SUGGEST.map((s) => <button key={s} type="button" onClick={() => setQ(s)}>{s}</button>)}</div>
                </div>
              )}
              {data && q.trim() !== '' && !hits.length && <p className="search-note" data-testid="site-search-empty">Nothing matches “{q}”. Fewer words, or another spelling?</p>}
              {hits.length > 0 && (
                <ul id="site-search-list" ref={list} role="listbox" aria-label="Results" className="search-results" data-testid="site-search-results">
                  {hits.map((h, i) => (
                    <li key={h.doc.id} id={`site-hit-${i}`} data-i={i} role="option" aria-selected={i === active}
                      className={i === active ? 'on' : undefined} onMouseMove={() => setActive(i)} onClick={() => choose(h.url)} data-testid="site-search-hit">
                      <span className={`search-kind sk-${h.doc.kind}`}>{KIND_LABEL[h.doc.kind] || h.doc.kind}</span>
                      <span className="search-main">
                        <b>{mark(h.doc.title)}</b>{h.heading && <span className="search-heading"> › {mark(h.heading)}</span>}
                        {h.snippet && <span className="search-snip">{mark(h.snippet)}</span>}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="search-foot" aria-hidden="true"><span><kbd>↑</kbd><kbd>↓</kbd> move</span><span><kbd>↵</kbd> open</span><span><kbd>Esc</kbd> close</span></div>
          </div>
        </div>
      )}
    </>
  );
}
