/**
 * Runs every Form Logics evaluator, in a fixed order, after each form change.
 *
 * Source: the event wiring that each file in extention/FeelRuntimeEvaluator/* repeated
 * (`form.init` + setTimeout(50), `changed` + setTimeout(10), `propertiesPanel.updated`),
 * and the module order in extention/evaluations.ts.
 *
 * Changed: one scheduler instead of a timer per evaluator, so the order is fixed and there
 * are no races:
 *   1. value writers (Latest Binding, Binding, Record auto-fill), repeated until the data
 *      settles (a write fires `changed`, which asks for another round);
 *   2. one FEEL context for the settled data;
 *   3. boolean rules: Hide first (Required reads it), then Disabled, Readonly, Required,
 *      Persistent, Show latest value;
 *   4. date validation rules (cross-field re-checks).
 * It listens to `changed` at a low priority, so form-js and the host see the change first,
 * and it fires `formLogics.evaluated` when a run is done. `propertiesPanel.updated` is an
 * editor event and never fires in a viewer, so it is not used.
 */
import type { FeelContextProvider } from '../feel/context';
import type { FormAccess } from './formAccess';

type Bus = { on(event: string | string[], priority: number | ((e: any) => void), cb?: (e: any) => void): void; fire(event: string, payload?: any): void };
type Injector = { get(name: string, strict?: boolean): any };

export const VALUE_WRITERS = ['latestBindingEvaluator', 'bindingEvaluator', 'recordAutoFillEvaluator'];
export const BOOLEAN_RULES = ['hideEvaluator', 'disabledEvaluator', 'readonlyEvaluator', 'requiredEvaluator', 'persistentEvaluator', 'showLatestValueEvaluator'];
const MAX_ROUNDS = 6;

export class FormLogicsRuntime {
  static $inject = ['eventBus', 'formAccess', 'feelContextProvider', 'injector'];
  private running = false;
  private again = false;
  runs = 0;

  constructor(private eventBus: Bus, private access: FormAccess, private contextProvider: FeelContextProvider, private injector: Injector) {
    eventBus.on('changed', 100, () => this.run());
    eventBus.on(['record.context.set', 'record.variables.set'], 100, () => this.run());
  }

  private service(name: string) {
    return this.injector.get(name, false);
  }

  /** Evaluate everything now. Safe to call from inside a `changed` listener. */
  run() {
    if (this.running) {
      this.again = true;
      return;
    }
    if (!this.access.getSchema()) return;
    this.running = true;
    try {
      let rounds = 0;
      do {
        this.again = false;
        for (const name of VALUE_WRITERS) this.service(name)?.evaluateAll();
        const context = this.contextProvider.buildContext(this.access.getData(), { schema: this.access.getSchema() });
        for (const name of BOOLEAN_RULES) this.service(name)?.evaluateAll(context);
        // 4. date validation rules last: they may read what Hide and Disabled decided
        this.service('dateTimeValidationEvaluator')?.evaluateAll();
      } while (this.again && ++rounds < MAX_ROUNDS);
    } finally {
      this.running = false;
    }
    this.runs++;
    this.eventBus.fire('formLogics.evaluated', { runs: this.runs });
  }

  /** The FEEL context the rules see right now (for the Studio's Context tab). */
  currentContext() {
    return this.contextProvider.buildContext(this.access.getData(), { schema: this.access.getSchema() });
  }
}
