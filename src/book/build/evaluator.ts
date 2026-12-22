/**
 * The "build" lab's evaluator kit: a Compute evaluator from the reader's choices. It reads
 * `<property>_expression` on each field, evaluates the FEEL, and writes the result as the
 * field's value.
 *
 * Two outputs from one set of choices (like rating.ts):
 *   - `evaluatorModules(choices, stats)`: the real modules, registered in the lab's viewer
 *     (and a FEEL entry in the editor's Properties Panel);
 *   - `evaluatorFiles(choices)`: the files a reader would write for the same evaluator, which
 *     the lab shows and exports (see zip.ts).
 * The only thing the live module adds is a safety stop: without a guard, writing the value
 * fires `changed` again, which runs the evaluator again (a loop the real code would not
 * survive). The lab stops after LOOP_LIMIT runs for one edit and says so.
 *
 * Source: the nine evaluators of extention/FeelRuntimeEvaluator (one pattern: walk the schema,
 * build the context, evaluate, store, fire) and the loop fixes in the project history
 * (changed -> _setState -> changed). See reference/evaluators and issue pages on loops.
 */
import { h } from 'preact';
import htm from 'htm';
import { evaluate } from 'feelin';
import { FeelEntry, isFeelEntryEdited } from '@bpmn-io/properties-panel';
import { PanelBridge, useDebounce, useFeelVariables } from '../../formjs/editor/entries';

const html = htm.bind(h);

export type EvaluatorChoices = {
  property: string;
  expression: string;
  trigger: 'changed' | 'import';
  guard: 'equal' | 'none';
  passes: 'one' | 'stable';
  onError: 'keep' | 'clear';
};
export const EVALUATOR_DEFAULTS: EvaluatorChoices = { property: 'compute', expression: 'quantity * price', trigger: 'changed', guard: 'equal', passes: 'stable', onError: 'keep' };
export const EVALUATOR_CHOICES = Object.keys(EVALUATOR_DEFAULTS) as (keyof EvaluatorChoices)[];

/** What the live evaluator saw on the last edit; the lab shows it and the checks read it. */
export type EvaluatorStats = { runs: number; writes: number; passesRun: number; loopStopped: boolean; ruleError: string | null };
export const EVALUATOR_STATS = ['runs', 'writes', 'passesRun', 'loopStopped', 'ruleError'];
export const LOOP_LIMIT = 25;

export const cleanProperty = (p: string) => (p.trim().replace(/[^a-zA-Z0-9_]/g, '_').replace(/^(\d)/, '_$1') || 'compute');
const camel = (s: string) => s.replace(/(^|_)([a-z0-9])/g, (_m, _u, c) => c.toUpperCase());

export function evaluatorSchema(c: EvaluatorChoices) {
  const key = `${cleanProperty(c.property)}_expression`;
  return {
    type: 'default',
    id: 'build_evaluator',
    components: [
      { type: 'number', key: 'quantity', label: 'Quantity', id: 'quantity' },
      { type: 'number', key: 'price', label: 'Unit price', id: 'price', decimalDigits: 2 },
      { type: 'number', key: 'vat', label: 'VAT (20% of the total)', id: 'vat', readonly: true, decimalDigits: 2, [key]: '=total * 0.2', description: 'Computed from Total, which comes after it' },
      { type: 'number', key: 'total', label: 'Total', id: 'total', readonly: true, decimalDigits: 2, [key]: '=' + c.expression.replace(/^=/, '') }
    ]
  };
}
export const EVALUATOR_DATA = { quantity: 2, price: 3.5 };

/** One FEEL expression against the data. Throws on a syntax error. */
export function evaluateRule(expression: string, data: Record<string, unknown>) {
  return evaluate(expression.replace(/^=/, ''), data);
}
const same = (a: unknown, b: unknown) => a === b || (a == null && b == null) || JSON.stringify(a) === JSON.stringify(b);
const round = (v: unknown) => (typeof v === 'number' ? Math.round(v * 1e6) / 1e6 : v);

/** One pass over the fields: the values the rules give, and the first error. */
export function computePass(fields: any[], key: string, data: Record<string, any>, onError: EvaluatorChoices['onError']) {
  const next = { ...data };
  let error: string | null = null;
  for (const f of fields) {
    const expression = f[key];
    if (!f.key || typeof expression !== 'string' || !expression.trim()) continue;
    try {
      next[f.key] = round(evaluateRule(expression, next) ?? null);
    } catch (e: any) {
      error ||= `${f.key}: ${String(e?.message || e).split('\n')[0]}`;
      if (onError === 'clear') next[f.key] = null;
    }
  }
  return { next, error };
}

/** The live modules: a viewer evaluator and an editor panel entry. */
export function evaluatorModules(c: EvaluatorChoices, report: (s: EvaluatorStats) => void) {
  const property = cleanProperty(c.property);
  const key = `${property}_expression`;

  class ComputeEvaluator {
    static $inject = ['eventBus', 'form'];
    private depth = 0;
    private seen = '';
    private seenRules = '';
    private stats: EvaluatorStats = { runs: 0, writes: 0, passesRun: 0, loopStopped: false, ruleError: null };
    constructor(eventBus: any, private form: any) {
      // a re-import with the same data and the same rules (the lab syncs the editor into the
      // viewer) is not an edit; a rule changed in the panel is, and runs at once
      eventBus.on('import.done', () => {
        if (JSON.stringify(this.form._getState().data) !== this.seen || this.rules() !== this.seenRules) { this.fresh(); this.run(); }
      });
      if (c.trigger === 'changed') {
        eventBus.on('changed', () => {
          if (this.depth === 0) {
            // an outer "changed" that did not change the data (errors, validation): not an edit
            if (JSON.stringify(this.form._getState().data) === this.seen) return;
            this.fresh();
          }
          this.run();
        });
      }
    }
    rules() { return JSON.stringify(allFields(this.form._getState().schema?.components || []).map((f) => f[key] ?? null)); }
    fresh() { this.stats = { runs: 0, writes: 0, passesRun: 0, loopStopped: false, ruleError: null }; return true; }
    run() {
      this.stats.runs++;
      if (this.stats.runs > LOOP_LIMIT) { this.stats.loopStopped = true; return; }
      const state = this.form._getState();
      const fields = allFields(state.schema?.components || []);
      let data = state.data;
      let changed = false;
      let error: string | null = null;
      const max = c.passes === 'stable' ? 5 : 1;
      let passes = 0;
      for (; passes < max; passes++) {
        const out = computePass(fields, key, data, c.onError);
        error ||= out.error;
        const diff = fields.some((f) => f.key && !same(out.next[f.key], data[f.key]));
        if (!diff && passes > 0) break;
        if (diff) { data = out.next; changed = true; } else break;
      }
      this.stats.passesRun = Math.max(this.stats.passesRun, Math.min(passes + 1, max));
      this.stats.ruleError = error;
      if (changed || c.guard === 'none') {
        this.stats.writes++;
        this.depth++;
        try { this.form._setState({ data }); } finally { this.depth--; }
      }
      if (this.depth === 0) {
        this.seen = JSON.stringify(this.form._getState().data);
        this.seenRules = this.rules();
        report({ ...this.stats });
      }
    }
  }

  function ComputeEntry(props: any) {
    const { element: field, id, editField } = props;
    const debounce = useDebounce();
    const variables = useFeelVariables();
    return html`<${PanelBridge} testid="build-entry-compute"><${FeelEntry} element=${field} id=${id} label="Computed value" feel="required"
      description="FEEL; the result becomes the value" debounce=${debounce} variables=${variables}
      getValue=${() => field[key] || ''} setValue=${(v: string) => editField(field, [key], v || undefined)} /><//>`;
  }
  class ComputePropertiesProvider {
    static $inject = ['propertiesPanel'];
    constructor(propertiesPanel: any) { propertiesPanel.registerProvider(this, 500); }
    getGroups(field: any, editField: any) {
      return (groups: any[]) => {
        if (field.type !== 'number') return groups;
        const general = groups.find((g) => g.id === 'general');
        general?.entries.push({ id: `${property}-expression-${field.id}`, component: ComputeEntry, editField, isEdited: isFeelEntryEdited });
        return groups;
      };
    }
  }

  return {
    viewer: [{ __init__: ['computeEvaluator'], computeEvaluator: ['type', ComputeEvaluator] }],
    editor: [{ __init__: ['computePropertiesProvider'], computePropertiesProvider: ['type', ComputePropertiesProvider] }]
  };
}

export function allFields(components: any[]): any[] {
  return components.flatMap((c) => [c, ...allFields(c.components || [])]);
}

/** The files a reader would write for the same evaluator. */
export function evaluatorFiles(c: EvaluatorChoices): { name: string; text: string }[] {
  const property = cleanProperty(c.property);
  const key = `${property}_expression`;
  const Name = camel(property);
  const svc = `${Name.replace(/^./, (x) => x.toLowerCase())}Evaluator`;
  const evaluatorJs = [
    `import { evaluate } from 'feelin';`,
    ``,
    `/**`,
    ` * ${Name}Evaluator: a field with \`${key}\` gets the result of that FEEL expression as its value.`,
    ` * Runs ${c.trigger === 'import' ? 'once, when the form is imported (later edits do not update it)' : 'when the form is imported and after every change'}.`,
    ` */`,
    `export class ${Name}Evaluator {`,
    `  static $inject = ['eventBus', 'form'];`,
    ``,
    `  constructor(eventBus, form) {`,
    `    this.form = form;`,
    `    eventBus.on('import.done', () => this.run());`,
    ...(c.trigger === 'changed' ? [`    eventBus.on('changed', () => this.run());`] : []),
    `  }`,
    ``,
    `  run() {`,
    `    const { schema, data } = this.form._getState();`,
    `    const fields = allFields(schema.components || []);`,
    `    let next = data;`,
    ...(c.passes === 'stable'
      ? [`    // repeat until nothing changes, so a rule can use a value computed after it (at most 5 passes)`,
         `    for (let pass = 0; pass < 5; pass++) {`,
         `      const out = computePass(fields, next);`,
         `      if (sameValues(fields, out, next)) break;`,
         `      next = out;`,
         `    }`]
      : [`    // one pass in schema order: a rule that reads a field computed after it sees the old value`,
         `    next = computePass(fields, next);`]),
    ...(c.guard === 'equal'
      ? [`    // the guard: write only when a value changed. _setState fires "changed" again,`,
         `    // and that second run finds nothing to change, so it stops.`,
         `    if (sameValues(fields, next, data)) return;`]
      : [`    // NO GUARD: _setState fires "changed", which calls run() again, which writes again...`,
         `    // This loops until the stack overflows. Add the sameValues check before writing.`]),
    `    this.form._setState({ data: next });`,
    `  }`,
    `}`,
    ``,
    `function computePass(fields, data) {`,
    `  const next = { ...data };`,
    `  for (const field of fields) {`,
    `    const expression = field['${key}'];`,
    `    if (!field.key || !expression) continue;`,
    `    try {`,
    `      next[field.key] = round(evaluate(expression.replace(/^=/, ''), next) ?? null);`,
    `    } catch (error) {`,
    c.onError === 'clear'
      ? `      next[field.key] = null; // a broken rule clears the value`
      : `      // a broken rule keeps the last value (and should be reported)`,
    `      console.warn('${key} on ' + field.key + ':', error.message);`,
    `    }`,
    `  }`,
    `  return next;`,
    `}`,
    ``,
    `// 0.1 + 0.2 is 0.30000000000000004 in JavaScript: keep 6 decimals, as the lab does`,
    `function round(value) {`,
    `  return typeof value === 'number' ? Math.round(value * 1e6) / 1e6 : value;`,
    `}`,
    ``,
    `function sameValues(fields, a, b) {`,
    `  return fields.every((f) => !f.key || JSON.stringify(a[f.key]) === JSON.stringify(b[f.key]));`,
    `}`,
    ``,
    `function allFields(components) {`,
    `  return components.flatMap((c) => [c, ...allFields(c.components || [])]);`,
    `}`,
    ``
  ].join('\n');

  const indexJs = [
    `import { ${Name}Evaluator } from './${property}-evaluator.js';`,
    ``,
    `// Register in the viewer (and in the editor's preview, if you want it there too):`,
    `//   new Form({ container, additionalModules: [ ${Name}Module ] })`,
    `export const ${Name}Module = {`,
    `  __init__: ['${svc}'],`,
    `  ${svc}: ['type', ${Name}Evaluator]`,
    `};`,
    ``
  ].join('\n');

  const schema = JSON.stringify(evaluatorSchema(c), null, 2) + '\n';
  const readme = [
    `# ${Name} evaluator`,
    ``,
    `Generated by the Form.js Field Guide (lesson "Build an evaluator from scratch").`,
    ``,
    `- \`${property}-evaluator.js\`: the evaluator.`,
    `- \`index.js\`: the module to pass in \`additionalModules\`.`,
    `- \`example.form.json\`: a form that uses \`${key}\`.`,
    ``,
    `Choices: trigger **${c.trigger}**, guard **${c.guard}**, passes **${c.passes}**, on error **${c.onError}**.`,
    ``,
    `It uses \`form._getState()\` and \`form._setState()\`, which are internal to form-js (there is no`,
    `public way to set values from code). Pin your form-js version and test after every upgrade.`,
    ``,
    `Needs: \`@bpmn-io/form-js\` (or \`-viewer\`) and \`feelin\`. MIT.`,
    ``
  ].join('\n');

  return [
    { name: `${property}-evaluator.js`, text: evaluatorJs },
    { name: 'index.js', text: indexJs },
    { name: 'example.form.json', text: schema },
    { name: 'README.md', text: readme }
  ];
}
