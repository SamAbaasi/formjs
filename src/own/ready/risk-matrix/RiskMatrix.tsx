import type { ComponentProps } from 'react';
import './risk-matrix.css';

type Risk = { likelihood: number; impact: number; score: number };
type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: Risk | null;
  onChange: (value: Risk | null) => void;
  size?: number;
  middleFrom?: number;
  highFrom?: number;
  disabled?: boolean;
};

/** One press sets how likely and how bad. The score is one times the other. */
export function RiskMatrix({ value, onChange, size = 5, middleFrom = 6, highFrom = 15, disabled, ...rest }: Props) {
  const steps = Array.from({ length: Math.min(6, Math.max(2, size)) }, (_, i) => i + 1), level = (score: number) => (score >= highFrom ? 'high' : score >= middleFrom ? 'middle' : 'low');
  return (
    <div {...rest} role="group" className="risk-matrix">
      <table>
        <tbody>
          {[...steps].reverse().map((likelihood) => (
            <tr key={likelihood}>
              <th scope="row">{likelihood}</th>
              {steps.map((impact) => {
                const score = likelihood * impact, on = value?.likelihood === likelihood && value.impact === impact;
                return <td key={impact}><button type="button" className={level(score)} aria-label={`${score}, ${level(score)}: likelihood ${likelihood}, impact ${impact}`} aria-pressed={on} disabled={disabled} onClick={() => onChange(on ? null : { likelihood, impact, score })}>{score}</button></td>;
              })}
            </tr>
          ))}
          <tr><td />{steps.map((impact) => <th key={impact} scope="col">{impact}</th>)}</tr>
        </tbody>
      </table>
      <p role="status">{value ? <>Score <b>{value.score}</b>, {level(value.score)}: likelihood {value.likelihood}, impact {value.impact}</> : 'Likelihood goes up, impact goes to the right.'}</p>
    </div>
  );
}
