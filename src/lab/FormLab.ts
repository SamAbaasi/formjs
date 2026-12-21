// FormLab: one real FormEditor (palette + canvas + Properties Panel) wired to one real
// Form viewer (the Preview). Every lab and the Studio use this class, so the reader always
// works with the real Form.js runtime, never a simulation.
import { FormEditor } from '@bpmn-io/form-js-editor';
import { Form } from '@bpmn-io/form-js-viewer';
import { editorModules, viewerModules } from '../formjs';

export type LabMode = 'standard' | 'extended';
export type Schema = Record<string, any> & { components?: any[] };
export type LabEvent = { at: number; source: 'editor' | 'viewer'; name: string; detail?: string };

export interface LabHosts {
  canvas: HTMLElement;
  palette?: HTMLElement;
  panel: HTMLElement;
  preview: HTMLElement;
}

export interface LabCallbacks {
  onSchema?: (schema: Schema) => void;
  onData?: (data: Record<string, unknown>) => void;
  onSelection?: (field: any | null) => void;
  onEvent?: (e: LabEvent) => void;
  onError?: (message: string) => void;
}

const VIEWER_EVENTS = ['import.done', 'changed', 'submit', 'form.init'];
const EDITOR_EVENTS = ['selection.changed', 'propertiesPanel.updated', 'formField.add', 'formField.remove'];

export class FormLab {
  editor: any = null;
  viewer: any = null;
  private data: Record<string, unknown> = {};
  private previewTimer: number | undefined;
  private destroyed = false;
  private previewToken = 0;

  constructor(private hosts: LabHosts, private mode: LabMode, private cb: LabCallbacks = {}) {}

  async mount(schema: Schema, data: Record<string, unknown> = {}) {
    this.data = { ...data };
    const extended = this.mode === 'extended';
    this.editor = new FormEditor({
      container: this.hosts.canvas,
      palette: this.hosts.palette ? { parent: this.hosts.palette } : undefined,
      propertiesPanel: { parent: this.hosts.panel },
      additionalModules: extended ? editorModules : [],
      exporter: { name: 'Form.js Field Guide', version: '0.1.0' }
    });
    this.viewer = new Form({
      container: this.hosts.preview,
      additionalModules: extended ? viewerModules : []
    });

    this.editor.on('changed', () => this.schedulePreview());
    this.editor.on('selection.changed', (e: any) => this.cb.onSelection?.(e.selection || null));
    for (const name of EDITOR_EVENTS) this.editor.on(name, (e: any) => this.log('editor', name, e));
    for (const name of VIEWER_EVENTS) this.viewer.on(name, (e: any) => this.log('viewer', name, e));
    this.viewer.on('changed', (e: any) => {
      this.data = { ...(e.data || {}) };
      this.cb.onData?.(this.data);
    });

    await this.editor.importSchema(schema);
    await this.renderPreview();
    this.cb.onSchema?.(this.getSchema());
  }

  getSchema(): Schema {
    if (!this.editor) return {};
    return this.editor.saveSchema();
  }

  getData() {
    return { ...this.data };
  }

  async setSchema(schema: Schema, data?: Record<string, unknown>) {
    if (data) this.data = { ...data };
    await this.editor.importSchema(schema);
    await this.renderPreview();
    this.cb.onSchema?.(this.getSchema());
  }

  async setData(data: Record<string, unknown>) {
    this.data = { ...data };
    await this.renderPreview();
  }

  /** A service of the Preview's viewer (e.g. 'formLogics' in Extended mode), or null. */
  getViewerService<T = any>(name: string): T | null {
    try { return this.viewer ? this.viewer.get(name, false) ?? null : null; } catch { return null; }
  }

  submit(): { data: Record<string, unknown>; errors: Record<string, unknown> } {
    return this.viewer.submit();
  }

  reset() {
    this.releaseFocus();
    this.viewer.reset();
  }

  undo() { this.editor.get('commandStack').undo(); }
  redo() { this.editor.get('commandStack').redo(); }
  canUndo() { return !!this.editor?.get('commandStack').canUndo(); }
  canRedo() { return !!this.editor?.get('commandStack').canRedo(); }

  selectFieldByKey(key: string) {
    const registry = this.editor.get('formFieldRegistry');
    const field = registry.getAll().find((f: any) => f.key === key);
    if (field) this.editor.get('selection').set(field);
    return !!field;
  }

  destroy() {
    this.releaseFocus();
    this.destroyed = true;
    window.clearTimeout(this.previewTimer);
    try { this.editor?.destroy(); } catch { /* already gone */ }
    try { this.viewer?.destroy(); } catch { /* already gone */ }
    this.editor = null;
    this.viewer = null;
  }

  private schedulePreview() {
    window.clearTimeout(this.previewTimer);
    this.previewTimer = window.setTimeout(() => {
      this.renderPreview();
      this.cb.onSchema?.(this.getSchema());
    }, 120);
  }

  /** Form.js radios read a DOM ref in their blur handler; if the viewer re-renders while a
   *  radio has focus, that ref is already null and the handler throws. Blur first. */
  private releaseFocus() {
    const active = document.activeElement as HTMLElement | null;
    if (active && active !== document.body && this.hosts.preview.contains(active)) active.blur();
  }

  private async renderPreview() {
    if (this.destroyed || !this.viewer) return;
    this.releaseFocus();
    const token = ++this.previewToken;
    const schema = this.getSchema();
    try {
      await this.viewer.importSchema(schema, this.data);
    } catch (err: any) {
      if (token === this.previewToken) this.cb.onError?.(String(err?.message || err));
    }
  }

  private log(source: 'editor' | 'viewer', name: string, e: any) {
    let detail: string | undefined;
    if (name === 'selection.changed') detail = e?.selection ? `${e.selection.type}${e.selection.key ? ' · ' + e.selection.key : ''}` : 'none';
    else if (name === 'changed' && source === 'viewer') detail = Object.keys(e?.data || {}).length + ' values';
    else if (name === 'submit') detail = Object.keys(e?.errors || {}).length + ' errors';
    else if (name === 'import.done') detail = (e?.warnings?.length || 0) + ' warnings';
    this.cb.onEvent?.({ at: Date.now(), source, name, detail });
  }
}
