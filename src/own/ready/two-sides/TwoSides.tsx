import { useEffect, useRef, useState } from 'react';
import type { ComponentProps } from 'react';
import './two-sides.css';

type Sides = { front: string; back: string };
type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: Sides | null;
  onChange: (value: Sides | null) => void;
  backNeeded?: boolean;
  maxSize?: number;
  maxKb?: number;
  disabled?: boolean;
};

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
const read = async (file: Blob, side: number, kb: number) => {
  const image = await createImageBitmap(file), scale = Math.min(1, side / Math.max(image.width, image.height));
  return fit(draw(image, image.width * scale, image.height * scale), kb);
};

/** Front and back of one card or paper. For papers of people, think about an upload to your own store instead. */
export function TwoSides({ value, onChange, backNeeded = true, maxSize = 1280, maxKb = 200, disabled, ...rest }: Props) {
  const [now, setNow] = useState(value), sent = useRef(value);
  // a value from outside; Form.js gives the component's own value back as a copy
  useEffect(() => { if (JSON.stringify(value) !== JSON.stringify(sent.current)) { sent.current = value; setNow(value); } }, [value]);
  const [note, setNote] = useState(''), v = now ?? { front: '', back: '' };
  const set = (part: Partial<Sides>) => { const next = { ...v, ...part }; setNow(next); sent.current = next.front && (next.back || !backNeeded) ? next : null; onChange(sent.current); };
  const open = async (side: keyof Sides, file?: File) => { if (file) try { set({ [side]: await read(file, maxSize, maxKb) }); setNote(''); } catch { setNote('This file is not a photo that the browser can open.'); } };
  const frame = (side: keyof Sides, name: string) => (
    <div>
      <div className="frame">
        {v[side] ? <img src={v[side]} alt={name} /> : <span>{name}</span>}
        <input type="file" accept="image/*" capture="environment" aria-label={`Photo of the ${side}`} disabled={disabled} onChange={(e) => { open(side, e.target.files?.[0]); e.target.value = ''; }} />
      </div>
      {v[side] && <p>Can you read every line? <button type="button" aria-label={`Remove the ${side}`} disabled={disabled} onClick={() => set({ [side]: '' })}>Remove</button></p>}
    </div>
  );
  return (
    <div {...rest} role="group" className="two-sides">
      {frame('front', 'Front')}
      {frame('back', 'Back')}
      {v.front && !v.back && backNeeded && <p className="next" role="status">Now turn it over.</p>}
      {note && <p role="alert" className="wrong">{note}</p>}
    </div>
  );
}
