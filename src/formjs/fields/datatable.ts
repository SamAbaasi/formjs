/**
 * Table+ (`datatable`, a new type): rows from a FEEL expression or the mock API, a FEEL row
 * filter, search, paging and row selection. The value is what the user selects: a list of row
 * ids (multi), one id (single), or nothing (no selection).
 *
 *   table_config.data_source  "expression" (rows_expression, e.g. =visits) | "api" (api_endpoint)
 *   columns         [{ key, label }]
 *   row_filter      FEEL, with `row` in the context: =row.status = "open"  (expression source only)
 *   filter_options  [{ fieldKey, filterKey }]: parent fields sent to the API (cascading)
 *   page_size, searchable, select_mode "none" | "single" | "multi", id_key (default "id")
 *
 * Source: fieldTypes/table/render/TableFieldRenderer.js and components/Form{Static,Api,Mega}Table.
 * Changed on purpose (blueprint §9): a new keyed type instead of an override of the built-in
 * `table` (which has no value, so a selection had nowhere to go); row rules run in FEEL, not
 * with `new Function`; a read-only table still loads its rows; errors are text, never
 * innerHTML; one component for both sources.
 */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Description, Errors, Label } from '@bpmn-io/form-js-viewer';
import { feelTrue, fieldClass, html, paletteIcon, sameValue, useFeel, useFormData, useInViewer } from './core';
import { mockApi } from './mockApi';

export const TABLE_DEFAULTS = {
  data_source: 'expression',
  rows_expression: '',
  api_endpoint: '/assets',
  columns: [] as { key: string; label: string }[],
  row_filter: '',
  filter_options: [] as { fieldKey: string; filterKey: string }[],
  page_size: 5,
  searchable: true,
  select_mode: 'none',
  id_key: 'id'
};
export type TableConfig = typeof TABLE_DEFAULTS;
export const tableConfig = (field: any): TableConfig => ({ ...TABLE_DEFAULTS, ...(field?.table_config || {}) });

type Row = Record<string, any>;
const isEmpty = (v: unknown) => v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length);
const cell = (v: unknown) => (v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v));

/** Expression rows, filtered by the row rule and the search text. */
export function filterRows(rows: Row[], keep: (row: Row) => boolean, search: string, columns: { key: string }[]) {
  const needle = search.trim().toLowerCase();
  return rows.filter((r) => keep(r) && (!needle || columns.some((c) => cell(r[c.key]).toLowerCase().includes(needle))));
}

export function DataTableField(props: any) {
  const { field, value, disabled, readonly, errors = [], domId } = props;
  const cfg = tableConfig(field);
  const inViewer = useInViewer();
  const data = useFormData();
  const feel = useFeel();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [api, setApi] = useState<{ rows: Row[]; total: number; loading: boolean; error: string | null }>({ rows: [], total: 0, loading: false, error: null });
  const latest = useRef(0);
  const locked = !!(disabled || readonly);
  const size = Math.max(1, Number(cfg.page_size) || 5);
  const idKey = cfg.id_key || 'id';
  const columns = (cfg.columns || []).filter((c) => c?.key);
  const selected: unknown[] = cfg.select_mode === 'multi' ? (Array.isArray(value) ? value : []) : isEmpty(value) ? [] : [value];

  // ----- expression rows -----
  const exprRows = useMemo(() => {
    if (cfg.data_source !== 'expression') return { rows: [] as Row[], note: '' };
    if (!cfg.rows_expression) return { rows: [], note: 'Set "Rows" in the Properties Panel.' };
    const r = feel(cfg.rows_expression, data);
    if (!r.ok) return { rows: [], note: 'The rows expression could not be evaluated.' };
    if (!Array.isArray(r.value)) return { rows: [], note: 'The rows expression must give a list.' };
    const rows = (r.value as unknown[]).filter((x): x is Row => !!x && typeof x === 'object');
    const keep = cfg.row_filter?.trim() ? (row: Row) => feelTrue(feel, cfg.row_filter, { ...data, row }) : () => true;
    return { rows: filterRows(rows, keep, search, columns), note: '' };
  }, [cfg.data_source, cfg.rows_expression, cfg.row_filter, JSON.stringify(columns), data, search, feel]);

  // ----- API rows (server search and paging; a read-only table loads them too) -----
  const filters = Object.fromEntries((cfg.filter_options || []).filter((f) => f?.fieldKey && f?.filterKey).map((f) => [f.filterKey, data[f.fieldKey]]));
  const missingParent = (cfg.filter_options || []).find((f) => f?.fieldKey && isEmpty(data[f.fieldKey]));
  const apiKey = `${cfg.api_endpoint}|${JSON.stringify(filters)}|${search}|${page}`;
  const load = () => {
    const req = mockApi.query(cfg.api_endpoint, { search, page, size, filters });
    if (latest.current) mockApi.markStale(latest.current);
    latest.current = req.id;
    setApi((s) => ({ ...s, loading: true, error: null }));
    req.done.then((res) => {
      if (latest.current !== req.id) { mockApi.markStale(req.id); return; }
      setApi({ rows: res.items as Row[], total: res.total, loading: false, error: null });
    }, (e) => { if (latest.current === req.id) setApi((s) => ({ ...s, loading: false, error: String(e?.message || e) })); });
  };
  useEffect(() => {
    if (cfg.data_source !== 'api' || !inViewer || missingParent) return;
    const t = setTimeout(load, search ? 250 : 0);
    return () => clearTimeout(t);
  }, [apiKey, cfg.data_source, inViewer, !!missingParent]);
  useEffect(() => { setPage(0); }, [search, cfg.data_source, cfg.rows_expression, cfg.row_filter, JSON.stringify(filters), size]);

  const isApi = cfg.data_source === 'api';
  const total = isApi ? api.total : exprRows.rows.length;
  const pages = Math.max(1, Math.ceil(total / size));
  const rows = isApi ? api.rows : exprRows.rows.slice(page * size, page * size + size);
  const note = isApi ? (missingParent ? `Choose ${missingParent.fieldKey.replace(/_/g, ' ')} first.` : api.error ? null : '') : exprRows.note;

  const isSelected = (row: Row) => selected.some((v) => sameValue(v, row[idKey]));
  const toggle = (row: Row) => {
    if (locked || cfg.select_mode === 'none' || !inViewer) return;
    const id = row[idKey];
    if (cfg.select_mode === 'single') props.onChange({ value: isSelected(row) ? null : id });
    else props.onChange({ value: isSelected(row) ? selected.filter((v) => !sameValue(v, id)) : [...selected, id] });
  };
  const selectable = cfg.select_mode !== 'none';
  const labelId = `${domId}-label`;

  return html`
    <div class=${fieldClass('datatable', { errors, disabled, readonly })}>
      <${Label} id=${labelId} htmlFor=${cfg.searchable ? `${domId}-search` : undefined} label=${field.label} required=${!!field.validate?.required} />
      ${cfg.searchable ? html`<input id=${`${domId}-search`} class="fjs-input fg-table-search" type="search" placeholder="Search the rows" value=${search}
        onInput=${(e: any) => setSearch(e.target.value)} aria-describedby=${`${domId}-status`} data-testid="table-search" />` : null}
      <div class="fg-table-wrap">
        <table class="fg-table" aria-labelledby=${labelId} aria-busy=${api.loading ? 'true' : 'false'} data-testid="data-table">
          <thead><tr>
            ${selectable ? html`<th class="sel" scope="col"><span class="fg-sr">Select</span></th>` : null}
            ${columns.map((c) => html`<th scope="col" key=${c.key}>${c.label || c.key}</th>`)}
          </tr></thead>
          <tbody>
            ${rows.map((row, i) => html`
              <tr key=${String(row[idKey] ?? i)} class=${isSelected(row) ? 'selected' : ''} onClick=${() => toggle(row)}>
                ${selectable ? html`<td class="sel"><input type=${cfg.select_mode === 'single' ? 'radio' : 'checkbox'} name=${`${domId}-select`}
                  checked=${isSelected(row)} disabled=${locked || !inViewer} aria-label=${`Select ${cell(row[columns[0]?.key] ?? row[idKey])}`}
                  onClick=${(e: Event) => e.stopPropagation()} onChange=${() => toggle(row)} /></td>` : null}
                ${columns.map((c) => html`<td key=${c.key}>${cell(row[c.key])}</td>`)}
              </tr>`)}
            ${!rows.length ? html`<tr><td class="fg-table-empty" colspan=${columns.length + (selectable ? 1 : 0) || 1}>${api.loading ? 'Loading…' : note || (search ? 'No row matches.' : 'No rows.')}</td></tr>` : null}
          </tbody>
        </table>
      </div>
      <div class="fg-table-foot" id=${`${domId}-status`} role="status">
        ${api.error ? html`<span class="fg-table-error">${api.error} <button type="button" class="fg-dd-retry" onClick=${load}>Retry</button></span>` : html`<span>${total} row${total === 1 ? '' : 's'}${selectable && selected.length ? ` · ${selected.length} selected` : ''}</span>`}
        <span class="fg-table-pager">
          <button type="button" aria-label="Previous page" disabled=${page === 0} onClick=${() => setPage((p) => Math.max(0, p - 1))} data-testid="table-prev">‹</button>
          <span>${page + 1} / ${pages}</span>
          <button type="button" aria-label="Next page" disabled=${page >= pages - 1} onClick=${() => setPage((p) => Math.min(pages - 1, p + 1))} data-testid="table-next">›</button>
        </span>
      </div>
      <${Description} id=${`${domId}-description`} description=${field.description} />
      <${Errors} id=${`${domId}-error-message`} errors=${errors} />
    </div>`;
}

DataTableField.config = {
  type: 'datatable',
  keyed: true,
  name: 'Table+',
  label: 'Table+',
  group: 'selection',
  emptyValue: null,
  iconUrl: paletteIcon('T+'),
  sanitizeValue: ({ value, formField }: any) => (tableConfig(formField).select_mode === 'multi' ? (Array.isArray(value) ? value : []) : Array.isArray(value) ? value[0] ?? null : value ?? null),
  propertiesPanelEntries: ['key', 'label', 'description', 'disabled', 'readonly'],
  create: (options: any = {}) => ({
    table_config: { ...TABLE_DEFAULTS, rows_expression: '=[{id: 1, name: "First"}, {id: 2, name: "Second"}]', columns: [{ key: 'id', label: 'ID' }, { key: 'name', label: 'Name' }] },
    ...options
  })
};
