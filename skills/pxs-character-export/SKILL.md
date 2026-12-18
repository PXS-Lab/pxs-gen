---
name: pxs-character-export
description: Use when exporting a pxs-gen/2.0 character workspace or bundle to sprite sheets, animated GIFs, frame sequences, Aseprite/TexturePacker JSON, Godot SpriteFrames, canonical manifests or Viewer-ready ZIP archives with the pxs-gen CLI or MCP server.
---

# pxs-character-export

## Load Order

Use this skill after a character bundle validates on the immutable `humanoid-64` base (`starter-humanoid` and the verified `knight`, `mage`, `rogue`, `engineer` and `archer` bundles are ready references). Outside this repository run the CLI with `npx -y @pxs-gen/cli` (or install globally and run `pxs-gen`) and configure MCP with `npx -y @pxs-gen/mcp`; inside a repository checkout run `node packages/cli/src/bin.ts`. For authoring, editing or previewing the bundle first, use [pxs-character-gen](../pxs-character-gen/SKILL.md).

## Inputs

- Workspace directory: any valid `pxs-gen/2.0` workspace containing `character.json` (the source is read through `CharacterWorkspace.open`).
- Read-only bundle file: a positional ending in `.json` reads that bundle file directly and never creates `.pxs-gen`.
- Optional extensions: comma-separated `pxs-action-ext/2.0` files supplied with `--extension` (CLI) or `extensions` (MCP). Each file must hold one extension object with an id that does not collide with a preset id, another file or an inline `bundle.actionExtensions` id, and at most 8 extensions may be merged in total. Actions export in preset order first, then file extensions sorted by id.

## Command

```sh
pxs-gen export ./my-hero --out ./dist/my-hero-export [--formats <list>] [--actions <list>] [--scale 1|2|4] [--padding 0..16] [--facing e|w] [--hide-equipment] [--bg transparent|#rrggbb] [--extension <list>]
```

Defaults: `--formats png,gif,frames,aseprite,texturepacker,godot,manifest` (no `zip`), all actions, scale `1`, padding `0`, facing `e`, `transparent` background and no extensions. ZIP is optional: request it with `--formats zip,manifest` or include `zip` in the format list. `--out` must be absent or an empty directory. Stdout is `canonicalStringify(manifest)` followed by a newline; errors go to stderr as `canonicalStringify({ code, message, details })`.

MCP equivalent: `pxs_export { workspace, out, formats?, actions?, scale?, padding?, facing?, hideEquipment?, background?, extensions? }` returns the `pxs-gen/export-manifest/1` manifest object with the same defaults as the CLI.

## Formats

Metadata formats `aseprite`, `texturepacker` and `godot` reference the sheet PNG in their `meta.image` / `ext_resource` fields, so requesting any of them without `png` automatically includes the PNG spritesheet (listed in `files`, with a non-null manifest `sheet`). `manifest`, `gif`, `frames` and `zip` can still be requested without `png`.

- `png` — `pxs-gen export ./my-hero --out ./dist/my-hero-export --formats png` writes one action as a strip `<bundleId>-<action>.png` or two or more actions as a grid `<bundleId>.png`; each cell is `64 * scale` pixels, `padding` pixels separate cells, and the background fills transparent pixels.
- `gif` — `pxs-gen export ./my-hero --out ./dist/my-hero-export --formats gif` writes one `<bundleId>-<action>.gif` per action with `delayMs = frame.durationMs`, looping when the action loops.
- `frames` — `pxs-gen export ./my-hero --out ./dist/my-hero-export --formats frames` writes `<action>/000.png`, `<action>/001.png`, ... zero-padded to 3 digits.
- `aseprite` — `pxs-gen export ./my-hero --out ./dist/my-hero-export --formats aseprite` writes `<bundleId>.aseprite.json` (Aseprite JSON hash with `frames` and `meta.frameTags`).
- `texturepacker` — `pxs-gen export ./my-hero --out ./dist/my-hero-export --formats texturepacker` writes `<bundleId>.texturepacker.json` (TexturePacker/Phaser JSON with `animations` and no `frameTags`).
- `godot` — `pxs-gen export ./my-hero --out ./dist/my-hero-export --formats godot` writes `<bundleId>.godot.tres` (Godot 4 `SpriteFrames` with `AtlasTexture` sub-resources and `speed = 1000.0`).
- `manifest` — `pxs-gen export ./my-hero --out ./dist/my-hero-export --formats manifest` writes `<bundleId>.export.json` in canonical form (`pxs-gen/export-manifest/1`), including `files[]` with `path`, `bytes` and `sha256`.
- `zip` — `pxs-gen export ./my-hero --out ./dist/my-hero-export --formats zip` writes the optional (not in the defaults) Viewer-ready `<bundleId>.zip` with `character.json`, optional `extensions/<id>.json` sorted by id, and `export/manifest.json` when `manifest` is also exported. Use `--formats zip,manifest` to also include the manifest.

## Determinism

Every format is written through one pure pipeline, so identical inputs and options stay byte-identical. Export twice into two empty directories and compare `files[].sha256` from both manifests (and the `pxs-gen/export-manifest/1` JSON), then verify `contentHash` matches the compiled bundle.

## Viewer drop check

Start `pxs-gen preview` and open the printed loopback URL. ZIP is optional: export it with `--formats zip,manifest` (or include `zip` in the format list). Drop the Viewer-ready `<bundleId>.zip` or a source workspace directory containing `character.json` onto the Viewer stage; a PNG-only export directory is not a character input. The showcase entry is replaced and the previous character stays loaded on invalid drops. Read `window.__PXS_VIEWER_DIAGNOSTICS__` (`pxs-gen/viewer-diagnostics/1`) and confirm `bundleId`, `contentHash`, `errorCount: 0`, `poseMissingCount: 0`, `overflowCount: 0`, and the identical hidden `<script id="pxs-viewer-diagnostics" type="application/json">` payload.

## Troubleshooting

- Exit `0`: export succeeded and the manifest was printed.
- Exit `1` (`USAGE`): duplicate or unknown flag, empty list, missing `--out`, missing positional, invalid scale, padding or background, or an invalid extension list.
- Exit `2` input errors: `INPUT_INVALID`, `WORKSPACE_INVALID`, `PNG_INVALID`, `GIF_PALETTE_EXCEEDED`, `EXTENSION_INVALID`, `ACTION_UNKNOWN`, `EXPORT_OUT_NOT_EMPTY`, `ZIP_TOO_LARGE`, plus `INTERNAL_ERROR` for unexpected failures. MCP reports the same `{ code, message, details }` with `isError: true`.
  - `GIF_PALETTE_EXCEEDED`: the GIF palette limit was reached; reduce the palette or export another format.
  - `EXTENSION_INVALID`: the extension file is not `pxs-action-ext/2.0`, has a colliding id, or exceeds 8 extensions.
  - `EXPORT_OUT_NOT_EMPTY`: choose an absent or empty `--out` directory; existing files are never overwritten.
  - `ZIP_TOO_LARGE`: the ZIP archive would exceed 16 MiB compressed or 64 MiB expanded; no files are written — export fewer formats or omit `zip`.
- Exit `3` (`VALIDATION_FAILED`): the bundle or merged extensions failed validation or compilation; run `pxs-gen validate <dir> --strict` and fix the reported issues.
- Exit `4`: any other `WorkspaceError`; read the stderr payload for `code`, `message` and `details`.

## MCP Surface

MCP exposes exactly eight tools: `pxs_init`, `pxs_validate`, `pxs_render`, `pxs_build`, `pxs_checkpoint`, `pxs_undo`, `pxs_preview`, `pxs_export`.

- `pxs_init { workspace, template? }` — defaults to `humanoid-64`.
- `pxs_validate { workspace, strict? }`.
- `pxs_render { workspace, action, frame, out }`.
- `pxs_build { workspace, out }`.
- `pxs_checkpoint { workspace, message }`.
- `pxs_undo { workspace, checkpointId? }`.
- `pxs_preview { workspace, action?, frame? }` — read-only frame PNG (base64) and manifest.
- `pxs_export { workspace, out, formats?, actions?, scale?, padding?, facing?, hideEquipment?, background?, extensions? }` — write the export outputs and return the `pxs-gen/export-manifest/1` manifest.

## CLI Surface

The CLI exposes exactly twelve commands: `init`, `validate`, `render`, `build`, `checkpoint`, `undo`, `simulate`, `preview`, `export`, `guide`, `import`, `slice`.

```text
pxs-gen init <dir> [--template humanoid-64]
pxs-gen validate <dir> [--strict]
pxs-gen render <dir> --action <id> --frame <n> --out <file>
pxs-gen build <dir> --out <dir>
pxs-gen checkpoint <dir> --message <text>
pxs-gen undo <dir>
pxs-gen simulate --bundle <file> --ticks <n> --seed <n> [--strict]
pxs-gen preview [--port <n>] [--dist <dir>]
pxs-gen export <dir|bundle.json> --out <dir> [--formats <list>] [--actions <list>] [--scale 1|2|4] [--padding 0..16] [--facing e|w] [--hide-equipment] [--bg transparent|#rrggbb] [--extension <list>]
pxs-gen guide --subject character --out <dir> [--bg transparent|#rrggbb]
pxs-gen import <dir|bundle.json> --parts <slot>=<png>[,...] [--poses <slot>:<variant>=<png>[,...]] [--id <character-id>] [--ramp 3|6] [--bg transparent|#rrggbb] [--name-ramp <slot>=<name>[,...]] [--out <file>] [--write]
pxs-gen slice <dir|bundle.json> --sheet <png> --id <action-id> --name <text> --frames <n> [--layout strip|grid] [--columns <n>] [--loop|--no-loop] [--duration <ms>] [--mask <png>] [--layer <group>=<png>[,...]] [--align 0..8] [--colors 4|8|16] [--pass 1|2|3] [--bg transparent|#rrggbb] [--out <file>] [--out-dir <dir>]
```

Removed commands and flags return usage errors; never present them as available.

## Evidence

Retain each command's exit code and stdout manifest (`pxs-gen/export-manifest/1`), the exported `files[].path`, `bytes` and `sha256` entries, and for the Viewer check the loaded character, `window.__PXS_VIEWER_DIAGNOSTICS__` JSON and the loopback URL. `packages/cli/test/skills.test.ts` asserts this skill documents only the shipped commands and tools, and `packages/mcp/test/server.test.ts` proves CLI and MCP export byte-identical outputs.
