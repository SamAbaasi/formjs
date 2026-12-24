/**
 * The only place that touches form-js private API (members that start with "_").
 *
 * Source: every extention/FeelRuntimeEvaluator/* file read `form._state` and wrote
 * `form._setState(...)`; extention/FieldLock/FieldLock.ts read `form._getState()` and
 * `formFields._formFields`.
 *
 * Reads use public API: form-js fires `changed` with the whole form state on every change,
 * so we keep the last payload. Only before the first `changed` (or with a test double that
 * never fires it) do we fall back to `_getState()`.
 *
 * Writes cannot: form-js (1.21.2 and 2.3.0) has no public "set data" call (`importSchema` would re-import
 * and reset validation), so `setData` and `rerender` use `_setState`.
 */
import { RefusedValues } from './refusedValues';

export interface FormState {
  data: Record<string, any>;
  initialData?: Record<string, any> | null;
  schema: { components?: any[]; [k: string]: any } | null;
  properties: Record<string, any>;
  errors: Record<string, any>;
}

const EMPTY: FormState = { data: {}, schema: null, properties: {}, errors: {} };

export class FormAccess {
  static $inject = ['form', 'eventBus'];
  private last: FormState | null = null;
  private refused = new RefusedValues();
  private writing = false;

  constructor(private form: any, eventBus?: any) {
    // Highest priority, so every other `changed` listener already sees the new state here.
    eventBus?.on?.('changed', 10000, (e: any) => {
      if (e && 'schema' in e && 'data' in e) {
        this.refused.see(e.data || {}, e.schema, this.writing);
        this.last = { data: e.data, initialData: e.initialData, schema: e.schema, properties: e.properties || {}, errors: e.errors || {} };
      }
    });
  }

  getState(): FormState {
    if (this.last) return this.last;
    // Private fallback: see the file header.
    const state = this.form?._getState?.() ?? this.form?._state;
    return state ? { ...EMPTY, ...state, properties: state.properties || {}, errors: state.errors || {} } : EMPTY;
  }

  getData(): Record<string, any> { return this.getState().data || {}; }
  getSchema() { return this.getState().schema || null; }
  getProperties(): Record<string, any> { return this.getState().properties || {}; }
  getErrors(): Record<string, any> { return this.getState().errors || {}; }
  isReadOnly(): boolean { return !!this.getProperties().readOnly; }

  /** Merge values into the form data (private `_setState`, see the file header). */
  setData(patch: Record<string, unknown>) {
    const values = this.refused.leaveOut(patch);
    if (!Object.keys(values).length) return;
    this.writing = true;
    try { this.form._setState({ data: { ...this.getData(), ...values } }); } finally { this.writing = false; }
  }

  /** Replace the error map (private `_setState`; form-js has no public way to show an error). */
  setErrors(errors: Record<string, any>) {
    this.form._setState({ errors });
  }

  /** Re-render after the runtime schema copy was changed in place (private `_setState`). */
  rerender() {
    const schema = this.getSchema();
    if (schema) this.form._setState({ schema: { ...schema } });
  }
}

/**
 * Every field type registered in a viewer's `formFields` service. form-js has no public
 * list, so we read the private registry and add the public list of built-in fields
 * (`formFields` exported by @bpmn-io/form-js-viewer, passed in by the caller).
 */
export function listFieldTypes(formFields: any, builtInFields: any[] = []): string[] {
  const registered = Object.keys(formFields?._formFields || {});
  const builtIn = builtInFields.map((f) => f?.config?.type).filter(Boolean);
  return [...new Set([...registered, ...builtIn])];
}
