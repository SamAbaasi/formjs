import { useEffect, useRef, useState } from 'react';
import type { ComponentProps } from 'react';
import './before-after.css';

type Pair = { before: string; after: string };
type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: Pair | null;
  onChange: (value: Pair | null) => void;
  bothNeeded?: boolean;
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

/** The same place before and after the work, with a line to pull between the two. */
export function BeforeAfter({ value, onChange, bothNeeded = true, maxSize = 1024, maxKb = 150, disabled, ...rest }: Props) {
  const [now, setNow] = useState(value), sent = useRef(value);
  // a value from outside; Form.js gives the component's own value back as a copy
  useEffect(() => { if (JSON.stringify(value) !== JSON.stringify(sent.current)) { sent.current = value; setNow(value); } }, [value]);
  const [note, setNote] = useState(''), [line, setLine] = useState(50), v = now ?? { before: '', after: '' };
  const set = (part: Partial<Pair>) => { const next = { ...v, ...part }; setNow(next); sent.current = next.before && (next.after || !bothNeeded) ? next : null; onChange(sent.current); };
  const open = async (time: keyof Pair, file?: File) => { if (file) try { set({ [time]: await read(file, maxSize, maxKb) }); setNote(''); } catch { setNote('This file is not a photo that the browser can open.'); } };
  const frame = (time: keyof Pair, name: string) => (
    <div className="frame">
      {v[time] && <img src={v[time]} alt={name} />}<span>{name}</span>
      <input type="file" accept="image/*" capture="environment" aria-label={`Photo ${time} the work`} disabled={disabled} onChange={(e) => { open(time, e.target.files?.[0]); e.target.value = ''; }} />
    </div>
  );
  return (
    <div {...rest} role="group" className="before-after">
      {frame('before', 'Before')}
      {frame('after', 'After')}
      {v.before && v.after && (
        <div className="both">
          <img src={v.before} alt="Before" />
          <img src={v.after} alt="After" style={{ clipPath: `inset(0 0 0 ${line}%)` }} />
          <i style={{ left: `${line}%` }} />
          <input type="range" aria-label="Pull between before and after" min={0} max={100} value={line} onChange={(e) => setLine(Number(e.target.value))} />
        </div>
      )}
      {note && <p role="alert" className="wrong">{note}</p>}
    </div>
  );
}
