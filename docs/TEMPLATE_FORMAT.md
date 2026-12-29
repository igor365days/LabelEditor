# Label template package contract — TAR V1

Status: normative shared contract for LabelEditor and ScalePrinter.
Contract identifier: `label-template-tar`.
Package format version: `1`.
Authoring application: `igor365days/LabelEditor`.
Consumer: `igor365days/ScalePrinter`.

This is the same package contract as `igor365days/ScalePrinter/docs/TEMPLATE_FORMAT.md`. Both files must be updated together. LabelEditor owns project authoring and package generation; ScalePrinter owns installation, storage, catalog, validation for use and printing.

## 1. Responsibilities

LabelEditor is the sole author of the template project: layout, objects, coordinates, fonts, graphics, barcodes, FN1–FN6 data bindings, ZPL, PNG preview and TAR package. ScalePrinter is a consumer of the finished package. It validates, installs, stores, catalogs, selects, prints and exports; it does not design, repair or regenerate package members.

The JSON passport is the complete editable project source. It must retain all editor information needed to restore the project. The PNG is preview-only. ZPL is the only print source. ScalePrinter must preserve all three original member byte streams, including JSON properties it does not understand.

## 2. TAR package

One archive is one template and contains exactly three root-level regular files in this order:

```text
<name>.tar
├── <name>.zpl
├── <name>.png
└── <name>.json
```

- Archive basename and all member basenames MUST equal JSON `metadata.name`.
- No directories, nested paths, extra or duplicate entries, links, PAX/GNU extensions or path traversal.
- POSIX ustar; valid header checksums, regular-file entries, octal sizes, 512-byte padding and two zero end blocks.
- `/templates.json` is not in the archive. It is ScalePrinter's automatically maintained installed-template registry.
- Re-export may rebuild TAR headers, but the three member byte streams must be unchanged.

Limits: archive 262,144 bytes; ZPL 4,096 bytes; PNG 196,608 bytes; JSON 4,096 bytes.

## 3. JSON passport

Required top-level properties:
- `format: "label-template"`
- `package_format_version: 1` — package contract version.
- `project_schema_version: <positive integer>` — independent LabelEditor project schema version.
- `metadata.name`, `metadata.display_name`, `metadata.description`
- `size.width_mm`, `size.height_mm`, `size.dpi`, `size.width_dots`, `size.height_dots`
- `fields` — full FN1–FN6 definitions.
- `editor.version`, `editor.encoding`, `editor.objects` — complete ordered editor model.
- Optional `editor.sample_data` and `editor.selected_object_id` preserve the editor's sample preview values and current selection; they are editor-owned properties and ScalePrinter preserves them without interpretation.
- `integrity.algorithm: "sha256"` and SHA-256 digests for ZPL, PNG and JSON.

The project model must preserve stable object IDs, type, coordinates, dimensions, font/barcode/line settings, data bindings, object ordering and owning form. It must contain all information needed to reopen and continue editing; PNG must never be used to reconstruct project objects.

`metadata.name` is the immutable technical ID (1–47 ASCII characters matching `[A-Za-z0-9_-]{1,47}`) and matches the archive/member basenames. Display name and description may change independently.

The package format version and project schema version are independent:
- ScalePrinter rejects an unsupported package format version.
- A newer project schema version may be installed by ScalePrinter with a warning if package structure and print-critical data remain valid; ScalePrinter preserves the JSON without interpreting editor-owned additions.
- LabelEditor must not silently open, downgrade or discard a project schema it cannot safely restore. It must report incompatibility rather than corrupt the project.

## 4. SHA-256

The JSON `integrity` object contains lowercase 64-character SHA-256 values:
- ZPL digest: hash of exact raw ZPL bytes.
- PNG digest: hash of exact raw PNG bytes.
- JSON digest: hash of exact JSON bytes after replacing only the 64 characters of `integrity.json` with 64 ASCII zero characters. Generate the JSON with this zero placeholder, calculate the digest, then replace the placeholder with the lowercase digest. Verification performs the same masking over original bytes; it does not parse and reserialize JSON.

This rule provides a digest for all three members while retaining exactly three archive files and byte-preserving controller behavior. TAR header checksums are also required and are not a substitute for SHA-256.

## 5. ZPL, fields and preview

One ZPL member contains:
- `PRODUCT_NAME.ZPL` — FN1.
- `WORKING.ZPL` — FN2–FN6 and working-form graphics.

Preserve the approved HPRT HD600 ZPL semantics, dimensions, `^CI33`, form ownership and FN1–FN6 mapping. The established controller print transport is invariant: TCP 9100, existing three-session exchange, PRODUCT_NAME form, WORKING form, then print command.

PNG is the catalogue preview only. It must be a valid PNG with dimensions matching `size.width_dots` × `size.height_dots`. LabelEditor tests must exercise the actual canvas generation path and validate CRCs and IDAT decompression.

## 6. Validation outcomes

Fatal package errors include malformed/ambiguous TAR structure, wrong/missing/extra members, unsafe or mismatched names, invalid package version, malformed required JSON, invalid geometry/fields, SHA-256 mismatch, invalid PNG, or missing/invalid ZPL forms and FN ownership. A fatal error prevents installation and leaves the previous installed template untouched.

Warnings do not alter the package or authorize source modification. A future project schema may be installable/printable by ScalePrinter while not editable by an older LabelEditor. Unknown editor properties must be retained exactly.

## 7. Controller storage behavior (consumer contract)

ScalePrinter supports TAR V1 only. There is no standalone-ZPL compatibility path, automatic migration or second template model after this contract is implemented.

- `/templates.json` is maintained automatically by ScalePrinter; users never edit it.
- Every registered template is one coherent three-file set with matching technical identity.
- Install/replacement stages and verifies all three files before switching the registry. The previous complete set remains available until commit succeeds.
- Deletion removes the registry entry before deleting assets.
- Registry writes are protected against interrupted writes. After power loss/reset/restart the controller exposes the old or new complete set, never a mixed set.
- On every ESP32 startup, ScalePrinter checks every registered template for all three files, readability, matching identity and applicable integrity. An incomplete template is unavailable; other templates continue working. Startup checking does not automatically delete files.
- A separate explicit cleanup retains only complete valid registered TAR V1 sets and removes incomplete, orphaned, temporary and obsolete files. If the registry cannot be read or safely committed, cleanup aborts without deleting assets.
- ScalePrinter never repairs or regenerates ZPL, PNG or JSON.

The storage sequence should remain simple, bounded-memory and based on existing CT storage APIs. A complex persistent event/state history is not required.

## 8. Round-trip and tests

LabelEditor must generate a package accepted by ScalePrinter and reopen its exported package without loss of editor data. Test deterministic TAR layout, all three member hashes, JSON self-digest masking, project restoration, unknown-property preservation, schema compatibility and actual PNG generation/validation.

The companion ScalePrinter implementation must test import/export byte identity, registry management, startup checks, explicit cleanup and power-loss fault injection for add/replace/delete/registry commit. Both Classic ESP32 and ESP32-C3 integration builds and physical printer acceptance are tracked separately.

## 9. Current implementation status

The existing LabelEditor TAR V1 implementation was built against an earlier draft of this contract. It must be updated and tested against the final shared requirements above before this contract is considered implemented. Do not infer implementation completion from documentation.
