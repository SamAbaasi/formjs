/**
 * Image annotation (`imageannotate`, a new type): mark up a picture with a pen, a highlighter,
 * arrows, boxes, ellipses and text; undo and redo; download the marked-up image as a PNG.
 *
 * Value: `{ image: { name, width, height } | null, marks: Mark[] }`. Marks are stored in IMAGE
 * pixels, so they fit the picture at any screen size (the source did the same).
 * annotate_config:
 *   image_source  "upload" (the user picks a picture) | "expression" (image_expression, a FEEL
 *                 expression that gives a URL or a data: URI, e.g. =photo)
 *   tools         which tools to offer; colors; max_marks
 *
 * Source: fieldTypes/ImageViewField (renderer) and components/FormImageUploader (ImagePaintEditor,
 * editorHistory, annotationBounds). Changed on purpose (blueprint §9): plain SVG instead of a
 * canvas library and a React root inside Preact; the marks are data (JSON) the process can read,
 * not only pixels; a list of marks with Remove buttons, so the field works without a pointer;
 * camera capture, location stamps and the upload pipeline are left to the host.
 */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Description, Errors, Label } from '@bpmn-io/form-js-viewer';
import { fieldClass, html, paletteIcon, useFeel, useFormData, useInViewer } from './core';

export type Tool = 'pen' | 'highlight' | 'arrow' | 'rect' | 'ellipse' | 'text';
export type Mark =
  | { tool: 'pen' | 'highlight'; color: string; size: number; points: number[] }
  | { tool: 'arrow' | 'rect' | 'ellipse'; color: string; size: number; x1: number; y1: number; x2: number; y2: number }
  | { tool: 'text'; color: string; size: number; x: number; y: number; text: string };
type TextMark = Extract<Mark, { tool: 'text' }>;
export type AnnotateValue = { image: { name: string; width: number; height: number } | null; marks: Mark[] };

export const ALL_TOOLS: Tool[] = ['pen', 'highlight', 'arrow', 'rect', 'ellipse', 'text'];
const TOOL_LABEL: Record<Tool, string> = { pen: 'Pen', highlight: 'Highlighter', arrow: 'Arrow', rect: 'Box', ellipse: 'Ellipse', text: 'Text' };
const TOOL_GLYPH: Record<Tool, string> = { pen: '✎', highlight: '▬', arrow: '↗', rect: '▢', ellipse: '◯', text: 'T' };
export const ANNOTATE_DEFAULTS = { image_source: 'upload', image_expression: '', tools: ALL_TOOLS, colors: ['#E5484D', '#1A56DB', '#16A34A', '#111111'], max_marks: 40 };
export const annotateConfig = (field: any) => ({ ...ANNOTATE_DEFAULTS, ...(field?.annotate_config || {}) });
export const asAnnotation = (v: any): AnnotateValue => ({ image: v?.image && typeof v.image === 'object' ? v.image : null, marks: Array.isArray(v?.marks) ? v.marks : [] });

/** Picked pictures live outside the form data (they are files, not values). */
const pictures = new Map<string, string>();

export function describeMark(m: Mark) {
  return m.tool === 'text' ? `Text "${m.text}"` : TOOL_LABEL[m.tool];
}

/** SVG for one mark, in image pixels. */
function markSvg(m: Mark, i: number) {
  const common = { key: i, stroke: m.color, 'stroke-width': m.size, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
  if (m.tool === 'pen' || m.tool === 'highlight') {
    const pts = m.points.reduce((s: string[], v, j) => (j % 2 ? s : [...s, `${v},${m.points[j + 1]}`]), []).join(' ');
    return html`<polyline ...${common} points=${pts} opacity=${m.tool === 'highlight' ? 0.35 : 1} stroke-width=${m.tool === 'highlight' ? m.size * 4 : m.size} />`;
  }
  if (m.tool === 'rect') return html`<rect ...${common} x=${Math.min(m.x1, m.x2)} y=${Math.min(m.y1, m.y2)} width=${Math.abs(m.x2 - m.x1)} height=${Math.abs(m.y2 - m.y1)} />`;
  if (m.tool === 'ellipse') return html`<ellipse ...${common} cx=${(m.x1 + m.x2) / 2} cy=${(m.y1 + m.y2) / 2} rx=${Math.abs(m.x2 - m.x1) / 2} ry=${Math.abs(m.y2 - m.y1) / 2} />`;
  if (m.tool === 'arrow') {
    const a = Math.atan2(m.y2 - m.y1, m.x2 - m.x1);
    const h = 6 + m.size * 3;
    const p = (d: number) => `${m.x2 - h * Math.cos(a + d)},${m.y2 - h * Math.sin(a + d)}`;
    return html`<g key=${i}><line ...${common} x1=${m.x1} y1=${m.y1} x2=${m.x2} y2=${m.y2} /><polygon points=${`${m.x2},${m.y2} ${p(0.45)} ${p(-0.45)}`} fill=${m.color} /></g>`;
  }
  const t = m as TextMark;
  return html`<text key=${i} x=${t.x} y=${t.y} fill=${m.color} font-size=${10 + m.size * 5} font-family="Arial, sans-serif" font-weight="700" paint-order="stroke" stroke="#fff" stroke-width="3">${t.text}</text>`;
}

/** The picture with its marks, flattened to a PNG. */
export async function flatten(src: string, value: AnnotateValue): Promise<Blob | null> {
  const img = new Image();
  img.src = src;
  await img.decode();
  const w = value.image?.width || img.naturalWidth;
  const h = value.image?.height || img.naturalHeight;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${value.marks.map(markString).join('')}</svg>`;
  const overlay = new Image();
  overlay.src = 'data:image/svg+xml,' + encodeURIComponent(svg);
  await overlay.decode();
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, 0, 0, w, h);
  ctx.drawImage(overlay, 0, 0, w, h);
  return new Promise((done) => canvas.toBlob(done, 'image/png'));
}
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
function markString(m: Mark) {
  const st = `stroke="${esc(m.color)}" fill="none" stroke-linecap="round" stroke-linejoin="round"`;
  if (m.tool === 'pen' || m.tool === 'highlight') return `<polyline ${st} stroke-width="${m.tool === 'highlight' ? m.size * 4 : m.size}" opacity="${m.tool === 'highlight' ? 0.35 : 1}" points="${m.points.join(' ')}"/>`;
  if (m.tool === 'rect') return `<rect ${st} stroke-width="${m.size}" x="${Math.min(m.x1, m.x2)}" y="${Math.min(m.y1, m.y2)}" width="${Math.abs(m.x2 - m.x1)}" height="${Math.abs(m.y2 - m.y1)}"/>`;
  if (m.tool === 'ellipse') return `<ellipse ${st} stroke-width="${m.size}" cx="${(m.x1 + m.x2) / 2}" cy="${(m.y1 + m.y2) / 2}" rx="${Math.abs(m.x2 - m.x1) / 2}" ry="${Math.abs(m.y2 - m.y1) / 2}"/>`;
  if (m.tool === 'arrow') {
    const a = Math.atan2(m.y2 - m.y1, m.x2 - m.x1);
    const h = 6 + m.size * 3;
    const p = (d: number) => `${m.x2 - h * Math.cos(a + d)},${m.y2 - h * Math.sin(a + d)}`;
    return `<line ${st} stroke-width="${m.size}" x1="${m.x1}" y1="${m.y1}" x2="${m.x2}" y2="${m.y2}"/><polygon fill="${esc(m.color)}" points="${m.x2},${m.y2} ${p(0.45)} ${p(-0.45)}"/>`;
  }
  const t = m as TextMark;
  return `<text x="${t.x}" y="${t.y}" fill="${esc(m.color)}" font-size="${10 + m.size * 5}" font-family="Arial, sans-serif" font-weight="700" paint-order="stroke" stroke="#fff" stroke-width="3">${esc(t.text)}</text>`;
}

export function AnnotateField(props: any) {
  const { field, value, disabled, readonly, errors = [], domId } = props;
  const cfg = annotateConfig(field);
  const v = asAnnotation(value);
  const inViewer = useInViewer();
  const data = useFormData();
  const feel = useFeel();
  const locked = !!(disabled || readonly) || !inViewer;
  const tools = (cfg.tools || ALL_TOOLS).filter((t: Tool) => ALL_TOOLS.includes(t));
  const [tool, setTool] = useState<Tool>(tools[0] || 'pen');
  const [color, setColor] = useState(cfg.colors[0]);
  const [size, setSize] = useState(3);
  const [label, setLabel] = useState('Note');
  const [draft, setDraft] = useState<Mark | null>(null);
  const [redo, setRedo] = useState<Mark[]>([]);
  const [picked, setPicked] = useState(() => pictures.get(field.id) || '');
  const svg = useRef<SVGSVGElement>(null);
  const picker = useRef<HTMLInputElement>(null);

  const src = useMemo(() => {
    if (cfg.image_source !== 'expression') return picked;
    const r = feel(cfg.image_expression, data);
    return r.ok && typeof r.value === 'string' ? r.value : '';
  }, [cfg.image_source, cfg.image_expression, data, picked, feel]);

  // size of the expression picture, stored with the marks so they keep their place
  useEffect(() => {
    if (!src || cfg.image_source !== 'expression' || !inViewer) return;
    const img = new Image();
    img.onload = () => {
      const image = { name: 'image', width: img.naturalWidth, height: img.naturalHeight };
      if (v.image?.width !== image.width || v.image?.height !== image.height) props.onChange({ value: { ...v, image } });
    };
    img.src = src;
  }, [src]);

  const w = v.image?.width || 800;
  const h = v.image?.height || 500;
  const write = (marks: Mark[]) => props.onChange({ value: { ...v, marks } });
  const point = (e: PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    return [Math.round(((e.clientX - r.left) / r.width) * w), Math.round(((e.clientY - r.top) / r.height) * h)];
  };
  const full = v.marks.length >= cfg.max_marks;
  const down = (e: PointerEvent) => {
    if (locked || full || !src) return;
    const [x, y] = point(e);
    if (tool === 'text') {
      if (label.trim()) { write([...v.marks, { tool, color, size, x, y, text: label.trim() }]); setRedo([]); }
      return;
    }
    (e.target as Element).setPointerCapture?.(e.pointerId);
    setDraft(tool === 'pen' || tool === 'highlight' ? { tool, color, size, points: [x, y] } : { tool, color, size, x1: x, y1: y, x2: x, y2: y });
  };
  const move = (e: PointerEvent) => {
    if (!draft) return;
    const [x, y] = point(e);
    setDraft(draft.tool === 'pen' || draft.tool === 'highlight' ? { ...draft, points: [...draft.points, x, y] } : { ...(draft as any), x2: x, y2: y });
  };
  const up = () => {
    if (!draft) return;
    const tiny = 'points' in draft ? draft.points.length < 4 : Math.abs((draft as any).x2 - (draft as any).x1) + Math.abs((draft as any).y2 - (draft as any).y1) < 4;
    if (!tiny) { write([...v.marks, draft]); setRedo([]); }
    setDraft(null);
  };
  const undo = () => { const last = v.marks[v.marks.length - 1]; if (!last) return; setRedo([last, ...redo]); write(v.marks.slice(0, -1)); };
  const again = () => { const [next, ...rest] = redo; if (!next) return; setRedo(rest); write([...v.marks, next]); };
  const pick = (file?: File) => {
    if (!file || !file.type.startsWith('image/')) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const old = pictures.get(field.id);
      if (old) URL.revokeObjectURL(old);
      pictures.set(field.id, url);
      setPicked(url);
      setRedo([]);
      props.onChange({ value: { image: { name: file.name, width: img.naturalWidth, height: img.naturalHeight }, marks: [] } });
    };
    img.src = url;
  };
  const download = async () => {
    const blob = src ? await flatten(src, v).catch(() => null) : null;
    if (!blob) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${(v.image?.name || field.key || 'image').replace(/\.[^.]+$/, '')}-marked.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const shown = draft ? [...v.marks, draft] : v.marks;

  return html`
    <div class=${fieldClass('imageannotate', { errors, disabled, readonly })}>
      <${Label} id=${`${domId}-label`} label=${field.label} required=${!!field.validate?.required} />
      ${!locked ? html`<div class="fg-ann-tools" role="toolbar" aria-label="Drawing tools" data-testid="ann-tools">
        ${tools.map((t: Tool) => html`<button type="button" key=${t} class=${'fg-ann-tool' + (t === tool ? ' on' : '')} aria-pressed=${t === tool} title=${TOOL_LABEL[t]} aria-label=${TOOL_LABEL[t]} onClick=${() => setTool(t)}>${TOOL_GLYPH[t]}</button>`)}
        <span class="fg-ann-sep" />
        ${cfg.colors.map((c: string) => html`<button type="button" key=${c} class=${'fg-ann-swatch' + (c === color ? ' on' : '')} style=${{ background: c }} aria-pressed=${c === color} aria-label=${`Colour ${c}`} onClick=${() => setColor(c)} />`)}
        <label class="fg-ann-size">Size <select value=${size} onChange=${(e: any) => setSize(Number(e.target.value))} aria-label="Line size">${[2, 3, 5, 8].map((s) => html`<option value=${s}>${s}</option>`)}</select></label>
        ${tool === 'text' ? html`<input class="fg-ann-text" value=${label} onInput=${(e: any) => setLabel(e.target.value)} aria-label="Text to place" maxLength=${40} data-testid="ann-label" />` : null}
        <span class="fg-ann-sep" />
        <button type="button" class="fg-ann-tool" aria-label="Undo" title="Undo" disabled=${!v.marks.length} onClick=${undo} data-testid="ann-undo">↶</button>
        <button type="button" class="fg-ann-tool" aria-label="Redo" title="Redo" disabled=${!redo.length} onClick=${again} data-testid="ann-redo">↷</button>
      </div>` : null}
      <div class="fg-ann-stage">
        ${src ? html`<img src=${src} alt=${v.image?.name ? `Picture: ${v.image.name}` : 'Picture to mark up'} draggable=${false} />` : html`<div class="fg-ann-empty" style=${{ aspectRatio: `${w} / ${h}` }}>${cfg.image_source === 'upload' ? 'Choose a picture to mark up.' : 'No picture: the image expression gives nothing.'}</div>`}
        <svg ref=${svg} class=${'fg-ann-svg' + (locked ? '' : ` tool-${tool}`)} viewBox=${`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true" data-testid="ann-svg"
          onPointerDown=${down} onPointerMove=${move} onPointerUp=${up} onPointerCancel=${up}>${shown.map(markSvg)}</svg>
      </div>
      <div class="fg-grid-bar">
        ${cfg.image_source === 'upload' && !locked ? html`<button type="button" class="fg-grid-btn" onClick=${() => picker.current?.click()} data-testid="ann-pick">${src ? 'Change picture' : 'Choose a picture'}</button>
          <input ref=${picker} type="file" accept="image/*" class="fg-sr" tabIndex=${-1} aria-hidden="true" onChange=${(e: any) => { pick(e.target.files?.[0]); e.target.value = ''; }} data-testid="ann-file" />` : null}
        ${src ? html`<button type="button" class="fg-grid-btn" onClick=${download} data-testid="ann-download">Download PNG</button>` : null}
        <span class="fg-grid-count" role="status">${v.marks.length} mark${v.marks.length === 1 ? '' : 's'}${full ? ` · maximum ${cfg.max_marks} reached` : ''}</span>
      </div>
      ${v.marks.length ? html`<ol class="fg-ann-list" aria-label="Marks" data-testid="ann-list">
        ${v.marks.map((m, i) => html`<li key=${i}><span class="dot" style=${{ background: m.color }} />${describeMark(m)}
          ${locked ? null : html`<button type="button" class="fg-file-remove" aria-label=${`Remove mark ${i + 1}: ${describeMark(m)}`} onClick=${() => write(v.marks.filter((_, j) => j !== i))}>×</button>`}</li>`)}
      </ol>` : null}
      <${Description} id=${`${domId}-description`} description=${field.description} />
      <${Errors} id=${`${domId}-error-message`} errors=${errors} />
    </div>`;
}

AnnotateField.config = {
  type: 'imageannotate',
  keyed: true,
  name: 'Image annotation',
  label: 'Image annotation',
  group: 'selection',
  emptyValue: null,
  iconUrl: paletteIcon('✎'),
  sanitizeValue: ({ value }: any) => (value == null ? null : asAnnotation(value)),
  propertiesPanelEntries: ['key', 'label', 'description', 'disabled', 'readonly'],
  create: (options: any = {}) => ({ annotate_config: { ...ANNOTATE_DEFAULTS }, ...options })
};
