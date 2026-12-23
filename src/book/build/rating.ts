/**
 * The "build" lab's template: a Rating field, from the reader's choices.
 *
 * Two outputs from one set of choices:
 *   - `ratingModules(choices)`: the real modules, registered in the lab's editor and viewer;
 *   - `ratingCode(choices)`: the code a reader would write for the same field (read-only).
 * They are kept in step by hand; tests/unit/build.test.ts checks that the code mentions
 * every choice. Free code editing is not in this version: the choices are the inputs.
 */
import { h } from 'preact';
import htm from 'htm';
import { Description, Errors, Label } from '@bpmn-io/form-js-viewer';
import { NumberFieldEntry, isNumberFieldEntryEdited } from '@bpmn-io/properties-panel';
import { PanelBridge, useDebounce } from '../../formjs/editor/entries';

const html = htm.bind(h);

export type RatingChoices = {
  type: string;
  label: string;
  group: 'basic-input' | 'selection' | 'presentation';
  keyed: boolean;
  emptyValue: 'null' | '0';
  style: 'stars' | 'buttons';
  registerIn: 'both' | 'viewer' | 'editor';
  panelGroup: boolean;
};

export const RATING_DEFAULTS: RatingChoices = {
  type: 'rating',
  label: 'Rating',
  group: 'selection',
  keyed: true,
  emptyValue: 'null',
  style: 'stars',
  registerIn: 'both',
  panelGroup: false
};

export const cleanType = (t: string) => (t || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '') || 'rating';
const empty = (c: RatingChoices) => (c.emptyValue === '0' ? 0 : null);
const camel = (t: string) => t.replace(/(^|[-_])([a-z0-9])/g, (_, __, ch) => ch.toUpperCase());

/** The form the lab starts with: one field of the new type, and one text field to compare. */
export function ratingSchema(c: RatingChoices) {
  return {
    type: 'default',
    id: 'build_lab',
    components: [
      { type: cleanType(c.type), key: 'score', label: 'How did the visit go?', rating_max: 5 },
      { type: 'textfield', key: 'comment', label: 'Comment' }
    ]
  };
}

export function ratingModules(c: RatingChoices) {
  const type = cleanType(c.type);

  function Rating(props: any) {
    const { field, value, disabled, readonly, errors = [], domId } = props;
    const max = Math.min(10, Math.max(1, Number(field.rating_max) || 5));
    const locked = disabled || readonly;
    const set = (n: number) => !locked && props.onChange({ value: value === n ? empty(c) : n });
    const items = Array.from({ length: max }, (_, i) => i + 1);
    return html`
      <div class=${'fjs-form-field fjs-form-field-' + type + (errors.length ? ' fjs-has-errors' : '')}>
        <${Label} id=${`${domId}-label`} label=${field.label} required=${!!field.validate?.required} />
        <div class=${'fg-rating ' + c.style} role="radiogroup" aria-labelledby=${`${domId}-label`} data-testid="rating">
          ${items.map((n) => html`
            <button type="button" key=${n} role="radio" aria-checked=${value === n ? 'true' : 'false'} aria-label=${`${n} of ${max}`}
              class=${(typeof value === 'number' && n <= value ? 'on' : '') + (value === n ? ' current' : '')} disabled=${locked}
              onClick=${() => set(n)}>${c.style === 'stars' ? '★' : n}</button>`)}
        </div>
        <${Description} id=${`${domId}-description`} description=${field.description} />
        <${Errors} id=${`${domId}-error-message`} errors=${errors} />
      </div>`;
  }
  Rating.config = {
    type,
    keyed: c.keyed,
    label: c.label || 'Rating',
    group: c.group,
    emptyValue: empty(c),
    sanitizeValue: ({ value }: any) => (Number.isInteger(value) ? value : empty(c)),
    create: (options: any = {}) => ({ rating_max: 5, ...options })
  };

  class RegisterRating {
    static $inject = ['formFields'];
    constructor(formFields: any) { formFields.register(type, Rating); }
  }
  const module = { __init__: ['ratingField'], ratingField: ['type', RegisterRating] };

  function MaxEntry(props: any) {
    const { element: field, id, editField } = props;
    const debounce = useDebounce();
    return html`<${PanelBridge} testid="build-entry-max"><${NumberFieldEntry} element=${field} id=${id} label="Highest rating" min=${1} max=${10}
      debounce=${debounce} getValue=${() => field.rating_max ?? 5} setValue=${(v: any) => editField(field, ['rating_max'], v === '' || v == null ? undefined : Number(v))} /><//>`;
  }
  class RatingPropertiesProvider {
    static $inject = ['propertiesPanel'];
    constructor(propertiesPanel: any) { propertiesPanel.registerProvider(this, 500); }
    getGroups(field: any, editField: any) {
      return (groups: any[]) => {
        if (field?.type !== type) return groups;
        const group = { id: 'rating', label: 'Rating', entries: [{ id: `rating-max-${field.id}`, component: MaxEntry, editField, isEdited: isNumberFieldEntryEdited }] };
        const at = groups.findIndex((g) => g.id === 'general');
        return [...groups.slice(0, at + 1), group, ...groups.slice(at + 1)];
      };
    }
  }
  const panelModule = { __init__: ['ratingPropertiesProvider'], ratingPropertiesProvider: ['type', RatingPropertiesProvider] };

  return {
    editor: [...(c.registerIn !== 'viewer' ? [module] : []), ...(c.panelGroup && c.registerIn !== 'viewer' ? [panelModule] : [])],
    viewer: c.registerIn !== 'editor' ? [module] : []
  };
}

/** The look of it, in the lab and in the Studio: `.fg-rating` in formjs/fields/fields.css. */
export function ratingCss(c: RatingChoices) {
  const at = `.${cleanType(c.type)}-choice`, stars = c.style === 'stars';
  return `${at} { display: flex; flex-wrap: wrap; gap: 4px; margin: 4px 0; }
${at} button { min-width: 36px; height: 36px; border: 1px solid #c6c6c6; border-radius: 6px; background: #fff; color: ${stars ? '#b0b0b0' : '#33312c'}; font-size: ${stars ? 18 : 14}px; line-height: 1; cursor: pointer; }
${at} button.on { ${stars ? 'border-color: #e3b341; color: #d99a00' : 'border-color: #1f1e1b; background: #1f1e1b; color: #fff'}; }
${at} button:disabled { cursor: default; opacity: .7; }
`;
}

/** The code for the same choices, as a reader would write it. */
export function ratingCode(c: RatingChoices) {
  const type = cleanType(c.type);
  const Name = camel(type) + 'Field';
  const emptyV = c.emptyValue === '0' ? '0' : 'null';
  const face = c.style === 'stars' ? `'★'` : 'n';
  const lines = [
    `import { h } from 'preact';`,
    `import htm from 'htm';`,
    `import { Label, Description, Errors } from '@bpmn-io/form-js-viewer';`,
    ...(c.panelGroup ? [
      `import { NumberFieldEntry, isNumberFieldEntryEdited } from '@bpmn-io/properties-panel';`,
      `import { usePropertiesPanelService } from '@bpmn-io/form-js-editor';`
    ] : []),
    `import './${type}-field.css';`,
    ``,
    `const html = htm.bind(h); // form-js renders with Preact`,
    ``,
    `// 1. The renderer: props in, onChange({ value }) out.`,
    `export function ${Name}(props) {`,
    `  const { field, value, disabled, readonly, errors = [], domId } = props;`,
    `  const max = field.rating_max ?? 5;`,
    `  const set = (n) => props.onChange({ value: value === n ? ${emptyV} : n });`,
    `  return html\``,
    `    <div class="fjs-form-field fjs-form-field-${type}">`,
    `      <\${Label} id=\${domId + '-label'} label=\${field.label} />`,
    `      <div class="${type}-choice" role="radiogroup" aria-labelledby=\${domId + '-label'}>`,
    `        \${[...Array(max)].map((_, i) => i + 1).map((n) => html\``,
    `          <button type="button" role="radio" aria-checked=\${value === n} aria-label=\${n + ' of ' + max}`,
    `            class=\${n <= value ? 'on' : ''}`,
    `            disabled=\${disabled || readonly} onClick=\${() => set(n)}>\${${face}}</button>\`)}`,
    `      </div>`,
    `      <\${Description} id=\${domId + '-description'} description=\${field.description} />`,
    `      <\${Errors} id=\${domId + '-error-message'} errors=\${errors} />`,
    `    </div>\`;`,
    `}`,
    ``,
    `// 2. The config: what form-js and the editor read.`,
    `${Name}.config = {`,
    `  type: '${type}',`,
    `  keyed: ${c.keyed},${c.keyed ? '' : '        // not keyed: no value is bound or submitted'}`,
    `  label: '${(c.label || 'Rating').replace(/'/g, "\\'")}',  // the Palette entry`,
    `  group: '${c.group}',`,
    `  emptyValue: ${emptyV},`,
    `  sanitizeValue: ({ value }) => (Number.isInteger(value) ? value : ${emptyV}),`,
    `  create: (options = {}) => ({ rating_max: 5, ...options })`,
    `};`,
    ``,
    `// 3. Registration: a module that registers the type.`,
    `class Register${Name} {`,
    `  static $inject = ['formFields'];`,
    `  constructor(formFields) { formFields.register('${type}', ${Name}); }`,
    `}`,
    `export const ${Name}Module = {`,
    `  __init__: ['${camel(type).replace(/^./, (x) => x.toLowerCase())}Field'],`,
    `  ${camel(type).replace(/^./, (x) => x.toLowerCase())}Field: ['type', Register${Name}]`,
    `};`
  ];
  if (c.panelGroup) {
    lines.push(
      ``,
      `// 4. The Properties Panel: an entry for the setting, and a provider that adds a group for it.`,
      `function MaxEntry(props) {`,
      `  const { element: field, id, editField } = props;`,
      `  const debounce = usePropertiesPanelService('debounce');`,
      `  return html\`<\${NumberFieldEntry} element=\${field} id=\${id} label="Highest rating" min=\${1} max=\${10}`,
      `    debounce=\${debounce} getValue=\${() => field.rating_max ?? 5}`,
      `    setValue=\${(v) => editField(field, ['rating_max'], v === '' || v == null ? undefined : Number(v))} />\`;`,
      `}`,
      ``,
      `class ${Name}PropertiesProvider {`,
      `  static $inject = ['propertiesPanel'];`,
      `  constructor(propertiesPanel) { propertiesPanel.registerProvider(this, 500); }`,
      `  getGroups(field, editField) {`,
      `    return (groups) => {`,
      `      if (field.type !== '${type}') return groups;`,
      `      const at = groups.findIndex((g) => g.id === 'general');`,
      `      groups.splice(at + 1, 0, {`,
      `        id: 'rating', label: 'Rating',`,
      `        entries: [{ id: \`rating-max-\${field.id}\`, component: MaxEntry, editField, isEdited: isNumberFieldEntryEdited }]`,
      `      });`,
      `      return groups;`,
      `    };`,
      `  }`,
      `}`,
      `export const ${Name}PropertiesModule = {`,
      `  __init__: ['${camel(type).replace(/^./, (x) => x.toLowerCase())}PropertiesProvider'],`,
      `  ${camel(type).replace(/^./, (x) => x.toLowerCase())}PropertiesProvider: ['type', ${Name}PropertiesProvider]`,
      `};`
    );
  }
  const editorMods = [...(c.registerIn !== 'viewer' ? [`${Name}Module`] : []), ...(c.panelGroup && c.registerIn !== 'viewer' ? [`${Name}PropertiesModule`] : [])];
  const viewerMods = c.registerIn !== 'editor' ? [`${Name}Module`] : [];
  const file = `./${type}-field.js`;
  const used = [...new Set([...editorMods, ...viewerMods])];
  lines.push(
    ``,
    `// ${c.panelGroup ? '5' : '4'}. Load it, in your app: the editor (Palette, canvas, panel) and the viewer each need the type.`,
    `//   import { FormEditor } from '@bpmn-io/form-js-editor';`,
    `//   import { Form } from '@bpmn-io/form-js-viewer';`,
    ...(used.length ? [`//   import { ${used.join(', ')} } from '${file}';`] : []),
    `//   new FormEditor({ container: document.querySelector('#editor'), additionalModules: [${editorMods.join(', ')}] });${c.registerIn === 'viewer' ? '  // ⚠ the editor does not know the type' : ''}`,
    `//   new Form({ container: document.querySelector('#form'), additionalModules: [${viewerMods.join(', ')}] });${c.registerIn === 'editor' ? '  // ⚠ the viewer does not know the type' : ''}`
  );
  return lines.join('\n');
}
