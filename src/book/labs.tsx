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

export type LabUpdate = (patch: Partial<CheckContext>) => void;
interface LabProps { lab: Lab; update: LabUpdate }

export function LessonLab(props: LabProps) {
  switch (props.lab.type) {
    case 'studio': return <StudioLab {...props} />;
    case 'feel': return <FeelLab {...props} />;
    case 'inspector': return <InspectorLab {...props} />;
    case 'compare': return <CompareLab {...props} />;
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
    update({ lastSubmit: { errors: r.errors || {} } });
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
  const onSubmit = useCallback((r: { errors: Record<string, unknown> }) => update({ lastSubmit: { errors: r.errors || {} } }), [update]);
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
    const mirror = (to: any, host: HTMLElement) => (e: any) => {
      if (syncing) return;
      const next = { ...(e.data || {}) };
      if (JSON.stringify(next) === JSON.stringify(data)) return;
      data = next;
      update({ data });
      window.clearTimeout(timer);
      timer = window.setTimeout(async () => {
        const active = document.activeElement as HTMLElement | null;
        if (active && host.contains(active)) active.blur();
        syncing = true;
        try { await to.importSchema(schema, data); } catch (err: any) { setError(String(err?.message || err)); } finally { syncing = false; }
        bump();
      }, 250);
    };
    std.on('changed', mirror(ext, extRef.current!));
    ext.on('changed', mirror(std, stdRef.current!));
    ext.on('formLogics.evaluated', bump);
    update({ schema, data, lastSubmit: null, state: (field, property, side) => effectiveState((n) => (side === 'standard' ? std : ext).get(n, false), field, property) });
    syncing = true;
    Promise.all([std.importSchema(schema, data), ext.importSchema(schema, data)])
      .catch((err: any) => setError(String(err?.message || err)))
      .finally(() => { syncing = false; bump(); });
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
    update({ lastSubmit: { errors: r.errors || {} } });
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
