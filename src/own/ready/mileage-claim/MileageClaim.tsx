import { useState } from 'react';
import type { ComponentProps } from 'react';
import './mileage-claim.css';

type Trip = { distance: number; back: boolean; rate: number; amount: number };
type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: Trip | null;
  onChange: (value: Trip | null) => void;
  rate?: number;
  unit?: 'km' | 'miles';
  currency?: string;
  disabled?: boolean;
};

/** A distance times the rate. With "and back" it counts twice. */
export function MileageClaim({ value, onChange, rate = 0.3, unit = 'km', currency = 'EUR', disabled, ...rest }: Props) {
  const [back, setBack] = useState(false), both = value?.back ?? back;
  const set = (distance: number, twice: boolean) => { setBack(twice); onChange(distance > 0 ? { distance, back: twice, rate, amount: Math.round(distance * (twice ? 2 : 1) * rate * 100) / 100 } : null); };
  return (
    <div {...rest} role="group" className="mileage-claim">
      <input type="number" aria-label={`Distance in ${unit}`} min={0} step="any" placeholder="0" disabled={disabled} value={value?.distance ?? ''} onChange={(e) => set(Number(e.target.value), both)} />
      <span aria-hidden="true">{unit}</span>
      <label><input type="checkbox" disabled={disabled} checked={both} onChange={(e) => set(value?.distance ?? 0, e.target.checked)} />and back</label>
      {value && <p role="status">{value.distance * (value.back ? 2 : 1)} {unit} × {value.rate} = <b>{value.amount.toFixed(2)} {currency}</b></p>}
    </div>
  );
}
