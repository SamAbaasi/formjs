/**
 * Whole forms, put together from the ready components: each one runs on the page and comes with one command.
 * A line is a heading, or [component, label, more]. `more` can hold the key, required, hide (a FEEL rule) and settings.
 */
import { READY, readyChoice, readyComponent, readyFiles } from './ready';
import { pascal, SITE } from './write';

type More = { key?: string; required?: boolean; hide?: string; options?: string[]; [setting: string]: unknown };
type Line = string | [component: string, label: string, more?: More];
export interface Whole { slug: string; name: string; say: string; lines: Line[] }

const must = { required: true };
const whole = (name: string, say: string, lines: Line[]): Whole => ({ slug: name.toLowerCase().replace(/ /g, '-'), name, say, lines });
export const WHOLE: Whole[] = [
  whole('Open an account', 'Who somebody is, which document they showed, and where they pay tax.', [
    'About you', ['person-name', 'Your name', must], ['birth-date', 'Date of birth', must], ['address-fields', 'Where do you live?', must], ['phone-input', 'Phone'], ['repeat-input', 'Email', { key: 'email', required: true }],
    'Your document', ['id-document', 'Which one do you have with you?', must], ['two-sides', 'A photo of both sides'],
    'The last questions', ['tax-residences', 'Where do you pay tax?'], ['consent-choices', 'Do you agree?', must], ['signature-pad', 'Sign here', must]
  ]),
  whole('Ask for a loan', 'The amount with its payment per month, then what comes in and what goes out.', [
    'The loan', ['loan-terms', 'How much do you need?', must], ['suggest-input', 'What is it for?', { key: 'purpose', options: ['Car', 'Kitchen', 'Moving', 'Studies'] }],
    'Your money', ['amount-per', 'What do you earn?', { key: 'income', required: true }], ['amount-per', 'What is your rent?', { key: 'rent' }], ['period-input', 'Since when do you work there?', { key: 'work' }], ['yes-details', 'Do you pay back other loans?', { key: 'otherLoans' }],
    'Your account', ['iban-input', 'Where should the money go?', must], ['signature-pad', 'Sign here', must]
  ]),
  whole('Report a claim', 'It asks about the car only when it was the car, and about things only when it was the home.', [
    'What happened', ['date-time', 'When was it?', { key: 'when', required: true, allow: 'earlier' }], ['step-select', 'What was it?', { key: 'kind', required: true, options: ['car/crash: Car / Crash', 'car/parking: Car / Parking', 'car/theft: Car / Theft', 'home/water: Home / Water', 'home/fire: Home / Fire', 'home/theft: Home / Theft'] }],
    ['car-damage', 'Where is the car damaged?', { hide: '=not(starts with(kind, "car"))' }], ['vin-input', 'Vehicle number', { hide: '=not(starts with(kind, "car"))' }], ['line-items', 'What is lost or broken?', { hide: '=not(starts with(kind, "home"))' }],
    ['photo-notes', 'A photo, with an arrow to the place'],
    'The payment', ['iban-input', 'Your account', must], ['signature-pad', 'Sign here', must]
  ]),
  whole('Order a phone plan', 'The plan with its price, and either a new number or the old one.', [
    'Your plan', ['plan-builder', 'What do you need?', must], ['yes-no', 'Do you want to keep your number?', { key: 'keep' }], ['phone-input', 'Your number now', { key: 'oldNumber', hide: '=keep != true' }], ['number-picker', 'Choose a new number', { key: 'newNumber', hide: '=keep = true' }],
    'About you', ['person-name', 'Your name', must], ['address-fields', 'Your address', must], ['visit-window', 'When may we bring the router?'], ['consent-choices', 'Do you agree?', must]
  ]),
  whole('Apply for a job', 'Earlier jobs on a line of time, skills with a level, and the papers.', [
    'About you', ['person-name', 'Your name', must], ['repeat-input', 'Email', { key: 'email', required: true }], ['phone-input', 'Phone'],
    'What you did', ['job-history', 'Where did you work?'], ['skill-levels', 'What can you do?'], ['file-upload', 'Your papers', { accept: '.pdf,.docx' }],
    'What you want', ['choice-cards', 'How would you like to work?', { key: 'time', options: ['full: Full time - 40 hours', 'part: Part time - 20 to 30 hours', 'free: On call - when you are needed'] }], ['money-input', 'What would you like to earn in a year?', { key: 'wish' }], ['due-date', 'When could you start?', { key: 'start' }], ['read-and-agree', 'How we keep your data', must]
  ]),
  whole('Apply at an office', 'The people of a household, what comes in, and the papers.', [
    'About you', ['person-name', 'Your name', must], ['birth-date', 'Date of birth', must], ['address-fields', 'Where do you live?', must], ['people-list', 'Who lives with you?'],
    'Your situation', ['amount-per', 'What comes in?', { key: 'income', required: true }], ['yes-details', 'Do you get support already?', { key: 'support' }], ['file-upload', 'Your papers'],
    'At the end', ['read-and-agree', 'Your duties', must], ['signature-pad', 'Sign here', must]
  ]),
  whole('Report a visit', 'For somebody on site with a phone: one press for the time, a code to scan, a list to go through.', [
    'On site', ['stamp-time', 'Arrival', must], ['place-input', 'Where are you?'], ['code-scan', 'Which machine is it?', must],
    'The work', ['inspection-list', 'What did you check?', must], ['measured-value', 'Pressure'], ['before-after', 'Photos'], ['work-timer', 'Time of work'],
    'At the end', ['score-scale', 'How happy is the customer?', { key: 'happy', lowLabel: 'Not at all', highLabel: 'Very' }], ['signature-pad', 'The customer signs here', must]
  ]),
  whole('Buy something', 'What, from whom, and who says yes. It asks for a reason when it is not the lowest price.', [
    'What you need', ['suggest-input', 'What is it for?', { key: 'purpose', required: true, options: ['New colleague', 'Repair', 'Project', 'Stock'] }], ['line-items', 'What do you want to buy?', must], ['due-date', 'By when?', { key: 'needed' }],
    'The offers', ['quote-compare', 'Three offers'], ['file-upload', 'The offers as files'], ['user-picker', 'Who decides?', { key: 'approver', required: true }]
  ]),
  whole('Ask for leave', 'The working days are counted, somebody stands in, and the manager decides.', [
    'Your leave', ['button-choice', 'What is it?', { key: 'kind', required: true, options: ['Holiday', 'Family', 'Moving', 'Other'] }], ['leave-days', 'From when to when?', must], ['user-picker', 'Who stands in for you?', { key: 'standIn' }], ['counted-text', 'Anything else?', { key: 'note' }],
    'For the manager', ['decision-buttons', 'Your decision']
  ]),
  whole('Before a first visit', 'What a doctor asks first: where it hurts, what is taken, whom to call.', [
    'About you', ['person-name', 'Your name', must], ['birth-date', 'Date of birth', must], ['contact-person', 'Whom do we call in an emergency?', { withRole: false }],
    'How you are', ['outline-marks', 'Where does it hurt?'], ['score-scale', 'How strong is it?', { key: 'strength', lowLabel: 'Hardly', highLabel: 'Very strong', hide: '=count(places) = 0' }], ['dose-plan', 'What do you take?'], ['yes-details', 'Do you have an allergy?', { key: 'allergy', required: true }],
    'At the end', ['consent-choices', 'Do you agree?', must], ['signature-pad', 'Sign here', must]
  ])
];
export const wholeOf = (name: string) => WHOLE.find((w) => w.name === name);
export const typesOf = (w: Whole) => [...new Set(w.lines.flatMap((l) => (typeof l === 'string' ? [] : [l[0]])))];

const KEYS: Record<string, string> = { 'person-name': 'name', 'birth-date': 'born', 'address-fields': 'address', 'phone-input': 'phone', 'iban-input': 'account', 'signature-pad': 'signature', 'outline-marks': 'places', 'consent-choices': 'consents', 'file-upload': 'files' };
const camel = (type: string) => type.replace(/-(\w)/g, (_, c) => c.toUpperCase());
const option = (text: string) => { const [, value, label] = /^([^:]+):\s*(.+)$/.exec(text) || [text, text.toLowerCase(), text]; return { value: value.trim(), label }; };

/** the form as Form.js keeps it */
export function schemaOf(w: Whole) {
  let n = 0;
  const components = w.lines.map((line) => {
    const id = `Field_${++n}`;
    if (typeof line === 'string') return { type: 'text', id, text: `### ${line}` };
    const [type, label, { key, required, hide, options, ...props } = {} as More] = line, first = options ?? READY.find((r) => r.name === type)!.options;
    return { type, id, key: key ?? KEYS[type] ?? camel(type), label, ...(first && { values: first.map(option) }), ...(required && { validate: { required: true } }), ...(hide && { conditional: { hide } }), ...(Object.keys(props).length && { props }) };
  });
  return { type: 'default', id: camel(w.slug), schemaVersion: 19, components };
}

/** the module that loads all fields of the form at once */
export const codeOf = (w: Whole) => `${typesOf(w).map((t) => `import { ${pascal(t)}Field } from '../${t}/${t}-field';`).join('\n')}
import schema from './${w.slug}.json';

export { schema };
export const fields = [${typesOf(w).map((t) => `${pascal(t)}Field`).join(', ')}];
`;
export const useWhole = (w: Whole) => `import { schema, fields } from './formjs/forms/${w.slug}';

const form = new Form({ container, additionalModules: fields });
await form.importSchema(schema);
`;

/** /r/forms/<slug>.json: the form and its module; the components come from their own addresses */
export const wholeItem = (w: Whole) => JSON.stringify({
  $schema: 'https://ui.shadcn.com/schema/registry-item.json', name: w.slug, type: 'registry:item', title: w.name, description: w.say,
  registryDependencies: typesOf(w).map((t) => `${SITE}/r/${t}.json`),
  files: [[`${w.slug}.json`, JSON.stringify(schemaOf(w), null, 2) + '\n'], [`${w.slug}.ts`, codeOf(w)]].map(([name, content]) => ({ path: `src/formjs/forms/${name}`, type: 'registry:file', target: `~/src/formjs/forms/${name}`, content }))
}, null, 2) + '\n';

/** the fields of a form, ready for Form.js on this page */
export async function fieldsOf(types: string[]) {
  const [{ readComponent }, { planFor }, { settingsOf }, { reactField }] = await Promise.all([import('./read'), import('./plan'), import('./write'), import('./kit/react-field.js' as string) as Promise<any>]);
  return Promise.all(types.map(async (type) => {
    const r = READY.find((x) => x.name === type)!, [file] = await readyFiles(type), plan = planFor(readComponent(file.name, file.text)), choice = readyChoice(r, Object.keys(plan.settings));
    return reactField({ type, label: r.label, component: await readyComponent(type), value: plan.value, change: plan.change, kind: plan.kind, disabled: plan.disabled, aria: plan.aria, choices: plan.choices, options: r.options, settings: settingsOf(plan, choice), icon: '' });
  }));
}
