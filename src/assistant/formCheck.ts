/**
 * The whole form under review: its mistakes, rules that work against each other, why a field is as it is, test
 * cases, and what needs the Form Logics extension. No UI: the Ask panel and the MCP server show the same results.
 */
import { validateFeel } from '../formjs/tools';
import { allComponents, identifierOf } from '../formjs/runtime/schema';
import { componentAt, fieldAt, nameOf, rulesIn, setKeys, setRule, type FormField, type OpenForm } from './formFile';
import { answerOf, changesFor, closureOf, explore, RULES, ruleAt, type Case, type Property, type Turn } from './formCases';
import { blockers, errorsOf, holdsValue, isDecimal, isRule, stateOf, valueOfRule, type Cause, type FieldState, type FormState, type Situation } from './formState';

/** What a repair does: the schema keys to write (`validate.min`); undefined takes the key away. */
export interface Repair { label: string; set: Record<string, unknown> }
export interface Finding {
  level: 'error' | 'warning' | 'note';
  /** import = Form.js refuses the file; rule, setting, conflict = the part of the form it is about */
  kind: 'import' | 'rule' | 'setting' | 'conflict';
  code: string;
  message: string;
  at?: string;
  /** the field in words, and by key */
  field?: string;
  key?: string;
  /** the schema key it is about, and what is there */
  where?: string;
  value?: string;
  /** a rule that can take its place */
  fix?: string;
  /** other ways to repair it, one click each; more than one is a choice */
  repairs?: Repair[];
  /** a page of this guide */
  page?: string;
}
const LEVEL = { error: 0, warning: 1, note: 2 };

const BUILT_IN = ['textfield', 'textarea', 'number', 'datetime', 'expression', 'filepicker', 'checkbox', 'checklist', 'radio', 'select', 'taglist', 'text', 'image', 'table', 'html', 'documentPreview', 'spacer', 'separator', 'group', 'dynamiclist', 'iframe', 'button', 'default'];
const CUSTOM = ['dropdown', 'fileupload', 'datatable', 'gridfield', 'imageannotate'];
const OPTIONS = ['select', 'radio', 'checklist', 'taglist'];
const NEWEST_SCHEMA = 19;
const quote = (v: unknown) => (typeof v === 'string' ? `"${v}"` : JSON.stringify(v));
const listed = (l: string[]) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`);
const about = (form: OpenForm, f: FormField) => ({ at: f.at, field: nameOf(form, f), ...(f.key ? { key: f.key } : {}) });

// ---------- mistakes ----------

const freeId = (form: OpenForm, id: string) => { const all = new Set([...allComponents(form.schema.components)].map((c: any) => c.id)); let n = 2; while (all.has(`${id}_${n}`)) n++; return `${id}_${n}`; };

/** What makes Form.js refuse the file, in its own words. */
function importProblems(form: OpenForm, extended: boolean): Finding[] {
  const out: Finding[] = [];
  const ids = new Map<string, FormField>();
  const claims: { path: string[]; kind: 'value' | 'group' | 'list'; f: FormField }[] = [];
  const known = [...BUILT_IN, ...(extended ? CUSTOM : [])];
  for (const f of form.fields) {
    const c = componentAt(form.schema, f.at);
    if (!known.includes(f.type)) out.push({ level: CUSTOM.includes(f.type) ? 'warning' : 'error', kind: 'import', code: 'unknown-type', ...about(form, f), where: 'type', value: String(c.type), page: 'issue/15-field-type-not-registered', message: `Form.js has no field type "${f.type}": it stops with "form field of type <${f.type}> not supported" unless your project registers this type.` });
    if (typeof c.id === 'string' && c.id) {
      const first = ids.get(c.id);
      if (first) out.push({ level: 'error', kind: 'import', code: 'same-id', ...about(form, f), where: 'id', value: c.id, message: `The id "${c.id}" is used twice, also by ${nameOf(form, first)}. Form.js stops with "form field with id <${c.id}> already exists".`, repairs: [{ label: 'Give it a new id', set: { id: freeId(form, c.id) } }] });
      else ids.set(c.id, f);
    }
    const inside = f.parents.flatMap((p) => { const g = componentAt(form.schema, p); return typeof g.path === 'string' && g.path ? g.path.split('.') : []; });
    const kind = holdsValue(c) ? 'value' : f.type === 'dynamiclist' ? 'list' : 'group';
    const own = kind === 'value' ? c.key : typeof c.path === 'string' ? c.path : '';
    if (!own || (kind !== 'value' && !Array.isArray(c.components))) continue;
    const mine: (typeof claims)[number] = { path: [...inside, ...own.split('.')], kind, f };
    const clash = claims.find((o) => {
      const [short, long] = o.path.length <= mine.path.length ? [o, mine] : [mine, o];
      if (!short.path.every((p, i) => p === long.path[i])) return false;
      const equal = short.path.length === long.path.length;
      if (short.kind === 'value' || (equal && long.kind === 'value')) return true;
      if (short.kind === 'list') return !long.f.parents.includes(short.f.at);
      return equal && long.kind === 'list';
    });
    if (clash) out.push({ level: 'error', kind: 'import', code: 'same-key', ...about(form, f), where: kind === 'value' ? 'key' : 'path', value: own, message: `"${mine.path.join('.')}" is already used by ${nameOf(form, clash.f)}${clash.path.length === mine.path.length ? '' : ` ("${clash.path.join('.')}")`}. Form.js stops with "binding path '${mine.path.join('.')}' is already claimed".` });
    else claims.push(mine);
  }
  return out;
}

/** Would this text be a wrong rule too, once it starts with "="? */
const isTrap = (text: string) => { const c = validateFeel(`=${text.trim()}`, []); return !c.ok || c.warnings.some((w) => w.code !== 'unknown-name'); };

/** Limits, patterns, options and defaults that cannot work. */
function settingProblems(form: OpenForm, f: FormField, extended = false): Finding[] {
  const c = componentAt(form.schema, f.at);
  const out: Finding[] = [];
  const say = (level: Finding['level'], code: string, where: string, value: unknown, message: string, page?: string, ...repairs: Repair[]) => out.push({ level, kind: 'setting', code, ...about(form, f), where, ...(value === undefined ? {} : { value: typeof value === 'string' ? value : JSON.stringify(value) }), message, ...(page ? { page } : {}), ...(repairs.length ? { repairs } : {}) });
  const away = (label: string, ...keys: string[]): Repair => ({ label, set: Object.fromEntries(keys.map((k) => [k, undefined])) });
  const v = c.validate && typeof c.validate === 'object' ? c.validate : {};
  const SETTINGS = 'issue/52-wrong-validation-settings';
  for (const [name, value, where] of [['min', v.min, 'validate.min'], ['max', v.max, 'validate.max'], ['minLength', v.minLength, 'validate.minLength'], ['maxLength', v.maxLength, 'validate.maxLength'], ['increment', c.increment, 'increment'], ['decimalDigits', c.decimalDigits, 'decimalDigits']] as const) {
    if (value === undefined || value === null) continue;
    if (isRule(value) && where.startsWith('validate.')) {
      const wrong = validateFeel(value, []).errors[0];
      if (wrong) say('error', 'limit-rule', where, value, `The rule for ${name} is not valid: ${wrong.message}`, SETTINGS);
    } else if (!isDecimal(value)) {
      const stops = name === 'increment';
      say(stops ? 'error' : 'warning', 'limit-not-a-number', where, value, `${name} is ${quote(value)}, not a number.${stops ? ' The form breaks when somebody types a value.' : name === 'min' || name === 'max' ? ` Every value is refused with "${name === 'min' ? 'Min' : 'Max'} validation value is not a valid number."` : ' The limit never applies.'}`, SETTINGS, away(`Take ${name} away`, where));
    }
  }
  const above = (a: unknown, b: unknown) => isDecimal(a) && isDecimal(b) && Number(a) > Number(b);
  if (above(v.min, v.max)) say('error', 'limits-swapped', 'validate.min', v.min, `min ${v.min} is higher than max ${v.max}, so no value is accepted.`, SETTINGS, { label: 'Swap them', set: { 'validate.min': v.max, 'validate.max': v.min } });
  if (above(v.minLength, v.maxLength)) say('error', 'limits-swapped', 'validate.minLength', v.minLength, `minLength ${v.minLength} is higher than maxLength ${v.maxLength}, so no text is accepted.`, SETTINGS, { label: 'Swap them', set: { 'validate.minLength': v.maxLength, 'validate.maxLength': v.minLength } });
  if (typeof v.pattern === 'string' && v.pattern) {
    try { new RegExp(v.pattern); } catch (e: any) { say('error', 'pattern', 'validate.pattern', v.pattern, `The pattern cannot be read: ${String(e?.message || e)}. The form breaks when somebody types a value.`, SETTINGS); }
    if (/^\/.*\/[a-z]*$/.test(v.pattern)) say('warning', 'pattern-slashes', 'validate.pattern', v.pattern, 'The pattern has slashes around it. They are read as part of the text, so take them away.', SETTINGS, { label: 'Take the slashes away', set: { 'validate.pattern': v.pattern.replace(/^\/(.*)\/[a-z]*$/, '$1') } });
  }
  if (typeof c.disabled === 'string' && isRule(c.disabled.trim())) say('warning', 'rule-in-switch', 'disabled', c.disabled, 'A rule in the switch "disabled" is not run: any text there turns the switch on, so the field is always disabled.', 'issue/16-expression-in-static-flag', extended ? { label: 'Run it as a Disabled rule', set: { disabled: undefined, disabledExpression: c.disabled.trim() } } : { label: 'Run it as a Read only rule', set: { disabled: undefined, readonly: c.disabled.trim() } });
  if (isRule(v.required)) say('warning', 'rule-in-switch', 'validate.required', v.required, 'A rule in the switch "required" is not run: any text there turns the switch on, so the field is always required.', 'issue/53-required-only-sometimes', ...(extended ? [{ label: 'Run it as a Required rule', set: { 'validate.required': undefined, requiredExpression: v.required } }] : []));
  if (typeof c.readonly === 'string' && c.readonly.trim() && !isRule(c.readonly)) say('warning', 'rule-in-switch', 'readonly', c.readonly, `"readonly" holds the text ${quote(c.readonly)}. Only true, false or a rule that starts with "=" works; any other text locks the field.`, 'issue/16-expression-in-static-flag', ...(isTrap(c.readonly) ? [] : [{ label: 'Add the "="', set: { readonly: `=${c.readonly.trim()}` } }]), away('Take it away', 'readonly'));
  if (typeof c.conditional?.hide === 'string' && c.conditional.hide.trim() && !isRule(c.conditional.hide)) say('warning', 'no-equals', 'conditional.hide', c.conditional.hide, 'The Hide rule does not start with "=", so Form.js does not run it and the field always shows.', undefined, ...(isTrap(c.conditional.hide) ? [] : [{ label: 'Add the "="', set: { 'conditional.hide': `=${c.conditional.hide.trim()}` } }]), away('Take it away', 'conditional.hide'));

  if (OPTIONS.includes(f.type)) {
    // Form.js looks in this order and takes the first that is there, even when it is empty
    const ways = ['valuesKey', 'values', 'valuesExpression'].filter((k) => c[k] !== undefined && c[k] !== null);
    if (ways.length > 1) say('warning', 'two-sources', ways[0], undefined, `Its options are set in ${listed(ways.map((w) => `"${w}"`))}. Form.js takes only "${ways[0]}".`, undefined, ...ways.map((w) => away(`Keep ${w}`, ...ways.filter((x) => x !== w))));
    if (!ways.length || (ways.length === 1 && ways[0] === 'values' && !c.values.length)) say('warning', 'no-options', ways[0] || 'values', undefined, 'It has no options, so there is nothing to choose.');
    const values = (Array.isArray(c.values) ? c.values : []).map((o: any) => (o && typeof o === 'object' ? o.value : o));
    const twice = values.filter((x: unknown, i: number) => values.findIndex((y: unknown) => JSON.stringify(y) === JSON.stringify(x)) !== i);
    if (twice.length) say('warning', 'same-option', 'values', [...new Set(twice)].map(quote).join(', '), `Two options have the same value (${[...new Set(twice)].map(quote).join(', ')}). Choosing one cannot be told from choosing the other.`, undefined, { label: 'Keep the first of them', set: { values: c.values.filter((_: unknown, i: number) => values.findIndex((y: unknown) => JSON.stringify(y) === JSON.stringify(values[i])) === i) } });
    const d = c.defaultValue;
    const missing = (Array.isArray(d) ? d : d === undefined || d === null || d === '' ? [] : [d]).filter((x) => !values.some((y: unknown) => JSON.stringify(y) === JSON.stringify(x)));
    if (missing.length && ways.length === 1 && ways[0] === 'values') say('warning', 'default-no-option', 'defaultValue', d, `The default ${missing.map(quote).join(', ')} is not one of the options.`, undefined, away('Take the default away', 'defaultValue'));
  }
  if (f.type === 'number' && c.defaultValue !== undefined && c.defaultValue !== null && c.defaultValue !== '' && !isDecimal(c.defaultValue)) say('warning', 'default-type', 'defaultValue', c.defaultValue, `The default ${quote(c.defaultValue)} is not a number.`, undefined, away('Take the default away', 'defaultValue'));
  if (f.type === 'checkbox' && c.defaultValue !== undefined && typeof c.defaultValue !== 'boolean') say('warning', 'default-type', 'defaultValue', c.defaultValue, `The default ${quote(c.defaultValue)} is not true or false.`, undefined, away('Take the default away', 'defaultValue'));
  if (holdsValue(c) && c.defaultValue !== undefined && !isRule(c.validate?.min) && ['number', 'textfield', 'textarea'].includes(f.type) && !out.some((x) => x.level === 'error' || x.code === 'limit-not-a-number')) {
    const wrong = errorsOf({ ...c, validate: { ...v, required: false } }, c.defaultValue, {}, false)[0];
    if (wrong) say('warning', 'default-refused', 'defaultValue', c.defaultValue, `The form refuses its own default ${quote(c.defaultValue)}: ${wrong}`, undefined, away('Take the default away', 'defaultValue'));
  }
  if (!holdsValue(c) && !f.key && ['textfield', 'textarea', 'number', 'datetime', 'checkbox', 'select', 'radio', 'checklist', 'taglist', 'filepicker', 'expression'].includes(f.type)) say('warning', 'no-key', 'key', undefined, 'It has no key. Form.js makes one up each time the form is opened, so the process cannot rely on its value.');
  return out;
}

const RULE_WORDS: Record<string, string> = { ...Object.fromEntries(RULES.map((r) => [r.key, r.words])), persistentExpression: 'Persistent', showLatestValueExpression: 'Show latest value', feelExpression: 'Binding', valuesExpression: 'Options', expression: 'Computed value' };

/** Everything in the form that is a mistake on its own. */
export function lintForm(form: OpenForm, extended = usesExtension(form)): Finding[] {
  const out = importProblems(form, extended);
  for (const r of rulesIn(form)) {
    r.problems.forEach((p, i) => out.push({ level: p.level, kind: 'rule', code: p.level === 'error' ? 'rule-invalid' : 'rule-trap', ...about(form, r.field), where: r.key, value: r.expression, message: `${RULE_WORDS[r.key] || r.key} rule: ${p.message}`, ...(r.fixed && !i ? { fix: r.fixed } : {}), ...(p.choose?.length ? { repairs: p.choose.map((o) => ({ label: o.label, set: { [r.key]: o.expression } })) } : {}), page: 'reference/feel-traps' }));
  }
  for (const f of form.fields) out.push(...settingProblems(form, f, extended));
  if (Number(form.schema.schemaVersion) > NEWEST_SCHEMA) out.push({ level: 'note', kind: 'setting', code: 'newer-schema', where: 'schemaVersion', value: String(form.schema.schemaVersion), message: `The form was made with a newer Form.js (schemaVersion ${form.schema.schemaVersion}) than the one this check knows (2.3.0, schemaVersion ${NEWEST_SCHEMA}).` });
  return out.sort((a, b) => LEVEL[a.level] - LEVEL[b.level]);
}

// ---------- rules against each other ----------

const said = (c: Case) => listed(c.say);

export interface Conflicts { findings: Finding[]; /** rules that were tried */ rules: number; /** situations that were tried */ situations: number; /** fields that were left out, because the time was up */ skipped: number }

/** Rules that never or always apply, rules that wait for each other, and fields that nobody can fill in. */
export function findConflicts(form: OpenForm, { extended = usesExtension(form), ms = 4000 }: { extended?: boolean; ms?: number } = {}): Conflicts {
  const out: Finding[] = [];
  const until = Date.now() + ms;
  let situations = 0, skipped = 0, rules = 0;
  const broken = new Set(rulesIn(form).filter((r) => r.problems.some((p) => p.level === 'error')).map((r) => `${r.field.at} ${r.key}`));
  for (const f of form.fields) {
    const c = componentAt(form.schema, f.at);
    const mine = RULES.filter((r) => (extended || !r.extension) && ruleAt(c, r.key) && !broken.has(`${f.at} ${r.key}`));
    const switches = holdsValue(c) && c.validate?.required && !isRule(c.validate.required);
    if (!mine.length && !(switches && c.readonly)) continue;
    if (Date.now() > until) { skipped++; continue; }
    const { cases, all, closure } = explore(form, f.at, { extended });
    situations += cases.length;
    const tried = all ? 'in every case' : `in all ${cases.length} cases tried`;
    const push = (level: Finding['level'], code: string, message: string, where?: string, page?: string) => out.push({ level, kind: 'conflict', code, ...about(form, f), ...(where ? { where, value: ruleAt(c, where) || undefined } : {}), message, ...(page ? { page } : {}) });
    for (const r of mine) {
      rules++;
      const answers = cases.map((x) => answerOf(x, r.key, f.at));
      const on = answers.filter((a) => a === true).length, off = answers.filter((a) => a === false).length;
      if (!on && !off) {
        if (r.property === 'hidden') push('warning', 'group-hidden', `The Hide rule never matters: the group around ${nameOf(form, f)} is hidden ${tried}.`, r.key);
        else if (!mine.some((m) => m.property === 'hidden')) push('warning', 'only-hidden', `The ${r.words} rule never matters: ${nameOf(form, f)} is hidden ${tried}.`, r.key);
        continue;
      }
      // a rule on something from outside the form can only be judged by the app that gives it
      if (closure.outside.size && cases.length > 1 && (!on || !off) && !closure.fields.size) continue;
      if (!off && r.property === 'hidden' && !closure.fields.size && !closure.outside.size) push('note', 'hidden-for-good', `${nameOf(form, f)} is always hidden (${ruleAt(c, r.key)}). That is fine for a value only the process needs; Form.js does not send it back.`, r.key);
      else if (!off && r.property === 'hidden') push('error', 'always-hidden', `${nameOf(form, f)} is hidden ${tried}. Nobody will see it.`, r.key);
      else if (!off) push('note', 'always-on', `The ${r.words} rule is true whenever the field is shown (${tried}). The switch "${r.words}" does the same${r.extension ? ', also in plain Form.js' : ''}.`, r.key);
      else if (!on) push('warning', 'never-on', r.property === 'hidden' ? `The Hide rule never hides ${nameOf(form, f)}: it is not true ${tried}.` : `The ${r.words} rule is never true ${tried}.`, r.key);
    }
    // must be filled in, and cannot be
    const dead = cases.filter((x) => !x.state.hidden.length && x.state.required.length && (x.state.readonly.length || (x.state.disabled.length && !c.disabled)) && x.state.errors.includes('Field is required.'));
    if (dead.length) {
      const x = dead[0];
      const lock = x.state.readonly.length ? 'read only' : 'disabled';
      push(closure.outside.size || x.say.length ? 'warning' : 'error', 'dead-end', `${nameOf(form, f)} can be required and ${lock} at the same time while it is empty${x.say.length ? `: when ${said(x)}` : ''}. Unless the process gives it a value, nobody can fill it in and the form cannot be sent.`, x.state.required[0].kind === 'rule' ? 'requiredExpression' : 'validate.required');
    }
    if (mine.some((r) => r.property === 'hidden') && mine.some((r) => r.property === 'required') && !cases.some((x) => !x.state.hidden.length && x.state.required.length) && cases.some((x) => !x.state.hidden.length)) push('note', 'required-hidden', `${nameOf(form, f)} is never required while it is shown (${tried}).`, 'requiredExpression');
    if (extended && isRule(c.readonly) && ruleAt(c, 'readonlyExpression')) push('note', 'two-ways', 'Two rules lock this field, "readonly" and "readonlyExpression". It is locked when one of them says so.', 'readonlyExpression');
  }
  out.push(...circles(form), ...(extended ? sameKeys(form) : []));
  return { findings: out.sort((a, b) => LEVEL[a.level] - LEVEL[b.level]), rules, situations, skipped };
}

/** Hide rules that wait for each other: A reads B, and whether B shows depends on A. */
function circles(form: OpenForm): Finding[] {
  const next = new Map<string, string[]>();
  for (const f of form.fields) {
    if (!ruleAt(componentAt(form.schema, f.at), 'conditional.hide')) continue;
    const own = closureOf(form, f.at, false, ['conditional.hide']);
    const direct = own.rules.filter((r) => r.at === f.at);
    if (!direct.length) continue;
    // the fields it reads itself, and the groups those are in: each of them can take the value away
    const read = new Set<string>();
    const names = closureOf({ ...form, schema: withoutRules(form.schema, f.at) }, f.at, false, ['conditional.hide']);
    for (const at of names.fields.keys()) { read.add(at); fieldAt(form, at)!.parents.forEach((p) => read.add(p)); }
    next.set(f.at, [...read]);
  }
  const out: Finding[] = [];
  const told = new Set<string>();
  for (const start of next.keys()) {
    const walk = (at: string, path: string[]): string[] | null => {
      for (const to of next.get(at) || []) {
        if (to === start) return path;
        if (!path.includes(to) && next.has(to) && path.length < 8) { const r = walk(to, [...path, to]); if (r) return r; }
      }
      return null;
    };
    const path = walk(start, [start]);
    if (!path) continue;
    const id = [...path].sort().join();
    if (told.has(id)) continue;
    told.add(id);
    const f = fieldAt(form, start)!;
    const name = (at: string) => nameOf(form, fieldAt(form, at)!);
    out.push({ level: 'warning', kind: 'conflict', code: path.length === 1 ? 'hides-itself' : 'circle', ...about(form, f), where: 'conditional.hide', value: ruleAt(componentAt(form.schema, start), 'conditional.hide')!,
      message: path.length === 1 ? `${name(start)} is hidden by a rule that reads ${name(start)} itself${fieldAt(form, start)!.key ? '' : ' (a field inside it)'}. Once it is hidden, its value falls back to the one the form was opened with.` : `These wait for each other: ${path.map((at, i) => `${name(at)} is hidden by a rule that reads ${name(path[(i + 1) % path.length])}`).join(', ')}. When all are hidden, nobody can bring them back.` });
  }
  return out;
}
/** The schema with only the Hide rule of one component left. */
function withoutRules(schema: any, at: string): any {
  const copy = structuredClone(schema);
  const keep = componentAt(copy, at);
  for (const c of allComponents(copy.components)) { if (c !== keep) delete c.conditional; if (c.type === 'expression') delete c.expression; }
  return copy;
}

/** The extension keeps one answer for each key, so two fields with the same key in different groups share it. */
function sameKeys(form: OpenForm): Finding[] {
  const by = new Map<string, FormField[]>();
  for (const f of form.fields) { const id = identifierOf(componentAt(form.schema, f.at)); if (id && holdsValue(componentAt(form.schema, f.at))) by.set(id, [...(by.get(id) || []), f]); }
  return [...by].filter(([, l]) => l.length > 1 && l.some((f) => RULES.some((r) => (r.extension || r.key === 'conditional.hide') && ruleAt(componentAt(form.schema, f.at), r.key)))).map(([key, l]) => ({ level: 'warning' as const, kind: 'conflict' as const, code: 'shared-key', ...about(form, l[l.length - 1]), where: 'key', value: key, message: `${l.length} fields have the key "${key}" in different groups. The extension keeps one answer for a key, so the rules of the last one (${nameOf(form, l[l.length - 1])}) work on all of them.` }));
}

export interface FormCheck { findings: Finding[]; rules: number; situations: number; skipped: number; extended: boolean }
/** Mistakes and conflicts together, the worst first. */
export function checkForm(form: OpenForm, options: { extended?: boolean; ms?: number } = {}): FormCheck {
  const extended = options.extended ?? usesExtension(form);
  const lint = lintForm(form, extended);
  const conflicts = findConflicts(form, { extended, ms: options.ms });
  // a rule that is broken anyway is not told twice
  const traps = new Set(lint.filter((x) => x.kind === 'rule').map((x) => `${x.at} ${x.where}`));
  const findings = [...lint, ...conflicts.findings.filter((x) => !(['always-on', 'never-on', 'always-hidden'].includes(x.code) && traps.has(`${x.at} ${x.where}`)) || x.level === 'error')];
  return { ...conflicts, findings: findings.sort((a, b) => LEVEL[a.level] - LEVEL[b.level]), extended };
}
/** Puts the suggested rule of a finding into the form, or does one of its repairs. */
export function applyFix(form: OpenForm, x: Finding, repair?: Repair): OpenForm {
  if (x.at === undefined) return form;
  if (repair) return setKeys(form, x.at, repair.set);
  return x.fix && x.where ? setRule(form, x.at, x.where, x.fix) : form;
}

// ---------- why ----------

export interface Why {
  field: string;
  key?: string;
  row?: number[];
  state: { hidden: boolean; readonly: boolean; disabled: boolean; required: boolean; value: unknown };
  /** what is so, and by what, in sentences */
  lines: string[];
  /** the smallest changes that turn it around */
  changes: { what: string; when: string[]; /** the same, as values to put in */ turns: Turn[] }[];
  errors: string[];
}

const PLAIN: Record<Property, [string, string]> = { hidden: ['hidden', 'shown'], readonly: ['read only', 'not read only'], disabled: ['disabled', 'not disabled'], required: ['required', 'not required'] };
const show = (f: FormField | undefined, v: unknown) => {
  if (v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length)) return 'empty';
  const label = (x: unknown) => { const o = f?.options?.find((y) => y.value === x); return o && String(o.value) !== o.label ? `${o.label} (${quote(x)})` : typeof x === 'object' ? JSON.stringify(x) : quote(x); };
  return Array.isArray(v) ? v.map(label).join(', ') : label(v);
};

function causeInWords(form: OpenForm, s: FieldState, cause: Cause, state: FormState, situation: Situation): string {
  const name = nameOf(form, s.field);
  if (cause.kind === 'form') return cause.key === 'readOnly' ? 'The whole form is read only.' : 'The whole form is disabled.';
  const on = fieldAt(form, cause.at)!;
  const whose = (word: string) => (cause.at === s.field.at ? `Its ${word} rule` : s.field.parents.includes(cause.at) ? `The ${word} rule of "${nameOf(form, on)}", the ${on.type === 'dynamiclist' ? 'list' : 'group'} around it,` : `The ${word} rule of ${nameOf(form, on)}, which has the same key,`);
  if (cause.kind === 'switch') return `The switch "${cause.key}" is on${cause.at === s.field.at ? '' : ` at ${nameOf(form, on)}, which has the same key`}.`;
  const word = RULES.find((r) => r.key === cause.key)!.words;
  const holder = state.fields.find((x) => x.field.at === cause.at && x.row.every((r, i) => s.row[i] === r)) || s;
  const closure = closureOf({ ...form, schema: onlyRule(form.schema, cause) }, cause.at, !!situation.extended, [cause.key]);
  const values = [...closure.fields.keys()].map((at) => {
    const f = fieldAt(form, at)!;
    const x = state.fields.find((y) => y.field.at === at && y.row.every((r, i) => s.row[i] === r));
    const off = x?.hidden.length ? cause.extension ? ', and is hidden itself' : `, but is hidden itself, so the rule reads ${show(f, x.context && readBy(x, holder))}` : '';
    return `${nameOf(form, f)} is ${show(f, x?.value)}${off}`;
  }).concat([...closure.outside.keys()].map((n) => { const v = n.split('.').reduce((o: any, k) => o?.[k], cause.extension ? { ...(situation.host || {}), record: situation.host, ...state.data } : holder.context); return `${n} is ${v === undefined || v === null ? 'not given' : show(undefined, v)}`; }));
  const none = cause.key !== 'requiredExpression' && !cause.extension && valueOfRule(cause.expression!, holder.context) === null;
  return `${whose(word)} is true: ${cause.expression}. ${values.length ? `Now ${listed(values)}.` : ''}${none ? ` The rule has no answer (null) with these values, and a ${word} rule without an answer counts as true.` : ''}`.trim();
}
/** What a rule of `holder` sees for a hidden field. */
const readBy = (x: FieldState, holder: FieldState) => { const path = x.row.length ? null : x.path; return path ? path.reduce((o: any, k) => o?.[k], holder.context) : x.value; };
function onlyRule(schema: any, cause: Cause): any {
  const copy = structuredClone(schema);
  const keep = componentAt(copy, cause.at);
  for (const c of allComponents(copy.components)) { if (c !== keep || cause.key !== 'conditional.hide') delete c.conditional; if (c.type === 'expression') delete c.expression; }
  return copy;
}

/** Why a field is as it is with these values, and what would change it. */
export function explainField(form: OpenForm, at: string, situation: Situation, row?: number[], given?: FormState): Why {
  const state = given || stateOf(form, situation);
  const s = state.fields.find((x) => x.field.at === at && (!row || x.row.join() === row.join())) || state.fields.find((x) => x.field.at === at);
  const field = fieldAt(form, at)!;
  const name = nameOf(form, field);
  if (!s) return { field: name, key: field.key, state: { hidden: true, readonly: false, disabled: false, required: false, value: undefined }, lines: [`${name} is in a list that has no row, so there is none.`], changes: [], errors: [] };
  const lines: string[] = [];
  const has: Property[] = [];
  const hidden = s.hidden.length > 0;
  for (const p of ['hidden', 'readonly', 'disabled', 'required'] as Property[]) {
    if (!s[p].length || (hidden && p !== 'hidden')) continue;
    has.push(p);
    lines.push(`${name} is ${PLAIN[p][0]}. ${s[p].map((c) => causeInWords(form, s, c, state, situation)).join(' ')}`);
  }
  if (!hidden) {
    const c = componentAt(form.schema, at);
    if (!has.length) lines.push(`${name} is shown${holdsValue(c) || field.type === 'button' ? ' and can be used' : ''}. Nothing hides or locks it with these values.`);
    if (field.type === 'button' && (c.action ?? 'submit') === 'submit') {
      const stops = blockers(form, state).filter((b) => b.field?.field.at !== at);
      lines.push(stops.length ? `Form.js does not lock a Submit button because of errors; it refuses the values after the click. Now it would refuse: ${listed(stops.map((b) => `${nameOf(form, b.field!.field)} (${b.message.replace(/\.$/, '')})`))}.` : 'A click sends the form: Form.js has nothing to refuse with these values.');
      if (situation.readOnly) lines.push('In a read-only form a click on Submit does nothing.');
    }
    if (s.errors.length) lines.push(`${name} is ${show(field, s.value)} now. The form refuses this: ${s.errors.join(' ')}${s.readonly.length || s.disabled.length ? ' Nobody can correct it here, because the field is locked.' : ''}`);
  }
  const changes = (['hidden', 'readonly', 'disabled', 'required'] as Property[]).filter((p) => s[p].some((c) => c.kind === 'rule')).filter((p) => p === 'hidden' || !hidden)
    .map((p) => { const turns = s.row.some((r) => r > 0) ? [] : changesFor(form, at, p, situation); return { what: PLAIN[p][1], when: turns.map((t) => t.say), turns }; }).filter((x) => x.when.length);
  return { field: name, key: field.key, ...(s.row.length ? { row: s.row } : {}), state: { hidden, readonly: s.readonly.length > 0, disabled: s.disabled.length > 0, required: s.required.length > 0, value: s.value }, lines, changes, errors: s.errors };
}

/** Why the form cannot be sent with these values; empty when it can. */
export const whyNotSent = (form: OpenForm, situation: Situation, state = stateOf(form, situation)) => blockers(form, state).map((b) => ({ field: b.field && nameOf(form, b.field.field), key: b.field?.field.key, message: b.message, ...(b.dead ? { locked: true } : {}) }));

// ---------- test cases ----------

export interface TestCase { name: string; field: string; id?: string; at: string; /** the schema key of the rule */ rule: string; data: Record<string, unknown>; host?: Record<string, unknown>; expect: Partial<Record<Property, boolean>> }

/** For each rule: a case where it applies, one where it does not, and for each field it reads the change that turns it. */
export function makeTests(form: OpenForm, { extended = usesExtension(form), ms = 4000, only }: { extended?: boolean; ms?: number; only?: string } = {}): { tests: TestCase[]; skipped: number } {
  const tests: TestCase[] = [];
  const until = Date.now() + ms;
  let skipped = 0;
  for (const f of form.fields) {
    if (only !== undefined && f.at !== only) continue;
    const c = componentAt(form.schema, f.at);
    const mine = RULES.filter((r) => (extended || !r.extension) && ruleAt(c, r.key));
    if (!mine.length) continue;
    if (Date.now() > until) { skipped++; continue; }
    const { cases } = explore(form, f.at, { extended });
    for (const r of mine) {
      const known = cases.map((x) => ({ x, on: answerOf(x, r.key, f.at) })).filter((x) => x.on !== null);
      const picked: typeof known = [];
      const on = known.filter((x) => x.on), off = known.filter((x) => !x.on);
      if (on.length) picked.push(on[0]);
      if (off.length) picked.push(off[0]);
      // one field changed, the other answer
      for (let i = 0; i < (known[0]?.x.picks.length || 0); i++) {
        const pair = on.flatMap((a) => off.filter((b) => a.x.picks.every((v, k) => k === i || v === b.x.picks[k])).map((b) => [a, b]))[0];
        if (pair) picked.push(...pair);
      }
      const words: [string, string] = r.property === 'hidden' ? ['hidden', 'shown'] : PLAIN[r.property];
      for (const p of [...new Set(picked)].slice(0, 6)) {
        const answer = r.property === 'hidden' ? !!p.on : p.x.state[r.property].length > 0;
        tests.push({ name: `${nameOf(form, f)} is ${words[answer ? 0 : 1]} when ${said(p.x) || 'the form opens'}`, field: f.key || c.id || f.label, ...(c.id ? { id: c.id } : {}), at: f.at, rule: r.key, data: p.x.data, ...(Object.keys(p.x.host).length ? { host: p.x.host } : {}), expect: { [r.property]: answer } });
      }
    }
  }
  return { tests: tests.filter((t, i) => tests.findIndex((x) => x.name === t.name) === i), skipped };
}

/** A test file for Vitest that opens the real form in each case. It needs only form-js-viewer, vitest and jsdom. */
export function testFile(form: OpenForm, tests: TestCase[], file = form.name): { text: string; /** cases it has */ cases: number; /** cases it leaves out: only a form with the extension can answer them */ left: number } {
  const usable = tests.filter((t) => t.id && !t.host && ['conditional.hide', 'readonly'].includes(t.rule));
  const rows = usable.map((t) => `  ${JSON.stringify([t.name, t.data, t.id, t.expect.hidden !== undefined ? { shown: !t.expect.hidden } : { readonly: t.expect.readonly }])}`).join(',\n');
  if (!usable.length) return { text: '', cases: 0, left: tests.length };
  // the file field asks the browser for this, and jsdom has none
  const files = form.fields.some((f) => f.type === 'filepicker') ? `globalThis.DataTransfer ??= class {
  items = { add() {} };
  files = Object.assign(document.createElement('input'), { type: 'file' }).files;
};\n` : '';
  return { cases: usable.length, left: tests.length - usable.length, text: `// @vitest-environment jsdom
// npm i -D vitest jsdom @bpmn-io/form-js-viewer, then: npx vitest run
import { readFileSync } from 'node:fs';
import { afterEach, expect, test } from 'vitest';
import { Form } from '@bpmn-io/form-js-viewer';

const schema = JSON.parse(readFileSync(${JSON.stringify(file)}, 'utf8'));

// what it says, the data the form opens with, the id of the field, what to expect
const cases = [
${rows}
];

${files}let form;
afterEach(() => form?.destroy());

test.each(cases)('%s', async (_name, data, id, expected) => {
  const container = document.createElement('div');
  form = new Form({ container });
  await form.importSchema(schema, data);
  await new Promise((done) => setTimeout(done, 20));

  const shown = form.get('formFieldInstanceRegistry').getAll().some((field) => field.id === id);
  if ('shown' in expected) return expect(shown).toBe(expected.shown);
  const box = container.querySelector(\`[id*="-\${id}"]\`).closest('.fjs-form-field');
  expect(box.matches('.fjs-readonly')).toBe(expected.readonly);
});
` };
}

// ---------- plain Form.js or the extension ----------

export interface Need { field: string; key?: string; at: string; what: string; schemaKey: string; plain: string; instead: string; page: string }

const NEEDS: { key: string; what: string; plain: string; instead: string; page: string }[] = [
  { key: 'requiredExpression', what: 'Required by a rule', plain: 'The rule is ignored: only the switch "Required" counts.', instead: 'Two fields with the same label, one of them required, and a Hide if rule on each.', page: 'issue/53-required-only-sometimes' },
  { key: 'disabledExpression', what: 'Disabled by a rule', plain: 'The rule is ignored: the field can be edited.', instead: 'Read only with a rule (key "readonly"), which Form.js runs itself. The value is still sent then.', page: 'reference/evaluator-disabled' },
  { key: 'readonlyExpression', what: 'Read only by a rule', plain: 'The rule is ignored: the field can be edited.', instead: 'Put the same rule into the key "readonly". Form.js runs it itself.', page: 'reference/evaluator-readonly' },
  { key: 'feelExpression', what: 'Value from a rule (Binding)', plain: 'The rule is ignored: the field stays as it is.', instead: 'A field of the type "expression" computes a value; it is not visible itself.', page: 'reference/evaluator-binding' },
  { key: 'latestBindingExpression', what: 'Value from the history (Latest binding)', plain: 'The rule is ignored.', instead: 'Give the value in the data when the form is opened.', page: 'reference/evaluator-latest-binding' },
  { key: 'persistentExpression', what: 'Keep the value while hidden', plain: 'It is ignored: a hidden field is not sent.', instead: 'Send the value from the data the form was opened with.', page: 'reference/evaluator-persistent' },
  { key: 'persistent', what: 'Keep the value while hidden', plain: 'It is ignored: a hidden field is not sent.', instead: 'Send the value from the data the form was opened with.', page: 'reference/evaluator-persistent' },
  { key: 'showLatestValueExpression', what: 'Show the latest value', plain: 'It is ignored.', instead: 'Give the value in the data when the form is opened.', page: 'reference/evaluator-show-latest-value' },
  { key: 'showLatestValue', what: 'Show the latest value', plain: 'It is ignored.', instead: 'Give the value in the data when the form is opened.', page: 'reference/evaluator-show-latest-value' },
  { key: 'dropdown_config', what: 'Searchable dropdown', plain: 'Its settings are ignored.', instead: 'A "select" with "searchable" on, or a "taglist" for several values.', page: 'reference/components' },
  { key: 'autoFillLogic', what: 'Fill in from another record', plain: 'It is ignored.', instead: 'Give the values in the data when the form is opened.', page: 'reference/autofill' },
  { key: 'validation_rules', what: 'Rules for a date', plain: 'They are ignored.', instead: 'No limit for dates except "Disallow past dates".', page: 'reference/validation' }
];
const filled = (v: unknown) => v !== undefined && v !== null && v !== '' && v !== false && !(Array.isArray(v) && !v.length) && !(typeof v === 'object' && !Array.isArray(v) && !Object.keys(v as object).length);

/** What in this form plain Form.js does not do. Empty: the form runs in plain Form.js, for example in Camunda. */
export function needsOf(form: OpenForm): Need[] {
  const out: Need[] = [];
  for (const f of form.fields) {
    const c = componentAt(form.schema, f.at);
    const me = { field: nameOf(form, f), ...(f.key ? { key: f.key } : {}), at: f.at };
    if (!BUILT_IN.includes(f.type)) out.push({ ...me, what: `Field type "${f.type}"`, schemaKey: 'type', plain: `Form.js stops: "form field of type <${f.type}> not supported".`, instead: CUSTOM.includes(f.type) ? { dropdown: 'A "select", or a "taglist" for several values.', fileupload: 'The built-in "filepicker".', datatable: 'The built-in "table" shows rows; it cannot select them.', gridfield: 'A "dynamiclist" with one field per column.', imageannotate: 'No built-in field does this.' }[f.type]! : 'Register this type in your project.', page: CUSTOM.includes(f.type) ? 'reference/components' : 'issue/15-field-type-not-registered' });
    for (const n of NEEDS) if (filled(c[n.key]) && !(n.key === 'dropdown_config' && f.type === 'dropdown')) out.push({ ...me, what: n.what, schemaKey: n.key, plain: n.plain, instead: n.instead, page: n.page });
    // a rule Form.js runs itself, with a name only the extension gives
    for (const key of ['conditional.hide', 'readonly']) {
      const rule = ruleAt(c, key);
      if (!rule) continue;
      const given = [...closureOf({ ...form, schema: onlyRule(form.schema, { kind: 'rule', key, at: f.at }) }, f.at, false, [key]).outside.keys()].filter((n) => /^record(_|\.|$)|^(creator|assigned_groups|create_time|sla_status|current_phases|assignees)/.test(n));
      if (given.length) out.push({ ...me, what: `${key === 'readonly' ? 'Read only' : 'Hide'} rule reads ${listed(given)}`, schemaKey: key, plain: `${listed(given)} ${given.length > 1 ? 'are' : 'is'} empty unless your app puts ${given.length > 1 ? 'them' : 'it'} into the data of the form.`, instead: 'Put the values into the data when the form is opened.', page: 'reference/feel-context' });
    }
  }
  return out;
}
/** The form has keys or types that only do something with the extension. */
export const usesExtension = (form: OpenForm) => form.fields.some((f) => { const c = componentAt(form.schema, f.at); return CUSTOM.includes(f.type) || NEEDS.some((n) => filled(c[n.key])); });
