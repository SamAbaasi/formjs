/**
 * The lab beside a lesson (content/meta/lesson-format.md#labs). Each lab runs the real thing
 * and reports what the step checks read through `update`.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Form } from '@bpmn-io/form-js-viewer';
import '@bpmn-io/form-js-viewer/dist/assets/form-js.css';
import '@bpmn-io/form-js-editor/dist/assets/form-js-editor.css';
import '@bpmn-io/form-js-editor/dist/assets/properties-panel.css';
import { FormLab } from '../lab/FormLab';
import { sampleById, saveHandoff } from '../samples';
import { useRouter } from '../router';
import { viewerModules } from '../formjs';
import { LogicLabBody } from '../formjs/logicLab';
import { FeelPlayground, type PlaygroundState } from '../feel/FeelPlayground';
import { effectiveState, type CheckContext, type Lab } from './checks';
import { RATING_DEFAULTS, cleanType, ratingCode, ratingCss, ratingModules, ratingSchema, type RatingChoices } from './build/rating';
import { EVALUATOR_DATA, EVALUATOR_DEFAULTS, cleanProperty, evaluatorFiles, evaluatorModules, evaluatorSchema, type EvaluatorChoices, type EvaluatorStats } from './build/evaluator';
import { downloadZip } from './build/zip';
import { renderMarkdown, routeLinks } from '../markdown';

export type LabUpdate = (patch: Partial<CheckContext>) => void;
interface LabProps { lab: Lab; update: LabUpdate }

export function LessonLab(props: LabProps) {
  switch (props.lab.type) {
    case 'studio': return <StudioLab {...props} />;
    case 'feel': return <FeelLab {...props} />;
    case 'inspector': return <InspectorLab {...props} />;
    case 'compare': return <CompareLab {...props} />;
    case 'build': return props.lab.kit === 'evaluator' ? <EvaluatorLab {...props} /> : <BuildLab {...props} />;
    default: return <div className="fg-empty">Unknown lab.</div>;
  }
}

type Pick = { value: string; label: string };

function fieldChoices(schema: any, only?: string[]): Pick[] {
  const out: Pick[] = [];
  const walk = (list: any[] = []) => list.forEach((c) => {
    const value = c.key || c.id;
    if (value && c.type !== 'default' && (!only || only.includes(value))) out.push({ value, label: `${c.label || c.text?.slice(0, 30) || c.type} · ${value}` });
    walk(c.components);
  });
  walk(schema?.components);
  return out;
}

// ---------- studio: the real Properties Panel and preview ----------

function StudioLab({ lab, update }: LabProps) {
  const { go } = useRouter();
  const canvasRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const labRef = useRef<FormLab | null>(null);
  const [view, setView] = useState<'preview' | 'canvas'>('preview');
  const [choices, setChoices] = useState<Pick[]>([]);
  const [selected, setSelected] = useState('');
  const [errors, setErrors] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const mode = lab.mode || 'extended';
  const sample = useMemo(() => sampleById(lab.sample || 'starter-service-request'), [lab.sample]);

  useEffect(() => {
    const hosts = { canvas: canvasRef.current!, panel: panelRef.current!, preview: previewRef.current! };
    const bump = () => update({ tick: Date.now() });
    const fl = new FormLab(hosts, mode, {
      onSchema: (s) => { update({ schema: s }); setChoices(fieldChoices(s, lab.fields)); },
      onData: (d) => update({ data: d }),
      onSelection: (f) => { const k = f ? f.key || f.id : null; setSelected(k || ''); update({ selectedKey: k }); },
      onEvent: (e) => { if (e.source === 'viewer' && (e.name === 'import.done' || e.name === 'changed')) bump(); },
      onError: setError
    });
    labRef.current = fl;
    (window as any).__fgLab = fl; // read-only hook for the automated tests
    setError(null);
    setErrors(null);
    update({ state: (field, property) => effectiveState((n) => fl.getViewerService(n), field, property), lastSubmit: null, selectedKey: null });
    fl.mount(structuredClone(sample.schema), sample.data || {})
      .then(() => {
        fl.viewer?.on('formLogics.evaluated', bump);
        if (lab.select) select(lab.select);
        update({ schema: fl.getSchema(), data: fl.getData() });
      })
      .catch((err) => setError(String(err?.message || err)));
    return () => {
      fl.destroy();
      if (labRef.current === fl) labRef.current = null;
      if ((window as any).__fgLab === fl) delete (window as any).__fgLab;
      Object.values(hosts).forEach((h) => { if (h) h.innerHTML = ''; });
    };
  }, [sample, mode]);

  const select = (value: string) => {
    const fl = labRef.current;
    if (!fl?.editor) return;
    const field = fl.editor.get('formFieldRegistry').getAll().find((f: any) => f.key === value || f.id === value);
    if (field) fl.editor.get('selection').set(field);
  };

  const submit = () => {
    const fl = labRef.current;
    if (!fl) return;
    const r = fl.submit();
    setErrors(Object.keys(r.errors || {}).length);
    update({ lastSubmit: { errors: structuredClone(r.errors || {}) } });
  };

  const openInStudio = () => {
    const fl = labRef.current;
    if (!fl) return;
    saveHandoff({ title: 'From the lesson', schema: fl.getSchema(), data: fl.getData() });
    go(`/studio?sample=handoff&mode=${mode}`);
  };

  return (
    <div className="lab lab-studio" data-testid="lab-studio">
      <div className="lab-bar">
        <label className="small" htmlFor="lab-field">Field</label>
        <select id="lab-field" className="btn" value={selected} onChange={(e) => select(e.target.value)} data-testid="lab-field-picker">
          <option value="" disabled>Pick a field</option>
          {selected && !choices.some((c) => c.value === selected) && <option value={selected}>{selected}</option>}
          {choices.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
        </select>
        <span className="seg" role="group" aria-label="Right side">
          <button type="button" aria-pressed={view === 'preview'} onClick={() => setView('preview')}>Preview</button>
          <button type="button" aria-pressed={view === 'canvas'} onClick={() => setView('canvas')} data-testid="lab-show-canvas">Editor canvas</button>
        </span>
        <span className="seg" role="group" aria-label="History">
          <button type="button" onClick={() => labRef.current?.undo()} disabled={!labRef.current?.canUndo()} aria-label="Undo" title="Undo" data-testid="lab-undo">↶</button>
          <button type="button" onClick={() => labRef.current?.redo()} disabled={!labRef.current?.canRedo()} aria-label="Redo" title="Redo" data-testid="lab-redo">↷</button>
        </span>
        <span className="lab-mode" title={mode === 'extended' ? 'With the Field Guide extensions (Form Logics, fx toggles)' : 'Official Form.js modules only'}>{mode === 'extended' ? 'Extended' : 'Standard'}</span>
      </div>
      <div className="lab-grid">
        <div className="panel-host lab-panel" ref={panelRef} data-region="panel" data-testid="panel" />
        <div className="lab-right">
          <div className={'preview-host lab-preview' + (view === 'preview' ? '' : ' off')} data-region="preview">
            <div ref={previewRef} data-testid="preview" />
          </div>
          <div className={'lab-actions' + (view === 'preview' ? '' : ' off')}>
            <button type="button" className="btn primary" onClick={submit} data-testid="lab-submit">Submit</button>
            <button type="button" className="btn" onClick={() => { labRef.current?.reset(); setErrors(null); update({ lastSubmit: null }); }} data-testid="lab-reset">Reset values</button>
            {errors !== null && <span className="small" role="status" data-testid="lab-submit-result">{errors === 0 ? 'Submitted: no errors' : `Submitted: ${errors} field${errors === 1 ? '' : 's'} with errors`}</span>}
          </div>
          <div className={'canvas-host lab-canvas' + (view === 'canvas' ? '' : ' off')} ref={canvasRef} data-region="canvas" data-testid="canvas" />
        </div>
      </div>
      {error && <div className="feel-err" role="alert">{error}</div>}
      <div className="lab-foot">
        <span className="small">{sample.title}</span>
        <button type="button" className="btn" onClick={openInStudio} data-testid="lab-open-studio">Open in Studio</button>
      </div>
    </div>
  );
}

// ---------- feel: the playground ----------

function FeelLab({ lab, update }: LabProps) {
  const onState = useCallback((s: PlaygroundState) => update({ feel: { expression: s.expression, run: s.run } }), [update]);
  return (
    <div className="lab lab-feel" data-testid="lab-feel">
      <FeelPlayground compact example={lab.example} expression={lab.expression} context={lab.context} sample={lab.example ? null : lab.sample} onState={onState} />
    </div>
  );
}

// ---------- inspector: the Form Logics lab ----------

function InspectorLab({ lab, update }: LabProps) {
  const sample = useMemo(() => sampleById(lab.sample || 'starter-service-request'), [lab.sample]);
  const onForm = useCallback((f: any | null) => {
    if (!f) return;
    update({ schema: sample.schema, state: (field, property) => effectiveState((n) => f.get(n, false), field, property), lastSubmit: null });
    f.on('changed', (e: any) => update({ data: { ...(e.data || {}) } }));
  }, [update, sample]);
  const onEvaluated = useCallback(() => update({ tick: Date.now() }), [update]);
  const onSubmit = useCallback((r: { errors: Record<string, unknown> }) => update({ lastSubmit: { errors: structuredClone(r.errors || {}) } }), [update]);
  return (
    <div className="lab lab-inspector" data-testid="lab-inspector">
      <LogicLabBody sample={sample} onForm={onForm} onEvaluated={onEvaluated} onSubmit={onSubmit} />
    </div>
  );
}

// ---------- compare: Standard and Extended, same schema, same data ----------

function CompareLab({ lab, update }: LabProps) {
  const stdRef = useRef<HTMLDivElement>(null);
  const extRef = useRef<HTMLDivElement>(null);
  const forms = useRef<{ standard?: any; extended?: any }>({});
  const [sent, setSent] = useState<{ standard?: string; extended?: string }>({});
  const [error, setError] = useState<string | null>(null);
  const sample = useMemo(() => sampleById(lab.sample || 'starter-service-request'), [lab.sample]);

  useEffect(() => {
    const schema = structuredClone(sample.schema);
    let data: Record<string, unknown> = { ...(sample.data || {}) };
    const std = new Form({ container: stdRef.current! });
    const ext = new Form({ container: extRef.current!, additionalModules: viewerModules });
    forms.current = { standard: std, extended: ext };
    setSent({});
    const bump = () => update({ tick: Date.now() });
    let syncing = false;
    let timer: number | undefined;
    // Mirror the values into the other form, so both run on the same data. Only real changes
    // are mirrored (no ping-pong), and focus leaves the form first: a form-js radio's blur
    // handler throws if its form re-renders under it.
    // A form may clean the values it imports (sanitizeValue) and then emit `changed` again
    // without a value change (e.g. its first validation). Each form's own last data is kept,
    // so such an event is not sent back as if the user had changed the values.
    const own = new Map<any, string>();
    const snapshot = (f: any) => JSON.stringify(f._getState?.().data ?? {});
    const mirror = (from: any, to: any, host: HTMLElement) => (e: any) => {
      if (syncing) return;
      const next = { ...(e.data || {}) };
      const json = JSON.stringify(next);
      if (json === own.get(from)) return;
      own.set(from, json);
      if (json === JSON.stringify(data)) return;
      data = next;
      update({ data });
      window.clearTimeout(timer);
      timer = window.setTimeout(async () => {
        const active = document.activeElement as HTMLElement | null;
        if (active && host.contains(active)) active.blur();
        syncing = true;
        try { await to.importSchema(schema, data); own.set(to, snapshot(to)); } catch (err: any) { setError(String(err?.message || err)); } finally { syncing = false; }
        bump();
      }, 250);
    };
    std.on('changed', mirror(std, ext, extRef.current!));
    ext.on('changed', mirror(ext, std, stdRef.current!));
    ext.on('formLogics.evaluated', bump);
    update({ schema, data, lastSubmit: null, state: (field, property, side) => effectiveState((n) => (side === 'standard' ? std : ext).get(n, false), field, property) });
    syncing = true;
    Promise.all([std.importSchema(schema, data), ext.importSchema(schema, data)])
      .catch((err: any) => setError(String(err?.message || err)))
      .finally(() => { own.set(std, snapshot(std)); own.set(ext, snapshot(ext)); syncing = false; bump(); });
    return () => {
      window.clearTimeout(timer);
      for (const f of [std, ext]) try { f.destroy(); } catch { /* gone */ }
      for (const h of [stdRef.current, extRef.current]) if (h) h.innerHTML = '';
    };
  }, [sample]);

  const submit = (side: 'standard' | 'extended') => {
    const f = forms.current[side];
    if (!f) return;
    const r = f.submit();
    const errors = Object.keys(r.errors || {}).length;
    setSent((s) => ({ ...s, [side]: JSON.stringify(r.data, null, 1) + (errors ? `\n${errors} field${errors === 1 ? '' : 's'} with errors` : '') }));
    update({ lastSubmit: { errors: structuredClone(r.errors || {}) } });
  };
  const side = (id: 'standard' | 'extended', title: string, note: string, ref: React.RefObject<HTMLDivElement | null>) => (
    <section aria-label={`${title} form-js`}>
      <h3>{title} <span className="small">{note}</span></h3>
      <div ref={ref} data-testid={`compare-${id}`} />
      <div className="lab-compare-submit">
        <button type="button" className="btn" onClick={() => submit(id)} data-testid={`compare-${id}-submit`}>Submit {title}</button>
        {sent[id] && <pre data-testid={`compare-${id}-sent`} aria-label={`Data the ${title} form sends`}>{sent[id]}</pre>}
      </div>
    </section>
  );

  return (
    <div className="lab lab-compare" data-testid="lab-compare">
      {lab.select && <p className="small lab-watch">Watch <code>{lab.select}</code> on both sides.</p>}
      <div className="lab-compare-grid">
        {side('standard', 'Standard', 'official modules only', stdRef)}
        {side('extended', 'Extended', 'with Form Logics', extRef)}
      </div>
      {error && <div className="feel-err" role="alert">{error}</div>}
    </div>
  );
}

// ---------- build: a component from choices, registered in the real editor and viewer ----------

type BuildView = 'preview' | 'canvas' | 'palette' | 'code';

function BuildLab({ lab, update }: LabProps) {
  const { go } = useRouter();
  const canvasRef = useRef<HTMLDivElement>(null);
  const paletteRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const labRef = useRef<FormLab | null>(null);
  const [choices, setChoices] = useState<RatingChoices>(() => ({ ...RATING_DEFAULTS, ...(lab.start as Partial<RatingChoices> || {}) }));
  const [applied, setApplied] = useState(choices); // text inputs apply after a pause
  const [view, setView] = useState<BuildView>('preview');
  const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof RatingChoices>(k: K, v: RatingChoices[K]) => setChoices((c) => ({ ...c, [k]: v }));

  useEffect(() => {
    const t = setTimeout(() => setApplied(choices), choices.type !== applied.type || choices.label !== applied.label ? 400 : 0);
    return () => clearTimeout(t);
  }, [choices]);

  useEffect(() => {
    const hosts = { canvas: canvasRef.current!, palette: paletteRef.current!, panel: panelRef.current!, preview: previewRef.current! };
    let fl: FormLab | null = null;
    const current = (): boolean => labRef.current === fl;
    const fail = (m: string) => { if (!current()) return; setError(m); update({ labError: m }); };
    fl = new FormLab(hosts, 'standard', {
      onSchema: (s) => current() && update({ schema: s }),
      onData: (d) => current() && update({ data: d }),
      onSelection: (f) => current() && update({ selectedKey: f ? f.key || f.id : null }),
      onError: fail
    }, ratingModules(applied));
    labRef.current = fl;
    (window as any).__fgLab = fl; // read-only hook for the automated tests
    setError(null);
    update({ build: { ...applied, type: cleanType(applied.type) }, labError: null, data: {}, palette: [] });
    fl.mount(ratingSchema(applied), {})
      .then(() => {
        if (!current()) return;
        const palette = [...hosts.palette.querySelectorAll('.fjs-palette-field-text')].map((e) => e.textContent || '');
        update({ schema: fl!.getSchema(), data: fl!.getData(), palette });
      })
      .catch((e: any) => fail(String(e?.message || e)));
    return () => {
      fl!.destroy();
      if (labRef.current === fl) labRef.current = null;
      if ((window as any).__fgLab === fl) delete (window as any).__fgLab;
      Object.values(hosts).forEach((h) => { if (h) h.innerHTML = ''; });
    };
  }, [applied]);

  const code = useMemo(() => renderMarkdown('```js\n' + ratingCode(applied) + '\n```'), [applied]);
  const openInStudio = () => {
    const fl = labRef.current;
    if (!fl || error) return;
    saveHandoff({ title: 'From the lesson', schema: fl.getSchema(), data: fl.getData(), built: applied });
    go('/studio?sample=handoff&mode=extended');
  };

  return (
    <div className="lab lab-build" data-testid="lab-build">
      <fieldset className="build-choices" data-testid="build-choices">
        <legend>Your component</legend>
        <label>Type name<input className="btn" value={choices.type} onChange={(e) => set('type', e.target.value)} data-testid="build-type" spellCheck={false} /></label>
        <label>Palette label<input className="btn" value={choices.label} onChange={(e) => set('label', e.target.value)} data-testid="build-label" /></label>
        <label>Palette group
          <select className="btn" value={choices.group} onChange={(e) => set('group', e.target.value as RatingChoices['group'])} data-testid="build-group">
            <option value="basic-input">Input</option><option value="selection">Selection</option><option value="presentation">Presentation</option>
          </select>
        </label>
        <label>Empty value
          <select className="btn" value={choices.emptyValue} onChange={(e) => set('emptyValue', e.target.value as RatingChoices['emptyValue'])} data-testid="build-empty">
            <option value="null">null</option><option value="0">0</option>
          </select>
        </label>
        <label>Look
          <select className="btn" value={choices.style} onChange={(e) => set('style', e.target.value as RatingChoices['style'])} data-testid="build-style">
            <option value="stars">Stars</option><option value="buttons">Numbered buttons</option>
          </select>
        </label>
        <label>Registered in
          <select className="btn" value={choices.registerIn} onChange={(e) => set('registerIn', e.target.value as RatingChoices['registerIn'])} data-testid="build-register">
            <option value="both">Editor and viewer</option><option value="viewer">Viewer only</option><option value="editor">Editor only</option>
          </select>
        </label>
        <label className="check"><input type="checkbox" checked={choices.keyed} onChange={(e) => set('keyed', e.target.checked)} data-testid="build-keyed" /> keyed (has a value)</label>
        <label className="check"><input type="checkbox" checked={choices.panelGroup} onChange={(e) => set('panelGroup', e.target.checked)} data-testid="build-panel" /> Properties group</label>
      </fieldset>
      <div className="lab-bar">
        <span className="seg" role="group" aria-label="Right side">
          {(['preview', 'canvas', 'palette', 'code'] as BuildView[]).map((v) => (
            <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} data-testid={`build-view-${v}`}>{v === 'code' ? 'Code' : v[0].toUpperCase() + v.slice(1)}</button>
          ))}
        </span>
      </div>
      <div className="lab-grid">
        <div className="panel-host lab-panel" ref={panelRef} data-region="panel" data-testid="panel" />
        <div className="lab-right">
          <div className={'preview-host lab-preview' + (view === 'preview' ? '' : ' off')} data-region="preview"><div ref={previewRef} data-testid="preview" /></div>
          <div className={'canvas-host lab-canvas' + (view === 'canvas' ? '' : ' off')} ref={canvasRef} data-region="canvas" data-testid="canvas" />
          <div className={'build-palette' + (view === 'palette' ? '' : ' off')} ref={paletteRef} data-testid="palette" />
          <div className={'build-code' + (view === 'code' ? '' : ' off')} onClick={routeLinks(go)} data-testid="build-code" dangerouslySetInnerHTML={{ __html: code }} />
        </div>
      </div>
      {error && <div className="feel-err" role="alert" data-testid="build-error">{error}</div>}
      <div className="lab-foot">
        <span className="small">Code is generated from the choices. It is read-only in this version.</span>
        <button type="button" className="btn" onClick={() => downloadZip(`${cleanType(applied.type)}-field.zip`, [
          { name: `${cleanType(applied.type)}-field.js`, text: ratingCode(applied) },
          { name: `${cleanType(applied.type)}-field.css`, text: ratingCss(applied) },
          { name: 'example.form.json', text: JSON.stringify(ratingSchema(applied), null, 2) + '\n' }
        ])} data-testid="build-download">Download files</button>
        <button type="button" className="btn" onClick={openInStudio} disabled={!!error} data-testid="lab-open-studio">Open in Studio</button>
      </div>
    </div>
  );
}

type EvaluatorView = 'preview' | 'canvas' | 'files';

/** The evaluator kit: choices -> a live Compute evaluator, its stats, and its files. */
function EvaluatorLab({ lab, update }: LabProps) {
  const canvasRef = useRef<HTMLDivElement>(null);
  const paletteRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const labRef = useRef<FormLab | null>(null);
  const [choices, setChoices] = useState<EvaluatorChoices>(() => ({ ...EVALUATOR_DEFAULTS, ...(lab.start as Partial<EvaluatorChoices> || {}) }));
  const [applied, setApplied] = useState(choices);
  const [view, setView] = useState<EvaluatorView>('preview');
  const [file, setFile] = useState(0);
  const [stats, setStats] = useState<EvaluatorStats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof EvaluatorChoices>(k: K, v: EvaluatorChoices[K]) => setChoices((c) => ({ ...c, [k]: v }));

  useEffect(() => {
    const typing = choices.property !== applied.property || choices.expression !== applied.expression;
    const t = setTimeout(() => setApplied(choices), typing ? 450 : 0);
    return () => clearTimeout(t);
  }, [choices]);

  useEffect(() => {
    const hosts = { canvas: canvasRef.current!, palette: paletteRef.current!, panel: panelRef.current!, preview: previewRef.current! };
    let fl: FormLab | null = null;
    const current = (): boolean => labRef.current === fl;
    const fail = (m: string) => { if (!current()) return; setError(m); update({ labError: m }); };
    const report = (s: EvaluatorStats) => {
      if (!current()) return;
      setStats(s);
      update({ build: { ...applied, property: cleanProperty(applied.property), ...s } });
    };
    const modules = evaluatorModules(applied, (s) => queueMicrotask(() => report(s)));
    fl = new FormLab(hosts, 'standard', {
      onSchema: (s) => current() && update({ schema: s }),
      onData: (d) => current() && update({ data: d }),
      onSelection: (f) => current() && update({ selectedKey: f ? f.key || f.id : null }),
      onError: fail
    }, modules);
    labRef.current = fl;
    (window as any).__fgLab = fl;
    setError(null);
    setStats(null);
    update({ build: { ...applied, property: cleanProperty(applied.property) }, labError: null, data: { ...EVALUATOR_DATA } });
    fl.mount(evaluatorSchema(applied), { ...EVALUATOR_DATA })
      .then(() => { if (current()) update({ schema: fl!.getSchema(), data: fl!.getData() }); })
      .catch((e: any) => fail(String(e?.message || e)));
    return () => {
      fl!.destroy();
      if (labRef.current === fl) labRef.current = null;
      if ((window as any).__fgLab === fl) delete (window as any).__fgLab;
      Object.values(hosts).forEach((h) => { if (h) h.innerHTML = ''; });
    };
  }, [applied]);

  const files = useMemo(() => evaluatorFiles(applied), [applied]);
  const shown = files[Math.min(file, files.length - 1)];
  const code = useMemo(() => renderMarkdown('```' + (shown.name.endsWith('.json') ? 'json' : shown.name.endsWith('.md') ? 'md' : 'js') + '\n' + shown.text.replace(/\s+$/, '') + '\n```'), [shown]);
  const select = (label: string, k: keyof EvaluatorChoices, options: [string, string][], testid: string) => (
    <label>{label}
      <select className="btn" value={choices[k]} onChange={(e) => set(k, e.target.value as any)} data-testid={testid}>
        {options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </select>
    </label>
  );

  return (
    <div className="lab lab-build lab-evaluator" data-testid="lab-build">
      <fieldset className="build-choices" data-testid="build-choices">
        <legend>Your evaluator</legend>
        <label>Schema key<span className="build-key"><input className="btn" value={choices.property} onChange={(e) => set('property', e.target.value)} data-testid="ev-property" spellCheck={false} /><code>_expression</code></span></label>
        <label>Total =<input className="btn mono" value={choices.expression} onChange={(e) => set('expression', e.target.value)} data-testid="ev-expression" spellCheck={false} /></label>
        {select('Runs on', 'trigger', [['changed', 'import and every change'], ['import', 'import only']], 'ev-trigger')}
        {select('Guard', 'guard', [['equal', 'write only when a value changed'], ['none', 'none (always write)']], 'ev-guard')}
        {select('Passes', 'passes', [['stable', 'until nothing changes'], ['one', 'one, in schema order']], 'ev-passes')}
        {select('On a broken rule', 'onError', [['keep', 'keep the last value'], ['clear', 'clear the value']], 'ev-onerror')}
      </fieldset>
      <div className="lab-bar">
        <span className="seg" role="group" aria-label="Right side">
          {(['preview', 'canvas', 'files'] as EvaluatorView[]).map((v) => (
            <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} data-testid={`build-view-${v}`}>{v[0].toUpperCase() + v.slice(1)}</button>
          ))}
        </span>
        <span className="ev-stats" role="status" data-testid="ev-stats">
          {stats ? <>Last edit: <b>{stats.runs}</b> run{stats.runs === 1 ? '' : 's'} · <b>{stats.writes}</b> write{stats.writes === 1 ? '' : 's'} · <b>{stats.passesRun}</b> pass{stats.passesRun === 1 ? '' : 'es'}</> : 'Edit Quantity or Unit price'}
        </span>
      </div>
      {stats?.loopStopped && <div className="feel-err" role="alert" data-testid="ev-loop">Loop: "changed" ran the evaluator {stats.runs - 1} times for one edit. The lab stopped it; in an app the page would freeze. Turn the guard on.</div>}
      {stats?.ruleError && <div className="ev-rule-err" data-testid="ev-rule-error">Broken rule: {stats.ruleError}. The value was {applied.onError === 'keep' ? 'kept' : 'cleared'}.</div>}
      <div className="lab-grid">
        <div className="panel-host lab-panel" ref={panelRef} data-region="panel" data-testid="panel" />
        <div className="lab-right">
          <div className={'preview-host lab-preview' + (view === 'preview' ? '' : ' off')} data-region="preview"><div ref={previewRef} data-testid="preview" /></div>
          <div className={'canvas-host lab-canvas' + (view === 'canvas' ? '' : ' off')} ref={canvasRef} data-region="canvas" data-testid="canvas" />
          <div className="build-palette off" ref={paletteRef} />
          <div className={'build-files' + (view === 'files' ? '' : ' off')} data-testid="build-files">
            <div className="seg" role="group" aria-label="Files">
              {files.map((f, i) => <button key={f.name} type="button" aria-pressed={shown === f} onClick={() => setFile(i)} data-testid={`build-file-${i}`}>{f.name}</button>)}
            </div>
            <div className="build-code" data-testid="build-code" dangerouslySetInnerHTML={{ __html: code }} />
          </div>
        </div>
      </div>
      {error && <div className="feel-err" role="alert" data-testid="build-error">{error}</div>}
      <div className="lab-foot">
        <span className="small">The files are generated from the choices; the live form runs the same logic.</span>
        <button type="button" className="btn primary" onClick={() => downloadZip(`${cleanProperty(applied.property)}-evaluator.zip`, files)} data-testid="build-download">Download files</button>
      </div>
    </div>
  );
}
