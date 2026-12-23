import { useEffect, useRef, useState } from 'react';
import type { ComponentProps, PointerEvent } from 'react';
import './photo-notes.css';

type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: string;
  onChange: (value: string) => void;
  maxSize?: number;
  onlyCamera?: boolean;
  disabled?: boolean;
};
type Point = [x: number, y: number];
type Mark = { tool: string; color: string; points: Point[]; text: string };

const TOOLS = { Pen: '✎', Arrow: '↗', Circle: '◯', Box: '▢', Text: 'T', Cover: '■' };
const COLORS = { Red: '#e5484d', Yellow: '#ffd60a', Blue: '#0077cc', White: '#ffffff' };

function paint(c: CanvasRenderingContext2D, { tool, color, points, text }: Mark) {
  const [x, y] = points[0], [a, b] = points[points.length - 1], line = Math.max(3, c.canvas.width / 160);
  Object.assign(c, { strokeStyle: color, fillStyle: color, lineWidth: line, lineCap: 'round', lineJoin: 'round' });
  c.beginPath();
  if (tool === 'Cover') { c.fillStyle = '#16181d'; return c.fillRect(x, y, a - x, b - y); }
  if (tool === 'Text') {
    c.font = `600 ${line * 6}px sans-serif`;
    Object.assign(c, { strokeStyle: '#16181d', lineWidth: line });
    c.strokeText(text, x, y);
    return c.fillText(text, x, y);
  }
  if (tool === 'Box') c.rect(x, y, a - x, b - y);
  if (tool === 'Circle') c.ellipse((x + a) / 2, (y + b) / 2, Math.abs(a - x) / 2, Math.abs(b - y) / 2, 0, 0, 7);
  if (tool === 'Pen') { c.moveTo(x, y); points.forEach((p) => c.lineTo(...p)); }
  if (tool === 'Arrow') {
    const way = Math.atan2(b - y, a - x), head = (turn: number) => [a - Math.cos(way + turn) * line * 5, b - Math.sin(way + turn) * line * 5] as const;
    c.moveTo(x, y); c.lineTo(a, b); c.moveTo(...head(0.5)); c.lineTo(a, b); c.lineTo(...head(-0.5));
  }
  c.stroke();
}

/** A photo from the camera or a file, with notes drawn on it. The value is one JPEG as text, at most `maxSize` pixels wide or high. */
export function PhotoNotes({ value, onChange, maxSize = 1280, onlyCamera = false, disabled, ...rest }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null), file = useRef<HTMLInputElement>(null), sent = useRef(''), draft = useRef<Mark | null>(null);
  const [photo, setPhoto] = useState<CanvasImageSource & { width: number; height: number } | null>(null);
  const [marks, setMarks] = useState<Mark[]>([]);
  const [tool, setTool] = useState('Pen'), [color, setColor] = useState(COLORS.Red), [words, setWords] = useState('Look here');
  const [note, setNote] = useState('');

  const show = (list: Mark[]) => {
    const c = canvas.current?.getContext('2d');
    if (!c || !photo) return;
    Object.assign(c.canvas, { width: photo.width, height: photo.height });
    c.drawImage(photo, 0, 0);
    list.forEach((m) => paint(c, m));
  };
  const send = () => { sent.current = canvas.current!.toDataURL('image/jpeg', 0.82); onChange(sent.current); };

  // a value from outside: a photo that was saved before
  useEffect(() => {
    if (value === sent.current) return;
    sent.current = value;
    const image = new Image();
    image.onload = () => { setMarks([]); setPhoto(image); };
    if (value) image.src = value;
    else queueMicrotask(() => setPhoto(null));
  }, [value]);
  useEffect(() => show(marks));

  /** draws a photo smaller, or a quarter turned, and starts with it again */
  const start = (from: CanvasImageSource, width: number, height: number, turned = false) => {
    const c = document.createElement('canvas'), scale = Math.min(1, maxSize / Math.max(width, height)), w = Math.round(width * scale), h = Math.round(height * scale);
    Object.assign(c, turned ? { width: h, height: w } : { width: w, height: h });
    const to = c.getContext('2d')!;
    if (turned) { to.translate(h, 0); to.rotate(Math.PI / 2); }
    to.drawImage(from, 0, 0, w, h);
    setMarks([]); setPhoto(c);
    sent.current = c.toDataURL('image/jpeg', 0.82); onChange(sent.current);
  };
  const open = async (chosen?: File) => {
    if (!chosen) return;
    try { const image = await createImageBitmap(chosen); setNote(''); start(image, image.width, image.height); }
    catch { setNote('This file is not a photo that the browser can open.'); }
  };
  const at = (e: PointerEvent): Point => { const box = canvas.current!.getBoundingClientRect(), k = canvas.current!.width / box.width; return [(e.clientX - box.left) * k, (e.clientY - box.top) * k]; };
  const down = (e: PointerEvent<HTMLCanvasElement>) => {
    if (disabled || !photo || (tool === 'Text' && !words.trim())) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    draft.current = { tool, color, text: words, points: [at(e)] };
    show([...marks, draft.current]);
  };
  const move = (e: PointerEvent) => {
    const mark = draft.current;
    if (!mark) return;
    mark.points = tool === 'Pen' ? [...mark.points, at(e)] : tool === 'Text' ? [at(e)] : [mark.points[0], at(e)];
    show([...marks, mark]);
  };
  const up = () => {
    const mark = draft.current;
    draft.current = null;
    if (mark && (tool === 'Text' || mark.points.length > 1)) { setMarks([...marks, mark]); send(); }
  };
  const undo = () => { const left = marks.slice(0, -1); setMarks(left); show(left); send(); };
  const button = (name: string, act: () => void, off = false) => <button type="button" disabled={disabled || off} onClick={act}>{name}</button>;

  return (
    <div {...rest} role="group" className="photo-notes">
      <input ref={file} type="file" accept="image/*" capture={onlyCamera ? 'environment' : undefined} hidden disabled={disabled} onChange={(e) => { open(e.target.files?.[0]); e.target.value = ''; }} />
      {!photo ? <button type="button" className="take" disabled={disabled} onClick={() => file.current!.click()}>Take or choose a photo</button> : <>
        <div className="tools">
          {Object.entries(TOOLS).map(([name, sign]) => <button key={name} type="button" title={name} aria-label={name} aria-pressed={tool === name} disabled={disabled} onClick={() => setTool(name)}>{sign}</button>)}
          {tool !== 'Cover' && <span>{Object.entries(COLORS).map(([name, c]) => <button key={name} type="button" className="color" title={name} aria-label={name} aria-pressed={color === c} style={{ background: c }} disabled={disabled} onClick={() => setColor(c)} />)}</span>}
        </div>
        {tool === 'Text' && <label>Write this, then press on the photo <input value={words} maxLength={60} disabled={disabled} onChange={(e) => setWords(e.target.value)} /></label>}
        <canvas ref={canvas} role="img" aria-label={`Photo with ${marks.length} new notes`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
        <div className="tools">
          {button('Undo', undo, !marks.length)}
          {button('Turn', () => start(canvas.current!, canvas.current!.width, canvas.current!.height, true))}
          {button('Another photo', () => file.current!.click())}
          {button('Remove', () => { sent.current = ''; setPhoto(null); setMarks([]); onChange(''); })}
        </div>
      </>}
      {note && <p role="alert">{note}</p>}
    </div>
  );
}
