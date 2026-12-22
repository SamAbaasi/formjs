---
id: lesson/63-image-capture-and-annotation
title: "Image capture and annotation"
kind: lesson
status: verified-against-source
order: 63
part: 9
tracks: []
minutes: 12
summary: "Image annotation (imageannotate) is a new keyed type: the user marks up a picture with a pen, a highlighter, arrows, boxes, ellipses and text. Its value is data, { image: { name, width, height }, marks: [...] }, with every mark in image pixels; the picture itself stays out of the form data. A list of marks with Remove buttons makes it work without a pointer. The production field captured photos with the camera or a native bridge, stamped location and time into the data with form._setState, and saved only a flattened image from a canvas library in a React root; the Field Guide leaves capture to the host and keeps the marks."
keywords: [image annotation, imageannotate, annotate_config, marks, image pixels, pen, highlight, arrow, rect, ellipse, text, undo, redo, max_marks, tools, image_source, image_expression, data URI, flatten, PNG, camera capture, capture environment, location, _setState, time zone, React root, SVG]
sources:
  - type: source
    ref: "src/formjs/fieldTypes/ImageViewField/render/ImageViewFieldRenderer.js#L220-L245"
    note: "the source's image list type: keyed, emptyValue [], create with an image size and file limits"
  - type: source
    ref: "src/formjs/fieldTypes/ImageViewField/render/ImageViewFieldRenderer.js#L113-L199"
    note: "the uploader runs in a React root inside the Preact field"
  - type: source
    ref: "src/formjs/components/FormImageUploader/FormImageUploader.tsx#L760-L769"
    note: "the file input: capture environment for the camera, else several files"
  - type: source
    ref: "src/formjs/components/FormImageUploader/FormImageUploader.tsx#L334-L350"
    note: "inside the mobile app, capture and import go through a native bridge"
  - type: source
    ref: "src/formjs/components/FormImageUploader/FormImageUploader.tsx#L232-L260"
    note: "after the first picture, latitude, longitude and a date are written into the data with form._setState"
  - type: source
    ref: "src/formjs/components/FormImageUploader/captureUtils.ts#L131-L155"
    note: "the date is formatted in one fixed time zone"
  - type: source
    ref: "src/formjs/components/FormImageUploader/ImagePaintEditor.tsx#L1-L39"
    note: "the editor: a canvas library owns the shapes; coordinates in image pixels"
  - type: source
    ref: "src/formjs/components/FormImageUploader/ImagePaintEditor.tsx#L81-L96"
    note: "six tools; onSave receives an edited File"
  - type: source
    ref: "src/formjs/components/FormImageUploader/ImagePaintEditor.tsx#L753-L754"
    note: "save: the canvas becomes a file; the shapes are not kept"
  - type: source
    ref: "src/formjs/components/FormImageUploader/editorHistory.ts#L1-L21"
    note: "undo and redo store snapshots of the library's nodes"
  - type: source
    ref: "src/formjs/fields/annotate.ts#L1-L38 (Field Guide)"
    note: "the value shape, the tools, ANNOTATE_DEFAULTS, picked pictures kept outside the data"
  - type: source
    ref: "src/formjs/fields/annotate.ts#L44-L96 (Field Guide)"
    note: "markSvg draws one mark; flatten puts the picture and the marks into one PNG"
  - type: source
    ref: "src/formjs/fields/annotate.ts#L117-L178 (Field Guide)"
    note: "the picture from FEEL or a file; pointer to image pixels; drawing, the maximum, undo and redo"
  - type: source
    ref: "src/formjs/fields/annotate.ts#L190-L234 (Field Guide)"
    note: "the toolbar only when not locked; the list of marks with Remove buttons; the config"
  - type: source
    ref: "src/formjs/fields/panel.ts#L389-L407 (Field Guide)"
    note: "the Annotation group: picture source, FEEL picture, maximum marks, one checkbox per tool"
  - type: sample
    ref: "src/samples/lessons/63-annotate-plan.form.json (Field Guide lesson sample; the floor plan is src/components/samplePicture.ts)"
related: [reference/components, article/18-file-handling-lifecycle, article/09-react-inside-preact, lesson/62-html-with-data, lesson/10-values-onchange-and-value-shape]
lab:
  type: studio
  sample: 63-annotate-plan
  mode: extended
  select: site_marks
steps:
  - title: "Draw a box"
    text: 'In the toolbar of *Where is the fault?*, pick **Box** (▢) and drag across the racks on the right. A second mark joins the arrow: `{ "tool": "rect", "x1": …, "y1": … }` in image pixels.'
    check: { kind: data, field: site_marks.marks.1.tool, equals: rect }
  - title: "Remove a mark without a pointer"
    text: 'Under the picture, the marks are listed. Click × next to *Arrow*. The box is now the first mark.'
    check: { kind: data, field: site_marks.marks.0.tool, equals: rect }
  - title: "Limit the marks"
    text: 'In the panel, **Annotation** group, set **Maximum marks** to `1`. The field says "maximum 1 reached" and a new drag draws nothing.'
    check: { kind: schema, field: site_marks, path: annotate_config.max_marks, equals: 1 }
  - title: "Review it read-only"
    text: 'In **Form Logics**, turn on **Read only**. The toolbar and the × buttons are gone; the marks and **Download PNG** stay.'
    check: { kind: schema, field: site_marks, path: readonly, equals: true }
---

# Image capture and annotation

Field work often ends with a photo: the broken port, the damaged door, the meter. A photo alone says little; an arrow and a note on it say where the problem is. This lesson looks at a field that lets the user mark up a picture, and at what the production field did around it: taking the photo and stamping where and when.

## What you will do

- Draw a mark and see it as data.
- Remove a mark without a pointer, and limit the number of marks.
- Make the field read-only for a reviewer.

## The marks are the value

Image annotation is a new keyed type, `imageannotate`. Its value is JSON (`src/formjs/fields/annotate.ts#L22-L35`):

```json
"site_marks": {
  "image": { "name": "image", "width": 800, "height": 500 },
  "marks": [
    { "tool": "arrow", "color": "#E5484D", "size": 5,
      "x1": 330, "y1": 140, "x2": 462, "y2": 150 },
    { "tool": "rect", "color": "#E5484D", "size": 3,
      "x1": 464, "y1": 75, "x2": 616, "y2": 230 }
  ]
}
```

Every point is in **image** pixels, not screen pixels. The pointer position is scaled by the picture's real width and height (`annotate.ts#L137-L140`), and the SVG on top of the picture uses the same `viewBox`. The marks fit at any screen width, on a phone and on a wide monitor. A process can read them too: "how many boxes", "is there a text mark".

Six tools draw six shapes: `pen` and `highlight` store a list of points, `arrow`, `rect` and `ellipse` two corners, `text` a point and the text (`annotate.ts#L22-L26`). Undo takes the last mark off and keeps it for Redo; a new mark clears Redo (`#L157-L164`).

## The picture stays out of the data

`annotate_config.image_source` says where the picture comes from (`src/formjs/fields/panel.ts#L389-L407`):

- `expression`: `image_expression` is FEEL that gives a URL or a `data:` URI, here `=plan` from the form data. The field reads the picture's size once and stores it with the marks (`annotate.ts#L117-L132`).
- `upload`: the user picks a file. It stays in the browser, in a map outside the form data (`#L38`, `#L165-L178`); only its name, size and the marks go into the value. Uploading the file is the host's job, as for Attachment (article 18).

**Download PNG** draws the picture and the marks onto a canvas and saves one image (`flatten`, `#L64-L81`), for a report or an e-mail.

## Without a pointer

Drawing needs a mouse, a pen or a finger. The list under the picture names each mark ("Arrow", "Text "Rack B"") with a Remove button (`annotate.ts#L214-L217`), so a keyboard user can check and remove marks, and a screen reader can say what is on the picture. When the field is read-only or disabled, the toolbar and the Remove buttons are not drawn; the marks and the download stay (`#L193`, `#L216`). `max_marks` and the tool checkboxes are settings in the **Annotation** group.

## What the production field did

The source's image field was a list of photos with an editor on top (`src/formjs/fieldTypes/ImageViewField/render/ImageViewFieldRenderer.js#L220-L245`), in a React root inside the Preact field (`#L113-L199`). Around the editor it did three more things:

- **Capture.** On a phone, its file input asked for the back camera with `capture="environment"` (`src/formjs/components/FormImageUploader/FormImageUploader.tsx#L760-L769`). Inside the mobile app, capture went through a native bridge instead (`#L334-L350`).
- **Location and time.** After the first picture it asked for the position and wrote latitude, longitude and a date into the form data with `form._setState` (`#L232-L260`), past `onChange` and the field's own value. The date was formatted in one fixed time zone (`captureUtils.ts#L131-L155`).
- **Flattened output.** The editor used a canvas library that owned the shapes (`ImagePaintEditor.tsx#L1-L39`). On save, the canvas became a new image file (`#L753-L754`); the shapes were gone, so nobody could move an arrow later or count the marks.

The Field Guide keeps the editing and leaves capture to the host:

- `accept="image/*"` already offers the camera on a phone; a native bridge belongs to the app that has one.
- A position is personal data. It needs the user's consent, and the host knows when to ask. Writing it with `_setState` also goes around the fields: three keys appear in the data that no field owns.
- A time stamp is best set by the server when the step is saved, in UTC, and shown in the reader's time zone.

The editor itself is plain SVG in Preact, so there is no second UI library and no React root to mount and unmount (lesson 14 covers that pattern).

## What to remember

- Keep annotations as data in image pixels; flatten to an image only for output.
- Keep files out of the form data; store a name and a size, and let the host upload.
- Give every pointer action a keyboard path, like a list of marks with Remove.

## Next

This is the end of Part 9. Part 10 starts with lesson 64, Feeding host context and re-evaluating. All component pages, each with its variants and source, are on [Components](/components). The page for this field is [/components/image-annotation](/components/image-annotation).
