---
id: issue/drop-does-nothing-on-wide-screen
title: "On a wide screen, a dropped field does not appear in the form"
kind: issue
status: verified-against-source
order: 51
area: Rendering
symptom: "On a wide monitor you drag a field from the palette onto the white area and let go. Nothing is added. It works only closer to the middle."
seen: "1 GitHub issue, open since 2025"
summary: "The part of the form editor that takes a drop is at most 99rem (1584 pixels) wide, but the white area around it grows with the window. Two lines of CSS make the whole white area take the drop."
keywords: ["drag and drop", "drop", "wide screen", "large monitor", "palette", "nothing happens", "drop area", "99rem", "1584px", "max-inline-size", "form editor", "canvas"]
sources:
  - type: community
    ref: "When editing forms, the drop area does not take all available space (bpmn-io/form-js#1445, open)"
    url: "https://github.com/bpmn-io/form-js/issues/1445"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/assets/form-js-base.css#L262-L270 (.fjs-children: max-inline-size: 99rem)"
related: [issue/field-cannot-be-resized, issue/palette-entry-problems, issue/two-form-editors-drag-two-elements]
---

# On a wide screen, a dropped field does not appear in the form

## What you see

The editor fills a big monitor. You drag a Text field onto the white area and let go. The form stays empty. If you go further into the area before you let go, it works. On a laptop there is no problem.

## Why it happens

form-js limits the form to a width of `99rem`, which is 1584 pixels with the normal font size. The limit is good for reading, and the editor uses the same rule. But only this inner part takes a drop. The white area around it is wider, looks the same and does nothing.

It starts when the window is wider than about 2200 pixels, with the palette and the properties panel open.

## The fix

Load this after the CSS of the editor. The limit goes away, and the space at the sides becomes padding. So the fields keep their width, and the whole area takes the drop.

```css
/* wide-drop.css */
.fjs-editor-container .fjs-form > .fjs-element > .fjs-children {
  max-inline-size: none;
  padding-inline: max(2rem, calc((100% - 99rem) / 2 + 2rem));
}
```

The form then also stands in the middle of the white area.

In the Camunda Modeler you cannot add CSS this way. Drop closer to the middle, or make the window smaller.

## How to check

We used a window 2600 pixels wide, with a white area of 2012 pixels, in form-js-editor 2.3.0. We dropped a Text field 60 pixels from each edge:

| | Left edge | Middle | Right edge |
| --- | --- | --- | --- |
| without the CSS | added | added | **not added** |
| with the CSS | added | added | added |

## Asked in the community

- [When editing forms, the drop area does not take all available space](https://github.com/bpmn-io/form-js/issues/1445) (open)
