/** A real Form.js form, running inside the Ask panel, so a rule can be tried where it is written. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Form } from '@bpmn-io/form-js-viewer';
import '@bpmn-io/form-js-viewer/dist/assets/form-js.css';
import '../formjs/formLogics.css';
import { viewerModules } from '../formjs';
import { collectLogicRows, type LogicProperty } from '../formjs/explain';
import { effectOf, fieldAt, type Effect, type OpenForm } from './formFile';
import { idFor, previewSchema } from './formPreview';

const PROPERTY: Partial<Record<Effect, LogicProperty>> = { lock: 'readonly', require: 'required', disable: 'disabled' };

export default function LiveForm({ form, only, watch, tryData, onData }: {
  form: OpenForm;
  /** the places of the fields to show; without it the whole form */
  only?: Set<string>;
  /** says in words what the rule does to this field right now */
  watch?: { at: string; effect: Effect; /** the rule alone, to tell its result from that of other rules */ body?: string; /** what else can hide it in the small form */ others?: string };
  /** values to put in; a new object each time */
  tryData?: Record<string, unknown> | null;
  /** the values in the form now, after each change */
  onData?: (data: Record<string, unknown>) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const data = useRef<Record<string, unknown>>({});
  const [now, setNow] = useState<{ text: string; by?: string; on: boolean } | null>(null);
  const [error, setError] = useState('');
  const [swapped, setSwapped] = useState<string[]>([]);
  const [off, setOff] = useState(0);
  const [cleared, setCleared] = useState<string[]>([]);
  const shown = only ? [...only].sort().join() : '';
  const target = watch && fieldAt(form, watch.at);

  useEffect(() => { if (tryData) data.current = structuredClone(tryData); }, [tryData]);
  useEffect(() => {
    let live = true;
    let timer = 0;
    // which types exist is asked from a form with the extension; the form itself runs plain when it can
    const probe: any = new Form({ additionalModules: viewerModules } as any);
    const types = probe.get('formFields');
    const p = previewSchema(form, only || null, (t) => !!types.get(t), watch?.at);
    probe.destroy();
    const f: any = new Form({ container: host.current!, additionalModules: p.extended ? viewerModules : [] } as any);
    let first = true;
    const at = (o: any, name: string) => name.split('.').reduce((x, k) => x?.[k], o);
    const look = () => {
      if (live && first && tryData) {
        // a dropdown with option rules of its own drops a value it does not offer in this situation
        const gone = form.fields.filter((x) => x.key && !x.scope.length && at(tryData, x.name) != null && [null, undefined, ''].includes(at(data.current, x.name)) && (!only || only.has(x.at)));
        setCleared(gone.map((x) => x.label));
      }
      if (live && first && !only && watch) {
        const box = host.current;
        const field = box?.querySelector(`[id*="${idFor(watch.at)}"]`)?.closest('.fjs-form-field');
        if (box && field) box.scrollTop += field.getBoundingClientRect().top - box.getBoundingClientRect().top - 60;
      }
      first = false;
      if (live) onData?.(data.current);
      if (!live || !watch || !target || target.scope.length) return;
      const e = effectOf(watch.effect);
      const id = idFor(watch.at);
      const visible = Object.values(f.get('formFieldInstanceRegistry').getAll?.() || {}).some((x: any) => x.id === id);
      const say = (on: boolean) => setNow({ text: on ? e.on : e.off, on: on !== (watch.effect === 'show') });
      const other = only ? watch.others || 'the rule that was there before' : 'another rule of the form';
      if (watch.effect === 'show' || watch.effect === 'hide') {
        if (!visible && watch.body && f.get('conditionChecker').check('=' + watch.body, data.current) !== true) return setNow({ text: 'hidden', by: other, on: true });
        return say(!visible);
      }
      if (!visible) return setNow({ text: 'hidden', by: other, on: true });
      if (watch.effect === 'offer') return setNow(null);
      const property = PROPERTY[watch.effect]!;
      const row = p.extended && collectLogicRows((n) => { try { return f.get(n, false); } catch { return null; } }, { properties: [property], all: true }).find((r) => r.id === (target.key || id));
      if (row) return say(row.effective);
      const box = host.current?.querySelector(`[id*="${id}"]`)?.closest('.fjs-form-field');
      say(!!box?.matches('.fjs-readonly, :has(.fjs-readonly, input[readonly], textarea[readonly])'));
    };
    const soon = () => { window.clearTimeout(timer); timer = window.setTimeout(look, 60); };
    f.on('changed', (e: any) => { data.current = { ...(e.data || {}) }; soon(); });
    f.on('formFieldInstance.added', soon);
    f.on('formFieldInstance.removed', soon);
    setError('');
    setCleared([]);
    setSwapped(p.swapped);
    setOff(p.off);
    f.importSchema(p.schema, structuredClone(data.current)).then(soon, (e: any) => live && setError(String(e?.message || e)));
    return () => { live = false; window.clearTimeout(timer); f.destroy(); if (host.current) host.current.innerHTML = ''; };
  }, [form, shown, watch?.at, watch?.effect, watch?.body, tryData]);

  const names = useMemo(() => [...new Set(swapped)], [swapped]);
  return (
    <div className="fr-live" data-testid="form-live">
      {now && target && <p className={`fr-now ${now.on ? 'on' : ''}`} role="status" data-testid="form-now"><b>{target.label}</b> is {now.text} now{now.by ? `, by ${now.by}` : ''}</p>}
      {cleared.length > 0 && <p className="ask-note" data-testid="form-cleared">This form does not offer that value in this situation, so it emptied {cleared.join(' and ')}.</p>}
      {error && <p className="fr-problem error" role="alert">{error}</p>}
      {watch && <style>{`.fr-host .fjs-form-field:has([id*="${idFor(watch.at)}"]):not(:has(.fjs-form-field)){background:var(--primary-soft);box-shadow:0 0 0 6px var(--primary-soft);border-radius:4px}`}</style>}
      <div className="fr-host" ref={host} />
      {off > 0 && <p className="small">The Hide rules of the other fields are off here, so you see this rule alone.</p>}
      {names.length > 0 && <p className="small">{names.length > 3 ? `${names.length} fields are` : `${names.join(', ')} ${names.length > 1 ? 'are' : 'is'}`} shown as a text box here: the options or the component come from your own project. Type the value itself.</p>}
    </div>
  );
}
