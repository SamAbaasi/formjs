/**
 * Grid (`gridfield`, a new type): an editable grid with typed columns, add and remove rows,
 * cell rules, totals, and CSV import and export.
 *
 * Value: a list of rows, `[{ [column key]: value }]` (row-major).
 * grid_config:
 *   columns    [{ key, label, type: "text" | "number" | "date" | "select", options: "a, b",
 *                required, pattern (a regular expression), rule (FEEL, `value` and `row` in the
 *                context, true = valid), message }]
 *   min_rows, max_rows, totals (true: a sum row for number columns), csv (true: import/export)
 *
 * Cell rules are checked in two places with one function (`gridProblems`): the renderer marks
 * the cells, and a validator wrapper (`GridValidation`) adds one message per grid to form-js's
 * own errors, so Submit is blocked like for any other field.
 *
 * Source: fieldTypes/gridField/render/Gridfield.js and the grid validation evaluator.
 * Changed on purpose (blueprint §9): rows are row-major (the source stored columns with a
 * "__cols__order__" key); new rows go to the bottom; rules are FEEL, not JavaScript; one
 * import/export helper for CSV with a formula-injection guard on export (a cell that starts
 * with = + - @ is written with a leading '); xlsx is left out (no spreadsheet library).
 */
import { useMemo, useRef, useState } from 'preact/hooks';
import { Description, Errors, Label } from '@bpmn-io/form-js-viewer';
import { fieldClass, html, paletteIcon, useFeel, useFormData } from './core';
import { evaluateFeel, toBoolean } from '../feel/engine';
import { buildFeelContext } from '../feel/context';

export type GridColumn = { key: string; label?: string; type?: 'text' | 'number' | 'date' | 'select'; options?: string; required?: boolean; pattern?: string; rule?: string; message?: string };
export type GridRow = Record<string, unknown>;
export const GRID_DEFAULTS = { columns: [] as GridColumn[], min_rows: 0, max_rows: 50, totals: false, csv: true };
export const gridConfig = (field: any) => ({ ...GRID_DEFAULTS, ...(field?.grid_config || {}) });
export const asRows = (v: unknown): GridRow[] => (Array.isArray(v) ? v.filter((r) => r && typeof r === 'object') as GridRow[] : []);
const blank = (v: unknown) => v === undefined || v === null || v === '';

export type Problem = { row: number; col: string; message: string };
type RuleCheck = (expression: string, value: unknown, row: GridRow) => boolean;

/** Every cell that breaks its column's rules. */
export function gridProblems(columns: GridColumn[], rows: GridRow[], rule: RuleCheck): Problem[] {
  const out: Problem[] = [];
  rows.forEach((row, i) => columns.forEach((c) => {
    const v = row[c.key];
    const name = c.label || c.key;
    if (blank(v)) { if (c.required) out.push({ row: i, col: c.key, message: `${name} is required` }); return; }
    if (c.type === 'number' && typeof v !== 'number') out.push({ row: i, col: c.key, message: `${name} must be a number` });
    else if (c.pattern) {
      let re: RegExp | null = null;
      try { re = new RegExp(c.pattern); } catch { /* a bad pattern is not the user's fault: ignored */ }
      if (re && !re.test(String(v))) out.push({ row: i, col: c.key, message: c.message || `${name} has the wrong format` });
    }
    if (c.rule?.trim() && !out.some((p) => p.row === i && p.col === c.key) && !rule(c.rule, v, row)) out.push({ row: i, col: c.key, message: c.message || `${name}: ${c.rule.replace(/^=/, '')} is not true` });
  }));
  return out;
}

/** CSV: one header row of column keys or labels. Quotes, commas and new lines are escaped. */
const guard = (s: string) => (/^[=+\-@\t\r]/.test(s) ? `'${s}` : s);
export function toCsv(columns: GridColumn[], rows: GridRow[]) {
  const q = (s: string) => (/[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  const line = (cells: string[]) => cells.map((c) => q(guard(c))).join(',');
  return [line(columns.map((c) => c.label || c.key)), ...rows.map((r) => line(columns.map((c) => (blank(r[c.key]) ? '' : String(r[c.key])))))].join('\r\n');
}
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') quoted = false; else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim()));
}
/** CSV text -> rows, matching headers to column keys or labels; numbers become numbers. */
export function fromCsv(columns: GridColumn[], text: string): GridRow[] {
  const [head, ...body] = parseCsv(text.replace(/^\uFEFF/, ''));
  if (!head) return [];
  const index = columns.map((c) => head.findIndex((h) => [c.key, c.label].filter(Boolean).map((x) => String(x).toLowerCase()).includes(h.trim().toLowerCase())));
  return body.map((cells) => Object.fromEntries(columns.map((c, i) => {
    const raw = index[i] >= 0 ? (cells[index[i]] ?? '').trim().replace(/^'(?=[=+\-@])/, '') : '';
    return [c.key, raw === '' ? null : c.type === 'number' && !Number.isNaN(Number(raw)) ? Number(raw) : raw];
  })));
}

const optionsOf = (c: GridColumn) => String(c.options || '').split(',').map((x) => x.trim()).filter(Boolean);

export function GridField(props: any) {
  const { field, value, disabled, readonly, errors = [], domId } = props;
  const cfg = gridConfig(field);
  const columns: GridColumn[] = (cfg.columns || []).filter((c: GridColumn) => c?.key);
  const rows = asRows(value);
  const data = useFormData();
  const feel = useFeel();
  const [touched, setTouched] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const locked = !!(disabled || readonly);
  const max = Math.max(0, Number(cfg.max_rows) || GRID_DEFAULTS.max_rows);
  const min = Math.max(0, Number(cfg.min_rows) || 0);

  const rule: RuleCheck = (expression, v, row) => {
    const r = feel(expression, { ...data, value: v, row });
    return r.ok && toBoolean(r.value);
  };
  const problems = useMemo(() => gridProblems(columns, rows, rule), [JSON.stringify(columns), JSON.stringify(rows), data]);
  const show = touched || errors.length > 0;
  const problemAt = (i: number, key: string) => (show ? problems.find((p) => p.row === i && p.col === key) : undefined);

  const write = (next: GridRow[]) => props.onChange({ value: next });
  const setCell = (i: number, c: GridColumn, raw: string) => {
    const v = raw === '' ? null : c.type === 'number' ? (Number.isNaN(Number(raw)) ? raw : Number(raw)) : raw;
    write(rows.map((r, j) => (j === i ? { ...r, [c.key]: v } : r)));
  };
  const add = () => rows.length < max && write([...rows, Object.fromEntries(columns.map((c) => [c.key, null]))]);
  const remove = (i: number) => rows.length > min && write(rows.filter((_, j) => j !== i));
  const exportCsv = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\uFEFF' + toCsv(columns, rows)], { type: 'text/csv' }));
    a.download = `${field.key || 'grid'}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const importCsv = async (file?: File) => {
    if (!file) return;
    const imported = fromCsv(columns, await file.text());
    const room = max - rows.length;
    write([...rows, ...imported.slice(0, room)]);
    setTouched(true);
    setNote(imported.length > room ? `${imported.length} rows read; ${room} added (at most ${max} rows).` : `${imported.length} rows added from ${file.name}.`);
  };
  const totals = cfg.totals ? columns.map((c) => (c.type === 'number' ? rows.reduce((s, r) => s + (typeof r[c.key] === 'number' ? (r[c.key] as number) : 0), 0) : null)) : null;
  const labelId = `${domId}-label`;

  return html`
    <div class=${fieldClass('gridfield', { errors, disabled, readonly })}>
      <${Label} id=${labelId} label=${field.label} required=${!!field.validate?.required} />
      <div class="fg-table-wrap">
        <table class="fg-table fg-grid" aria-labelledby=${labelId} data-testid="grid">
          <thead><tr>
            <th class="num" scope="col">#</th>
            ${columns.map((c) => html`<th scope="col" key=${c.key}>${c.label || c.key}${c.required ? html`<span aria-hidden="true"> *</span>` : null}</th>`)}
            ${locked ? null : html`<th class="act" scope="col"><span class="fg-sr">Remove</span></th>`}
          </tr></thead>
          <tbody>
            ${rows.map((row, i) => html`<tr key=${i}>
              <td class="num">${i + 1}</td>
              ${columns.map((c) => {
                const p = problemAt(i, c.key);
                const v = row[c.key];
                const common = { 'aria-label': `${c.label || c.key}, row ${i + 1}`, 'aria-invalid': p ? 'true' : undefined, title: p?.message, disabled, readOnly: readonly, class: 'fg-cell' + (p ? ' bad' : ''), onBlur: () => setTouched(true) };
                return html`<td key=${c.key}>${c.type === 'select'
                  ? html`<select ...${common} disabled=${locked} value=${blank(v) ? '' : String(v)} onChange=${(e: any) => setCell(i, c, e.target.value)}><option value="">—</option>${optionsOf(c).map((o) => html`<option value=${o}>${o}</option>`)}</select>`
                  : html`<input ...${common} type=${c.type === 'number' ? 'number' : c.type === 'date' ? 'date' : 'text'} step=${c.type === 'number' ? 'any' : undefined} value=${blank(v) ? '' : String(v)} onChange=${(e: any) => setCell(i, c, e.target.value)} />`}
                  ${p ? html`<span class="fg-cell-error">${p.message}</span>` : null}</td>`;
              })}
              ${locked ? null : html`<td class="act"><button type="button" class="fg-file-remove" aria-label=${`Remove row ${i + 1}`} disabled=${rows.length <= min} onClick=${() => remove(i)}>×</button></td>`}
            </tr>`)}
            ${!rows.length ? html`<tr><td class="fg-table-empty" colspan=${columns.length + (locked ? 1 : 2)}>No rows yet.</td></tr>` : null}
          </tbody>
          ${totals && rows.length ? html`<tfoot><tr><th scope="row" class="num">Σ</th>${totals.map((t, k) => html`<td key=${k} class="total">${t === null ? '' : Math.round(t * 100) / 100}</td>`)}${locked ? null : html`<td />`}</tr></tfoot>` : null}
        </table>
      </div>
      <div class="fg-grid-bar">
        ${locked ? null : html`<button type="button" class="fg-grid-btn" onClick=${add} disabled=${rows.length >= max} data-testid="grid-add">+ Add row</button>`}
        ${cfg.csv && !locked ? html`<button type="button" class="fg-grid-btn" onClick=${() => picker.current?.click()} data-testid="grid-import">Import CSV</button>
          <input ref=${picker} type="file" accept=".csv,text/csv" class="fg-sr" tabIndex=${-1} aria-hidden="true" onChange=${(e: any) => { importCsv(e.target.files?.[0]); e.target.value = ''; }} data-testid="grid-file" />` : null}
        ${cfg.csv && rows.length ? html`<button type="button" class="fg-grid-btn" onClick=${exportCsv} data-testid="grid-export">Export CSV</button>` : null}
        <span class="fg-grid-count">${rows.length} of ${max} rows${min ? ` · at least ${min}` : ''}${show && problems.length ? html` · <b class="bad">${problems.length} cell${problems.length > 1 ? 's' : ''} to fix</b>` : ''}</span>
      </div>
      ${note ? html`<div class="fg-dd-hint" role="status">${note}</div>` : null}
      <${Description} id=${`${domId}-description`} description=${field.description} />
      <${Errors} id=${`${domId}-error-message`} errors=${errors} />
    </div>`;
}

GridField.config = {
  type: 'gridfield',
  keyed: true,
  name: 'Grid',
  label: 'Grid',
  group: 'selection',
  emptyValue: [],
  iconUrl: paletteIcon('G'),
  sanitizeValue: ({ value }: any) => asRows(value),
  propertiesPanelEntries: ['key', 'label', 'description', 'disabled', 'readonly'],
  create: (options: any = {}) => ({
    grid_config: { ...GRID_DEFAULTS, columns: [{ key: 'item', label: 'Item', type: 'text', required: true }, { key: 'qty', label: 'Quantity', type: 'number' }] },
    ...options
  })
};

/** Viewer: grid cell rules join form-js validation (one message per grid). */
export class GridValidation {
  static $inject = ['validator', 'formFieldRegistry', 'formAccess', 'feelContextProvider', 'injector'];
  constructor(validator: any, fields: any, access: any, contextProvider: any, injector: any) {
    if (!validator?.validateFieldInstance) return;
    const original = validator.validateFieldInstance.bind(validator);
    validator.validateFieldInstance = (instance: any, value: unknown) => {
      const errors: string[] = original(instance, value) || [];
      const field = fields.get(instance.id);
      if (field?.type !== 'gridfield' || field.disabled) return errors;
      if (injector.get('hideEvaluator', false)?.isFieldHidden?.(field.id)) return errors;
      const data = access?.getData?.() ?? {};
      const rule: RuleCheck = (expression, v, row) => {
        const context = contextProvider?.buildContext ? contextProvider.buildContext(data) : buildFeelContext(data);
        const out = evaluateFeel(expression, { ...context, value: v, row });
        return out.ok && toBoolean(out.value);
      };
      const cols = (gridConfig(field).columns || []).filter((c: GridColumn) => c?.key);
      const rows = asRows(value);
      const problems = gridProblems(cols, rows, rule);
      const min = Number(gridConfig(field).min_rows) || 0;
      if (rows.length < min) errors.push(`At least ${min} row${min > 1 ? 's' : ''}`);
      if (problems.length) errors.push(`${problems.length} cell${problems.length > 1 ? 's' : ''} to fix: ${problems[0].message} (row ${problems[0].row + 1})`);
      return errors;
    };
  }
}
