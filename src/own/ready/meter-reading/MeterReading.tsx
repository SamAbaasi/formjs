import { useEffect, useRef, useState } from 'react';
import type { ComponentProps } from 'react';
import './meter-reading.css';

type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: number | null;
  onChange: (value: number | null) => void;
  digits?: number;
  last?: number;
  most?: number;
  unit?: string;
  disabled?: boolean;
};

const nice = (n: number) => n.toLocaleString();

/** A reading, held against the last one. `most` is the largest use you expect; above it the field asks again. */
export function MeterReading({ value, onChange, digits: places = 6, last = 0, most = 0, unit = 'kWh', disabled, ...rest }: Props) {
  const digits = Math.min(12, Math.max(1, Math.round(places)));
  const [now, setNow] = useState(value), sent = useRef(value);
  // a value from outside; Form.js gives the component's own value back as a copy
  useEffect(() => { if (JSON.stringify(value) !== JSON.stringify(sent.current)) { sent.current = value; setNow(value); } }, [value]);
  const set = (text: string) => { const typed = text.replace(/\D/g, '').slice(0, digits), next = typed ? Number(typed) : null; setNow(next); sent.current = next === null || next < last ? null : next; onChange(sent.current); };
  return (
    <div {...rest} role="group" className="meter-reading">
      <div><input type="text" inputMode="numeric" aria-label={`Reading in ${unit}`} placeholder={'0'.repeat(digits)} style={{ width: `calc(${digits} * 1.45em + 14px)` }} disabled={disabled} value={now ?? ''} onChange={(e) => set(e.target.value)} /><span aria-hidden="true">{unit}</span></div>
      {last > 0 && <p>Last time: {nice(last)}{now !== null && now >= last && <>, so <b>{nice(now - last)} {unit}</b> since then</>}</p>}
      {now !== null && now < last && <p role="alert" className="wrong">The reading is below the last one.</p>}
      {most > 0 && now !== null && now - last > most && <p role="alert" className="wrong">That is a lot. Please look again.</p>}
    </div>
  );
}
