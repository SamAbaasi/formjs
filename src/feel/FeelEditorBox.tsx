/**
 * The FEEL editor that Camunda's own tools use (@bpmn-io/feel-editor, CodeMirror): syntax
 * colours, bracket matching, autocomplete for the context's names and FEEL's built-in
 * functions. The text is the body of the expression, without the leading "=".
 */
import { useEffect, useRef } from 'react';
import FeelEditor from '@bpmn-io/feel-editor';
import { EditorView } from '@codemirror/view';

export function FeelEditorBox(props: { value: string; onChange: (body: string) => void; variables: string[]; label: string; testid?: string }) {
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
      placeholder: 'priority = "critical"'
    });
    return () => {
      // FeelEditor has no destroy(); its CodeMirror view does (removes its DOM and listeners)
      editor.current?._cmEditor?.destroy();
      editor.current = null;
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
