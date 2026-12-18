---
name: pxs-character-export
description: Use when exporting a pxs-gen/2.0 character workspace or bundle with the pxs-gen CLI to PNG sprite sheets, animated GIFs, frame sequences, Aseprite/TexturePacker JSON, Godot SpriteFrames, manifests and ZIP archives.
---

# pxs-character-export

## Load Order

Use this skill after a character bundle validates on the immutable `humanoid-64` base (`fixtures/starter-humanoid/character.json` and `examples/characters/` are ready references). Run the CLI as `pxs-gen` (or `node packages/cli/src/bin.ts` in a checkout). For character workflow use `../pxs-character-gen/SKILL.md`.

## Inputs

- Workspace directory: a directory containing `character.json`; the CLI opens it through `CharacterWorkspace.open`, which creates `.pxs-gen/revision.json` when missing.
- Read-only bundle: a positional ending in `.json`; reads the file directly and creates no `.pxs-gen` state.
- Optional extensions: `--extension a.json,b.json` accepts `pxs-action-ext/2.0` files. Extension ids must be unique and must not collide with preset ids or each other; at most 8 extensions may be merged. Actions export in preset order first, then extension ids sorted lexicographically.
- `--out <dir>`: must be absent or empty; otherwise the command exits `2` with `EXPORT_OUT_NOT_EMPTY` and writes nothing.

## Command

```
pxs-gen export <dir|bundle.json> --out <dir> [--formats <list>] [--actions <list>] [--scale 1|2|4] [--padding 0..16] [--facing e|w] [--hide-equipment] [--bg transparent|#rrggbb] [--extension <list>]
```

- `--formats`: comma-separated from `png`, `gif`, `frames`, `aseprite`, `texturepacker`, `godot`, `manifest`, `zip`. Default is all except `zip`. Metadata formats also write the PNG sheet.
- `--actions`: comma-separated action ids; default all preset plus extension actions. Unknown ids exit `2` with `ACTION_UNKNOWN`.
- `--scale` defaults to `1`; `--padding` defaults to `0`; `--facing` defaults to `e`; `--bg` defaults to `transparent`.
- `--hide-equipment` omits equipped slot layers from frames.

## Outputs

- PNG sheet: `<bundle-id>-<action>.png` for one action, or `<bundle-id>.png` grid for multiple actions.
- Animated GIF: `<bundle-id>-<action>.gif` per action.
- Frame PNGs: `<action>/000.png`, `<action>/001.png`, ... when `frames` is selected.
- `<bundle-id>.aseprite.json`, `<bundle-id>.texturepacker.json`, `<bundle-id>.godot.tres`.
- `<bundle-id>.export.json` (`pxs-gen/export-manifest/1`) recording options, sheet, actions, per-frame rects and `files[]` entries with `{ path, bytes, sha256 }`.
- `<bundle-id>.zip` containing `character.json`, optional `extensions/<id>.json` sorted by id, and `export/manifest.json` when `manifest` is also selected.

Stdout prints the canonical manifest JSON. Exit codes: `0` success, `1` usage, `2` input error, `3` validation failure, `4` internal error. Error codes include `INPUT_INVALID`, `WORKSPACE_INVALID`, `PNG_INVALID`, `GIF_PALETTE_EXCEEDED`, `EXTENSION_INVALID`, `ACTION_UNKNOWN`, `EXPORT_OUT_NOT_EMPTY`, `ZIP_TOO_LARGE` and `VALIDATION_FAILED`.

## Evidence

Retain each command's exit code, stdout manifest, exported `files[].path`, `bytes` and `sha256`, and for Viewer verification the loopback URL and loaded character.
