---
id: issue/properties-panel-inputs-too-tall
title: "Inputs in the properties panel are far too tall"
kind: issue
status: verified-against-source
order: 38
area: Properties Panel
symptom: "The Field label and Field description boxes in the properties panel are as tall as the whole window."
seen: "1 GitHub issue in the examples project, open since 2025"
summary: "If the Field label box in the properties panel is as tall as the window, the page has no doctype. Put <!DOCTYPE html> on the first line of the HTML."
keywords: ["properties panel", "input too tall", "height", "Field label", "Field description", "doctype", "<!DOCTYPE html>", "quirks mode", "BackCompat", "CSS", "layout broken"]
sources:
  - type: community
    ref: "The input boxes in the properties panel are too tall (bpmn-io/form-js-examples#17, closed: fixed in the examples by #35)"
    url: "https://github.com/bpmn-io/form-js-examples/issues/17"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@1.21.2 dist/assets/properties-panel.css#L1136-L1140 (min-height: 100% on the FEEL editor boxes)"
related: [issue/provider-order-and-blank-panel, issue/no-provider-in-editor]
---

# Inputs in the properties panel are far too tall

## What you see

You select a field in the editor. In the properties panel, the boxes for Field label and Field description are hundreds of pixels tall. Other boxes, such as Key, look normal.

## Why it happens

The page does not start with `<!DOCTYPE html>`. The browser then uses its old layout mode, called quirks mode. In this mode, a height in percent counts from the window when the parent has no height. The boxes that accept FEEL expressions have `min-height: 100%` in the CSS of the panel, so they grow to the height of the window.

This often happens with a small test page, or with a server template that prints something before the doctype.

## The fix

```html
<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8">
    <link rel="stylesheet" href="form-js.css">
    <link rel="stylesheet" href="form-js-editor.css">
    <link rel="stylesheet" href="properties-panel.css">
  </head>
  <body>
    <div id="editor"></div>
  </body>
</html>
```

No text or tag may come before the doctype. If you cannot change the page, because your editor is part of another product, show the editor in an `<iframe>` that has its own doctype.

## How to check

Type `document.compatMode` in the console. `CSS1Compat` is right, `BackCompat` means quirks mode. In a window 900 pixels high with form-js-editor 1.21.2, the Field label box was 838 pixels tall without the doctype and 31 pixels with it.

A comment in the thread names the same cause for the official example page. If your page has the doctype, look for your own CSS that sets a height on `div` or `textarea`.

## Asked in the community

- [The input boxes in the properties panel are too tall](https://github.com/bpmn-io/form-js-examples/issues/17) (closed: the examples now have the doctype)
