import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import '@fontsource/ibm-plex-sans/400.css';
import '@fontsource/ibm-plex-sans/500.css';
import '@fontsource/ibm-plex-sans/600.css';
import '@bpmn-io/form-js-viewer/dist/assets/form-js.css';
import '@bpmn-io/form-js-editor/dist/assets/form-js-editor.css';
import '@bpmn-io/form-js-editor/dist/assets/properties-panel.css';
import { Link, useRouter } from '../router';
import { COMPONENTS, componentBySlug, loadSource, type ComponentEntry, type Variant } from '../components/catalog';
import { FormLab, type Schema } from '../lab/FormLab';
import { mockApi, type LogEntry } from '../formjs/fields/mockApi';
import { renderInline, renderMarkdown, routeLinks } from '../markdown';
import { SourceRef } from '../docs/reader';
import { PageLoading } from '../components/Loading';
import { ICONS } from '../own/icons';
import { READY } from '../own/ready';
import { COMPONENTS_FILM, WithFilm } from '../components/Film';
import { saveHandoff } from '../samples';
import '../assistant/ask.css';
import '../components/components.css';
import '../own/own.css';

const pretty = (v: unknown) => JSON.stringify(v, null, 2);
const code = (lang: string, text: string) => renderMarkdown('```' + lang + '\n' + text.replace(/\s+$/, '') + '\n```');

const Gallery = lazy(() => import('../own/Gallery'));
const OwnComponent = lazy(() => import('./OwnComponent'));

export default function Components({ path }: { path: string }) {
  const slug = path.replace(/^\/components\/?/, '').split('/')[0];
  if (!slug) return <ComponentsIndex />;
  if (slug === 'your-own') return <Suspense fallback={<PageLoading shape="cards" />}><OwnComponent /></Suspense>;
  const entry = componentBySlug(slug);
  if (!entry) return <div className="wrap fg-empty" data-testid="component-missing">No component "{slug}". <Link to="/components">All components</Link></div>;
  return <ComponentPage key={entry.slug} entry={entry} />;
}

function Icon({ letter }: { letter: string }) {
  return <span className="cmp-icon" aria-hidden="true">{letter}</span>;
}

function ComponentsIndex() {
  const { go } = useRouter();
  return (
    <div className="ow cmp-home" data-testid="components-index">
      <WithFilm file={COMPONENTS_FILM}>
        <h1>{READY.length} components for your forms</h1>
        <p className="lead">They all run here: press them, type, draw. Take the one you need, or a whole form. Each is plain React and CSS.</p>
        <p className="cmp-ways"><Link to="/components/your-own" className="btn" data-testid="own-link">Use my own component</Link> <a href="#inside" className="linkish" onClick={(e) => { e.preventDefault(); document.getElementById('inside')!.scrollIntoView({ behavior: 'smooth' }); }}>Fields with rules and data</a></p>
      </WithFilm>
      <Suspense fallback={<div className="ow-ready" style={{ minHeight: 900 }} />}><Gallery onTake={(name) => go(`/components/your-own?take=${name}`)} /></Suspense>
      <Link to="/components/your-own" className="cmp-own">
        <span className="cmp-own-art" aria-hidden="true">{['star', 'slider', 'switch', 'calendar'].map((n) => <svg key={n} viewBox="8 8 38 38" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" dangerouslySetInnerHTML={{ __html: ICONS[n] }} />)}</span>
        <span><b>Use your own React component</b><span>Choose its file, or take one from shadcn/ui. You get the field file and its settings for the Properties Panel.</span></span>
        <span className="btn primary">Try it</span>
      </Link>
      <section id="inside" className="cmp-inside" aria-labelledby="cmp-inside-h">
        <h2 id="cmp-inside-h">Fields with rules and data</h2>
        <p>{COMPONENTS.length} fields for bigger forms: options and rows from an API, rules in FEEL, and many settings in the Properties Panel. Each page has variants to try, the data it writes and its source, explained.</p>
        <ul className="cmp-grid" data-testid="components-grid">
          {COMPONENTS.map((c) => (
            <li key={c.slug}>
              <Link to={`/components/${c.slug}`} className="cmp-card" data-testid={`component-card-${c.slug}`}>
                <span className="cmp-card-top"><Icon letter={c.letter} /><span className={'kind ' + (c.kind === 'New type' ? 'new' : 'override')}>{c.kind}</span></span>
                <b>{c.title}</b>
                <code>{c.type}</code>
                <span className="sum">{c.summary}</span>
                <span className="meta">{c.variants.length} variants to try</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <section className="cmp-how" aria-labelledby="cmp-how-h">
        <h2 id="cmp-how-h">How such a field is built</h2>
        <ol>
          <li><b>Renderer.</b> A Preact component with a static <code>config</code> (type, label, group, keyed, emptyValue).</li>
          <li><b>Registration.</b> <code>formFields.register(type, Component)</code> in a module, in the viewer and in the editor.</li>
          <li><b>Palette.</b> The <code>config</code> gives it a place: group, label, icon.</li>
          <li><b>Properties Panel.</b> A provider adds groups for the new settings; each change is one undo step.</li>
        </ol>
        <p><Link to="/articles/02-custom-field-four-layers">A02 · A custom field in four layers</Link> · <Link to="/docs/reference/components">Reference · Components</Link> · <Link to="/learn#book">The book: Part 2</Link></p>
      </section>
    </div>
  );
}

function readVariant(entry: ComponentEntry): Variant {
  const v = new URLSearchParams(window.location.search).get('v');
  return entry.variants.find((x) => x.id === v) || entry.variants[0];
}

function ComponentPage({ entry }: { entry: ComponentEntry }) {
  const { go } = useRouter();
  const [variant, setVariant] = useState<Variant>(() => readVariant(entry));
  const pick = (v: Variant) => {
    setVariant(v);
    const url = new URL(window.location.href);
    url.searchParams.set('v', v.id);
    window.history.replaceState(window.history.state, '', url);
  };
  const i = COMPONENTS.indexOf(entry);
  const prev = COMPONENTS[i - 1];
  const next = COMPONENTS[i + 1];
  return (
    <div className="wrap cmp-page" data-testid="component-page">
      <nav className="crumbs" aria-label="Breadcrumb"><Link to="/components">Components</Link> <span aria-hidden="true">/</span> <span>{entry.title}</span></nav>
      <header className="cmp-head">
        <Icon letter={entry.letter} />
        <div>
          <p className="eyebrow"><span className={'kind ' + (entry.kind === 'New type' ? 'new' : 'override')}>{entry.kind}</span> <code>{entry.type}</code></p>
          <h1>{entry.title}</h1>
          <p className="dek">{entry.summary}</p>
        </div>
      </header>

      <div className="cmp-variants" role="tablist" aria-label="Variants" data-testid="variant-tabs">
        {entry.variants.map((v) => (
          <button key={v.id} role="tab" type="button" aria-selected={v.id === variant.id} className={v.id === variant.id ? 'on' : ''} onClick={() => pick(v)} data-testid={`variant-${v.id}`}>{v.title}</button>
        ))}
      </div>
      <p className="cmp-try" data-testid="variant-try"><b>Try it.</b> {variant.try}</p>

      <Workbench key={variant.id} entry={entry} variant={variant} onStudio={(schema, data) => { saveHandoff({ title: `${entry.title} · ${variant.title}`, schema, data }); go('/studio?sample=handoff&mode=extended'); }} />

      <div className="cmp-notes">
        <section>
          <h2>What it adds</h2>
          <ul>{entry.adds.map((a) => <li key={a} dangerouslySetInnerHTML={{ __html: renderInline(a) }} />)}</ul>
        </section>
        <section>
          <h2>Changed from the source</h2>
          <ul>{entry.changes.map((a) => <li key={a} dangerouslySetInnerHTML={{ __html: renderInline(a) }} />)}</ul>
          <p className="cmp-src">Source: {entry.source.map((s, n) => <span key={s}>{n ? ', ' : ''}<SourceRef source={{ ref: `src/formjs/${s}` }} /></span>)}</p>
        </section>
        <section>
          <h2>Read more</h2>
          <ul className="cmp-reading">{entry.reading.map((r) => <li key={r.to}><Link to={r.to}>{r.label}</Link></li>)}</ul>
        </section>
      </div>

      <nav className="cmp-pn" aria-label="More components">
        {prev ? <Link to={`/components/${prev.slug}`} data-testid="component-prev"><small>Previous</small>{prev.title}</Link> : <span />}
        {next ? <Link to={`/components/${next.slug}`} data-testid="component-next"><small>Next</small>{next.title}</Link> : <span />}
      </nav>
    </div>
  );
}

type Tab = 'data' | 'schema' | 'source' | 'api' | 'output';

function Workbench({ entry, variant, onStudio }: { entry: ComponentEntry; variant: Variant; onStudio: (schema: Schema, data: Record<string, unknown>) => void }) {
  const { go } = useRouter();
  const canvas = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const preview = useRef<HTMLDivElement>(null);
  const labRef = useRef<FormLab | null>(null);
  const [data, setData] = useState<Record<string, unknown>>({});
  const [schema, setSchema] = useState<Schema>({});
  const [result, setResult] = useState<{ data: unknown; errors: unknown; uploaded?: unknown } | null>(null);
  const [tab, setTab] = useState<Tab>('data');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const hosts = { canvas: canvas.current!, panel: panel.current!, preview: preview.current! };
    const lab = new FormLab(hosts as any, 'extended', { onSchema: setSchema, onData: setData, onError: (m) => { if (labRef.current === lab) setError(m); } });
    labRef.current = lab;
    (window as any).__fgLab = lab; // read-only hook for the automated tests
    setResult(null);
    const current = () => labRef.current === lab; // React may unmount before the mount resolves
    lab.mount(structuredClone(variant.schema), structuredClone(variant.data || {}))
      .then(() => { if (current()) { setData(lab.getData()); lab.selectFieldByKey(variant.focus); } })
      .catch((e) => { if (current()) setError(String(e?.message || e)); });
    return () => {
      lab.destroy();
      if (labRef.current === lab) labRef.current = null;
      if ((window as any).__fgLab === lab) delete (window as any).__fgLab;
      Object.values(hosts).forEach((h) => { if (h) h.innerHTML = ''; });
    };
  }, [variant]);

  const submit = async () => {
    const lab = labRef.current;
    if (!lab) return;
    setBusy(true);
    try {
      let uploaded: unknown;
      if (entry.usesUpload) {
        const first = lab.submit();
        if (!Object.keys(first.errors || {}).length) uploaded = await lab.getViewerService('attachments')?.uploadPending();
      }
      const out = lab.submit();
      setResult({ ...out, uploaded });
      setData(lab.getData());
      setTab('output');
    } finally {
      setBusy(false);
    }
  };

  const tabs: { id: Tab; label: string }[] = [
    { id: 'data', label: 'Data' },
    { id: 'output', label: 'Submit result' },
    { id: 'schema', label: 'Field schema' },
    ...(entry.usesApi ? [{ id: 'api' as Tab, label: 'Mock API' }] : []),
    { id: 'source', label: 'Source' }
  ];

  return (
    <section className="cmp-bench" aria-label="Live demo" data-testid="workbench">
      <div className="cmp-bench-grid">
        <div className="cmp-pane cmp-preview">
          <div className="cmp-pane-h"><b>Preview</b><span className="live">Live</span></div>
          <div ref={preview} className="cmp-preview-host fg-preview" data-testid="preview" />
          <div className="cmp-actions">
            <button type="button" className="btn primary" onClick={submit} disabled={busy} data-testid="cmp-submit">{entry.usesUpload ? 'Submit as the host' : 'Submit'}</button>
            <button type="button" className="btn" onClick={() => onStudio(labRef.current?.getSchema() || variant.schema, labRef.current?.getData() || {})} data-testid="cmp-studio">Open in Studio</button>
          </div>
          {error ? <p className="cmp-error" role="alert">{error}</p> : null}
        </div>
        <div className="cmp-pane cmp-panel">
          <div className="cmp-pane-h"><b>Properties Panel</b><span className="cmp-focus" title="The field the panel shows">{variant.focus}</span></div>
          <div ref={panel} className="cmp-panel-host" data-testid="panel" />
        </div>
      </div>
      {/* The editor needs a canvas to select fields; it is not part of this demo. */}
      <div ref={canvas} className="cmp-canvas-host" inert aria-hidden="true" />
      <div className="cmp-drawer">
        <div className="cmp-tabs" role="tablist" aria-label="Details">
          {tabs.map((t) => <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)} data-testid={`cmp-tab-${t.id}`}>{t.label}</button>)}
        </div>
        <div className="cmp-tabpanel" role="tabpanel" onClick={routeLinks(go)} data-testid="cmp-tabpanel">
          {tab === 'data' && <div dangerouslySetInnerHTML={{ __html: code('json', pretty(data)) }} />}
          {tab === 'output' && (result
            ? <div dangerouslySetInnerHTML={{ __html: code('json', pretty(result.uploaded ? { uploaded: result.uploaded, errors: result.errors, data: result.data } : { errors: result.errors, data: result.data })) }} />
            : <p className="cmp-muted">Press {entry.usesUpload ? '"Submit as the host"' : 'Submit'} to see what form-js returns: the data and the errors.</p>)}
          {tab === 'schema' && <FieldSchema schema={schema} focus={variant.focus} />}
          {tab === 'api' && <ApiPanel />}
          {tab === 'source' && <SourceFiles entry={entry} />}
        </div>
      </div>
    </section>
  );
}

function FieldSchema({ schema, focus }: { schema: Schema; focus: string }) {
  const all = (list: any[] = []): any[] => list.flatMap((c) => [c, ...all(c.components)]);
  const field = all(schema.components).find((c) => c.key === focus || c.path === focus);
  const html = useMemo(() => code('json', pretty(field || schema)), [field, schema]);
  return <div dangerouslySetInnerHTML={{ __html: html }} />;
}

function SourceFiles({ entry }: { entry: ComponentEntry }) {
  const [name, setName] = useState(entry.files[0].name);
  const f = entry.files.find((x) => x.name === name) || entry.files[0];
  const [text, setText] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    setText(null);
    loadSource(f).then((t) => live && setText(t), () => live && setText(''));
    return () => { live = false; };
  }, [f.name]);
  const html = useMemo(() => (text === null ? '' : code('ts', text)), [text]);
  return (
    <div>
      <div className="cmp-files" role="group" aria-label="Files">
        {entry.files.map((x) => <button key={x.name} type="button" className={x.name === f.name ? 'on' : ''} aria-pressed={x.name === f.name} onClick={() => setName(x.name)}>{x.name}</button>)}
      </div>
      <p className="cmp-muted"><code>{f.path}</code>{text !== null ? ` · ${text.split('\n').length} lines` : ' · loading…'}</p>
      <div dangerouslySetInnerHTML={{ __html: html }} />
    </div>
  );
}

function ApiPanel() {
  const [, redraw] = useState(0);
  useEffect(() => mockApi.subscribe(() => redraw((n) => n + 1)), []);
  const s = mockApi.settings();
  const log: LogEntry[] = mockApi.log().slice().reverse();
  const q = (e: LogEntry) => {
    const parts: string[] = [];
    if (e.query.search) parts.push(`search "${e.query.search}"`);
    if (e.query.page) parts.push(`page ${e.query.page}`);
    const f = Object.entries(e.query.filters || {}).filter(([, v]) => v !== undefined && v !== null && v !== '');
    if (f.length) parts.push(f.map(([k, v]) => `${k}=${v}`).join(', '));
    if (e.query.ids?.length) parts.push(`ids ${e.query.ids.join(', ')}`);
    return parts.join(' · ') || 'first page';
  };
  return (
    <div className="cmp-api" data-testid="api-panel">
      <div className="cmp-api-controls">
        <label>Delay
          <select value={s.delay} onChange={(e) => mockApi.configure({ delay: Number(e.target.value) })} data-testid="api-delay">
            {[0, 350, 1200, 3000].map((d) => <option key={d} value={d}>{d} ms</option>)}
          </select>
        </label>
        <button type="button" className={'btn' + (s.failNext ? ' armed' : '')} aria-pressed={s.failNext} onClick={() => mockApi.configure({ failNext: !s.failNext })} data-testid="api-fail">{s.failNext ? 'The next request fails' : 'Fail next request'}</button>
        <button type="button" className="btn" onClick={() => mockApi.clearLog()}>Clear log</button>
      </div>
      {log.length ? (
        <table className="cmp-log" data-testid="api-log">
          <thead><tr><th>#</th><th>Endpoint</th><th>Query</th><th>Status</th><th>Items</th><th>ms</th></tr></thead>
          <tbody>{log.map((e) => (
            <tr key={e.id} className={e.status}>
              <td>{e.id}</td><td><code>{e.endpoint}</code></td><td>{q(e)}</td>
              <td><span className={'st ' + e.status}>{e.status}</span></td><td>{e.total ?? ''}</td><td>{e.status === 'pending' ? '' : e.ms}</td>
            </tr>))}
          </tbody>
        </table>
      ) : <p className="cmp-muted">No requests yet. Open a list in the Preview.</p>}
      <p className="cmp-muted">The mock API runs in the page. Same contract as a real one: <code>search</code>, <code>page</code>, <code>size</code>, filters and <code>ids</code> in; <code>items</code> and <code>total</code> out. "stale" marks an answer that came after a newer request and was dropped.</p>
    </div>
  );
}
