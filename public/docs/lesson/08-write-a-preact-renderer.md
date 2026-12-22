---
id: lesson/08-write-a-preact-renderer
title: "Write a Preact renderer"
kind: lesson
status: article-differs-source-wins
order: 8
part: 2
tracks: [component]
minutes: 12
summary: "A renderer is a Preact component: form-js passes it field, value, disabled, readonly, errors and domId, and it reports a new value with onChange({ value }). Label, Description and Errors come from the viewer. The FormField wrapper adds the field to the change and turns onChange into a no-op while the field is locked."
keywords: [write a custom component, custom component, renderer, Preact, htm, props, field, value, disabled, readonly, errors, domId, onChange, onBlur, onFocus, Label, Description, Errors, FormField, emptyValue, React, rating, build lab]
sources:
  - type: article
    ref: "A2 Building your first custom field (four layers)"
    note: "source wins (blueprint §8): form-js adds the field to onChange itself, so { value } is enough; domId is a prop, no FormContext lookup needed"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L2198-L2349"
    note: "FormField: the wrapper around every renderer"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L2307-L2315"
    note: "onChange wrapper: { field, indexes, fieldInstance, ...update }"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L2321-L2335"
    note: "the props: disabled, errors, domId, value, readonly; onChange, onBlur and onFocus become no-ops when disabled or read-only"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L717-L727"
    note: "prefixId: fjs-form-<formId>-<fieldId>, plus _<index> per dynamic-list row"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L10109-L10138"
    note: "Form._update: validates the new value, stores it at the field's path, emits changed"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L1927-L2000"
    note: "Description, Errors and Label"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L5-L7"
    note: "form-js imports preact, preact/hooks and preact/jsx-runtime"
  - type: source
    ref: "src/book/build/rating.ts#L56-L86 (Field Guide)"
    note: "the lab's Rating renderer and its config"
  - type: source
    ref: "src/formjs/fields/core.ts#L1-L23 (Field Guide)"
    note: "html = htm.bind(h): JSX-like markup for Preact without a build step"
  - type: source
    ref: "src/formjs/fields/datetime.ts#L53-L73 (Field Guide)"
    note: "a shipped renderer: the same props, onChange({ value })"
  - type: source
    ref: "vite.config.ts#L8-L13 (Field Guide)"
    note: "one Preact instance: hooks from a second copy would crash"
  - type: source
    ref: "src/formjs/fieldTypes/gridField/render/Gridfield.js#L15-L20"
    note: "the source's renderers use htm through diagram-js/lib/ui"
  - type: source
    ref: "src/formjs/fieldTypes/select/render/SelectFieldRenderer.js#L41-L48"
    note: "the source also calls onChange({ value }) without the field"
related: [article/02-custom-field-four-layers, article/09-react-inside-preact, reference/components, lesson/07-anatomy-of-a-field-config, lesson/09-register-it-see-it-in-the-palette, lesson/10-values-onchange-and-value-shape]
lab:
  type: build
steps:
  - title: "Read the renderer"
    text: 'Click **Code**. Part 1 is the renderer: a function that gets `props` and returns markup. Then click **Preview**.'
  - title: "Rate the visit"
    text: 'In the preview, click the 4th star. The renderer calls `onChange({ value: 4 })`.'
    check: { kind: data, field: score, equals: 4 }
  - title: "Click it again"
    text: 'Click the 4th star once more. The renderer sends the empty value: `null`.'
    check: { kind: data, field: score, equals: null }
  - title: "Change the empty value"
    text: 'Set **Empty value** to `0`. The lab builds the field again; form-js now starts the field at `0`.'
    check: { kind: data, field: score, equals: 0 }
  - title: "Change the look"
    text: 'Set **Look** to *Numbered buttons*. Same props, same value, other markup. Look at **Code** again: only the button text changed.'
    check: { kind: build, path: style, equals: buttons }
---

# Write a Preact renderer

The config says what a field type is. The renderer draws it. In Form.js a renderer is a small **Preact** component with a fixed set of props. This lesson builds one: a Rating field.

## What you will do

- Read a renderer: what comes in, what goes out.
- Change the value from the preview and watch the form data.
- Change the empty value and the markup, and see what stays the same.

## Props in

Form.js never renders your component directly. Each field is wrapped in `FormField`, which reads the form state and passes your component these props (upstream `@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L2321-L2335`):

| Prop | What it is |
|---|---|
| `field` | the field's schema object: `label`, `key`, `description`, your own keys (here `rating_max`) |
| `value` | the current value at the field's path in the data |
| `disabled`, `readonly` | the locks; a read-only form makes every field read-only and none disabled |
| `errors` | this field's error messages (a list) |
| `domId` | a unique id for the field's input, made from the form id and the field id |
| `onChange`, `onBlur`, `onFocus` | call these; they are no-ops while the field is disabled or read-only |

The lab's Rating renderer (`src/book/build/rating.ts#L59-L77`), shortened:

```js
function Rating(props) {
  const { field, value, disabled, readonly, errors = [], domId } = props;
  const max = field.rating_max ?? 5;
  const set = (n) => props.onChange({ value: value === n ? null : n });
  return html`
    <div class="fjs-form-field fjs-form-field-rating">
      <${Label} id=${domId + '-label'} label=${field.label} required=${field.validate?.required} />
      <div role="radiogroup" aria-labelledby=${domId + '-label'}>
        ${[...Array(max)].map((_, i) => i + 1).map((n) => html`
          <button type="button" role="radio" aria-checked=${value === n}
            disabled=${disabled || readonly} onClick=${() => set(n)}>★</button>`)}
      </div>
      <${Description} id=${domId + '-description'} description=${field.description} />
      <${Errors} id=${domId + '-error-message'} errors=${errors} />
    </div>`;
}
```

`Label`, `Description` and `Errors` are exported by `@bpmn-io/form-js-viewer` (`#L1927-L2000`). Use them: they template the text (`{{ }}`), add the required star and the `aria-live` error list, and use the class names the Form.js CSS styles.

## One value out

The renderer reports a change with `onChange({ value })`. `FormField` adds the rest before it reaches the form (`#L2307-L2315`):

```js
_onChange({ field, indexes, fieldInstance, ...update });
```

Then `Form._update` validates the value, stores it at the field's path and emits `changed` (`#L10109-L10138`). The form then renders again with the new `value` prop. The renderer keeps no copy of the value; it shows what it gets.

Article 2 says to always send `onChange({ field, value })` and "never omit" the field. In form-js the wrapper adds the field for you, and the shipped Field Guide fields send only `{ value }` (`src/formjs/fields/datetime.ts#L60`). The original project does the same in its select field (`src/formjs/fieldTypes/select/render/SelectFieldRenderer.js#L41-L48`). The article also builds ids from `formId` in `FormContext`. The `domId` prop is that id already, plus the row index inside a dynamic list (`prefixId`, `#L717-L727`), so two rows never share an id.

## Why Preact and htm

Form.js renders with Preact: it imports `preact`, `preact/hooks` and `preact/jsx-runtime` (`#L5-L7`). Your renderer runs inside that tree, so it must be a Preact component and use Preact's hooks. React components and React hooks do not work there; lesson 14 shows how to mount a React island inside a field.

There must also be **one** copy of Preact. The Properties Panel package ships its own; the Field Guide sends every import to the root copy, because hooks from a second copy crash (`vite.config.ts#L8-L13`).

`htm` gives JSX-like markup in a tagged template, with no build step: `const html = htm.bind(h)` (`src/formjs/fields/core.ts#L23`). The original project uses the same thing through `diagram-js/lib/ui` (`src/formjs/fieldTypes/gridField/render/Gridfield.js#L15-L20`). JSX compiled for Preact works too.

## What the lab showed

- A click sends a number; a second click on the same star sends the empty value.
- **Empty value** is a config key, not a prop. form-js uses it for the first value (lesson 7), and the renderer uses the same value to clear.
- **Look** changes only the markup. The value, the props and the data stay the same.

## What to remember

- A renderer gets `field`, `value`, `disabled`, `readonly`, `errors` and `domId`, and draws only from them.
- It reports a change with `onChange({ value })`; form-js adds the field, validates and stores the value.
- It is a Preact component (htm or Preact JSX), with `Label`, `Description` and `Errors` from the viewer.

## Next

[9 · Register it, see it in the Palette](/book/09-register-it-see-it-in-the-palette): make the editor and the viewer know the new type.
