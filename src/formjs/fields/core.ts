/**
 * What every custom field of the Field Guide shares.
 *
 * - `html`: htm bound to Preact's `h`. Form.js renders with Preact, so field renderers are
 *   Preact components; htm gives JSX-like markup without a build step (the source used the
 *   same thing through diagram-js/lib/ui).
 * - `useService`: a viewer or editor service. form-js-viewer (1.21.2 and 2.3.0) does not export its `useService`
 *   hook, so we read FormContext ourselves (as the source's useFormService did). It returns
 *   null when the service does not exist. Careful: on the editor canvas `form` is a stub,
 *   not null; use `useInViewer()` to tell the viewer from the editor.
 * - `useFormData`: the form data, re-read on every `changed` (pattern 2 of
 *   reference/components, one listener per field, removed on unmount).
 * - `useFeel`: evaluates a FEEL expression with the Form Logics context (host keys, record,
 *   now(), today()) when it is loaded, or with the plain data otherwise.
 */
import { h } from 'preact';
import htm from 'htm';
import { useCallback, useContext, useEffect, useState } from 'preact/hooks';
import { FormContext } from '@bpmn-io/form-js-viewer';
import { buildFeelContext } from '../feel/context';
import { evaluateFeel, toBoolean } from '../feel/engine';

export const html = htm.bind(h);

export function useService<T = any>(name: string): T | null {
  const ctx: any = useContext(FormContext);
  try { return (ctx?.getService?.(name, false) ?? null) as T | null; } catch { return null; }
}

/**
 * True in the viewer (the running form), false on the editor canvas. Not `!!useService('form')`:
 * the editor's canvas answers 'form' with a stub that has `_getState()` (form-js-editor
 * dist/index.es.js L2604-L2625), so that test is true in both. The editor registers
 * 'formEditor'; the viewer does not.
 */
export function useInViewer() {
  return !useService('formEditor');
}

function readData(access: any, form: any): Record<string, any> {
  return access?.getData?.() ?? form?._getState?.()?.data ?? {};
}

export function useFormData(): Record<string, any> {
  const eventBus = useService<any>('eventBus');
  const access = useService<any>('formAccess');
  const form = useService<any>('form');
  const [data, setData] = useState(() => readData(access, form));
  useEffect(() => {
    if (!eventBus?.on) return;
    const onChanged = (e: any) => setData(e?.data ?? readData(access, form));
    eventBus.on('changed', onChanged);
    return () => eventBus.off('changed', onChanged);
  }, [eventBus]);
  return data;
}

export type Feel = (expression: string | undefined, data: Record<string, any>) => { ok: boolean; value: unknown; error?: string };

export function useFeel(): Feel {
  const provider = useService<any>('feelContextProvider');
  return useCallback((expression, data) => {
    if (!expression || !String(expression).trim()) return { ok: false, value: null, error: 'empty' };
    const context = provider?.buildContext ? provider.buildContext(data) : buildFeelContext(data);
    const out = evaluateFeel(String(expression), context);
    return out.ok ? { ok: true, value: out.value } : { ok: false, value: null, error: out.error };
  }, [provider]);
}

export const feelTrue = (feel: Feel, expression: string | undefined, data: Record<string, any>) => {
  const r = feel(expression, data);
  return r.ok && toBoolean(r.value);
};

/** The classes form-js puts on a field's root (its own helper is not exported). */
export function fieldClass(type: string, p: { errors?: unknown[]; disabled?: boolean; readonly?: boolean }, extra = '') {
  return ['fjs-form-field', `fjs-form-field-${type}`, p.errors?.length ? 'fjs-has-errors' : '', p.disabled ? 'fjs-disabled' : '', p.readonly ? 'fjs-readonly' : '', extra]
    .filter(Boolean).join(' ');
}

/** A small panel icon for the Palette: a rounded square with a letter. */
export function paletteIcon(letter: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="54" height="54" viewBox="0 0 54 54"><rect x="9" y="9" width="36" height="36" rx="8" fill="none" stroke="#22242A" stroke-width="2.4"/><text x="27" y="34" font-family="Arial, sans-serif" font-size="17" font-weight="700" text-anchor="middle" fill="#22242A">${letter}</text></svg>`;
  return 'data:image/svg+xml,' + encodeURIComponent(svg);
}

export type Option = { label: string; value: any };

/** Options from anything: strings, numbers, { label, value }, { id, name }, { id, label }. */
export function toOptions(list: unknown): Option[] {
  if (!Array.isArray(list)) return [];
  return list.map((item: any) => {
    if (item && typeof item === 'object') {
      const value = item.value ?? item.id ?? item.key ?? item.label ?? item.name;
      return { value, label: String(item.label ?? item.name ?? item.title ?? value ?? '') };
    }
    return { value: item, label: String(item) };
  }).filter((o) => o.value !== undefined && o.value !== null);
}

export const sameValue = (a: unknown, b: unknown) => a === b || (a !== null && b !== null && a !== undefined && b !== undefined && String(a) === String(b));
