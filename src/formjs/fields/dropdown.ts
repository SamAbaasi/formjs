/**
 * Dropdown+ (`dropdown`, a new type). One accessible combobox for every option source:
 *
 *   data_source  "manual"         static_values [{ label, value }], filtered by conditional_rules
 *                "binding_value"  a FEEL expression that returns a list (binding_expression)
 *                "api"            the mock API (api_endpoint), searched and paged on the server,
 *                                 filtered by parent fields (filter_options: [{ fieldKey, filterKey }])
 *   is_multi, is_searchable, is_mega_dropdown (a large-list picker in a dialog), placeholder
 *
 * Source: fieldTypes/dropdown/render/DropdownFieldRenderer.js (config, selectComponentAndProps,
 * value parsing) and components/Form*Dropdown/* (the React controls).
 *
 * Changed on purpose (blueprint §9): one Preact control instead of five React islands; every
 * API variant goes to the mock API with the same request/response contract; the value of an
 * API option is its id, not its label; search and placeholder work in every variant; a
 * read-only field still loads the labels of its value; an answer that arrives after a newer
 * request is dropped (and marked "stale" in the mock API log).
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { Description, Errors, Label } from '@bpmn-io/form-js-viewer';
import { fieldClass, html, paletteIcon, sameValue, toOptions, useFeel, feelTrue, useFormData, type Option, useInViewer } from './core';
import { applyOptionRules } from './optionRules';
import { mockApi } from './mockApi';

export const DROPDOWN_DEFAULTS = {
  data_source: 'manual',
  is_multi: false,
  is_searchable: true,
  is_mega_dropdown: false,
  placeholder: '',
  static_values: [] as Option[],
  conditional_rules: [] as { condition: string; visible_options: unknown[] }[],
  priority_mode: true,
  binding_expression: '',
  api_endpoint: '/teams',
  filter_options: [] as { fieldKey: string; filterKey: string }[]
};
export type DropdownConfig = typeof DROPDOWN_DEFAULTS;
export const dropdownConfig = (field: any): DropdownConfig => ({ ...DROPDOWN_DEFAULTS, ...(field?.dropdown_config || {}) });

/** Multi values may arrive as a list, a JSON string or a comma list (source: parseMultiValue). */
export function parseMulti(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  if (value === null || value === undefined || value === '') return [];
  if (typeof value === 'string') {
    const s = value.trim();
    if (s.startsWith('[')) { try { const v = JSON.parse(s); if (Array.isArray(v)) return v; } catch { /* not JSON */ } }
    return s.split(',').map((x) => x.trim()).filter(Boolean);
  }
  return [value];
}

const PAGE_SIZE = 25;
const labels = new Map<string, string>(); // `${endpoint}|${id}` -> label, filled by every answer
const remember = (endpoint: string, items: Option[]) => items.forEach((o) => labels.set(`${endpoint}|${o.value}`, o.label));
const isEmpty = (v: unknown) => v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length);

type ApiState = { items: Option[]; total: number; page: number; loading: boolean; error: string | null };
const NO_API: ApiState = { items: [], total: 0, page: 0, loading: false, error: null };

/** Options for the current source. API answers come back here; older answers are dropped. */
function useOptions(cfg: DropdownConfig, data: Record<string, any>, live: boolean, wanted: boolean, search: string) {
  const feel = useFeel();
  const [api, setApi] = useState<ApiState>(NO_API);
  const latest = useRef(0);
  const filters: Record<string, unknown> = Object.fromEntries((cfg.filter_options || []).filter((f) => f?.fieldKey && f?.filterKey).map((f) => [f.filterKey, data[f.fieldKey]]));
  const missingParent = (cfg.filter_options || []).find((f) => f?.fieldKey && isEmpty(data[f.fieldKey]));

  const load = (page: number) => {
    const req = mockApi.query(cfg.api_endpoint, { search, page, size: PAGE_SIZE, filters });
    const prev = latest.current;
    latest.current = req.id;
    if (prev && page === 0) mockApi.markStale(prev);
    setApi((s) => ({ ...s, loading: true, error: null, ...(page === 0 ? { items: [], page: 0 } : {}) }));
    req.done.then((res) => {
      if (latest.current !== req.id) { mockApi.markStale(req.id); return; }
      const items = toOptions(res.items);
      remember(cfg.api_endpoint, items);
      setApi((s) => ({ items: page === 0 ? items : [...s.items, ...items], total: res.total, page, loading: false, error: null }));
    }, (e) => {
      if (latest.current !== req.id) return;
      setApi((s) => ({ ...s, loading: false, error: String(e?.message || e) }));
    });
  };

  const apiKey = `${cfg.api_endpoint}|${JSON.stringify(filters)}|${search}`;
  useEffect(() => {
    if (cfg.data_source !== 'api' || !live || !wanted || missingParent) return;
    const t = setTimeout(() => load(0), search ? 220 : 0);
    return () => clearTimeout(t);
  }, [apiKey, wanted, live, cfg.data_source, !!missingParent]);

  let options: Option[] = [];
  let note = '';
  let noMatch = false;
  if (cfg.data_source === 'manual') {
    const out = applyOptionRules(toOptions(cfg.static_values), cfg.conditional_rules, (c) => feelTrue(feel, c, data), cfg.priority_mode !== false);
    options = out.options;
    noMatch = out.noMatch;
    if (noMatch) note = 'No options for the current answers.';
  } else if (cfg.data_source === 'binding_value') {
    const r = feel(cfg.binding_expression, data);
    options = r.ok ? toOptions(r.value) : [];
    if (!cfg.binding_expression) note = 'Set the FEEL expression in the Properties Panel.';
    else if (!r.ok) note = 'The expression could not be evaluated.';
    else if (!Array.isArray(r.value)) note = 'The expression must give a list.';
  } else {
    options = api.items;
    if (missingParent) note = `Choose ${missingParent.fieldKey.replace(/_/g, ' ')} first.`;
  }
  const needle = search.trim().toLowerCase();
  if (cfg.data_source !== 'api' && needle) options = options.filter((o) => o.label.toLowerCase().includes(needle));
  return { options, note, noMatch, api, missingParent, more: () => !api.loading && api.items.length < api.total && load(api.page + 1), retry: () => load(0), filtersKey: JSON.stringify(filters) };
}

/** Labels of the selected API values; unknown ids are looked up once (read-only fields too). */
function useSelectedLabels(cfg: DropdownConfig, values: unknown[], live: boolean) {
  const [, redraw] = useState(0);
  const missing = cfg.data_source === 'api' ? values.filter((v) => !labels.has(`${cfg.api_endpoint}|${v}`)) : [];
  useEffect(() => {
    if (!live || !missing.length) return;
    let on = true;
    mockApi.query(cfg.api_endpoint, { ids: missing, size: 100 }).done.then((res) => {
      remember(cfg.api_endpoint, toOptions(res.items));
      missing.forEach((v) => { if (!labels.has(`${cfg.api_endpoint}|${v}`)) labels.set(`${cfg.api_endpoint}|${v}`, String(v)); });
      if (on) redraw((n) => n + 1);
    }, () => {});
    return () => { on = false; };
  }, [missing.join('|'), live]);
  return (v: unknown, options: Option[]) => options.find((o) => sameValue(o.value, v))?.label ?? labels.get(`${cfg.api_endpoint}|${v}`) ?? (cfg.data_source === 'api' ? '…' : String(v));
}

export function DropdownField(props: any) {
  const { field, value, disabled, readonly, errors = [], domId, onBlur, onFocus } = props;
  const cfg = dropdownConfig(field);
  const inViewer = useInViewer();
  const data = useFormData();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const locked = !!(disabled || readonly);
  const multi = !!cfg.is_multi;
  const values = multi ? parseMulti(value) : isEmpty(value) ? [] : [value];
  const wanted = open || cfg.data_source !== 'api';
  const { options, note, api, missingParent, more, retry, filtersKey } = useOptions(cfg, data, inViewer, wanted, open ? search : '');
  const labelOf = useSelectedLabels(cfg, values, inViewer);
  const listId = `${domId}-listbox`;
  const errorId = `${domId}-error-message`;
  const descriptionId = `${domId}-description`;
  const required = !!field.validate?.required;

  const change = (next: unknown) => props.onChange({ value: next });
  const pick = (o: Option) => {
    if (multi) {
      const has = values.some((v) => sameValue(v, o.value));
      change(has ? values.filter((v) => !sameValue(v, o.value)) : [...values, o.value]);
      setSearch('');
      input.current?.focus();
    } else {
      change(o.value);
      setOpen(false);
      setSearch('');
    }
  };

  // A static option that a rule hides is cleared (as form-js clears unknown select values).
  useEffect(() => {
    if (!inViewer || locked || cfg.data_source === 'api' || !values.length) return;
    const kept = values.filter((v) => options.some((o) => sameValue(o.value, v)));
    if (kept.length !== values.length && !search) change(multi ? kept : null);
  }, [options.map((o) => String(o.value)).join('|')]);

  // Cascading: when a parent field changes, a chosen child value no longer applies.
  const firstFilters = useRef(filtersKey);
  useEffect(() => {
    if (firstFilters.current === filtersKey) return;
    firstFilters.current = filtersKey;
    if (inViewer && !locked && values.length) change(multi ? [] : null);
  }, [filtersKey]);

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) { setOpen(false); setSearch(''); } };
    document.addEventListener('mousedown', away);
    return () => document.removeEventListener('mousedown', away);
  }, [open]);
  useEffect(() => { setActive(0); }, [search, open]);

  const openList = () => { if (!locked && inViewer) setOpen(true); };
  const onKey = (e: KeyboardEvent) => {
    if (locked) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); if (!open) openList(); else setActive((a) => Math.min(options.length - 1, a + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
    else if (e.key === 'Enter') { if (open && options[active]) { e.preventDefault(); pick(options[active]); } else if (!open) { e.preventDefault(); openList(); } }
    else if (e.key === 'Escape') { if (open) { e.preventDefault(); setOpen(false); setSearch(''); } }
    else if (e.key === 'Backspace' && multi && !search && values.length) change(values.slice(0, -1));
  };
  const onScroll = (e: Event) => {
    const el = e.currentTarget as HTMLElement;
    if (el.scrollTop + el.clientHeight > el.scrollHeight - 40) more();
  };

  const single = !multi && values.length ? labelOf(values[0], options) : '';
  const placeholder = cfg.placeholder || (cfg.is_mega_dropdown ? 'Open the list…' : cfg.is_searchable ? 'Search…' : 'Select');
  const status = api.loading ? 'Loading…' : api.error ? null : note;

  const list = (cls: string) => html`
    <ul class=${cls} role="listbox" id=${listId} aria-multiselectable=${multi ? 'true' : undefined} onScroll=${onScroll} data-testid="dd-list">
      ${options.map((o, i) => {
        const selected = values.some((v) => sameValue(v, o.value));
        return html`<li key=${String(o.value)} id=${`${listId}-${i}`} role="option" aria-selected=${selected ? 'true' : 'false'}
          class=${'fg-dd-option' + (i === active ? ' active' : '') + (selected ? ' selected' : '')}
          onMouseDown=${(e: Event) => e.preventDefault()} onClick=${() => pick(o)} onMouseEnter=${() => setActive(i)}>
          ${multi ? html`<span class="fg-dd-check" aria-hidden="true">${selected ? '✓' : ''}</span>` : null}<span>${o.label}</span></li>`;
      })}
      ${api.error ? html`<li class="fg-dd-state error" role="presentation">${api.error} <button type="button" class="fg-dd-retry" onMouseDown=${(e: Event) => e.preventDefault()} onClick=${retry}>Retry</button></li>` : null}
      ${status ? html`<li class="fg-dd-state" role="presentation">${status}</li>` : null}
      ${!options.length && !status && !api.error ? html`<li class="fg-dd-state" role="presentation">${search ? 'No match.' : 'No options.'}</li>` : null}
      ${cfg.data_source === 'api' && !api.loading && api.items.length < api.total ? html`<li class="fg-dd-state" role="presentation">${api.items.length} of ${api.total}: scroll for more</li>` : null}
    </ul>`;

  const chips = multi && values.length ? html`<span class="fg-dd-chips">${values.map((v) => html`<span class="fg-dd-chip" key=${String(v)}>${labelOf(v, options)}${locked ? null : html`<button type="button" aria-label=${`Remove ${labelOf(v, options)}`} onMouseDown=${(e: Event) => e.preventDefault()} onClick=${(e: Event) => { e.stopPropagation(); change(values.filter((x) => !sameValue(x, v))); }}>×</button>`}</span>`)}</span>` : null;

  return html`
    <div class=${fieldClass('dropdown', { errors, disabled, readonly })} data-source=${cfg.data_source}>
      <${Label} htmlFor=${domId} label=${field.label} required=${required} />
      <div class=${'fg-dd' + (open ? ' open' : '') + (locked ? ' locked' : '')} ref=${root}>
        <div class="fg-dd-control fjs-input-group" onClick=${() => (cfg.is_mega_dropdown ? openList() : (openList(), input.current?.focus()))}>
          ${chips}
          <input ref=${input} id=${domId} class="fjs-input fg-dd-input" type="text" autocomplete="off"
            role="combobox" aria-expanded=${open && !cfg.is_mega_dropdown ? 'true' : 'false'} aria-controls=${listId} aria-autocomplete="list"
            aria-activedescendant=${open && options[active] ? `${listId}-${active}` : undefined}
            aria-describedby=${[descriptionId, errorId].join(' ')} aria-invalid=${errors.length > 0 ? 'true' : undefined}
            disabled=${disabled} readOnly=${readonly || !cfg.is_searchable || cfg.is_mega_dropdown}
            placeholder=${values.length && multi ? '' : placeholder}
            value=${open && !cfg.is_mega_dropdown ? search : single}
            onInput=${(e: any) => { setSearch(e.target.value); setOpen(true); }}
            onKeyDown=${onKey} onFocus=${() => onFocus?.()} onBlur=${() => onBlur?.()} />
          ${!locked && !multi && values.length ? html`<button type="button" class="fg-dd-clear" aria-label="Clear" onMouseDown=${(e: Event) => e.preventDefault()} onClick=${(e: Event) => { e.stopPropagation(); change(null); }}>×</button>` : null}
          <span class="fg-dd-caret" aria-hidden="true">${cfg.is_mega_dropdown ? '⤢' : '▾'}</span>
        </div>
        ${open && !cfg.is_mega_dropdown ? list('fg-dd-list') : null}
        ${open && cfg.is_mega_dropdown ? html`
          <div class="fg-dd-backdrop" onMouseDown=${(e: Event) => { if (e.target === e.currentTarget) { setOpen(false); setSearch(''); } }}>
            <div class="fg-dd-dialog" role="dialog" aria-modal="true" aria-label=${`Choose ${field.label || 'a value'}`} data-testid="dd-dialog">
              <div class="fg-dd-dialog-head"><b>${field.label || 'Choose'}</b><span class="fg-dd-count">${multi ? `${values.length} chosen` : ''}</span></div>
              <input class="fjs-input" type="search" placeholder="Search the list" value=${search} autofocus
                onInput=${(e: any) => setSearch(e.target.value)} onKeyDown=${onKey} aria-controls=${listId} data-testid="dd-dialog-search" />
              ${list('fg-dd-list in-dialog')}
              <div class="fg-dd-dialog-foot"><button type="button" class="fg-dd-done" onClick=${() => { setOpen(false); setSearch(''); }}>Done</button></div>
            </div>
          </div>` : null}
      </div>
      ${!open && missingParent && cfg.data_source === 'api' && !locked ? html`<div class="fg-dd-hint">${note}</div>` : null}
      <${Description} id=${descriptionId} description=${field.description} />
      <${Errors} id=${errorId} errors=${errors} />
    </div>`;
}

DropdownField.config = {
  type: 'dropdown',
  keyed: true,
  label: 'Dropdown+',
  group: 'selection',
  emptyValue: null,
  sanitizeValue: ({ value, formField }: any) => (formField?.dropdown_config?.is_multi ? parseMulti(value) : Array.isArray(value) ? value[0] ?? null : value),
  iconUrl: paletteIcon('D+'),
  propertiesPanelEntries: ['key', 'label', 'description', 'disabled', 'readonly'],
  create: (options: any = {}) => ({
    dropdown_config: { ...DROPDOWN_DEFAULTS, static_values: [{ label: 'Option A', value: 'a' }, { label: 'Option B', value: 'b' }] },
    ...options
  })
};
