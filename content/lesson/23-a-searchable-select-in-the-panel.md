---
id: lesson/23-a-searchable-select-in-the-panel
title: "A searchable select in the panel"
kind: lesson
status: article-differs-source-wins
order: 23
part: 3
tracks: []
minutes: 12
summary: "A native select is unusable for a long list. A searchable select is a small Preact component: an open flag, a search text, a highlighted index, a click-outside listener and keyboard handling, with onInput (not onChange) on the search box. Render it as a component, give it the combobox roles, compare values loosely, and keep one copy: the source has three, none of them reachable by keyboard."
keywords: [searchable select, combobox, listbox, option, search, filter, highlighted index, keyboard, ArrowDown, Enter, Escape, click outside, onInput, onChange, Preact, aria, role, tabindex, render vs call, hooks, three copies, large list, dialog, Dropdown+]
sources:
  - type: article
    ref: "A14 Building a searchable select"
    note: "source wins (blueprint §8): the component was never extracted to a shared file; there are three local copies, and none has the aria attributes the article shows; inside form-js-editor, preact/compat makes onChange on a text input fire on every key"
  - type: source
    ref: "src/formjs/fieldTypes/common/propertiesPanel/AutoFillPropertiesProvider.js#L64-L276"
    note: "one copy of SearchableSelect: state, click outside, keyboard, onInput, a div as the trigger"
  - type: source
    ref: "src/formjs/fieldTypes/common/propertiesPanel/AutoFillPropertiesProvider.js#L494"
    note: "called as a plain function: return SearchableSelect({ … })"
  - type: source
    ref: "src/formjs/fieldTypes/dropdown/propertiesPanel/DropdownPropertiesProvider.js#L304-L549"
    note: "the second copy"
  - type: source
    ref: "src/formjs/fieldTypes/common/propertiesPanel/[record auto-fill provider].js#L63"
    note: "the third copy"
  - type: source
    ref: "src/formjs/fields/dropdown.ts#L183-L199 (Field Guide)"
    note: "the Field Guide's combobox: click outside, highlight reset, keyboard"
  - type: source
    ref: "src/formjs/fields/dropdown.ts#L209-L254 (Field Guide)"
    note: "roles and aria attributes, read-only input when not searchable, onInput, the large-list dialog"
  - type: source
    ref: "src/formjs/fields/dropdown.ts#L86-L91 (Field Guide)"
    note: "an API search waits 220 ms before it asks the mock API"
  - type: source
    ref: "src/formjs/fields/panel.ts#L192-L204 (Field Guide)"
    note: "the Searchable and Large-list picker checkboxes"
  - type: upstream
    ref: "preact@10.15.1 compat/src/render.js#L147-L153"
    note: "compat turns onChange on text inputs into onInput, for every vnode once compat is loaded (options.vnode, L221)"
  - type: upstream
    ref: "@bpmn-io/properties-panel@3.62.0 dist/index.esm.js#L4498-L4515"
    note: "SelectEntry: a native select from getOptions(element)"
  - type: sample
    ref: "src/samples/lessons/23-searchable-team.form.json (Field Guide lesson sample)"
related: [article/14-searchable-select, reference/components, lesson/19-show-entries-conditionally-3-patterns, lesson/20-the-entry-toolkit, lesson/22-cascading-config-with-async-data, lesson/58-dropdown-five-data-sources]
lab:
  type: studio
  sample: 23-searchable-team
  mode: extended
  select: team
steps:
  - title: "A list you cannot search"
    text: '*Team* is selected. In the preview, click its box: twelve teams open, but you cannot type. That is a native select''s problem too.'
  - title: "Make it searchable"
    text: 'In **Options**, tick **Searchable**.'
    check: { kind: schema, field: team, path: dropdown_config.is_searchable, equals: true }
  - title: "Search and pick with the keyboard"
    text: 'In the preview, click *Team*, type `net` and press **Enter**. The first match, *Network*, is chosen; its value is the team''s id.'
    check: { kind: data, field: team, equals: "team-2" }
  - title: "A long list"
    text: 'Pick **Asset** in the field picker. It searches 480 assets on the mock API.'
    check: { kind: selected, field: asset }
  - title: "A dialog for long lists"
    text: 'In **Options**, tick **Large-list picker (dialog)**.'
    check: { kind: schema, field: asset, path: dropdown_config.is_mega_dropdown, equals: true }
  - title: "Search in the dialog"
    text: 'In the preview, click *Asset*. In the dialog, search `AS-0042` and click the asset.'
    check: { kind: data, field: asset, equals: "AS-0042" }
---

# A searchable select in the panel

The panel's `SelectEntry` renders a native `<select>` from `getOptions(element)` (upstream `@bpmn-io/properties-panel@3.62.0 dist/index.esm.js#L4498-L4515`). With 200 record types or 150 APIs, scrolling that list is no fun. The source wrote its own searchable select for the panel. This lesson takes it apart, fixes what it misses, and uses the same control in the lab's Dropdown+.

## What you will do

- Switch on search for a list and use it with the keyboard.
- Use a dialog for a list of 480 items.

## The parts

A searchable select needs very little state (`src/formjs/fieldTypes/common/propertiesPanel/AutoFillPropertiesProvider.js#L79-L94`, shortened):

```js
const [isOpen, setIsOpen] = useState(false);
const [searchTerm, setSearchTerm] = useState('');
const [highlighted, setHighlighted] = useState(-1);
const root = useRef(null);
const shown = options.filter((o) => o.label.toLowerCase().includes(searchTerm.toLowerCase()));
```

Then four behaviours:

1. **Close on a click outside.** A `mousedown` listener on the document, only while open, removed in the cleanup (`#L96-L109`).
2. **Keyboard.** ArrowDown and ArrowUp move the highlight, Enter picks, Escape closes (`#L111-L143`).
3. **Pick.** Write the value, close, clear the search (`#L145-L150`).
4. **Search as you type.** Use `onInput`, which fires on every key. In plain Preact, `onChange` is the native `change` event and fires only when the box loses focus. Article 14 says this is why typing "does nothing"; inside the editor it is not quite so. form-js-editor imports `preact/compat`, and compat rewrites `onChange` on text inputs to `onInput` for every element that Preact renders (upstream `preact@10.15.1 compat/src/render.js#L147-L153`, `#L221`). `onInput` works with and without that. The source also moves the highlight to the first match on each key, so Enter picks it (`AutoFillPropertiesProvider.js#L232-L235`).

The lab's Dropdown+ has the same parts (`src/formjs/fields/dropdown.ts#L183-L199`): click outside, the highlight back to 0 on every new search, and ArrowDown, ArrowUp, Enter, Escape. That is why step 3 works with `net` and Enter.

## What the source misses

**Keyboard users cannot open it.** The trigger is a `div` with an `onClick` (`AutoFillPropertiesProvider.js#L177-L198`). It has no `tabindex`, so Tab skips it, and the key handler sits on the search box, which exists only once the list is open. None of the three copies has a `role` or an `aria-` attribute; the article's listing shows some, the source does not. The Dropdown+ uses a real input with the combobox pattern (`src/formjs/fields/dropdown.ts#L209-L240`, shortened):

```js
<input role="combobox" aria-expanded={open} aria-controls={listId}
  aria-activedescendant={open ? `${listId}-${active}` : undefined}
  readOnly={!cfg.is_searchable} onInput={(e) => { setSearch(e.target.value); setOpen(true); }} />
<ul role="listbox" id={listId}>
  {options.map((o, i) => <li role="option" id={`${listId}-${i}`} aria-selected={…}>{o.label}</li>)}
</ul>
```

A screen reader now hears "combobox, collapsed", and the highlighted option as you move.

**It is called, not rendered.** The entries end with `return SearchableSelect({ … })` (`AutoFillPropertiesProvider.js#L494`). Called like that, it is not a component: its hooks become the calling entry's hooks (lesson 19). It works only while the call is never skipped and stays in the same place. Render it, `h(SearchableSelect, props)`, and it gets its own state.

**Strict comparison.** The selected label is found with `opt.value === value` (`AutoFillPropertiesProvider.js#L93`). A number `5` in the schema and an option value `"5"` show an empty box. Compare as text, or keep one type when you write.

**Three copies.** Article 14 says the component was moved to a shared file. It was not: there are three copies, in the dropdown, the API auto-fill and the record auto-fill providers (`src/formjs/fieldTypes/dropdown/propertiesPanel/DropdownPropertiesProvider.js#L304`; `AutoFillPropertiesProvider.js#L64`; `[record auto-fill provider].js#L63`). A fix in one is not in the others. Put it in one file and import it.

## Long lists: search on the server, or a dialog

Filtering in the browser is fine for a few hundred options. For more, send the search to the server and wait a moment after the last key: the Dropdown+ waits 220 ms before it asks the mock API (`src/formjs/fields/dropdown.ts#L86-L91`). For very long lists, a dropdown is too small to browse. The **Large-list picker** opens a dialog with a search box and the list (`#L245-L254`), as step 6 shows.

## As a panel entry

In the panel, the same component takes the entry props of lesson 20: `element`, `id`, `label`, `getValue`, `setValue`, and `getOptions` like `SelectEntry`. Put `data-entry-id={id}` on its root, so the group's "edited" dot can find it, and an `isEdited` that fits it, for example a closure over the field.

## What to remember

- Four parts: an open flag, a search text, a highlight index and a root ref; close on a click outside; `onInput` for the search.
- Make it a combobox: a focusable input, `role="listbox"` and `role="option"`, `aria-expanded` and `aria-activedescendant`.
- Render it as a component, keep one copy, and move long lists to a server search or a dialog.

## Next

[24 · List editors: rules you add and remove](/book/24-list-editors-rules-you-add-and-remove): groups of items the user can add and delete.
