import type { ComponentProps } from 'react';
import './color-swatches.css';

type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: string;
  onChange: (value: string) => void;
  colors?: string;
  disabled?: boolean;
};

/** One of your colors. "colors" takes them with commas between. */
export function ColorSwatches({ value, onChange, colors = '#e5484d, #f5a524, #30a46c, #0090ff, #8e4ec6', disabled, ...rest }: Props) {
  return (
    <div {...rest} role="group" className="color-swatches">
      {colors.split(',').map((c) => c.trim()).filter(Boolean).map((c) => (
        <button key={c} type="button" aria-label={c} aria-pressed={c === value} disabled={disabled} style={{ background: c }} onClick={() => onChange(c === value ? '' : c)} />
      ))}
    </div>
  );
}
