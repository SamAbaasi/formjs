import type { ComponentProps } from 'react';
import './size-input.css';

type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: Record<string, number> | null;
  onChange: (value: Record<string, number> | null) => void;
  unit?: string;
  depth?: boolean;
  disabled?: boolean;
};

/** Width and height, and depth when it is on. The value is { width, height, depth }. */
export function SizeInput({ value, onChange, unit = 'cm', depth = false, disabled, ...rest }: Props) {
  const set = (side: string, text: string) => {
    const next = { ...value };
    if (text === '') delete next[side]; else next[side] = Number(text);
    onChange(Object.keys(next).length ? next : null);
  };
  return (
    <div {...rest} role="group" className="size-input">
      {['width', 'height', ...(depth ? ['depth'] : [])].map((side, i) => (
        <label key={side}>{i > 0 && <span aria-hidden="true">×</span>}<input type="number" min={0} step="any" placeholder={side} aria-label={side} disabled={disabled} value={value?.[side] ?? ''} onChange={(e) => set(side, e.target.value)} /></label>
      ))}
      <span>{unit}</span>
    </div>
  );
}
