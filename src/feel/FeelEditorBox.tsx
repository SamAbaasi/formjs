/**
 * The FEEL editor that Camunda's own tools use (@bpmn-io/feel-editor, CodeMirror): syntax
 * colours, bracket matching, autocomplete for the context's names and FEEL's built-in
 * functions. The text is the body of the expression, without the leading "=".
 */
import { useEffect, useRef, type RefObject } from 'react';
import FeelEditor from '@bpmn-io/feel-editor';
import { EditorView } from '@codemirror/view';

export interface FeelEditorApi {
  /** put text at the cursor; the cursor ends `back` characters before its end */
  insert: (text: string, back?: number) => void;
}

export function FeelEditorBox(props: { value: string; onChange: (body: string) => void; variables: string[]; label: string; testid?: string; placeholder?: string; api?: RefObject<FeelEditorApi | null> }) {
  const host = useRef<HTMLDivElement>(null);
  const editor = useRef<any>(null);
  const onChange = useRef(props.onChange);
  onChange.current = props.onChange;
  const last = useRef(props.value);

  useEffect(() => {
    // keep the node: React clears refs before cleanup runs (StrictMode mounts twice in dev)
    const container = host.current!;
    editor.current = new FeelEditor({
      container,
      value: props.value,
      onChange: (v: string) => {
        last.current = v;
        onChange.current(v);
      },
      variables: props.variables.map((name) => ({ name })),
      extensions: [EditorView.lineWrapping],
      contentAttributes: { 'aria-label': props.label, 'data-testid': props.testid || 'feel-input' },
      placeholder: props.placeholder || 'priority = "critical"'
    });
    if (props.api) props.api.current = {
      insert: (text, back = 0) => {
        const view: EditorView | undefined = editor.current?._cmEditor;
        if (!view) return;
        const { from, to } = view.state.selection.main;
        const before = view.state.sliceDoc(Math.max(0, from - 1), from);
        const pad = before && !/[\s([]/.test(before) ? ' ' : '';
        view.dispatch({ changes: { from, to, insert: pad + text }, selection: { anchor: from + pad.length + text.length - back } });
        view.focus();
      }
    };
    return () => {
      // FeelEditor has no destroy(); its CodeMirror view does (removes its DOM and listeners)
      editor.current?._cmEditor?.destroy();
      editor.current = null;
      if (props.api) props.api.current = null;
      container.innerHTML = '';
    };
  }, []);

  // Text set from outside (an example, the rule builder): replace the editor's text.
  useEffect(() => {
    if (editor.current && props.value !== last.current) {
      last.current = props.value;
      editor.current.setValue(props.value);
    }
  }, [props.value]);

  useEffect(() => {
    editor.current?.setVariables(props.variables.map((name) => ({ name })));
  }, [props.variables.join('|')]);

  return <div className="feel-editor" ref={host} />;
}

/** What people look up most: one click puts it at the cursor. */
const SNIPPETS: { label: string; text: string; back?: number; title: string }[] = [
  { label: '=', text: '= ', title: 'equal (one =)' },
  { label: '!=', text: '!= ', title: 'not equal' },
  { label: 'and', text: 'and ', title: 'both' },
  { label: 'or', text: 'or ', title: 'at least one' },
  { label: 'not( )', text: 'not()', back: 1, title: 'the opposite; also for "not in"' },
  { label: 'in ( )', text: 'in ("")', back: 2, title: 'one of these values' },
  { label: 'null', text: 'null ', title: 'nothing entered' },
  { label: 'list contains', text: 'list contains(, "")', back: 5, title: 'a list has this element' },
  { label: 'if then else', text: 'if  then  else ', back: 12, title: 'choose a value' },
  { label: 'now()', text: 'now() ', title: 'this moment' }
];

export function FeelSnippets({ api }: { api: RefObject<FeelEditorApi | null> }) {
  return (
    <div className="feel-snips" role="group" aria-label="Insert at the cursor">
      {SNIPPETS.map((s) => <button key={s.label} type="button" title={s.title} onClick={() => api.current?.insert(s.text, s.back)}>{s.label}</button>)}
    </div>
  );
}
