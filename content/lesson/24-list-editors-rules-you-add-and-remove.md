---
id: lesson/24-list-editors-rules-you-add-and-remove
title: "List editors: rules you add and remove"
kind: lesson
status: verified-against-source
order: 24
part: 3
tracks: []
minutes: 12
summary: "A list of things the user adds and deletes, such as option rules, is a group with items: give it add, and each item an id, a label, entries and remove. The package's ListGroup draws it, but inside form-js-editor it needs a layout store to open. Each add, edit and delete is one editField call, so each is one undo step. Index-based item ids, as form-js and the Field Guide use, are simple but move to the next item on delete; stable ids, as the source writes, do not."
keywords: [list editor, ListGroup, ListItem, CollapsibleEntry, items, add, remove, Create new list item, Delete item, item id, index id, stable id, key, autoOpen, LayoutContext, useLayoutState, layout store, option rules, conditional_rules, visible_options, Static options, undo, editField]
sources:
  - type: upstream
    ref: "@bpmn-io/properties-panel@3.62.0 dist/index.esm.js#L1927-L2047"
    note: "ListGroup: open state from useLayoutState, the Create button, items keyed by id, new ids opened"
  - type: upstream
    ref: "@bpmn-io/properties-panel@3.62.0 dist/index.esm.js#L1814-L1881"
    note: "CollapsibleEntry: its own open state, the Delete item button, entries keyed by id"
  - type: upstream
    ref: "@bpmn-io/properties-panel@3.62.0 dist/index.esm.js#L1886-L1916"
    note: "ListItem: focuses autoFocusEntry when it opens"
  - type: upstream
    ref: "@bpmn-io/properties-panel@3.62.0 dist/index.esm.js#L315-L320"
    note: "the package's default LayoutContext: getLayoutForKey returns nothing, setLayoutForKey does nothing"
  - type: upstream
    ref: "@bpmn-io/properties-panel@3.62.0 dist/index.esm.js#L1027-L1037"
    note: "useLayoutState reads and writes through LayoutContext"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@1.21.2 dist/index.es.js#L12251-L12310"
    note: "form-js's Static options: index-based item ids, add with one editField call, remove by identity"
  - type: source
    ref: "src/formjs/fields/panel.ts#L90-L123 (Field Guide)"
    note: "FgListGroup with its own layout store, and listGroup(): item ids by index, add and remove"
  - type: source
    ref: "src/formjs/fields/panel.ts#L127-L172 (Field Guide)"
    note: "the Option rules group: When (FEEL) and Show these options (checkboxes) per rule"
  - type: source
    ref: "src/formjs/fields/panel.ts#L229-L233 (Field Guide)"
    note: "radio: Option rules, and Rule matching once a rule exists"
  - type: source
    ref: "src/formjs/components/ConditionalRules/ConditionalRulesGroup.js#L130-L181"
    note: "the source's rules editor: one saveConfig per change, stable rule ids, move up and down"
  - type: source
    ref: "src/formjs/components/ConditionalRules/ConditionalRulesGroup.js#L271"
    note: "rules keyed by their stable id"
  - type: source
    ref: "src/formjs/fieldTypes/radio/propertiesPanel/RadioPropertiesProvider.js#L27-L39"
    note: "the source puts the whole rules editor in one entry in General"
  - type: sample
    ref: "src/samples/lessons/24-list-editors.form.json (Field Guide lesson sample)"
related: [reference/properties-panel-providers, reference/components, lesson/12-wrap-dont-replace-extend-a-built-in, lesson/20-the-entry-toolkit, lesson/25-excel-import-and-export-of-options, lesson/44-conditional-options-priority-vs-merge]
lab:
  type: studio
  sample: 24-list-editors
  mode: extended
  select: visit_type
steps:
  - title: "Two list groups"
    text: '*Visit type* is selected. **Static options** is form-js''s own list. **Option rules** is the Field Guide''s, and it is empty: its header shows **Create**.'
  - title: "Add a rule"
    text: 'In **Option rules**, click **Create**. *Rule 1* opens with two entries, **When** and **Show these options**.'
    check: { kind: schema, field: visit_type, path: radio_config.conditional_rules, present: true }
  - title: "Give it a condition"
    text: 'In **When**, write `site_kind = "office"`. The preview shows no option for now: the rule matches and lists none.'
    check: { kind: schema, field: visit_type, path: radio_config.conditional_rules.0.condition, equals: '=site_kind = "office"' }
  - title: "Choose its options"
    text: 'Under **Show these options**, tick **Inspection** and **Repair**. In the preview, *Visit type* offers these two.'
    check: { kind: schema, field: visit_type, path: radio_config.conditional_rules.0.visible_options, equals: ["inspection", "repair"] }
  - title: "Delete it"
    text: 'Click the bin (**Delete item**) in the rule''s header. All three options are back.'
    check: { kind: schema, field: visit_type, path: radio_config.conditional_rules, absent: true }
  - title: "One delete, one undo"
    text: 'Click **Undo** (↶) once. The rule is back, with its condition and its two options.'
    check: { kind: schema, field: visit_type, path: radio_config.conditional_rules.0.condition, equals: '=site_kind = "office"' }
---

# List editors: rules you add and remove

Some settings are lists: options, option rules, validation rules, table columns. The user adds an item, edits it, deletes it. The Properties Panel has a group for that, `ListGroup`. This lesson builds a rule list on it and shows the one choice that matters most: the item ids.

## What you will do

- Add a rule, fill it in, delete it and get it back with Undo.

## A group with items

A list group is a group with `component`, `items` and `add` instead of `entries`. Each item is a small group of its own (upstream `@bpmn-io/properties-panel@3.62.0 dist/index.esm.js#L1927-L2047`, `#L1814-L1881`):

```js
{
  id: 'fg-option-rules',
  label: 'Option rules',
  component: ListGroup,
  add: (event) => { event.stopPropagation(); write([...rules, { condition: '', visible_options: [] }]); },
  items: rules.map((rule, i) => ({
    id: `fg-option-rules-${field.id}-${i}`,
    label: rule.condition ? rule.condition.replace(/^=/, '') : `Rule ${i + 1}`,
    entries: [whenEntry(i), visibleOptionsEntry(i)],
    autoFocusEntry: `fg-option-rules-${field.id}-${i}-condition`,
    remove: (event) => { event.stopPropagation(); write(rules.filter((_, j) => j !== i)); }
  }))
}
```

That is the Field Guide's Option rules group, shortened (`src/formjs/fields/panel.ts#L104-L123`, `#L153-L172`). `write` is one `editField` call that sets the whole `conditional_rules` list. So **add, each edit and delete are one command each**, and step 6 needs one Undo.

`ListGroup` does the rest: a **Create** button while the list is empty and **+** after that, a count badge, and a **Delete item** button on each item. A new item opens by itself and focuses `autoFocusEntry` (upstream `#L1886-L1907`, `#L1952`). Call `stopPropagation()` in `add` and `remove`: the buttons sit in headers that open and close on a click.

Each item's entries take an index. The When entry reads `rules[i].condition` and writes the list with that one rule changed (`src/formjs/fields/panel.ts#L164-L168`).

## A trap inside form-js-editor

`ListGroup` keeps its open state through `LayoutContext` (`useLayoutState`, upstream `#L1027-L1037`). form-js-editor bundles its own copy of the panel, so the package's `LayoutContext` is the default one: it returns nothing and stores nothing (upstream `#L315-L320`). The group never opens. The Field Guide wraps it and gives it a small store (`src/formjs/fields/panel.ts#L90-L102`, shortened):

```js
const listLayout = {};
function FgListGroup(props) {
  const [, redraw] = useState(0);
  const value = useMemo(() => ({
    getLayoutForKey: (key, fallback) => (key.join('.') in listLayout ? listLayout[key.join('.')] : fallback),
    setLayoutForKey: (key, next) => { listLayout[key.join('.')] = next; redraw((n) => n + 1); }
  }), []);
  return h(LayoutContext.Provider, { value }, h(ListGroup, props));
}
```

It is the same cause as the event bus problem in lesson 20.

## Item ids: by index or stable

`ListGroup` renders items keyed by their id (upstream `#L2030-L2036`), and each item keeps its own open state (upstream `#L1824`). The id decides which component belongs to which item.

**By index.** form-js's Static options use `staticOptions-0`, `-1`, … (upstream `@bpmn-io/form-js-editor@1.21.2 dist/index.es.js#L12251-L12310`). So does the Field Guide. Nothing extra goes into the schema. But delete the first of two rules, and the second one gets the id `…-0`. It reuses the first one's component: it shows open or closed as the deleted rule was.

**Stable.** The source gives each rule an id when it is created, `rule_${Date.now()}`, saves it with the rule, and keys the rows by it (`src/formjs/components/ConditionalRules/ConditionalRulesGroup.js#L146-L150`, `#L271`). Delete and reorder keep every row's state, and the source can offer **move up** and **move down** (`#L168-L181`). The price is an extra key in the schema that only the editor needs.

Pick stable ids if items can be reordered or have local state that matters; index ids are fine for short lists that only grow and shrink.

## One entry or a list group

The source draws the whole rules editor as **one entry** in General, with its own add, delete and move buttons (`src/formjs/fieldTypes/radio/propertiesPanel/RadioPropertiesProvider.js#L27-L39`). That gives full control over the layout. A `ListGroup` gives the panel's own look and the count badge for free, and each rule's entries are normal entries with ids, so the "edited" dot and the FEEL editor work as everywhere else.

One more detail from the source: its `saveConfig` writes `priority_mode: true` on every change if it is missing (`ConditionalRulesGroup.js#L130-L136`). The schema then changes a key the user never touched. Write only what the user changed.

## What to remember

- A list group has `component`, `items` and `add`; each item has an `id`, a `label`, `entries` and `remove`.
- Write the whole list in one `editField` call, so add, edit and delete are one undo step each.
- Inside form-js-editor, give the package's `ListGroup` a layout store; use stable item ids when items can move.

## Next

[25 · Excel import & export of options](/book/25-excel-import-and-export-of-options): fill a list from a file, and save it to one.
