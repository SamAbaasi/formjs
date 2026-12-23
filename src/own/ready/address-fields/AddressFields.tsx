import type { ComponentProps } from 'react';
import './address-fields.css';

type Address = { street: string; more: string; postcode: string; city: string; country: string };
type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: Address | null;
  onChange: (value: Address | null) => void;
  secondLine?: boolean;
  withCountry?: boolean;
  disabled?: boolean;
};

const EMPTY: Address = { street: '', more: '', postcode: '', city: '', country: '' };

/** One address in one value. The browser can fill it in, because each box has its usual name. */
export function AddressFields({ value, onChange, secondLine = true, withCountry = true, disabled, ...rest }: Props) {
  const set = (part: keyof Address, text: string) => {
    const next = { ...EMPTY, ...value, [part]: part === 'postcode' ? text.toUpperCase() : text };
    onChange(Object.values(next).some((t) => t.trim()) ? next : null);
  };
  const box = (part: keyof Address, label: string, auto: string) => <label className={part}>{label}<input type="text" autoComplete={auto} disabled={disabled} value={value?.[part] ?? ''} onChange={(e) => set(part, e.target.value)} /></label>;
  return (
    <div {...rest} role="group" className="address-fields">
      {box('street', 'Street and number', 'address-line1')}
      {secondLine && box('more', 'Floor, door or company', 'address-line2')}
      {box('postcode', 'Postal code', 'postal-code')}
      {box('city', 'City', 'address-level2')}
      {withCountry && box('country', 'Country', 'country-name')}
    </div>
  );
}
