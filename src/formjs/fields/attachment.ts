/**
 * Attachment (`fileupload`, a new type): drag and drop or pick files; count, size and type
 * limits; files stay pending in the browser until the host uploads them at submit.
 *
 * Value: a list. A stored file is `{ ref, name, size, type }`; a pending one is
 * `{ name, size, type, pending: true }`. The `File` objects live in the `attachments`
 * service (one per form), never in the form data, so the data stays JSON.
 *
 * Limits (`validate`, as in the source): maxFileNumber, maxTotalSize (MB),
 * attachedValidationType "whitelist" | "blacklist" with whitelistAttachment /
 * blacklistAttachment ("pdf, png"). A file that breaks a limit is not added; the reason is
 * shown under the field.
 *
 * Source: fieldTypes/attachment/render/* and components/FileUpload/FileUpload.tsx.
 * Changed on purpose (blueprint §9): upload goes through a mock host adapter
 * (`attachments.uploadPending()`, see mockApi.ts); preview object URLs are revoked when a file
 * is removed or the field unmounts; File objects are kept by a service, not on `eventBus`.
 */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Description, Errors, Label } from '@bpmn-io/form-js-viewer';
import { fieldClass, html, paletteIcon, useService } from './core';
import { mockUploads } from './mockApi';

export type FileItem = { name: string; size: number; type: string; ref?: string; pending?: boolean };

export function fileLimits(field: any) {
  const v = field?.validate || {};
  const list = (s: unknown) => String(s || '').split(/[\s,;]+/).map((x) => x.replace(/^\./, '').toLowerCase()).filter(Boolean);
  return {
    maxFiles: Number(v.maxFileNumber) > 0 ? Number(v.maxFileNumber) : Infinity,
    maxTotalMb: Number(v.maxTotalSize) > 0 ? Number(v.maxTotalSize) : Infinity,
    mode: v.attachedValidationType === 'blacklist' ? 'blacklist' : v.attachedValidationType === 'whitelist' ? 'whitelist' : '',
    allow: list(v.whitelistAttachment),
    block: list(v.blacklistAttachment)
  };
}

/** Which of the new files may be added, and why the others may not. */
export function checkFiles(field: any, current: FileItem[], incoming: { name: string; size: number; type: string }[]) {
  const lim = fileLimits(field);
  const accepted: typeof incoming = [];
  const rejected: string[] = [];
  let total = current.reduce((s, f) => s + (f.size || 0), 0);
  for (const f of incoming) {
    const ext = (f.name.split('.').pop() || '').toLowerCase();
    if (lim.mode === 'whitelist' && lim.allow.length && !lim.allow.includes(ext)) { rejected.push(`${f.name}: only ${lim.allow.join(', ')} files`); continue; }
    if (lim.mode === 'blacklist' && lim.block.includes(ext)) { rejected.push(`${f.name}: .${ext} files are not allowed`); continue; }
    if (current.length + accepted.length >= lim.maxFiles) { rejected.push(`${f.name}: at most ${lim.maxFiles} file${lim.maxFiles > 1 ? 's' : ''}`); continue; }
    if ((total + f.size) / 1048576 > lim.maxTotalMb) { rejected.push(`${f.name}: more than ${lim.maxTotalMb} MB in total`); continue; }
    total += f.size;
    accepted.push(f);
  }
  return { accepted, rejected };
}

const asList = (v: unknown): FileItem[] => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object' && 'name' in x) as FileItem[] : []);
export const formatSize = (n: number) => (n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(0)} KB` : `${(n / 1048576).toFixed(1)} MB`);

/** One per form: the pending File objects, and the host's "upload at submit". */
export class Attachments {
  static $inject = ['eventBus', 'injector'];
  pending = new Map<string, Map<string, File>>();
  constructor(private eventBus: any, private injector: any) {}
  add(key: string, files: File[]) {
    const m = this.pending.get(key) || new Map();
    files.forEach((f) => m.set(f.name, f));
    this.pending.set(key, m);
  }
  remove(key: string, name: string) { this.pending.get(key)?.delete(name); }
  file(key: string, name: string) { return this.pending.get(key)?.get(name); }
  count() { let n = 0; this.pending.forEach((m) => (n += m.size)); return n; }
  /** What a host does on submit: upload each pending file and store its reference instead. */
  async uploadPending() {
    const access = this.injector.get('formAccess', false);
    const form = this.injector.get('form', false);
    const data = access?.getData?.() ?? form?._getState?.().data ?? {};
    const patch: Record<string, FileItem[]> = {};
    for (const [key, files] of this.pending) {
      const value = asList(data[key]);
      const todo = value.filter((f) => f.pending && files.has(f.name));
      if (!todo.length) continue;
      const refs = await mockUploads.upload(todo.map((f) => ({ name: f.name, size: f.size, type: f.type })));
      patch[key] = value.map((f) => (f.pending ? { ...refs.find((r) => r.name === f.name)!, pending: undefined } : f)).map(({ pending, ...rest }) => rest);
      files.clear();
    }
    if (Object.keys(patch).length) {
      if (access?.setData) access.setData(patch); else form?._setState?.({ data: { ...data, ...patch } });
      this.eventBus.fire('attachments.uploaded', { keys: Object.keys(patch) });
    }
    return patch;
  }
}

export function AttachmentField(props: any) {
  const { field, value, disabled, readonly, errors = [], domId, onBlur, onFocus } = props;
  const store = useService<Attachments>('attachments');
  const files = asList(value);
  const locked = !!(disabled || readonly) || !store;
  const [problems, setProblems] = useState<string[]>([]);
  const [over, setOver] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const lim = fileLimits(field);

  // Image previews: one object URL per pending image, revoked when it goes away.
  const urls = useRef(new Map<string, string>());
  const previews = useMemo(() => {
    const next = new Map<string, string>();
    for (const f of files) {
      if (!f.pending || !f.type?.startsWith('image/')) continue;
      const file = store?.file(field.key, f.name);
      if (!file) continue;
      next.set(f.name, urls.current.get(f.name) || URL.createObjectURL(file));
    }
    for (const [name, url] of urls.current) if (!next.has(name)) URL.revokeObjectURL(url);
    urls.current = next;
    return next;
  }, [files.map((f) => f.name + (f.pending ? '*' : '')).join('|')]);
  useEffect(() => () => { urls.current.forEach((u) => URL.revokeObjectURL(u)); urls.current.clear(); }, []);

  const add = (list: FileList | File[] | null) => {
    if (!list || locked || !store) return;
    const incoming = Array.from(list).filter((f) => !files.some((x) => x.name === f.name));
    const { accepted, rejected } = checkFiles(field, files, incoming);
    setProblems(rejected);
    if (!accepted.length) return;
    store.add(field.key, accepted as File[]);
    props.onChange({ value: [...files, ...accepted.map((f) => ({ name: f.name, size: f.size, type: f.type, pending: true }))] });
  };
  const remove = (f: FileItem) => {
    if (locked) return;
    if (f.pending) store?.remove(field.key, f.name);
    setProblems([]);
    props.onChange({ value: files.filter((x) => x !== f) });
  };
  const required = !!field.validate?.required;
  const hint = [
    lim.mode === 'whitelist' && lim.allow.length ? lim.allow.join(', ') : '',
    lim.maxFiles < Infinity ? `up to ${lim.maxFiles} file${lim.maxFiles > 1 ? 's' : ''}` : '',
    lim.maxTotalMb < Infinity ? `${lim.maxTotalMb} MB in total` : ''
  ].filter(Boolean).join(' · ');

  return html`
    <div class=${fieldClass('fileupload', { errors, disabled, readonly })}>
      <${Label} htmlFor=${domId} label=${field.label} required=${required} />
      <div class=${'fg-drop' + (over ? ' over' : '') + (locked ? ' locked' : '')} data-testid="file-drop"
        onDragOver=${(e: DragEvent) => { if (locked) return; e.preventDefault(); setOver(true); }}
        onDragLeave=${() => setOver(false)}
        onDrop=${(e: DragEvent) => { if (locked) return; e.preventDefault(); setOver(false); add(e.dataTransfer?.files || null); }}>
        <input ref=${picker} id=${domId} class="fg-drop-input" type="file" multiple=${lim.maxFiles !== 1} disabled=${locked}
          accept=${lim.mode === 'whitelist' && lim.allow.length ? lim.allow.map((x) => '.' + x).join(',') : undefined}
          aria-describedby=${`${domId}-description ${domId}-error-message`}
          onChange=${(e: any) => { add(e.target.files); e.target.value = ''; }} onBlur=${() => onBlur?.()} onFocus=${() => onFocus?.()} />
        <span class="fg-drop-text">${locked ? (files.length ? 'Files' : 'No files') : html`<b>Drop files here</b> or <span class="fg-drop-link">choose files</span>`}</span>
        ${hint && !locked ? html`<span class="fg-drop-hint">${hint}</span>` : null}
      </div>
      ${files.length ? html`<ul class="fg-files" data-testid="file-list">${files.map((f) => html`
        <li key=${f.name} class=${f.pending ? 'pending' : 'stored'}>
          ${previews.get(f.name) ? html`<img src=${previews.get(f.name)} alt="" />` : html`<span class="fg-file-icon" aria-hidden="true">${(f.name.split('.').pop() || '').slice(0, 4).toUpperCase()}</span>`}
          <span class="fg-file-name">${f.name}</span>
          <span class="fg-file-meta">${formatSize(f.size || 0)} · ${f.pending ? 'pending: uploads on submit' : 'stored'}</span>
          ${locked ? null : html`<button type="button" class="fg-file-remove" aria-label=${`Remove ${f.name}`} onClick=${() => remove(f)}>×</button>`}
        </li>`)}</ul>` : null}
      ${problems.length ? html`<div class="fg-file-problems" role="alert" data-testid="file-problems">${problems.map((p) => html`<div key=${p}>${p}</div>`)}</div>` : null}
      <${Description} id=${`${domId}-description`} description=${field.description} />
      <${Errors} id=${`${domId}-error-message`} errors=${errors} />
    </div>`;
}

AttachmentField.config = {
  type: 'fileupload',
  keyed: true,
  label: 'Attachment',
  group: 'selection',
  emptyValue: [],
  iconUrl: paletteIcon('F'),
  sanitizeValue: ({ value }: any) => asList(value),
  propertiesPanelEntries: ['key', 'label', 'description', 'disabled', 'readonly'],
  create: (options: any = {}) => ({
    validate: { maxFileNumber: 3, maxTotalSize: 10, attachedValidationType: '', whitelistAttachment: '', blacklistAttachment: '' },
    ...options
  })
};
