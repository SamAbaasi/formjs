import type { ComponentProps } from 'react';
import './on-off-switch.css';

type Props = Omit<ComponentProps<'button'>, 'value' | 'onChange'> & {
  value: boolean;
  onChange: (value: boolean) => void;
  onLabel?: string;
  offLabel?: string;
  disabled?: boolean;
};

export function OnOffSwitch({ value, onChange, onLabel = 'On', offLabel = 'Off', disabled, ...rest }: Props) {
  return (
    <div className="on-off-switch">
      <button {...rest} type="button" role="switch" aria-checked={value} disabled={disabled} onClick={() => onChange(!value)} />
      <span aria-hidden="true">{value ? onLabel : offLabel}</span>
    </div>
  );
}
