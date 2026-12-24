import { useEffect, useRef, useState } from 'react';
import type { ComponentProps } from 'react';
import './photo-redact.css';

type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: string;
  onChange: (value: string) => void;
  needed?: boolean;
  maxSize?: number;
  maxKb?: number;
  disabled?: boolean;
};

type Bar = { x: number; y: number; w: number; h: number };
const load = (url: string) => new Promise<HTMLImageElement>((done, failed) => { const image = new Image(); image.onload = () => done(image); image.onerror = failed; image.src = url; });
const inside = (n: number, most = 1) => Math.min(most, Math.max(0, n));
/** a picture as JPEG text, made smaller until it fits */
const fit = (from: HTMLCanvasElement, kb: number): string => {
  const url = from.toDataURL('image/jpeg', 0.75);
  if (url.length * 0.75 < kb * 1024 || from.width < 200) return url;
  return fit(draw(from, from.width * 0.8, from.height * 0.8), kb);
};
const draw = (image: CanvasImageSource, width: number, height: number) => {
  const c = Object.assign(document.createElement('canvas'), { width: Math.round(width), height: Math.round(height) });
  c.getContext('2d')!.drawImage(image, 0, 0, c.width, c.height);
  return c;
};

/** Black bars over what nobody should see. They are painted into the picture, and only that picture is kept. With `needed` the value stays empty until something is covered. */
export function PhotoRedact({ value, onChange, needed = false, maxSize = 1280, maxKb = 200, disabled, ...rest }: Props) {
  const [photo, setPhoto] = useState<HTMLImageElement | null>(null), [bars, setBars] = useState<Bar[]>([]), [note, setNote] = useState('');
  const sent = useRef(''), area = useRef<HTMLDivElement>(null), from = useRef<{ x: number; y: number } | null>(null);
  // a photo from a file has an address in the browser: given back when another one comes
  useEffect(() => () => { if (photo?.src.startsWith('blob:')) URL.revokeObjectURL(photo.src); }, [photo]);
  // a value from outside: a photo that was saved before
  useEffect(() => {
    if (value === sent.current) return;
    sent.current = value;
    if (value) load(value).then((image) => { setPhoto(image); setBars([]); }).catch(() => {});
    else queueMicrotask(() => setPhoto(null));
  }, [value]);
  const keep = (image: HTMLImageElement, list: Bar[]) => {
    const scale = Math.min(1, maxSize / Math.max(image.naturalWidth, image.naturalHeight)), c = draw(image, image.naturalWidth * scale, image.naturalHeight * scale), to = c.getContext('2d')!;
    to.fillStyle = '#16181d';
    list.forEach((b) => to.fillRect(b.x * c.width, b.y * c.height, b.w * c.width, b.h * c.height));
    sent.current = needed && !list.length ? '' : fit(c, maxKb);
    onChange(sent.current);
  };
  const set = (list: Bar[]) => { setBars(list); if (photo) keep(photo, list); };
  const open = async (file?: File) => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    try { const image = await load(url); setPhoto(image); setBars([]); setNote(''); keep(image, []); } catch { URL.revokeObjectURL(url); setNote('This file is not a photo that the browser can open.'); }
  };
  const at = (e: { clientX: number; clientY: number }) => { const box = area.current!.getBoundingClientRect(); return { x: inside((e.clientX - box.left) / box.width), y: inside((e.clientY - box.top) / box.height) }; };
  const drag = (e: { clientX: number; clientY: number }) => { const a = from.current!, b = at(e); return [...bars.slice(0, -1), { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) }]; };
  const percent = (n: number) => `${n * 100}%`;
  return (
    <div {...rest} role="group" className="photo-redact">
      {photo ? <>
        <div ref={area} className="area" onPointerDown={(e) => { if (disabled) return; from.current = at(e); e.currentTarget.setPointerCapture(e.pointerId); setBars([...bars, { ...from.current, w: 0, h: 0 }]); }}
          onPointerMove={(e) => { if (from.current) setBars(drag(e)); }} onPointerUp={(e) => { if (!from.current) return; const list = drag(e); from.current = null; set(list.filter((b) => b.w > 0.01 && b.h > 0.01)); }}>
          <img src={photo.src} alt="The photo" draggable={false} />
          {bars.map((b, i) => <button key={i} type="button" aria-label={`Bar ${i + 1}: arrow keys move it, with Shift they change its size`} style={{ left: percent(b.x), top: percent(b.y), width: percent(b.w), height: percent(b.h) }} disabled={disabled} onKeyDown={(e) => {
            const by = { ArrowLeft: [-0.02, 0], ArrowRight: [0.02, 0], ArrowUp: [0, -0.02], ArrowDown: [0, 0.02] }[e.key];
            if (!by) return;
            e.preventDefault();
            const next = e.shiftKey ? { ...b, w: Math.max(0.03, inside(b.w + by[0], 1 - b.x)), h: Math.max(0.03, inside(b.h + by[1], 1 - b.y)) } : { ...b, x: inside(b.x + by[0], 1 - b.w), y: inside(b.y + by[1], 1 - b.h) };
            set(bars.map((x, k) => (k === i ? next : x)));
          }} />)}
        </div>
        <p>
          <button type="button" disabled={disabled} onClick={() => set([...bars, { x: 0.35, y: 0.4, w: 0.3, h: 0.12 }])}>Add a bar</button>
          <button type="button" disabled={disabled || !bars.length} onClick={() => set(bars.slice(0, -1))}>Undo</button>
          <button type="button" disabled={disabled} onClick={() => { sent.current = ''; setPhoto(null); setBars([]); onChange(''); }}>Remove</button>
          <span role="status">{bars.length ? '' : needed ? 'Cover at least one part.' : 'Pull over a part to cover it.'}</span>
        </p>
      </> : <div className="frame"><span>Take or choose a photo</span><input type="file" accept="image/*" aria-label="Take or choose a photo" disabled={disabled} onChange={(e) => { open(e.target.files?.[0]); e.target.value = ''; }} /></div>}
      {note && <p role="alert" className="wrong">{note}</p>}
    </div>
  );
}
