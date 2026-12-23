import type { ComponentProps } from 'react';
import './person-name.css';

type Name = { title?: string; given: string; middle?: string; family: string };
type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: Name | null;
  onChange: (value: Name | null) => void;
  withTitle?: boolean;
  withMiddle?: boolean;
  familyFirst?: boolean;
  disabled?: boolean;
};

/** Given name and family name. There is no rule about letters: hyphens, spaces and every script are kept. */
export function PersonName({ value, onChange, withTitle = false, withMiddle = false, familyFirst = false, disabled, ...rest }: Props) {
  const set = (part: keyof Name, text: string) => {
    const next = { given: '', family: '', ...value, [part]: text };
    onChange(Object.values(next).some((t) => t.trim()) ? next : null);
  };
  const box = (part: keyof Name, label: string, auto: string) => <label key={part} className={part}>{label}<input type="text" autoComplete={auto} disabled={disabled} value={value?.[part] ?? ''} onChange={(e) => set(part, e.target.value)} /></label>;
  const names = [box('given', 'Given name', 'given-name'), withMiddle && box('middle', 'Middle name', 'additional-name'), box('family', 'Family name', 'family-name')];
  return (
    <div {...rest} role="group" className="person-name">
      {withTitle && box('title', 'Title', 'honorific-prefix')}
      {familyFirst ? names.reverse() : names}
    </div>
  );
}
