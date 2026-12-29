# Label template package contract — TAR V1

Status: agreed contract; implementation and interoperability tests are in progress.
Contract identifier: `label-template-tar`.
Contract version: `1`.

## 1. Package

One `.tar` archive is one portable template. It contains exactly three regular files, all at archive root and in this canonical order:

```text
<name>.tar
├── <name>.zpl
├── <name>.png
└── <name>.json
```

All three basenames MUST equal `metadata.name`. No directory entries, nested paths, PAX/GNU extensions, links, extra files, or duplicate entries are permitted. `templates.json` is not part of the package; it remains the ScalePrinter-managed installed-template catalog at `/templates.json`.

TAR encoding is POSIX ustar. Each entry has a valid header checksum, octal size, regular-file type, zero padding to a 512-byte boundary, and the archive ends with two 512-byte zero blocks. Entry order is ZPL, PNG, JSON.

## 2. JSON passport

The JSON file is UTF-8 JSON. V1 schema:

```json
{
  "format": "label-template",
  "version": 1,
  "metadata": {
    "name": "58x60_standard",
    "display_name": "58×60 Стандарт",
    "description": "Описание шаблона"
  },
  "size": {
    "width_mm": 58,
    "height_mm": 60,
    "dpi": 203,
    "width_dots": 464,
    "height_dots": 480
  },
  "fields": [
    {"id":"FN1","name":"Наименование","type":"text","required":true},
    {"id":"FN2","name":"Вес","type":"weight","required":true},
    {"id":"FN3","name":"Состав","type":"text","required":false},
    {"id":"FN4","name":"Цена","type":"price","required":true},
    {"id":"FN5","name":"Сумма","type":"sum","required":true},
    {"id":"FN6","name":"Штрихкод","type":"ean13","required":true}
  ],
  "editor": {
    "version": 1,
    "encoding": "^CI33",
    "objects": [
      {
        "id":"fn1","name":"Наименование","fn":"FN1",
        "form":"PRODUCT_NAME","type":"text",
        "x":10,"y":10,"w":444,"h":60,"font":20,"multiline":true
      }
    ]
  }
}
```

The example shows the required structure and one representative object; `editor.objects` contains the complete ordered object list. Every object retains all properties required to reconstruct it in the editor, including its stable object id, type-specific properties, coordinates, dimensions, font/barcode/line settings, and owning ZPL form.

### JSON rules

- `format` MUST equal `label-template`; `version` MUST equal integer `1`.
- `metadata.name` is the immutable technical identifier and package basename. V1 permits 1–47 ASCII letters, digits, underscore and hyphen only: `[A-Za-z0-9_-]{1,47}`.
- `display_name` and `description` are presentation metadata. Changing them does not change the identifier.
- `size` MUST include positive `width_mm`, `height_mm`, `dpi`, `width_dots`, and `height_dots`. Dots are authoritative for printer geometry; millimetres and DPI describe physical dimensions. Do not derive dots by rounding millimetres × DPI.
- `fields` describes FN1–FN6 and their application meanings. FN1 belongs to `PRODUCT_NAME`; FN2–FN6 belong to `WORKING`.
- `editor.version` identifies the editor-project schema independently from the package version. `editor.encoding` and the complete `editor.objects` array are required for editing.
- Unknown JSON properties MUST be preserved by ScalePrinter byte-for-byte when retaining/exporting the passport. ScalePrinter interprets only fields it needs for catalog display, geometry and validation; it must not rewrite or normalize editor-owned data.
- The separate editor project JSON remains supported. TAR JSON is also a complete editable project passport and must be sufficient to reopen and continue editing without the separate project file.

## 3. ZPL

The `.zpl` file contains exactly the two existing downloadable/storable form definitions:

1. `PRODUCT_NAME.ZPL` — FN1 only.
2. `WORKING.ZPL` — FN2–FN6 and all working-form graphics.

The form definitions remain in one ZPL file. V1 retains `^PW`, `^LL`, `^CI33`, `^DFE:`, `^FO`, `^A0N`, `^TBN`, `^FN1`…`^FN6`, `^BY`, `^BEN`, `^GB`, `^FS`, and `^XZ` semantics compatible with the approved HD600 reference. Field commands are literal `^FN1` through `^FN6`, not a duplicated prefix.

ScalePrinter's established print transport is invariant: HPRT HD600 over TCP port 9100, the existing three-session sequence, send PRODUCT_NAME form, send WORKING form, then send the print command. FN meanings and command order MUST NOT change under this contract.

## 4. PNG

The `.png` file is a catalogue preview only. It is not used for printer output and is not a source for restoring editor objects. Restoration uses `metadata`, `size`, and `editor` from JSON. PNG must be a valid PNG image with dimensions equal to `size.width_dots` × `size.height_dots`.

## 5. Installation identity and compatibility

- `metadata.name` is the stable installed-template ID.
- Reinstalling the same ID is a controlled replacement, not a second record.
- A replacement is staged and validated before the active files/catalog are switched. Previous files and catalog data remain recoverable until the new state is committed.
- Existing installed legacy ZPL templates remain usable. They are not converted into TAR templates, are not removed, and are not automatically migrated.
- New templates are installed through TAR. Legacy loose-file upload may be retained only as a clearly separate compatibility path; it must not be mistaken for TAR installation.
- ScalePrinter retains its existing `/templates.json` catalog path and manages the catalog itself.

## 6. Round trip

ScalePrinter stores the original JSON passport unchanged alongside the installed ZPL and PNG. Export reconstructs the same three-file TAR package from those stored assets. LabelEditor opens the TAR, restores its JSON editor state, and allows further editing and re-export.

## 7. Validation

A conforming implementation verifies archive structure, exact entry count/order/names, root-only regular files, ustar checksum and size fields, archive terminators, JSON UTF-8/schema/version, matching technical identifiers, positive dimensions, valid PNG signature/IHDR/dimensions, and both expected ZPL form definitions with correct FN assignments. Import must be bounded-memory/streaming and reject malformed or ambiguous archives without changing the installed template.

## 8. V1 reference geometry

The initial LabelEditor UI profile is 58×60 mm, 203 dpi, 464×480 dots. The format itself supports other positive sizes and resolutions; adding size selection to the current editor UI is not part of V1.


V1 bounded package limits: archive ≤262,144 bytes; ZPL ≤4,096 bytes; PNG ≤196,608 bytes; JSON ≤4,096 bytes. The current editor and ScalePrinter importer enforce these limits. The editor's current canvas profile remains 464×480 dots.

## Bounded V1 field constraints

- `metadata.name` is 1–47 ASCII characters from `A-Z a-z 0-9 _ -`.
- `display_name` and `description` are UTF-8 strings up to 255 bytes each.
- `width_mm`, `height_mm` and `dpi` are positive integers up to 999; dot dimensions are positive integers up to 9,999.
- `editor.objects` contains 6–16 objects. Each object has a unique ID and lies within the declared dot dimensions.
- Dot dimensions must agree with the physical size and DPI after rounding (tolerance: ±1 dot).
- Exactly one object is assigned to each FN1–FN6. FN1 belongs to `PRODUCT_NAME`; FN2–FN6 belong to `WORKING`.
- V1 uses `^CI33`. Text objects include font size and multiline mode; barcode objects include module width; line objects include thickness.

## Implementation status

LabelEditor TAR V1 generation, opening and automated tests are implemented and pass on branch feature/tar-v1-contract (SHA 6d6b3fa52f2dd95f013bdaa8f78e92a0f4750858). A headless Chromium test runs the actual canvas.toBlob() path, verifies PNG chunk CRCs, inflates IDAT and checks 464×480 scanline geometry. ScalePrinter import/export is under PR #28; CT target builds and physical HPRT HD600 validation remain separate acceptance steps.


## Planned consumer policy — single installed format and storage cleanup (agreed plan, not yet implemented)

ScalePrinter's intended installed-template policy is **TAR V1 only**. This is a consumer-side policy; LabelEditor remains responsible for creating and editing portable projects. The current ScalePrinter feature branch still retains legacy standalone-ZPL compatibility, which is explicitly transitional and has not yet been removed.

The agreed follow-up plan is:

- ScalePrinter will maintain /templates.json automatically as its sole installed-template registry; it is not part of the TAR archive and is never manually maintained by the user.
- On controller power-on/restart, ScalePrinter will check every registered TAR V1 template as a set of exactly three same-ID assets (.zpl, .png, .json). Incomplete or damaged sets are unavailable for normal template use; other valid templates remain usable.
- A separate explicit cleanup operation will remove orphaned, temporary, obsolete and incomplete files, retaining only complete valid TAR V1 template sets registered in /templates.json. A startup consistency check must not turn into an automatic destructive cleanup.
- Interrupted installation/replacement/removal will use a small staged-write/registry-commit/cleanup sequence and the existing recovery mechanism. Registry updates are automatic. If a registry write or validation fails, no destructive cleanup follows. The last committed complete template must remain recoverable across power loss or ESP32 restart.
- ScalePrinter validates but does not modify any of the three editor-produced files. The original JSON bytes, including unknown future editor properties, are retained for export.
- The next schema revision is planned to distinguish package-format version from editor-project schema version, separate fatal validation errors from warnings, and define SHA-256 integrity checks for package members.

These are agreed roadmap items, not claims about current firmware behavior. Keep the shared contract documents synchronized when implementation begins.
