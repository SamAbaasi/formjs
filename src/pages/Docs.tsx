import { useEffect, useMemo, useState } from 'react';
import { marked } from 'marked';
import { BASE, Link } from '../router';

// Renders the same Markdown files that agents read (/docs/<id>.md), so people and
// agents always see one source. Each page shows where its content came from.
type Source = { type: string; ref: string; url?: string; note?: string; commit?: string };
type Entry = { id: string; title: string; kind: string; status: string; summary?: string; url: string; md: string; sources: Source[]; related?: string[] };

let indexCache: Promise<Entry[]> | null = null;
const loadIndex = () => (indexCache ??= fetch(BASE + '/docs/index.json').then((r) => {
  if (!r.ok) throw new Error('docs index missing');
  return r.json();
}).then((j) => j.docs as Entry[]));

function stripFrontmatter(md: string) {
  return md.startsWith('---') ? md.slice(md.indexOf('\n---', 3) + 4).replace(/^\s+/, '') : md;
}

export default function Docs({ path }: { path: string }) {
  const id = path === '/agents' ? 'agents' : decodeURIComponent(path.replace(/^\/docs\/?/, ''));
  const [index, setIndex] = useState<Entry[] | null>(null);
  const [html, setHtml] = useState<string>('');
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => { loadIndex().then(setIndex).catch((e) => setErr(String(e.message || e))); }, []);
  const entry = useMemo(() => index?.find((d) => d.id === id) || null, [index, id]);

  useEffect(() => {
    if (!id || !entry) { setHtml(''); return; }
    let live = true;
    fetch(BASE + entry.md).then((r) => r.text()).then((md) => {
      if (live) setHtml(marked.parse(stripFrontmatter(md), { async: false }) as string);
    }).catch((e) => live && setErr(String(e)));
    return () => { live = false; };
  }, [id, entry]);

  if (err) return <div className="wrap fg-empty" role="alert">Could not load the docs: {err}</div>;
  if (!index) return <div className="wrap fg-empty">Loading…</div>;

  if (!id) {
    const groups = new Map<string, Entry[]>();
    index.forEach((d) => groups.set(d.kind, [...(groups.get(d.kind) || []), d]));
    return (
      <div className="wrap doc" data-testid="docs-index">
        <p className="eyebrow">Docs</p>
        <h1>Everything on one list</h1>
        <p className="lead">The same files are published for AI agents as Markdown: start at <a href={BASE + '/llms.txt'}>llms.txt</a>. Every page lists its sources.</p>
        {[...groups.entries()].map(([kind, docs]) => (
          <section key={kind}>
            <h2 style={{ textTransform: 'capitalize' }}>{kind}s</h2>
            <ul className="doclist">
              {docs.map((d) => (
                <li key={d.id}><span className="kind">{d.id}</span><Link to={'/docs/' + d.id}>{d.title}</Link>{d.summary ? <div className="small" style={{ color: 'var(--muted)', fontSize: 13 }}>{d.summary}</div> : null}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    );
  }

  if (!entry) return <div className="wrap"><h1>Not found</h1><p><Link to="/docs">All docs</Link></p></div>;

  return (
    <div className="wrap" data-testid="doc-page">
      <article className="doc">
        <p className="eyebrow">{entry.kind} · <span className={'status ' + (entry.status.includes('differs') ? 'differs' : entry.status === 'planned' ? 'planned' : '')}>{entry.status}</span></p>
        <div dangerouslySetInnerHTML={{ __html: html }} />
        <aside className="sources" data-testid="doc-sources">
          <h4>Sources</h4>
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            {entry.sources.map((s, i) => (
              <li key={i}><b>{s.type}</b>: {s.url ? <a href={s.url} rel="noreferrer">{s.ref}</a> : <code>{s.ref}</code>}{s.note ? ' — ' + s.note : ''}</li>
            ))}
          </ul>
          <p style={{ margin: '8px 0 0' }}>Markdown for agents: <a href={BASE + entry.md}>{entry.md}</a></p>
        </aside>
      </article>
    </div>
  );
}
