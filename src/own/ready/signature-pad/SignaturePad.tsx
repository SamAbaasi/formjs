import { useEffect, useRef, useState } from 'react';
import type { ComponentProps, PointerEvent } from 'react';
import './signature-pad.css';

type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: string;
  onChange: (value: string) => void;
  penWidth?: number;
  disabled?: boolean;
};

/** Sign with the finger, a pen or the mouse, or type the name. The value is a picture as a data URL (PNG). */
export function SignaturePad({ value, onChange, penWidth = 4, disabled, ...rest }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null), drawn = useRef(''), pen = useRef(false);
  const [name, setName] = useState<string | null>(null);

  // the value came from outside: the form's data, or a reset
  useEffect(() => {
    const c = canvas.current!, g = c.getContext('2d');
    if (!g || value === drawn.current) return;
    drawn.current = value;
    g.clearRect(0, 0, c.width, c.height);
    if (!value.startsWith('data:image/')) return;
    const picture = new Image();
    picture.onload = () => g.drawImage(picture, 0, 0, c.width, c.height);
    picture.src = value;
  }, [value]);

  const give = () => { drawn.current = canvas.current!.toDataURL('image/png'); onChange(drawn.current); };
  const at = (e: PointerEvent) => {
    const c = canvas.current!, box = c.getBoundingClientRect();
    return [((e.clientX - box.left) / box.width) * c.width, ((e.clientY - box.top) / box.height) * c.height] as const;
  };
  const start = (e: PointerEvent) => {
    if (disabled) return;
    const g = canvas.current!.getContext('2d')!;
    canvas.current!.setPointerCapture(e.pointerId);
    pen.current = true;
    Object.assign(g, { lineWidth: penWidth, lineCap: 'round', lineJoin: 'round', strokeStyle: '#1b2a4a' });
    g.beginPath(); g.moveTo(...at(e)); g.lineTo(...at(e)); g.stroke();
  };
  const move = (e: PointerEvent) => { if (!pen.current) return; const g = canvas.current!.getContext('2d')!; g.lineTo(...at(e)); g.stroke(); };
  const end = () => { if (pen.current) { pen.current = false; give(); } };
  const type = (text: string) => {
    const c = canvas.current!, g = c.getContext('2d')!;
    setName(text);
    g.clearRect(0, 0, c.width, c.height);
    if (!text.trim()) { drawn.current = ''; onChange(''); return; }
    Object.assign(g, { font: 'italic 72px "Snell Roundhand", "Segoe Script", cursive', fillStyle: '#1b2a4a', textBaseline: 'middle' });
    g.fillText(text, 40, c.height / 2, c.width - 80);
    give();
  };
  return (
    <div {...rest} role="group" className="signature-pad">
      <canvas ref={canvas} width={640} height={200} onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end} />
      <div>
        {name === null ? <button type="button" disabled={disabled} onClick={() => setName('')}>Type it instead</button>
          : <input type="text" aria-label="Your name" placeholder="Your name" disabled={disabled} value={name} onChange={(e) => type(e.target.value)} />}
        <button type="button" disabled={disabled || !value} onClick={() => { onChange(''); setName(null); }}>Clear</button>
      </div>
    </div>
  );
}
