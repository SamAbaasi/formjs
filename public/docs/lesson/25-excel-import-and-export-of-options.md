---
id: lesson/25-excel-import-and-export-of-options
title: "Excel import & export of options"
kind: lesson
status: article-differs-source-wins
order: 25
part: 3
tracks: []
minutes: 12
summary: "Long option lists are easier to keep in a spreadsheet. The source imports and exports a dropdown's options in the panel with exceljs: read the first sheet, find the Label and Value columns, skip empty and duplicate rows, and replace the list in one editField call. The Field Guide does the same for a Grid with plain CSV and no library, with a guard against formula injection; this lesson compares both and points out what to keep and what to fix."
keywords: [Excel, xlsx, xls, exceljs, CSV, import, export, spreadsheet, options, static_values, header row, Label, Value, duplicates, FileReader, file input, Blob, download, revokeObjectURL, formula injection, BOM, Grid, grid_config.csv, parts]
sources:
  - type: article
    ref: "A16 Excel import and export"
    note: "source wins (blueprint §8): there is no shared helper; exceljs is used inline in several files"
  - type: source
    ref: "src/formjs/fieldTypes/dropdown/propertiesPanel/DropdownPropertiesProvider.js#L19"
    note: "exceljs imported into the editor's panel code"
  - type: source
    ref: "src/formjs/fieldTypes/dropdown/propertiesPanel/DropdownPropertiesProvider.js#L689-L757"
    note: "handleFileImport: accepts .xlsx and .xls, reads the first sheet, String(cell.value), finds the Label and Value columns"
  - type: source
    ref: "src/formjs/fieldTypes/dropdown/propertiesPanel/DropdownPropertiesProvider.js#L781-L800"
    note: "a hidden file input found with getElementById, and the Import and Export buttons"
  - type: source
    ref: "src/formjs/fieldTypes/dropdown/propertiesPanel/DropdownPropertiesProvider.js#L1377-L1426"
    note: "importExcel: skips empty and duplicate rows, then replaces static_values in one editField call"
  - type: source
    ref: "src/formjs/fieldTypes/dropdown/propertiesPanel/DropdownPropertiesProvider.js#L1428-L1482"
    note: "exportExcel: a styled header row, a timestamped file name, the object URL revoked right after the click"
  - type: source
    ref: "src/formjs/fields/grid.ts#L56-L89 (Field Guide)"
    note: "toCsv with the formula guard, parseCsv, fromCsv: headers by key or label, numbers converted"
  - type: source
    ref: "src/formjs/fields/grid.ts#L122-L136 (Field Guide)"
    note: "exportCsv and importCsv: a BOM, the URL revoked after a second, rows appended up to the maximum"
  - type: source
    ref: "src/formjs/fields/grid.ts#L169-L176 (Field Guide)"
    note: "the Add row, Import CSV and Export CSV buttons, and the import note"
  - type: source
    ref: "src/formjs/fields/panel.ts#L350-L387 (Field Guide)"
    note: "the Grid group, with the CSV import and export checkbox"
  - type: sample
    ref: "src/samples/lessons/25-grid-csv.form.json (Field Guide lesson sample)"
related: [article/16-excel-import-export, reference/components, lesson/24-list-editors-rules-you-add-and-remove, lesson/52-grid-cell-validation, lesson/59-grid]
lab:
  type: studio
  sample: 25-grid-csv
  mode: extended
  select: parts
steps:
  - title: "No import yet"
    text: '*Parts used* (a Grid) is selected. In its **Grid** group, **CSV import and export** is off, and the preview has only **+ Add row**.'
  - title: "Switch it on"
    text: 'Tick **CSV import and export**. An **Import CSV** button appears in the preview.'
    check: { kind: schema, field: parts, path: grid_config.csv, equals: true }
  - title: "A row to export"
    text: 'In the preview, click **+ Add row**, write `Cable` as the Item and `3` as the Quantity.'
    check: { kind: data, field: parts, equals: [{ item: "Cable", qty: 3 }] }
  - title: "Export"
    text: 'Click **Export CSV**. Your browser saves `parts.csv`, with a header row and one line.'
  - title: "Import it again"
    text: 'Click **Import CSV** and choose that file. The row is added a second time: the quantity comes back as a number.'
    check: { kind: data, field: parts, equals: [{ item: "Cable", qty: 3 }, { item: "Cable", qty: 3 }] }
---

# Excel import & export of options

A dropdown with 300 options is easier to keep in a spreadsheet than in the panel, one row at a time. The source added **Import** and **Export** buttons to its options list, with Excel files. This lesson reads that code, then uses the Field Guide's version of the same idea, CSV in a Grid.

## What you will do

- Switch on import and export for a Grid.
- Export a row and import it again.

## The source: Excel in the panel

The dropdown's options list has a hidden file input and two buttons (`src/formjs/fieldTypes/dropdown/propertiesPanel/DropdownPropertiesProvider.js#L781-L800`). An import goes through four steps:

1. **Check and read the file.** Only `.xlsx` and `.xls` names pass, and a `FileReader` reads it as an ArrayBuffer (`#L694-L701`, `#L753`).
2. **Parse it with exceljs.** The first worksheet becomes rows of text: `cell.value ? String(cell.value) : ''` (`#L705-L722`).
3. **Find the columns.** The first row must have a header that contains *label* and one that contains *value* (`#L729-L741`).
4. **Build the list.** Skip rows without a label or a value and rows whose value came before, then write the list (`#L1382-L1425`, shortened):

```js
for (const row of rows.slice(1)) {
  const label = String(row[labelIndex] ?? '').trim();
  const value = String(row[valueIndex] ?? '').trim();
  if (!label || !value || imported.some((o) => o.value === value)) { skipped.push(row); continue; }
  imported.push({ label, value });
}
editField(field, 'dropdown_config', { ...config, static_values: imported });
```

That last line is right: **one** `editField` call for the whole list, so one Undo takes the import back (lesson 24). Export builds a workbook with a bold header row and saves `dropdown-options-<time>.xlsx` (`#L1436-L1475`).

## What to fix

- **`.xls` is not supported.** exceljs reads the newer `.xlsx` format only. An old `.xls` file passes the name check and then fails with "Error parsing Excel file".
- **`String(cell.value)` loses data.** A date cell becomes a long date text, and a formula or rich-text cell is an object, so it becomes `[object Object]`. A cell with `0` becomes empty, so a value `0` is skipped. Read `cell.text`, or handle the result of a formula.
- **The import replaces the list.** Option rules that point at removed values stay in the schema. Say what will happen before you replace, or offer "add to the list".
- **The download can be cancelled.** The object URL is revoked right after `link.click()` (`#L1475-L1476`). Some browsers start the download later and then find no file. Revoke it after a short delay.
- **A big library in the editor.** exceljs is imported at the top of the dropdown's panel code (`#L19`), and also in the grid and table code. Article 16 says there is one shared helper; there is not. Load it with `import()` when the user clicks Import, so the editor does not carry it.

## The Field Guide: CSV, no library

The Field Guide left Excel out and gave the Grid a plain CSV import and export (`src/formjs/fields/grid.ts#L56-L136`). CSV needs no library: a 17-line parser handles quotes, commas and new lines (`#L63-L79`). The same ideas as above, with the fixes:

```js
// export: a header row of labels, a guard against formulas, a BOM for Excel
const guard = (s) => (/^[=+\-@\t\r]/.test(s) ? `'${s}` : s);
const csv = '\uFEFF' + toCsv(columns, rows);
setTimeout(() => URL.revokeObjectURL(a.href), 1000);

// import: headers matched to the column key or label, numbers back to numbers
return [c.key, raw === '' ? null : c.type === 'number' && !Number.isNaN(Number(raw)) ? Number(raw) : raw];
```

**The formula guard matters for CSV.** A spreadsheet runs a cell that starts with `=`, `+`, `-` or `@` as a formula. If a user typed `=HYPERLINK(…)` into a form, an exported file could run it on someone else's computer. The export writes such a cell with a leading `'`, and the import strips it again (`#L57`, `#L86`). An `.xlsx` written cell by cell as text does not have this problem.

**Append, with a limit.** An import adds the rows after the existing ones, up to the grid's maximum, and says how many it took (`#L129-L136`). Step 5 shows it.

The switch itself is one checkbox in the Grid group that writes `grid_config.csv` (`src/formjs/fields/panel.ts#L350-L387`); the buttons read it (`src/formjs/fields/grid.ts#L171-L173`).

## In the panel or in the form

The source imports **options**, a setting of the form, in the panel. The Field Guide imports **rows**, the user's data, in the form. The code is the same either way: read the file, match the header, convert the values, write once. Put it in one helper and call it from both places.

## What to remember

- Read the file, find the columns by header, skip empty and duplicate rows, and write the result in one `editField` call.
- exceljs reads `.xlsx` only, and `String(cell.value)` breaks dates, formulas and `0`; load the library on demand.
- For CSV, guard cells that start with `=`, `+`, `-` or `@`, add a BOM, and revoke the download URL after a delay.

## Next

[26 · FEEL in ten minutes](/book/26-feel-in-ten-minutes): the expression language behind every rule in the next parts.
