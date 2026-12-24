import { useEffect, useRef, useState } from 'react';
import type { ComponentProps } from 'react';
import './photo-crop.css';

type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: string;
  onChange: (value: string) => void;
  shape?: 'free' | 'square' | 'card';
  maxSize?: number;
  maxKb?: number;
  disabled?: boolean;
};

type Frame = { left: number; top: number; right: number; bottom: number };
const FULL: Frame = { left: 0, top: 0, right: 1, bottom: 1 }, SHAPES = { free: 0, square: 1, card: 1.586 };
const CORNERS = [['left', 'top'], ['right', 'top'], ['left', 'bottom'], ['right', 'bottom']] as const;
const load = (url: string) => new Promise<HTMLImageElement>((done, failed) => { const image = new Image(); image.onload = () => done(image); image.onerror = failed; image.src = url; });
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

/** Cut a photo to its part that counts, and turn it upright. Only the cut picture is kept. */
export function PhotoCrop({ value, onChange, shape = 'free', maxSize = 1280, maxKb = 200, disabled, ...rest }: Props) {
  const [photo, setPhoto] = useState<HTMLImageElement | null>(null), [frame, setFrame] = useState(FULL), [note, setNote] = useState('');
  const sent = useRef(''), area = useRef<HTMLDivElement>(null), held = useRef<(typeof CORNERS)[number] | null>(null);
  // a photo from a file has an address in the browser: given back when another one comes
  useEffect(() => () => { if (photo?.src.startsWith('blob:')) URL.revokeObjectURL(photo.src); }, [photo]);
  // a value from outside: a photo that was saved before
  useEffect(() => {
    if (value === sent.current) return;
    sent.current = value;
    if (value) load(value).then((image) => { setPhoto(image); setFrame(FULL); }).catch(() => {});
    else queueMicrotask(() => setPhoto(null));
  }, [value]);
  const cut = (image: HTMLImageElement, f: Frame) => {
    const w = image.naturalWidth * (f.right - f.left), h = image.naturalHeight * (f.bottom - f.top), scale = Math.min(1, maxSize / Math.max(w, h));
    const c = Object.assign(document.createElement('canvas'), { width: Math.round(w * scale), height: Math.round(h * scale) });
    c.getContext('2d')!.drawImage(image, image.naturalWidth * f.left, image.naturalHeight * f.top, w, h, 0, 0, c.width, c.height);
    sent.current = fit(c, maxKb);
    onChange(sent.current);
  };
  const start = (image: HTMLImageElement) => {
    const w = image.naturalWidth, h = image.naturalHeight, ratio = SHAPES[shape], wide = ratio ? Math.min(1, (h * ratio) / w) : 1, high = ratio ? Math.min(1, w / ratio / h) : 1;
    const f = { left: (1 - wide) / 2, right: (1 + wide) / 2, top: (1 - high) / 2, bottom: (1 + high) / 2 };
    setPhoto(image); setFrame(f); cut(image, f);
  };
  const open = async (file?: File) => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    try { start(await load(url)); setNote(''); } catch { URL.revokeObjectURL(url); setNote('This file is not a photo that the browser can open.'); }
  };
  /** moves one corner; the one across from it stays */
  const pull = ([x, y]: (typeof CORNERS)[number], toX: number, toY: number) => {
    const ratio = SHAPES[shape], keepX = x === 'left' ? frame.right : frame.left, keepY = y === 'top' ? frame.bottom : frame.top, roomX = x === 'left' ? keepX : 1 - keepX, roomY = y === 'top' ? keepY : 1 - keepY;
    let wide = Math.min(roomX, Math.max(0.08, x === 'left' ? keepX - toX : toX - keepX)), high = Math.min(roomY, Math.max(0.08, y === 'top' ? keepY - toY : toY - keepY));
    if (ratio) { const k = photo!.naturalWidth / photo!.naturalHeight / ratio; high = Math.min(roomY, wide * k); wide = high / k; }
    const next = { ...frame, [x]: x === 'left' ? keepX - wide : keepX + wide, [y]: y === 'top' ? keepY - high : keepY + high };
    setFrame(next);
    return next;
  };
  const turn = async () => {
    const c = Object.assign(document.createElement('canvas'), { width: photo!.naturalHeight, height: photo!.naturalWidth }), to = c.getContext('2d')!;
    to.translate(c.width, 0); to.rotate(Math.PI / 2); to.drawImage(photo!, 0, 0);
    start(await load(c.toDataURL('image/jpeg', 0.92)));
  };
  const percent = (n: number) => `${n * 100}%`;
  return (
    <div {...rest} role="group" className="photo-crop">
      {photo ? <>
        <div ref={area} className="area" onPointerMove={(e) => { if (!held.current) return; const box = area.current!.getBoundingClientRect(); pull(held.current, (e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height); }} onPointerUp={() => { if (held.current) cut(photo, frame); held.current = null; }}>
          <img src={photo.src} alt="The whole photo" draggable={false} />
          {!disabled && <div className="cut" style={{ left: percent(frame.left), top: percent(frame.top), right: percent(1 - frame.right), bottom: percent(1 - frame.bottom) }}>
            {CORNERS.map((corner) => <button key={corner.join()} type="button" className={corner.join(' ')} aria-label={`Corner ${corner[1]} ${corner[0]}: move it with the arrow keys`} onPointerDown={(e) => { held.current = corner; area.current!.setPointerCapture(e.pointerId); }} onKeyDown={(e) => {
              const by = { ArrowLeft: [-0.02, 0], ArrowRight: [0.02, 0], ArrowUp: [0, -0.02], ArrowDown: [0, 0.02] }[e.key];
              if (by) { e.preventDefault(); cut(photo, pull(corner, frame[corner[0]] + by[0], frame[corner[1]] + by[1])); }
            }} />)}
          </div>}
        </div>
        <p><button type="button" disabled={disabled} onClick={turn}>Turn</button><button type="button" disabled={disabled} onClick={() => { sent.current = ''; setPhoto(null); onChange(''); }}>Remove</button></p>
      </> : <div className="frame"><span>Take or choose a photo</span><input type="file" accept="image/*" aria-label="Take or choose a photo" disabled={disabled} onChange={(e) => { open(e.target.files?.[0]); e.target.value = ''; }} /></div>}
      {note && <p role="alert" className="wrong">{note}</p>}
    </div>
  );
}
