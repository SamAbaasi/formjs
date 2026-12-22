---
id: issue/select-and-screen-readers
title: "A screen reader does not announce the options of a select"
kind: issue
status: verified-against-source
order: 44
area: Rendering
symptom: "With VoiceOver or another screen reader, a Select field is announced as a text field. The list and its options are not announced at all."
seen: "1 GitHub issue, open since 2024"
summary: "The form-js Select is a text input with a list of plain div elements, without ARIA roles. A small module can add the roles combobox, listbox and option, and keep them right while the list opens and moves."
keywords: ["accessibility", "a11y", "screen reader", "VoiceOver", "NVDA", "JAWS", "select", "combobox", "listbox", "option", "aria-expanded", "aria-activedescendant", "WCAG", "keyboard"]
sources:
  - type: community
    ref: "Select component is not accessible (bpmn-io/form-js#1066, open)"
    url: "https://github.com/bpmn-io/form-js/issues/1066"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L4490-L4609 (SimpleSelect: an input without a role)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L2808-L2904 (DropdownList: div elements without a role)"
  - type: upstream
    ref: "W3C ARIA Authoring Practices, select-only combobox"
    url: "https://www.w3.org/WAI/ARIA/apg/patterns/combobox/examples/combobox-select-only/"
related: [issue/saved-select-value-disappears, issue/select-options-from-api, issue/first-error-out-of-view]
---

# A screen reader does not announce the options of a select

## What you see

The keyboard works: the list opens, the arrow keys move, Enter picks. But a screen reader says "edit text". It does not say that there is a list, which option is active, or how many options there are.

## Why it happens

form-js draws the select itself. The part that has the focus is a normal `<input>`, almost invisible, that holds the label of the value. The list below it is made of `<div>` elements. Neither has a role, so the browser tells the screen reader about a text field and nothing else.

There is a second effect: you can type into that hidden input. The text is not used, but a screen reader reads it.

## The fix

This module adds the missing roles from the outside. It watches the form and updates them when a list opens, moves or closes. It works for the normal and for the searchable select.

```js
// select-aria.js
class SelectAria {
  constructor(eventBus, form) {
    const observer = new MutationObserver(() => this.update(form._container));
    eventBus.on('form.init', () => {
      this.update(form._container);
      observer.observe(form._container, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    });
    eventBus.on('form.destroy', () => observer.disconnect());
  }

  update(container) {
    for (const field of container.querySelectorAll('.fjs-form-field-select')) {
      const input = field.querySelector('.fjs-select-hidden-input, .fjs-input');
      if (!input) continue; // a disabled select has no input
      const list = field.querySelector('.fjs-dropdownlist');
      const set = (element, name, value) => element.getAttribute(name) !== value && element.setAttribute(name, value);

      set(input, 'role', 'combobox');
      set(input, 'aria-haspopup', 'listbox');
      set(input, 'aria-expanded', String(!!list));
      set(input, 'aria-autocomplete', input.classList.contains('fjs-input') ? 'list' : 'none');
      if (input.classList.contains('fjs-select-hidden-input')) input.readOnly = true; // no typing here
      if (!list) {
        input.removeAttribute('aria-controls');
        input.removeAttribute('aria-activedescendant');
        continue;
      }

      set(list, 'role', 'listbox');
      set(list, 'id', `${input.id}-list`);
      set(input, 'aria-controls', list.id);
      list.querySelectorAll('.fjs-dropdownlist-item').forEach((item, i) => {
        const active = item.classList.contains('focused');
        set(item, 'role', 'option');
        set(item, 'id', `${list.id}-${i}`);
        set(item, 'aria-selected', String(active));
        if (active) set(input, 'aria-activedescendant', item.id);
      });
    }
  }
}
SelectAria.$inject = ['eventBus', 'form'];

export const selectAriaModule = {
  __init__: ['selectAria'],
  selectAria: ['type', SelectAria]
};
```

```js
const form = new Form({ container, additionalModules: [selectAriaModule] });
```

The module uses class names of form-js. They are not a public API, so check it after an upgrade.

**A simple alternative:** for a few options, use a **Radio group**. It is made of real radio buttons, and every screen reader knows them.

## How to check

Chrome shows what it tells a screen reader: open the developer tools, select the input, and open the **Accessibility** tab. We compared this with form-js 1.21.2 and 2.3.0, with the list open:

| | Without the module | With the module |
| --- | --- | --- |
| The field | textbox "Color" | combobox "Color", expanded, has a listbox |
| The options | nothing | option "Red", option "Green" (selected) |

Arrow keys and Enter still pick the value. **We did not test with a real screen reader.** Please do that before you rely on it, and [tell us](https://github.com/SamAbaasi/formjs/issues) what you hear.

## Asked in the community

- [Select component is not accessible](https://github.com/bpmn-io/form-js/issues/1066) (open)
