import { useState } from 'react';
import type { ComponentProps } from 'react';
import './photo-list.css';

type Photo = { photo: string; note: string };
type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: Photo[];
  onChange: (value: Photo[]) => void;
  most?: number;
  maxSize?: number;
  maxKb?: number;
  onlyCamera?: boolean;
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

/** A few photos, each with a line of text. They are small on purpose: a process variable is no picture archive. */
export function PhotoList({ value, onChange, most = 3, maxSize = 1024, maxKb = 150, onlyCamera = false, disabled, ...rest }: Props) {
  const [note, setNote] = useState('');
  const open = async (files: File[]) => {
    try { const more = await Promise.all(files.slice(0, most - value.length).map((f) => read(f, maxSize, maxKb))); setNote(''); onChange([...value, ...more.map((photo) => ({ photo, note: '' }))]); }
    catch { setNote('This file is not a photo that the browser can open.'); }
  };
  return (
    <div {...rest} role="group" className="photo-list">
      {value.map((p, i) => (
        <div key={i} className="photo">
          <img src={p.photo} alt={p.note || `Photo ${i + 1}`} />
          <input type="text" aria-label={`Note for photo ${i + 1}`} placeholder="What is on it?" disabled={disabled} value={p.note} onChange={(e) => onChange(value.map((x, k) => (k === i ? { ...x, note: e.target.value } : x)))} />
          <button type="button" className="drop" aria-label={`Remove photo ${i + 1}`} disabled={disabled} onClick={() => onChange(value.filter((_, k) => k !== i))}>×</button>
        </div>
      ))}
      {value.length < most && (
        <div className="frame">
          <span>{value.length ? 'One more photo' : 'Take or choose photos'} <small>{value.length} of {most}</small></span>
          <input type="file" accept="image/*" multiple={!onlyCamera} capture={onlyCamera ? 'environment' : undefined} aria-label="Add a photo" disabled={disabled} onChange={(e) => { open([...(e.target.files ?? [])]); e.target.value = ''; }} />
        </div>
      )}
      {note && <p role="alert" className="wrong">{note}</p>}
    </div>
  );
}
