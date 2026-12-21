---
name: pxs-character-export
description: Use when exporting an NB3-Rig `pxs-rig-character/1` rig bundle with the pxs-gen CLI to palette-indexed PNGs and LUTs, sprite sheets, GIFs, frame sequences, Aseprite/TexturePacker/Godot metadata, manifests or ZIP archives.
---

# pxs-character-export

## Load Order

Use this skill after a `pxs-rig-character/1` bundle exists (compiled with `pxs-gen rig compile` or shipped under `packages/workspace/rigs/`). For the character pipeline see `../pxs-character-gen/SKILL.md`; for action authoring see `../pxs-action-create/SKILL.md`. Run the CLI as `pxs-gen` (or `node packages/cli/src/bin.ts` in a checkout). The normative export contract lives in `.agents/specs/architecture/export-adapters-and-release.md`.

## Workflow

1. Confirm the source and empty output: pass a bundle file (`rig.json` or any `*.json` path) or a workspace directory containing `rig.json`; `pxs-gen export` reads the candidate and treats it as a rig bundle only when `schemaVersion` is `pxs-rig-character/1` (otherwise the legacy exporter handles it). `--out <dir>` is absent or empty; otherwise the command exits `2` with `EXPORT_OUT_NOT_EMPTY` and writes nothing.
2. Run the export with the current CLI flags:

   ```
   pxs-gen export <dir|bundle.json> --out <dir> [--formats <list>] [--actions <list>] [--scale 1|2|4] [--padding 0..16] [--facing e|w] [--bg transparent|#rrggbb] [--slots-file <slot-overrides.json>] [--outfit <id|none>] [--extension <list>] [--hide-equipment]
   ```

   Rig-relevant flags are `--formats`, `--actions`, `--scale` (default `1`), `--padding` (default `0`), `--facing` (default `e`), `--bg` (default `transparent`), `--outfit` (default bundle `defaultOutfit`, else first outfit, else `none`), and `--slots-file` (overrides bundle `slotOverrides`); `--extension` and `--hide-equipment` are accepted by the CLI and leave rig output unchanged.

3. Pick formats. Accepted values: `png`, `gif`, `frames`, `indexed`, `lut`, `aseprite`, `texturepacker`, `godot`, `manifest`, `zip`. With no explicit `--formats`, a rig bundle exports the defaults `png`, `gif`, `frames`, `aseprite`, `texturepacker`, `godot`, `manifest` plus `indexed` and `lut`. Explicit `--formats` replaces that list (and suppresses the automatic `indexed`+`lut` merge); add `zip` explicitly to get an archive. `aseprite`, `texturepacker` and `godot` imply `png`. Unknown format names fail before writing; unknown `--actions` ids exit `2` with `ACTION_UNKNOWN`.
4. Read the outputs and manifest using the naming below. Stdout prints the canonical `pxs-gen/rig-export-manifest/1` manifest for every rig export; add format `manifest` to also write `<rig>.export.json`. If slot overrides are active (from `--slots-file` or the bundle), `slot-overrides.json` is emitted and recorded in the manifest.

## Decision Rules

- Output naming uses `<rig>` = bundle `id` and an optional `-<direction>` suffix on multi-direction bundles (applied to strip, sheet, GIF, metadata, manifest, ZIP and frame directory names):
  - `png`: per-action strips `<rig>-<action>.png`, grid sheet `<rig>-sheet.png`, gear PNGs `gear/<gear-id>.png`.
  - `gif`: one `<rig>-<action>.gif` per action with per-frame duration and the bundle loop mode, honoring `--bg`.
  - `frames`: zero-padded `<action>/000.png`, `<action>/001.png`, ... at the viewport size scaled by `--scale`; `--padding` spaces frames within strips and sheets and does not pad individual frame PNGs.
  - `indexed`: true palette-indexed PNGs `<rig>-<action>-<preset>-indexed.png` for `original`, `ember`, `frost`, `forest`; hair-layer strips `<rig>-<action>-<layer>-indexed.png`; gear PNGs `gear/<gear-id>-<preset>-indexed.png`.
  - `lut`: 1D palette LUT PNGs from the first selected action's base strip `<rig>-palette-<preset>.png`, hair LUTs `<rig>-<action>-hair-palette-<preset>.png`, and gear LUTs `gear/<gear-id>-palette-<preset>.png`.
  - `aseprite`: `<rig>.aseprite.json`; `texturepacker`: `<rig>.texturepacker.json`; `godot`: `<rig>.godot.tres`.
  - `manifest`: `<rig>.export.json` with schema `pxs-gen/rig-export-manifest/1`; `zip`: `<rig>.zip` containing `rig.json` plus all other generated outputs.
- The manifest (`pxs-gen/rig-export-manifest/1`) carries `rigId`, `profile`, `contentHash`, `viewport`, `options` (`facing`, `scale`, `padding`, `background`, `actions`, `palettes`, `outfit`), `sheet`, per-action `frames` with `durationMs` and rects, `palettes`, `hairLayers`, `hairLuts`, `gear`, `files[]` (`{ path, bytes, sha256 }`) and optional `slotOverrides`. Emit outputs deterministically so `sha256` in the manifest matches the written bytes.
- All four LUT presets (`original`, `ember`, `frost`, `forest`) apply by index without moving the transparent index; `--facing w` mirrors composed frames and indexed cells horizontally. Exports write only inside the empty `--out` directory; validation of formats, actions, outfit, direction and slots happens before any output is written.
- Slot overrides passed via `--slots-file` replace the bundle's `slotOverrides` and are strictly validated as `pxs-slot-overrides/1` before export. See `.agents/specs/architecture/nb3-rig-protocol-and-layers.md` and `.agents/specs/architecture/viewer-and-slot-calibration.md` for slot and layer rules.

## Evidence

Retain the command's exit code, stdout manifest (`schema: "pxs-gen/rig-export-manifest/1"`), every `files[].path` with `bytes` and `sha256`, and for Viewer verification the loopback URL and loaded bundle. Error codes include `INPUT_INVALID`, `WORKSPACE_INVALID`, `PNG_INVALID`, `GIF_PALETTE_EXCEEDED`, `EXTENSION_INVALID`, `ACTION_UNKNOWN`, `EXPORT_OUT_NOT_EMPTY`, `ZIP_TOO_LARGE` and `VALIDATION_FAILED`; exit codes are `0` success, `1` usage, `2` input error, `3` validation failure, `4` internal error.

## References

- Exporter and CLI contract: `.agents/specs/architecture/export-adapters-and-release.md`.
- Rig scheme, layers and slots: `.agents/specs/architecture/nb3-rig-protocol-and-layers.md`, `.agents/specs/architecture/viewer-and-slot-calibration.md`.
- Shipped rigs: `packages/workspace/rigs/`; runtime demo: `examples/rig-canvas2d/`.
- Sibling skills: `../pxs-character-gen/SKILL.md`, `../pxs-action-create/SKILL.md`.
