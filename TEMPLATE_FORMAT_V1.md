# Portable label template format V1

## Package

One TAR archive represents one portable label template. It contains exactly three regular files in the archive root, with one shared technical basename:

- `<name>.zpl` — printer-ready ZPL containing both stored formats.
- `<name>.png` — preview image, 464×480 pixels for the V1 editor profile.
- `<name>.json` — metadata, application fields and the complete editable LabelEditor document.

No folders, additional files, links, or special TAR members are permitted.

## Identity and versions

- `format`: `label-template`
- `version`: package format version, currently integer `1`.
- `schema_version`: JSON schema version, currently integer `1`.
- `name`: immutable technical ID and common file basename; ASCII letters, digits, underscore and hyphen.
- `display_name`: user-facing name; may change without changing identity.
- `description`: descriptive text.

The archive filename is not an identity source. The JSON `name` and all three member basenames are authoritative and must match.

## JSON V1

Required top-level members:

- `format`, `version`, `schema_version`
- `name`, `display_name`, `description`
- `size`: `width_mm`, `height_mm`, `dpi`, `width_dots`, `height_dots`
- `fields`: definitions for FN1–FN6
- `editor`: `canvas`, `encoding`, `objects`, optional `sample_data` and `selected_object_id`

The V1 editor profile is 58×60 mm, 203 dpi, 464×480 dots. The format records physical and dot dimensions so later editor profiles can be added without changing the package concept.

Each editor object preserves its stable object ID, type, form assignment, coordinates, dimensions and type-specific properties (for example font, multiline, barcode module width, line thickness, or graphic parameters). Unknown JSON properties must be retained by import/export implementations.

ScalePrinter may read the metadata and fields it needs, but must preserve the original JSON bytes during installation and export. It must not regenerate, normalize, truncate or rewrite the JSON.

## ZPL

The single ZPL file contains both printer formats:

- `PRODUCT_NAME.ZPL`: FN1.
- `WORKING.ZPL`: FN2–FN6 and static graphics.

V1 keeps the established 464×480 dot profile, `^CI33`, `^TBN`, and EAN-13 `^BEN` conventions. ScalePrinter stores and transmits this file unchanged through its existing print mechanism.

## PNG

PNG is preview-only. It is not a print source and cannot be used to reconstruct the editable layout.

## Import and replacement

Importers validate the archive shape, safe root-only filenames, member sizes, TAR checksums, JSON versions/schema, matching names, PNG signature/dimensions and required ZPL forms/fields before installation.

A template with the same `name` is a replacement of the complete three-file set, never a partial merge. Failed validation or installation must leave the previously installed set intact.

## Round trip

LabelEditor must restore an editable project from the JSON in a valid TAR. ScalePrinter stores all three members unchanged and may rebuild a TAR from those stored bytes. The rebuilt TAR need not be byte-identical to the original archive; the three member contents must be byte-identical.
