// Shared pieces of the reading pages (articles and reference): the rendered Markdown, the
// "On this page" list with the current section, the reading progress bar, sources, and
// "Copy as Markdown" (the same file agents read).
import { useEffect, useRef, useState, type RefObject } from 'react';
import { BASE } from '../router';
import type { Entry, Source } from '../docsIndex';
import { editUrl } from './contribute.mjs';
import { sourceLink } from './sourceLinks.mjs';
import { renderMarkdown, stripFrontmatter, stripTitle } from '../markdown';

export function useDocMarkdown(entry: Entry | null, dropTitle = true) {
  const [state, setState] = useState<{ id: string; html: string; raw: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!entry) return;
    let live = true;
    setError(null);
    fetch(BASE + entry.md).then((r) => {
      if (!r.ok) throw new Error(`${entry.md}: ${r.status}`);
      return r.text();
    }).then((raw) => {
      if (!live) return;
      const body = stripFrontmatter(raw);
      setState({ id: entry.id, raw, html: renderMarkdown(dropTitle ? stripTitle(body) : body) });
    }).catch((e) => live && setError(String(e.message || e)));
    return () => { live = false; };
  }, [entry, dropTitle]);
  const ready = state && entry && state.id === entry.id ? state : null;
  return { html: ready?.html ?? '', raw: ready?.raw ?? '', loading: !ready && !error, error };
}

type Heading = { id: string; text: string; level: number };

/** Headings (h2, h3) of the rendered content, and the one the reader is in. */
export function useHeadings(container: RefObject<HTMLElement | null>, html: string) {
  const [headings, setHeadings] = useState<Heading[]>([]);
  const [active, setActive] = useState<string>('');
  useEffect(() => {
    const el = container.current;
    if (!el) return;
    const list = [...el.querySelectorAll<HTMLElement>('h2[id], h3[id]')];
    setHeadings(list.map((h) => ({ id: h.id, level: Number(h.tagName[1]), text: (h.textContent || '').replace(/^#/, '').trim() })));
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        let current = list[0]?.id || '';
        for (const h of list) if (h.getBoundingClientRect().top < 140) current = h.id;
        setActive(current);
      });
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => { window.removeEventListener('scroll', onScroll); cancelAnimationFrame(frame); };
  }, [container, html]);
  return { headings, active };
}

export function Toc({ headings, active, testid, children }: { headings: Heading[]; active: string; testid: string; children?: React.ReactNode }) {
  const jump = (e: React.MouseEvent, id: string) => {
    e.preventDefault();
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    history.replaceState(history.state, '', '#' + id);
  };
  return (
    <nav className="toc" aria-label="On this page" data-testid={testid}>
      {headings.length > 0 && <p className="toc-title">On this page</p>}
      <ul>
        {headings.map((h) => (
          <li key={h.id} className={(h.level === 3 ? 'sub ' : '') + (h.id === active ? 'on' : '')}>
            <a href={'#' + h.id} onClick={(e) => jump(e, h.id)} aria-current={h.id === active ? 'location' : undefined}>{h.text}</a>
          </li>
        ))}
      </ul>
      {children}
    </nav>
  );
}

/** A thin bar at the top of the window: how far the reader is through the page. */
export function ReadingProgress() {
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        const p = max > 0 ? Math.min(1, window.scrollY / max) : 0;
        if (bar.current) bar.current.style.transform = `scaleX(${p})`;
      });
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => { window.removeEventListener('scroll', update); window.removeEventListener('resize', update); cancelAnimationFrame(frame); };
  }, []);
  return <div className="read-progress" aria-hidden="true" data-testid="reading-progress"><div ref={bar} /></div>;
}

export function CopyMarkdown({ raw, md }: { raw: string; md: string }) {
  const [label, setLabel] = useState('Copy as Markdown');
  const copy = () => navigator.clipboard?.writeText(raw).then(() => setLabel('Copied'), () => setLabel('Copy failed'))
    .finally(() => setTimeout(() => setLabel('Copy as Markdown'), 1400));
  return (
    <div className="md-actions">
      <button type="button" className="btn" onClick={copy} disabled={!raw} data-testid="copy-markdown">{label}</button>
      <a className="small" href={BASE + md}>Markdown for agents</a>
    </div>
  );
}

const TYPE_LABEL: Record<string, string> = { source: 'source', article: 'article', sample: 'sample', decision: 'decision', upstream: 'upstream', test: 'test', review: 'review', community: 'community', history: 'history' };

/** One source: a link when it has a page of its own, or a file on GitHub. */
export function SourceRef({ source }: { source: Pick<Source, 'ref' | 'url'> }) {
  const { ref, url } = source;
  if (url) return <a href={url} rel="noreferrer" target={/^https?:/.test(url) ? '_blank' : undefined}>{ref}</a>;
  const link = sourceLink(ref);
  if (!link) return <code>{ref}</code>;
  const open = { href: link.url, target: '_blank', rel: 'noreferrer', 'data-kind': link.kind };
  if (link.kind === 'rebuilt') return <><code>{ref}</code> <a {...open}>rebuilt version</a></>;
  return <a className="src-link" title="Open on GitHub" {...open}><code>{ref}</code></a>;
}

export function Sources({ entry }: { entry: Entry }) {
  return (
    <aside className="sources" data-testid="doc-sources">
      <h4>Sources <span className="small">· where every claim on this page comes from</span></h4>
      <ul>
        {entry.sources.map((s, i) => (
          <li key={i}>
            <span className={'src-type t-' + s.type}>{TYPE_LABEL[s.type] || s.type}</span>
            <span className="src-ref"><SourceRef source={s} />{s.note ? <span className="src-note"> — {s.note}</span> : null}</span>
          </li>
        ))}
      </ul>
      <p className="src-md">Markdown for agents: <a href={BASE + entry.md}>{entry.md}</a></p>
      <ImprovePage entry={entry} />
    </aside>
  );
}

/** Opens the source file of a page in GitHub's editor. GitHub does the login, the copy and the pull request. */
export function ImprovePage({ entry }: { entry: Entry }) {
  if (!entry.file) return null;
  return <p className="contribute-line">Something wrong or missing? <a className="btn" href={editUrl(entry.file)} target="_blank" rel="noreferrer" data-testid="improve-page">Improve this page</a></p>;
}

/** Stands under the title until someone has checked the page (status community-reported). */
export function NotChecked({ entry }: { entry: Entry }) {
  if (entry.status !== 'community-reported') return null;
  return <p className="not-checked" data-testid="not-checked">Sent in by a reader. Nobody has checked this page against the code yet, so try it before you rely on it.</p>;
}

const STATUS_TEXT: Record<string, [string, string]> = {
  'verified-against-source': ['Checked against the source', 'ok'],
  'article-differs-source-wins': ['Source wins: see corrections', 'differs'],
  'original-article': ['Checked: no corrections', 'ok'],
  'community-reported': ['Community report, not checked yet', 'differs'],
  planned: ['Planned', 'planned'],
  decision: ['Decision', 'decision']
};
export function StatusChip({ status }: { status: string }) {
  const [text, cls] = STATUS_TEXT[status] || [status, ''];
  return <span className={'status ' + cls} title={status}>{text}</span>;
}

/** Articles a reader has finished, kept in this browser only. */
const READ_KEY = 'fg-read-v1';
type ReadState = { read: Record<string, number>; last?: string };
export function readState(): ReadState {
  try { return { read: {}, ...JSON.parse(localStorage.getItem(READ_KEY) || '{}') }; } catch { return { read: {} }; }
}
export function markReading(id: string, finished = false) {
  const s = readState();
  s.last = id;
  if (finished) s.read[id] = Date.now();
  try { localStorage.setItem(READ_KEY, JSON.stringify(s)); } catch { /* private mode */ }
}
