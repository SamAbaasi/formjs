import { useId } from 'react';
import type { ComponentProps } from 'react';
import './question-table.css';

type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: Record<string, string> | null;
  onChange: (value: Record<string, string>) => void;
  questions?: string;
  answers?: string;
  disabled?: boolean;
};

const list = (text: string) => text.split(',').map((t) => t.trim()).filter(Boolean);

/** The same answers for several questions. The value has one entry per question. */
export function QuestionTable({ value, onChange, questions = 'Delivery, Price, Service', answers = 'Bad, Fair, Good', disabled, ...rest }: Props) {
  const name = useId();
  return (
    <div {...rest} role="group" className="question-table">
      <table>
        <thead><tr><td />{list(answers).map((a) => <th key={a} scope="col">{a}</th>)}</tr></thead>
        <tbody>
          {list(questions).map((q) => (
            <tr key={q}>
              <th scope="row">{q}</th>
              {list(answers).map((a) => <td key={a}><input type="radio" name={name + q} aria-label={q + ': ' + a} disabled={disabled} checked={value?.[q] === a} onChange={() => onChange({ ...value, [q]: a })} /></td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
