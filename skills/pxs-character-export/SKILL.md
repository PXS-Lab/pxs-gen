---
name: pxs-character-export
description: Use when exporting an existing PXS-Rig `pxs-rig-character/1` bundle with the pxs-gen CLI to palette-indexed PNGs and LUTs, sprite sheets, GIFs, frame sequences, Aseprite/TexturePacker/Godot metadata, manifests or ZIP archives, or when producing the VFX bank and a self-contained HTML preview for downstream use. Not for creating or compiling a character (`pxs-create`), authoring actions (`pxs-action-create`) or embedding a live rig in an app (`pxs-use`).
---

# pxs-character-export

## Load Order

Use this skill after a `pxs-rig-character/1` bundle exists: written by `pxs-gen rig pack` (the default 24-color zero-ghosting compiler, `composition: 'complete'` plus `omitHairLayers: true`), by `pxs-gen rig compile` (the `layered` compatibility path with `hairLayers`), by `pxs-gen modular compile` (Zero-AIGC `64×64` modular), by the `base-dress` overlay pipeline, or shipped under `packages/pipeline/rigs/`. It covers the export formats and the two artifacts downstream tools need, the VFX bank and the self-contained HTML preview.

Creating the bundle belongs to other skills. `../pxs-create/SKILL.md` is the master entry for both AIGC-Native (`pxs-gen ref --list-profiles`, `--ref1`, `image-generator`, `rig pack`) and Zero-AIGC (`modular compile`, `base-dress`) character creation, and `../pxs-action-create/SKILL.md` handles custom action authoring for both `pxs-action/1` and `ModularAnimationSpec`. The normative export contract is `.agents/specs/architecture/export-adapters-and-release.md`.

Command prefix: `pxs-gen` below means `npx -y @pxs-gen/cli`, plain `pxs-gen` when installed globally, or `node packages/cli/src/bin.ts` in a checkout. The runtime package is `pxs-gen`. Run every command from the project root.

Bundle compatibility: `.pxsrig`, `.json` and `.rig.json` are the same UTF-8 `pxs-rig-character/1` JSON and are accepted identically by `pxs-gen export`, `preview --bundle/--dir`, `rig inspect`, `rig stats`, `rig pack --base`, `rig compile` and the Viewer/Studio. `.pxsrig` is only a file extension; serve any of them as JSON.

This skill generates no images. The image channel is the AGY built-in `image-generator` (Nano Banana, zero API key) by default, with the `gemini-api` CLI and then Mode B as fallbacks, all owned by `../pxs-create/SKILL.md`.

## Workflow

Each step ends at a stated criterion; start the next one only when it holds.

1. **Confirm the source and the output directory.** Done when the source resolves to a rig bundle and `--out` is absent or empty.
   - The source is a bundle file (`rig.json`, `*.rig.json`, `*.pxsrig` or any `*.json` path) or a workspace directory containing `rig.json`, otherwise a single top-level `*.pxsrig`. All extensions load the same UTF-8 `pxs-rig-character/1` JSON; it is treated as a rig bundle only when `schemaVersion` is `pxs-rig-character/1`; anything else fails with `INPUT_INVALID`.
   - A non-empty `--out` fails with `EXPORT_OUT_NOT_EMPTY` and writes nothing.
2. **Run the export.** Done when the command exits `0` and the manifest is on stdout.

   ```
   pxs-gen export <dir|bundle.json> --out <dir> [--formats <list>] [--actions <list>] [--scale 1|2|4] [--padding 0..16] [--facing e|w] [--bg transparent|#rrggbb] [--slots-file <slot-overrides.json>] [--outfit <id|none>] [--extension <list>] [--hide-equipment]
   ```

   - Defaults: `--scale 1`, `--padding 0`, `--facing e`, `--bg transparent`, and `--outfit` = bundle `defaultOutfit`, else the first outfit, else `none`. `--slots-file` replaces the bundle's `slotOverrides`. `--extension` and `--hide-equipment` are accepted and leave rig output unchanged.
3. **Pick the formats.** Done when `--formats` holds only names from the list below.
   - Accepted: `png`, `gif`, `frames`, `indexed`, `lut`, `aseprite`, `texturepacker`, `godot`, `manifest`, `zip`.
   - With no `--formats`, the CLI exports `indexed` and `lut` only. An explicit `--formats` replaces that list exactly: name `manifest` to write the manifest file and `zip` to get an archive.
   - `aseprite`, `texturepacker` and `godot` imply `png`. Unknown format names fail before writing; an unknown `--actions` id fails with `ACTION_UNKNOWN`.
4. **Read the outputs against the manifest.** Done when every `files[]` path exists with its `bytes` and `sha256`.
   - Stdout is the canonical `pxs-gen/rig-export-manifest/1` manifest for every rig export; format `manifest` also writes `<rig>.export.json`.
   - When slot overrides are active (from `--slots-file` or the bundle), `slot-overrides.json` is written and recorded in the manifest.
5. **Produce the downstream artifacts.** Done when each requested file exists.
   - `pxs-gen rig vfx-bank --out <file.json>` writes the bundled `vfx-bank/1` JSON (source `packages/pipeline/vfx/vfx-bank.json`) to the target path. Serve it next to the exported bundle for consumers whose actions carry `vfxRefs`.
   - In the AGY Desktop App with the plugin's `studio` MCP server connected, `pxs_preview_rig` previews the same bundle inline and `pxs_open_studio` opens the Pixel Atelier v2 PXS Studio workbench (side panel or Global Hub, with **Interactive Play Mode**, **Export PNG & GIF** for transparent animated `GIF89a`, and direct `slotOverrides` writeback via `pxs_save_rig_overrides`); CLI fallback is `pxs-gen preview --bundle <rig.json> --out-html <file.html> [--vfx <vfx-bank.json>] [--with-default-vfx] [--title <str>]`, which writes one self-contained Pixel Atelier v2 HTML file built from `packages/studio/` with no port, server or external request. Controls follow the workbench UI (action, direction, 4 LUTs, zoom, play/pause/step, outfit/weapon/headgear toggles, VFX toggle, and light/dark theme).
   - `--with-default-vfx` embeds the bundled `vfx-bank/1`; `--vfx` embeds a bank of the user's choosing; the two are mutually exclusive, and the `--out-html` form cannot be mixed with the server flags (`--port`, `--dist`, `--slots-file`, `--dir`).

## Decision Rules

- File naming uses `<id>` = the bundle `id` and inserts `-<direction>` (the profile's first canonical direction) on a multi-direction bundle; a single-direction bundle omits the `-<direction>` segment everywhere:
  - `png`: per-action strips `<id>-<action>-<direction>.png`, grid sheet `<id>-<direction>-sheet.png`, gear PNGs `gear/<gear-id>.png`.
  - `gif`: one `<id>-<action>-<direction>.gif` per action with per-frame duration and the bundle loop mode, honoring `--bg`.
  - `frames`: zero-padded `000.png`, `001.png`, ... in an `<action>-<direction>/` directory (`<action>/` on a single-direction bundle), at the viewport size scaled by `--scale`. `--padding` spaces frames within strips and sheets and does not pad individual frame PNGs.
  - `indexed`: true palette-indexed PNGs `<id>-<action>-<direction>-<preset>-indexed.png` for `original`, `ember`, `frost`, `forest`; gear `gear/<gear-id>-<preset>-indexed.png`.
  - `lut`: 1D palette LUT PNGs from the first selected action's base strip, `<id>-palette-<direction>-<preset>.png`; gear `gear/<gear-id>-palette-<preset>.png`.
  - `aseprite`: `<id>-<direction>.aseprite.json`; `texturepacker`: `<id>-<direction>.texturepacker.json`; `godot`: `<id>-<direction>.godot.tres`.
  - `manifest`: `<id>-<direction>.export.json`; `zip`: `<id>-<direction>.zip` containing `rig.json` plus every other generated output.
- Hair-layer strips (`<id>-<action>-<direction>-<layer>-indexed.png`) and hair LUTs (`<id>-<action>-<direction>-hair-palette-<preset>.png`) are written only for an action view that has `hairLayers`. A `rig pack` bundle has none (`omitHairLayers: true`), so those files are absent and the manifest's `hairLayers` and `hairLuts` entries are `null` for it.
- The manifest (`pxs-gen/rig-export-manifest/1`) carries `rigId`, `profile`, `contentHash`, `viewport`, `options` (`facing`, `scale`, `padding`, `background`, `actions`, `palettes`, `outfit`), `sheet`, per-action `frames` with `durationMs` and rects, `palettes`, `hairLayers`, `hairLuts`, `gear`, `files[]` (`{ path, bytes, sha256 }`) and optional `slotOverrides`. Outputs are deterministic, so each `sha256` matches the written bytes.
- All four LUT presets apply by index without moving the transparent index; `--facing w` mirrors composed frames and indexed cells horizontally.
- Exports write only inside the empty `--out` directory. Formats, actions, outfit, direction and slots are validated before any output is written.
- `.pxsrig`, `.json` and `.rig.json` inputs are interchangeable for export, preview and the Viewer/Studio; `.pxsrig` is only an extension, never a different format, and exports still write `rig.json` inside `zip`.
- `--slots-file` replaces the bundle's `slotOverrides` and is strictly validated as `pxs-slot-overrides/1` before export. Slot and layer rules: `.agents/specs/architecture/nb3-rig-protocol-and-layers.md` and `.agents/specs/architecture/viewer-and-slot-calibration.md`.

## Evidence

Retain the command's exit code, the stdout manifest (`schema: "pxs-gen/rig-export-manifest/1"`), every `files[].path` with `bytes` and `sha256`, and for a preview check the preview path used (MCP App card or Studio, or the `preview --out-html` file).

Error codes include `INPUT_INVALID`, `WORKSPACE_INVALID`, `PNG_INVALID`, `GIF_PALETTE_EXCEEDED`, `EXTENSION_INVALID`, `ACTION_UNKNOWN`, `EXPORT_OUT_NOT_EMPTY`, `ZIP_TOO_LARGE` and `VALIDATION_FAILED`. Errors print canonical JSON `{ code, message, details }` to stderr. Exit codes: `0` success, `1` usage, `2` input error or an unexpected internal error (`INTERNAL_ERROR`), `3` validation failure (`VALIDATION_FAILED`), `4` a `WorkspaceError` whose code is not an input error.

## References

- Exporter and CLI contract: `.agents/specs/architecture/export-adapters-and-release.md`.
- Rig scheme, layers and slots: `.agents/specs/architecture/nb3-rig-protocol-and-layers.md`, `.agents/specs/architecture/viewer-and-slot-calibration.md`. VFX: `.agents/specs/vfx-layer-protocol.md`.
- Master entry: `../pxs-create/SKILL.md`. Sibling skills: `../pxs-action-create/SKILL.md`; consumer integration: `../pxs-use/SKILL.md`.
- Shipped rigs: `packages/pipeline/rigs/`; runtime demo: `examples/rig-canvas2d/`.
