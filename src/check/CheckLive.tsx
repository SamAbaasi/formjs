/** The opened form, running, with its hidden fields in their places. A click on a field picks it; `children` opens under it. */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Form } from '@bpmn-io/form-js-viewer';
import '@bpmn-io/form-js-viewer/dist/assets/form-js.css';
import '../formjs/formLogics.css';
import { viewerModules } from '../formjs';
import { fieldAt, type OpenForm } from '../assistant/formFile';
import { idFor, previewSchema } from '../assistant/formPreview';
import { Marks, marksModule } from './marks';

export interface Spot { at: string; row: number[] }
export type Values = Record<string, unknown>;

let types: { get: (t: string) => unknown } | null = null;
/** The field types that exist with the extension. */
const knows = (t: string) => { if (!types) { const f: any = new Form({ additionalModules: viewerModules } as any); types = f.get('formFields'); f.destroy(); } return !!types!.get(t); };

export default function CheckLive({ form, ask, spot, seek, onPick, onOpened, onData, children }: {
  form: OpenForm;
  /** values to put in; a new object each time */
  ask: Values;
  spot: Spot | null;
  /** changes when the picked field should be brought into view */
  seek: number;
  onPick: (s: Spot) => void;
  /** the values the form was (re)opened with, and the values in it now */
  onOpened: (v: Values) => void;
  onData: (v: Values) => void;
  children: ReactNode;
}) {
  const host = useRef<HTMLDivElement>(null);
  const live = useRef<any>(null);
  const data = useRef<Values>({});
  const asked = useRef<Values | null>(null);
  const [slot, setSlot] = useState<Element | null>(null);
  const [error, setError] = useState('');
  const [drawn, setDrawn] = useState(0);
  /** where the clicked field was on the screen: it stays there while the reason above it closes */
  const hold = useRef<{ el: Element; top: number } | null>(null);
  const marks = useMemo(() => new Marks(), []);
  const shown = useMemo(() => previewSchema(form, null, knows), [form]);
  const places = useMemo(() => new Map(form.fields.map((f) => [idFor(f.at), f.at])), [form]);
  const names = [...new Set(shown.swapped)];
  marks.slot = setSlot;

  useEffect(() => {
    const f: any = new Form({ container: host.current!, additionalModules: [...(shown.extended ? viewerModules : []), marksModule(marks)] } as any);
    let timer = 0;
    live.current = f;
    f.on('changed', (e: any) => { data.current = { ...(e.data || {}) }; window.clearTimeout(timer); timer = window.setTimeout(() => { onData(data.current); setDrawn((n) => n + 1); }, 60); });
    return () => { window.clearTimeout(timer); live.current = null; setSlot(null); f.destroy(); if (host.current) host.current.innerHTML = ''; };
  }, [shown.extended]);
  useEffect(() => {
    // a repair keeps what is typed in; new values replace it
    const values = structuredClone(asked.current === ask ? data.current : ask);
    let on = true;
    asked.current = ask;
    marks.labels = new Map(form.fields.map((f) => [idFor(f.at), f.label]));
    setError('');
    live.current.importSchema(shown.schema, values).then(() => { if (on) setDrawn((n) => n + 1); }, (e: any) => on && setError(String(e?.message || e)));
    onOpened(values);
    return () => { on = false; };
  }, [shown, ask]);

  // the picked field, or the group around it when that is hidden or the list has no row
  useEffect(() => {
    if (!spot) { marks.pick(null); return; }
    const box = host.current!;
    const here = [spot.at, ...[...(fieldAt(form, spot.at)?.parents || [])].reverse()].map((at, i) => {
      const all = [...box.querySelectorAll<HTMLElement>(`[data-ck="${idFor(at)}"]`)];
      return (!i && all.find((x) => x.dataset.row === spot.row.join('.'))) || all[0];
    }).find(Boolean);
    marks.pick(here ? { id: here.dataset.ck!, row: here.dataset.row! } : null);
  }, [spot, drawn, form]);
  useLayoutEffect(() => {
    if (!hold.current || !slot) return;
    const { el, top } = hold.current;
    hold.current = null;
    if (el.isConnected) window.scrollBy(0, el.getBoundingClientRect().top - top);
  }, [slot]);
  const sought = useRef(0);
  useEffect(() => {
    const el = slot?.parentElement;
    if (!el || sought.current === seek) return;
    sought.current = seek;
    const r = el.getBoundingClientRect();
    if (r.top < 70 || r.bottom > window.innerHeight) window.scrollBy({ top: r.top - Math.max(90, (window.innerHeight - r.height) / 3), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }, [slot, seek]);

  const pick = (target: EventTarget | null) => {
    const el = (target as HTMLElement | null)?.closest?.<HTMLElement>('[data-ck]');
    const at = el && places.get(el.dataset.ck!);
    if (!el || !at) return;
    const row = el.dataset.row ? el.dataset.row.split('.').map(Number) : [];
    if (spot?.at === at && spot.row.join() === row.join()) return;
    hold.current = { el, top: el.getBoundingClientRect().top };
    onPick({ at, row });
  };
  return (
    <div className="ck-live" data-testid="check-live">
      {error && <p className="fr-problem error" role="alert" data-testid="check-refused">Form.js does not open this form: {error}</p>}
      {!slot && spot && <div className="ck-slot">{children}</div>}
      <div ref={host} onClick={(e) => pick(e.target)} onKeyUp={(e) => { if (e.key === 'Tab') pick(e.target); }} />
      {slot && createPortal(children, slot)}
      {names.length > 0 && <p className="small">{names.length > 3 ? `${names.length} fields are` : `${names.join(', ')} ${names.length > 1 ? 'are' : 'is'}`} shown as a text box here: the options or the component come from your own project. Type the value itself.</p>}
    </div>
  );
}
