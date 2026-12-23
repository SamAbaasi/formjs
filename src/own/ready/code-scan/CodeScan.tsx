import { useEffect, useRef, useState } from 'react';
import type { ComponentProps } from 'react';
import './code-scan.css';

type Props = Omit<ComponentProps<'input'>, 'value' | 'onChange'> & {
  value: string;
  onChange: (value: string) => void;
  formats?: string;
  disabled?: boolean;
};

// not in every browser yet: without it the reader types the code
type Reader = { detect: (from: HTMLVideoElement) => Promise<{ rawValue: string }[]> };
const CodeReader = (globalThis as { BarcodeDetector?: new (about: { formats: string[] }) => Reader }).BarcodeDetector;

/** A barcode or QR code, read by the camera or typed. The pictures stay in the browser. */
export function CodeScan({ value, onChange, formats = 'qr_code, ean_13, code_128', disabled, ...rest }: Props) {
  const video = useRef<HTMLVideoElement>(null), give = useRef(onChange), [on, setOn] = useState(false), [note, setNote] = useState('');
  useEffect(() => { give.current = onChange; });
  useEffect(() => {
    if (!on || !CodeReader) return;
    const reader = new CodeReader({ formats: formats.split(',').map((f) => f.trim()) });
    let over = false, timer = 0, camera: MediaStream | undefined;
    const look = async () => {
      const found = video.current ? (await reader.detect(video.current).catch(() => []))[0] : undefined;
      if (over) return;
      if (!found) { timer = window.setTimeout(look, 200); return; }
      give.current(found.rawValue);
      setOn(false);
    };
    const start = async () => {
      camera = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      if (over || !video.current) return camera.getTracks().forEach((t) => t.stop());
      video.current.srcObject = camera;
      await video.current.play();
      look();
    };
    start().catch(() => { if (!over) { setNote('The camera cannot be used here. Type the code.'); setOn(false); } });
    return () => { over = true; clearTimeout(timer); camera?.getTracks().forEach((t) => t.stop()); };
  }, [on, formats]);
  return (
    <div className="code-scan" onKeyDown={(e) => { if (e.key === 'Escape') setOn(false); }}>
      <div>
        <input {...rest} type="text" autoComplete="off" spellCheck={false} placeholder={CodeReader ? 'Scan or type' : 'Type the code'} disabled={disabled} value={value} onChange={(e) => onChange(e.target.value)} />
        {CodeReader && <button type="button" disabled={disabled} onClick={() => { setNote(''); setOn(!on); }}>{on ? 'Stop' : 'Scan'}</button>}
      </div>
      {on && !disabled && <video ref={video} muted playsInline aria-label="Camera" />}
      {note && <p role="alert">{note}</p>}
    </div>
  );
}
