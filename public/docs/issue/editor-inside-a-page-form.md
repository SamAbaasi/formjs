---
id: issue/editor-inside-a-page-form
title: "A click or Enter in the form editor saves the whole page"
kind: issue
status: verified-against-source
order: 54
area: Rendering
symptom: "The form editor stands inside the <form> of an admin page, for example in a CMS. You add an option or press Enter in the panel, and the page is sent and reloads."
seen: "1 GitHub issue, fixed in form-js 1.7.2"
summary: "A button without a type and Enter in a text box both send the <form> around them. form-js 1.7.2 gave its buttons a type, but Enter still sends the page in 2.3.0. Put the editor next to the page's form, or stop both with a small function."
keywords: ["type=button", "outer form", "form in form", "nested form", "WordPress", "CMS", "admin page", "page reloads", "Enter submits", "hidden input", "FormData", "embed the editor"]
sources:
  - type: community
    ref: "Add type=\"button\" attribute to all buttons (bpmn-io/form-js#1077, closed)"
    url: "https://github.com/bpmn-io/form-js/issues/1077"
  - type: upstream
    ref: "form-js changelog, 1.7.2 (non-submit buttons in the library now have type=\"button\")"
related: [issue/form-renders-twice-in-react, issue/which-button-was-clicked, issue/listeners-left-after-destroy]
---

# A click or Enter in the form editor saves the whole page

## What you see

Your admin page is one big `<form>` with a Save button, and the form editor is a part of it. You work in the editor, and suddenly the page is saved and reloads:

- before form-js 1.7.2, after a click on almost any button of the editor;
- also in 2.3.0, when you press **Enter** in a text box of the panel, such as Key or Minimum, or in the search box of the palette.

## Why it happens

This is how HTML works. A `<button>` without a `type` is a submit button for the `<form>` around it. And Enter in a text box sends the form, as a click on its first submit button does.

form-js 1.7.2 added `type="button"` to its own buttons. The text boxes are still inputs of your page's form.

## The fix

### Put the editor next to the form

If you can change the page, keep the editor out of the `<form>`. A hidden input takes the schema along. Its `form` attribute connects it to the form, wherever it stands:

```html
<form id="page" action="/save" method="post">
  <input name="title">
  <button>Save</button>
</form>

<input type="hidden" name="schema" form="page">
<div id="editor"></div>
```

```js
const page = document.querySelector('#page');
page.addEventListener('submit', () => {
  page.elements.schema.value = JSON.stringify(editor.saveSchema());
});
```

Now nothing in the editor can send the page, and only `title` and `schema` arrive at the server.

### If the editor has to stay inside

Some systems put every plugin into their form. Then stop both ways at the container of the editor:

```js
// guard-editor.js
/** For a form editor that has to stand inside a <form>: nothing in it sends that form. */
export function guardEditor(container) {
  container.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (button) button.type = 'button';
  }, true);
  container.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && event.target.matches('input')) event.preventDefault();
  }, true);
}
```

```js
guardEditor(container);
const editor = new FormEditor({ container });
```

The first part is for form-js before 1.7.2, and for buttons in your own panel entries that have no `type`.

One thing stays: the inputs of the panel belong to your page's form, so they are sent with it. Next to your own values the server gets names like `key`, `columns`, `minLength` and `pattern`. Ignore them, and give the hidden input a name that is none of these.

## The viewer is different

The form that users fill in may stand inside your page's form. It has its own `<form>`, and its Submit button fires only the `submit` event of form-js. But the values are not sent with your page either. Copy them in that event if you need them.

## How to check

We put a `<form>` around the editor in Chrome and counted how often it was sent:

| form-js | What we did | Without a fix | With `guardEditor` |
| --- | --- | --- | --- |
| 1.7.1 | clicked all 20 buttons of the editor | 19 times | 0 |
| 1.21.2 and 2.3.0 | clicked the buttons of the panel | 0 | 0 |
| 1.21.2 and 2.3.0 | Enter in Key, Default value, Minimum length, Pattern | each time | 0 |

The Save button of the page still worked, and the hidden input had the new key of the field.

## Asked in the community

- [Add type="button" attribute to all buttons](https://github.com/bpmn-io/form-js/issues/1077) (closed)
