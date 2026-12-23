import { useState } from 'react';
import type { ComponentProps } from 'react';
import './photo-input.css';

type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: string;
  onChange: (value: string) => void;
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

/** One photo from the camera or a file, made small before it is kept. The value is a JPEG as text. */
export function PhotoInput({ value, onChange, maxSize = 1280, maxKb = 200, onlyCamera = false, disabled, ...rest }: Props) {
  const [note, setNote] = useState('');
  const open = async (file?: File) => { if (file) try { onChange(await read(file, maxSize, maxKb)); setNote(''); } catch { setNote('This file is not a photo that the browser can open.'); } };
  return (
    <div {...rest} role="group" className="photo-input">
      <div className="frame">
        {value ? <img src={value} alt="The photo" /> : <span>Take or choose a photo</span>}
        <input type="file" accept="image/*" capture={onlyCamera ? 'environment' : undefined} aria-label={value ? 'Another photo' : 'Take or choose a photo'} disabled={disabled} onChange={(e) => { open(e.target.files?.[0]); e.target.value = ''; }} />
      </div>
      {value && <p>{value.startsWith('data:image/jpeg') && <span>{Math.round((value.length * 0.75) / 1024)} kB. </span>}Press on it for another one.<button type="button" disabled={disabled} onClick={() => onChange('')}>Remove</button></p>}
      {note && <p role="alert" className="wrong">{note}</p>}
    </div>
  );
}
