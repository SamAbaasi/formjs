import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
// The real playground font (IBM Plex Sans, OFL), self-hosted.
import '@fontsource/ibm-plex-sans/400.css';
import '@fontsource/ibm-plex-sans/500.css';
import '@fontsource/ibm-plex-sans/600.css';
import '@bpmn-io/form-js-viewer/dist/assets/form-js.css';
import '@bpmn-io/form-js-editor/dist/assets/form-js-editor.css';
import '@bpmn-io/form-js-editor/dist/assets/properties-panel.css';
import { FormLab, type LabEvent, type LabMode, type Schema } from '../lab/FormLab';
import { compactDiff, lineDiff } from '../lab/diff';
import { SAMPLES, sampleById } from '../samples';
import { extensionTabs } from '../formjs/studioTabs';
import { ratingModules } from '../book/build/rating';

type TabId = 'schema' | 'diff' | 'input' | 'output' | 'events' | 'code' | string;

const BASE_TABS: { id: TabId; label: string }[] = [
  { id: 'schema', label: 'Schema' },
  { id: 'diff', label: 'Diff' },
  { id: 'input', label: 'Input' },
  { id: 'output', label: 'Output' },
  { id: 'events', label: 'Events' },
  { id: 'code', label: 'Code' }
];

const HINT_KEY = 'fg-hint-studio-v1';
const pretty = (v: unknown) => JSON.stringify(v, null, 2);

function readParams() {
  const q = new URLSearchParams(window.location.search);
  return { sample: q.get('sample'), mode: (q.get('mode') === 'standard' ? 'standard' : 'extended') as LabMode };
}

export default function Studio() {
  const initial = useMemo(readParams, []);
  const [sampleId, setSampleId] = useState(sampleById(initial.sample).id);
  const [mode, setMode] = useState<LabMode>(initial.mode);
  const [schema, setSchema] = useState<Schema>({});
  const [baseline, setBaseline] = useState<string>('');
  const [data, setData] = useState<Record<string, unknown>>({});
  const [submitted, setSubmitted] = useState<{ data: unknown; errors: unknown } | null>(null);
  const [events, setEvents] = useState<LabEvent[]>([]);
  const [selected, setSelected] = useState<any | null>(null);
  const [tab, setTab] = useState<TabId>('schema');
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [showPreview, setShowPreview] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [inputText, setInputText] = useState('{}');
  const [inputError, setInputError] = useState<string | null>(null);
  const [hint, setHint] = useState(() => !localStorage.getItem(HINT_KEY));
  const [, force] = useState(0);

  const canvasRef = useRef<HTMLDivElement>(null);
  const paletteRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const labRef = useRef<FormLab | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const tabs = useMemo(() => [...BASE_TABS.slice(0, 4), ...(mode === 'extended' ? extensionTabs.map((t) => ({ id: t.id, label: t.label })) : []), ...BASE_TABS.slice(4)], [mode]);

  // Mount one lab; rebuild it when the sample or the mode changes.
  useEffect(() => {
    const hosts = { canvas: canvasRef.current!, palette: paletteRef.current!, panel: panelRef.current!, preview: previewRef.current! };
    const sample = sampleById(sampleId);
    const lab = new FormLab(hosts, mode, {
      onSchema: (s) => { setSchema(s); force((n) => n + 1); },
      onData: (d) => setData(d),
      onSelection: (f) => setSelected(f),
      onEvent: (e) => setEvents((prev) => [e, ...prev].slice(0, 60)),
      onError: (m) => setError(m)
    }, sample.built && ratingModules(sample.built));
    labRef.current = lab;
    (window as any).__fgLab = lab; // read-only hook for the automated tests
    setError(null);
    setSubmitted(null);
    setEvents([]);
    setSelected(null);
    const startData = sample.data || {};
    setInputText(pretty(startData));
    lab.mount(structuredClone(sample.schema), startData)
      .then(() => {
        const s = lab.getSchema();
        setBaseline(pretty(s));
        setData(lab.getData());
      })
      .catch((err) => setError(String(err?.message || err)));
    const url = new URL(window.location.href);
    url.searchParams.set('sample', sampleId);
    url.searchParams.set('mode', mode);
    window.history.replaceState({}, '', url);
    return () => {
      lab.destroy();
      if (labRef.current === lab) labRef.current = null;
      if ((window as any).__fgLab === lab) delete (window as any).__fgLab;
      // form-js leaves its root nodes behind; clear the hosts so a remount starts clean.
      Object.values(hosts).forEach((h) => { if (h) h.innerHTML = ''; });
    };
  }, [sampleId, mode]);

  const schemaText = useMemo(() => pretty(schema), [schema]);
  const diff = useMemo(() => (baseline ? compactDiff(lineDiff(baseline, schemaText)) : []), [baseline, schemaText]);
  const changedLines = diff.filter((l) => l && l.op !== ' ').length;

  const onSubmit = useCallback(() => {
    const lab = labRef.current;
    if (!lab) return;
    const result = lab.submit();
    setSubmitted(result);
    setTab('output');
    setDrawerOpen(true);
  }, []);

  const onExport = () => {
    const blob = new Blob([schemaText], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = (schema.id || 'form') + '.form.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  const onImport = async (file: File | undefined) => {
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (!parsed || !Array.isArray(parsed.components)) throw new Error('Not a Form.js schema: "components" is missing.');
      await labRef.current?.setSchema(parsed, {});
      setBaseline(pretty(labRef.current!.getSchema()));
      setError(null);
    } catch (err: any) {
      setError('Import failed: ' + (err?.message || err));
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const onReset = () => {
    const sample = sampleById(sampleId);
    labRef.current?.setSchema(structuredClone(sample.schema), sample.data || {}).then(() => {
      setBaseline(pretty(labRef.current!.getSchema()));
      setSubmitted(null);
      setInputText(pretty(sample.data || {}));
    }).catch((err) => setError(String(err?.message || err))); // e.g. a type of the extension in Standard mode
  };

  const applyInput = () => {
    try {
      const parsed = JSON.parse(inputText || '{}');
      if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) throw new Error('Input must be a JSON object.');
      setInputError(null);
      labRef.current?.setData(parsed);
    } catch (err: any) {
      setInputError(err?.message || String(err));
    }
  };

  const dismissHint = () => { localStorage.setItem(HINT_KEY, '1'); setHint(false); };
  const lab = labRef.current;
  const ext = extensionTabs.find((t) => t.id === tab);

  return (
    <div className="studio" data-testid="studio">
      <div className="studio-bar" data-region="toolbar">
        <span className="title">Form Studio</span>
        <label className="sr-only" htmlFor="sample-select">Sample form</label>
        <select id="sample-select" className="btn" value={sampleId} onChange={(e) => setSampleId(e.target.value)} data-testid="sample-select">
          {[...SAMPLES, ...(sampleId === 'handoff' || !SAMPLES.some((x) => x.id === sampleId) ? [sampleById(sampleId)] : [])]
            .filter((s, i, all) => all.findIndex((x) => x.id === s.id) === i)
            .map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
        </select>
        <div className="seg" role="group" aria-label="Modules loaded">
          <button type="button" aria-pressed={mode === 'standard'} onClick={() => setMode('standard')} title="Only the official Form.js modules">Standard</button>
          <button type="button" aria-pressed={mode === 'extended'} onClick={() => setMode('extended')} title="Form.js plus the Form Logics extensions">Extended</button>
        </div>
        <button type="button" className="btn" onClick={() => lab?.undo()} disabled={!lab?.canUndo()} aria-label="Undo" data-testid="undo">↶</button>
        <button type="button" className="btn" onClick={() => lab?.redo()} disabled={!lab?.canRedo()} aria-label="Redo" data-testid="redo">↷</button>
        <span className="spacer" />
        <button type="button" className="btn preview-toggle" aria-pressed={showPreview} onClick={() => setShowPreview((v) => !v)} data-testid="preview-toggle">{showPreview ? 'Back to editor' : 'Preview'}</button>
        <button type="button" className="btn" onClick={() => fileRef.current?.click()} data-testid="import">Import</button>
        <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={(e) => onImport(e.target.files?.[0])} data-testid="import-file" />
        <button type="button" className="btn" onClick={onExport} data-testid="export">Export</button>
        <button type="button" className="btn" onClick={onReset} data-testid="reset">Reset</button>
      </div>

      <div className={'studio-main fjs-container' + (showPreview ? ' show-preview' : '')}>
        <div className="editor-area">
          <div className="region palette-host" ref={paletteRef} data-region="palette" data-testid="palette" />
          <div className="region canvas-host" ref={canvasRef} data-region="canvas" data-testid="canvas" />
        </div>
        <div className="region panel-host" ref={panelRef} data-region="panel" data-testid="panel" />
        <div className="region preview-host" data-region="preview">
          <div className="preview-head"><span>Preview</span><span className="live">Live</span></div>
          {error && <div className="fg-empty" role="alert" style={{ color: 'var(--err)' }} data-testid="lab-error">{error}</div>}
          <div className="preview-body" ref={previewRef} data-testid="preview" />
          <div className="preview-actions">
            <button type="button" className="btn primary" onClick={onSubmit} data-testid="submit">Submit</button>
            <button type="button" className="btn" onClick={() => lab?.reset()} data-testid="preview-reset">Clear values</button>
          </div>
        </div>
      </div>

      <div className={'drawer' + (drawerOpen ? '' : ' collapsed')} data-region="drawer">
        <div className="tabs-row">
        <div className="tabs" role="tablist" aria-label="What connects to what">
          {tabs.map((t) => (
            <button key={t.id} type="button" role="tab" id={'tab-' + t.id} aria-selected={tab === t.id} aria-controls="drawer-panel" className="tab" data-testid={'tab-' + t.id}
              onClick={() => { setTab(t.id); setDrawerOpen(true); }}>
              {t.label}{t.id === 'diff' && changedLines > 0 ? ` (${changedLines})` : ''}
            </button>
          ))}
        </div>
        <button type="button" className="tab drawer-toggle" onClick={() => setDrawerOpen((v) => !v)} aria-expanded={drawerOpen} data-testid="drawer-toggle">{drawerOpen ? 'Hide ▾' : 'Show ▴'}</button>
        </div>
        {drawerOpen && (
          <div className="tabpanel" id="drawer-panel" role="tabpanel" tabIndex={0} aria-labelledby={'tab-' + tab} data-testid="drawer-panel">
            {tab === 'schema' && <pre className="codeview" data-testid="schema-json">{schemaText}</pre>}
            {tab === 'diff' && (
              <pre className="codeview" data-testid="diff-view">
                {changedLines === 0 ? 'No changes yet. Edit a property and the changed schema lines appear here.' :
                  diff.map((l, i) => l === null ? <div key={i} style={{ color: '#7d8a86' }}>  …</div> :
                    <div key={i} style={{ background: l.op === '+' ? 'rgba(80,160,110,.22)' : l.op === '-' ? 'rgba(200,80,70,.22)' : undefined }}>{l.op} {l.text}</div>)}
              </pre>
            )}
            {tab === 'input' && (
              <div style={{ display: 'grid', gridTemplateRows: 'auto 1fr', height: '100%' }}>
                <div className="wire" style={{ borderTop: 0 }}>
                  <span>Data passed to <code>form.importSchema(schema, data)</code></span>
                  <span className="spacer" />
                  {inputError && <span style={{ color: 'var(--err)' }} data-testid="input-error">{inputError}</span>}
                  <button type="button" className="btn" onClick={applyInput} data-testid="apply-input">Apply to preview</button>
                </div>
                <textarea aria-label="Input data JSON" className="codeview" style={{ border: 0, resize: 'none', width: '100%' }} value={inputText} onChange={(e) => setInputText(e.target.value)} spellCheck={false} data-testid="input-json" />
              </div>
            )}
            {tab === 'output' && (
              <pre className="codeview" data-testid="output-json">{
`// live values (viewer "changed" event)
${pretty(data)}
${submitted ? `
// form.submit()
${pretty(submitted)}` : `
// press Submit in the preview to see form.submit() with its errors`}`}</pre>
            )}
            {tab === 'events' && (
              <div className="events" data-testid="events">
                {events.length === 0 ? <div className="fg-empty">Events appear here as you use the editor and the preview.</div> :
                  events.map((e, i) => <div key={i}><span className="t">{new Date(e.at).toLocaleTimeString()}</span><b>{e.source}</b> · {e.name}{e.detail ? ' — ' + e.detail : ''}</div>)}
              </div>
            )}
            {tab === 'code' && <pre className="codeview" data-testid="code-view">{registrationCode(mode)}</pre>}
            {ext && <ext.Component lab={lab} schema={schema} data={data} selected={selected} />}
          </div>
        )}
      </div>

      <div className="wire" data-region="wire" data-testid="wire">
        <b>Palette</b><span className="arrow">→</span>
        <span>Canvas{selected ? <> · selected <b data-testid="wire-selected">{selected.key || selected.type}</b></> : ''}</span><span className="arrow">→</span>
        <b>Properties Panel</b><span className="arrow">→</span>
        <span>schema ({(schema.components || []).length} top-level fields)</span><span className="arrow">→</span>
        <b>Preview</b><span className="arrow">→</span>
        <span>data ({Object.keys(data).length} keys)</span>
        <span className="spacer" />
        <span>Mode: <b data-testid="wire-mode">{mode === 'extended' ? 'Extended (Form.js + Form Logics)' : 'Standard (Form.js only)'}</b></span>
      </div>

      {hint && (
        <div className="hint" role="dialog" aria-label="How the Studio works" data-testid="hint">
          <b>Three steps</b>
          <ol>
            <li>Pick a field on the canvas.</li>
            <li>Change a property in the Properties Panel.</li>
            <li>Watch the Preview and the Schema tab.</li>
          </ol>
          <button type="button" className="btn" onClick={dismissHint} data-testid="hint-dismiss">Got it</button>
        </div>
      )}
    </div>
  );
}

function registrationCode(mode: LabMode) {
  const mods = mode === 'extended';
  return `import { FormEditor } from '@bpmn-io/form-js-editor';
import { Form } from '@bpmn-io/form-js-viewer';${mods ? `
import { editorModules, viewerModules } from './formjs'; // Form Logics` : ''}

const editor = new FormEditor({
  container: document.querySelector('#canvas'),
  palette: { parent: '#palette' },
  propertiesPanel: { parent: '#panel' }${mods ? `,
  additionalModules: editorModules` : ''}
});

const form = new Form({
  container: document.querySelector('#preview')${mods ? `,
  additionalModules: viewerModules // FieldLock is always last` : ''}
});

await editor.importSchema(schema);
editor.on('changed', async () => {
  await form.importSchema(editor.saveSchema(), data);
});`;
}
