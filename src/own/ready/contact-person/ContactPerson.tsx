import { useState } from 'react';
import type { ComponentProps } from 'react';
import './contact-person.css';

type Person = { name: string; role: string; phone: string; email: string };
type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: Person | null;
  onChange: (value: Person | null) => void;
  withRole?: boolean;
  disabled?: boolean;
};

const EMPTY: Person = { name: '', role: '', phone: '', email: '' };

/** Who to call or write to. */
export function ContactPerson({ value, onChange, withRole = true, disabled, ...rest }: Props) {
  const [left, setLeft] = useState(true);
  const set = (part: keyof Person, text: string) => {
    const next = { ...EMPTY, ...value, [part]: text };
    onChange(Object.values(next).some((t) => t.trim()) ? next : null);
  };
  const box = (part: keyof Person, label: string, type: string, auto: string) => <label>{label}<input type={type} autoComplete={auto} disabled={disabled} value={value?.[part] ?? ''} onFocus={() => setLeft(false)} onBlur={() => setLeft(true)} onChange={(e) => set(part, e.target.value)} /></label>;
  return (
    <div {...rest} role="group" className="contact-person">
      {box('name', 'Name', 'text', 'name')}
      {withRole && box('role', 'Role', 'text', 'organization-title')}
      {box('phone', 'Phone', 'tel', 'tel')}
      {box('email', 'Email', 'email', 'email')}
      {left && value && !value.phone && !value.email && <p>Add a phone number or an email address.</p>}
      {left && value?.email && !/^\S+@\S+\.\S+$/.test(value.email) && <p role="alert" className="wrong">This email address is not complete.</p>}
    </div>
  );
}
