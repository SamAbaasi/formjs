/** The Practice tab: pick a task, write the FEEL, see which cases pass. */
import { useEffect, useMemo, useState } from 'react';
import { FeelEditorBox, FeelSnippets, type FeelEditorApi } from './FeelEditorBox';
import { CHALLENGES, explainCase, grade, markSolved, solvedIds, type Challenge } from './practice';
import { USES } from './playground';

export function PracticePanel(props: {
  challenge: Challenge; body: string; setBody: (b: string) => void; variables: string[];
  pick: (c: Challenge) => void; loadCase: (data: Record<string, unknown>) => void; api: React.RefObject<FeelEditorApi | null>;
}) {
  const { challenge: c, body } = props;
  const [solved, setSolved] = useState(solvedIds);
  const [hints, setHints] = useState(0);
  const result = useMemo(() => grade(c, body), [c, body]);
  const firstWrong = result.cases.find((x) => !x.pass);
  const next = CHALLENGES[(CHALLENGES.indexOf(c) + 1) % CHALLENGES.length];

  useEffect(() => setHints(0), [c]);
  useEffect(() => { if (result.done) setSolved(markSolved(c.id)); }, [result.done, c]);

  return (
    <div className="feel-practice" data-testid="feel-practice">
      <div className="feel-dots" role="group" aria-label="Tasks">
        {CHALLENGES.map((x, i) => (
          <button key={x.id} type="button" className={(solved.includes(x.id) ? 'solved ' : '') + (x === c ? 'on' : '')} aria-current={x === c ? 'step' : undefined}
            aria-label={`Task ${i + 1}: ${x.title}${solved.includes(x.id) ? ' (solved)' : ''}`} title={x.title} onClick={() => props.pick(x)} data-testid={`feel-task-${x.id}`}>{solved.includes(x.id) ? '✓' : i + 1}</button>
        ))}
        <span className="small" data-testid="feel-solved">{solved.length} of {CHALLENGES.length} solved</span>
      </div>
      <h3>{c.title} <span className="feel-level">{['Easy', 'Medium', 'Hard'][c.level - 1]} · {USES.find((u) => u.id === c.use)!.label}</span></h3>
      <p className="feel-task" data-testid="feel-task">{c.task}</p>
      <div className="feel-editor-wrap">
        <span className="feel-eq" aria-hidden="true">=</span>
        <FeelEditorBox value={body} onChange={props.setBody} variables={props.variables} label="FEEL expression" api={props.api} placeholder="write your rule" />
      </div>
      <FeelSnippets api={props.api} />
      <div className={'feel-grade' + (result.done ? ' done' : '')} role="status" data-testid="feel-grade">
        <span className="feel-meter" aria-hidden="true">{result.cases.map((x, i) => <i key={i} className={x.pass ? 'ok' : ''} />)}</span>
        <b>{result.done ? 'Solved.' : `${result.passed} of ${result.cases.length} cases pass.`}</b>{' '}
        {result.done ? c.why : body.trim() && firstWrong ? explainCase(c, firstWrong) : 'Write a rule: it is checked while you type.'}
      </div>
      {hints > 0 && !result.done && <ul className="feel-hints" data-testid="feel-hints">{c.hints.slice(0, hints).map((h) => <li key={h}>{h}</li>)}</ul>}
      <div className="feel-row-actions">
        {result.done ? <button type="button" className="btn primary" onClick={() => props.pick(next)} data-testid="feel-next">Next: {next.title}</button> : (
          <>
            {hints < c.hints.length && <button type="button" className="btn" onClick={() => setHints((n) => n + 1)} data-testid="feel-hint">{hints ? 'Another hint' : 'Hint'}</button>}
            {body.trim() && firstWrong && <button type="button" className="btn" onClick={() => props.loadCase(firstWrong.data)} data-testid="feel-load-case">Put this case in the form</button>}
            <button type="button" className="btn" onClick={() => props.setBody(c.solution)} data-testid="feel-solution">Show a solution</button>
          </>
        )}
      </div>
    </div>
  );
}
