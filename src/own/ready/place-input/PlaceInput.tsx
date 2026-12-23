import { useState } from 'react';
import type { ComponentProps } from 'react';
import './place-input.css';

type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: Record<string, number> | null;
  onChange: (value: Record<string, number> | null) => void;
  disabled?: boolean;
};

/** The value is { lat, lng }. The browser asks the reader before it gives the place. */
export function PlaceInput({ value, onChange, disabled, ...rest }: Props) {
  const [note, setNote] = useState('');
  const find = () => {
    setNote('Looking for it…');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => { setNote('Right to about ' + Math.round(coords.accuracy) + ' m'); onChange({ lat: Number(coords.latitude.toFixed(5)), lng: Number(coords.longitude.toFixed(5)) }); },
      () => setNote('The browser did not give a place. Type it instead.'), { timeout: 10000 });
  };
  const set = (side: string, text: string) => { const next = { ...value }; if (text === '') delete next[side]; else next[side] = Number(text); onChange(Object.keys(next).length ? next : null); };
  return (
    <div {...rest} role="group" className="place-input">
      <button type="button" disabled={disabled} onClick={find}>Use where I am</button>
      {[['lat', 'Latitude'], ['lng', 'Longitude']].map(([side, label]) => <input key={side} type="number" step="any" aria-label={label} placeholder={label} disabled={disabled} value={value?.[side] ?? ''} onChange={(e) => set(side, e.target.value)} />)}
      <p role="status">{note}</p>
    </div>
  );
}
