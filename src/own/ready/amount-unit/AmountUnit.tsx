import { useState } from 'react';
import type { ComponentProps } from 'react';
import './amount-unit.css';

type Option = { value: string; label: string };
type Amount = { amount: number; unit: string };
type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: Amount | null;
  onChange: (value: Amount | null) => void;
  options: Option[];
  least?: number;
  disabled?: boolean;
};

/** A number together with its unit, such as 12.5 kg. */
export function AmountUnit({ value, onChange, options, least = 0, disabled, ...rest }: Props) {
  const [picked, setPicked] = useState(''), unit = value?.unit ?? (picked || options[0]?.value || '');
  return (
    <div {...rest} role="group" className="amount-unit">
      <input type="number" aria-label="Amount" min={least} step="any" placeholder="0" disabled={disabled} value={value?.amount ?? ''} onChange={(e) => onChange(e.target.value === '' ? null : { amount: Math.max(least, Number(e.target.value)), unit })} />
      <select aria-label="Unit" disabled={disabled} value={unit} onChange={(e) => { setPicked(e.target.value); if (value) onChange({ ...value, unit: e.target.value }); }}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );
}
