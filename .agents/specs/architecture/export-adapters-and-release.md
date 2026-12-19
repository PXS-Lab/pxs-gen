# Architecture: export adapters, CLI and release

## Scope

This page covers rig export outputs, the current CLI command surface, the two-package release cut/publish pipeline and the current adapter transition boundary for `packages/runtime` and `packages/render-canvas2d`. It does not cover rig bundle composition rules or Viewer internals.

## Current state

### Rig exporter

`exportRigCharacter` in `packages/workspace/src/rig-export.ts` exports a `pxs-rig-character/1` bundle JSON (or a rig source resolved by the CLI) into a destination directory that must not already contain entries (`EXPORT_OUT_NOT_EMPTY`). It validates `scale` (`1`, `2` or `4`), `padding` (`0`–`16`), `background` (`transparent` or `#rrggbb`), optional action filter, optional outfit id or `none`, and optional `slots-file` overrides (otherwise uses bundle `slotOverrides`). Composed frames use the selected outfit, the bundle's hair layers, original palette, and viewport placement (`baseOffsetY`); `facing: 'w'` mirrors composed frames and indexed cells horizontally.

Formats (`ExportFormat` in `packages/workspace/src/export.ts` and `packages/cli/src/export.ts`):

- `png`: per-action viewport strip PNGs (`<rig>-<action>.png`), a sheet PNG (`<rig>-sheet.png`) stacking all selected actions, and gear sprite PNGs under `gear/`.
- `gif`: one GIF per action (`<rig>-<action>.gif`) with per-frame duration and loop mode, optional transparent background.
- `frames`: per-frame PNGs under `<action>/<index>.png` with the frame index zero-padded to three digits (for example `walk/000.png`).
- `indexed`: true indexed PNGs for each action and all four LUT presets (`<rig>-<action>-<preset>-indexed.png`), per-hair-layer indexed strips (`hair_bangs`, `hair_back`, `hair_top`), and per-gear indexed PNGs per preset.
- `lut`: 1D palette LUT PNGs for the first selected action's base strip, per-action hair LUTs (`<rig>-<action>-hair-palette-<preset>.png`) and per-gear LUTs under `gear/`.
- `aseprite`: `<rig>.aseprite.json` with frame rects, durations and action frame tags.
- `texturepacker`: `<rig>.texturepacker.json` with frame rects and animation lists.
- `godot`: `<rig>.godot.tres` `SpriteFrames` resource referencing the sheet PNG.
- `manifest`: `<rig>.export.json` with schema `pxs-gen/rig-export-manifest/1`, `rigId`, `profile`, `contentHash`, viewport, options, sheet info, per-action files/rects, palette/LUT maps, hair layer/LUT maps, gear ids, file byte lengths and sha256 digests, and applied `slotOverrides`.
- `zip`: `<rig>.zip` containing `rig.json` plus all other generated outputs.

When slot overrides are active, `slot-overrides.json` is also emitted. Selecting `aseprite`, `texturepacker` or `godot` implies `png` output.

### CLI surface

`packages/cli/src/cli.ts` exposes seven commands via the `pxs-gen` binary:

- `pxs-gen init <dir> [--template <template-id>]` (starter template ids come from `TEMPLATE_IDS`)
- `pxs-gen validate <dir> [--strict]`
- `pxs-gen render <dir> --action <id> --frame <n> --out <file>`
- `pxs-gen build <dir> --out <dir>`
- `pxs-gen preview [--port <n>] [--dist <dir>] [--slots-file <path>]`
- `pxs-gen simulate --bundle <file> --ticks <n> --seed <n> [--strict]` or `pxs-gen simulate --workspace <dir> --ticks <n> [--action <id>] [--dt <ms>] [--speed 0.25|0.5|1|2] [--facing e|w] [--hide-equipment]`
- `pxs-gen export <dir|bundle.json> --out <dir> [--formats <list>] [--actions <list>] [--scale 1|2|4] [--padding 0..16] [--facing e|w] [--hide-equipment] [--bg transparent|#rrggbb] [--extension <list>] [--slots-file <slot-overrides.json>] [--outfit <id|none>]`

For `export`, the CLI checks for a `rig.json` or `*.json` source with `schemaVersion: 'pxs-rig-character/1'`; when the source is a rig bundle it calls `exportRigCharacter` and, if `--formats` is not explicit, merges `indexed` and `lut` into the default format list. Other sources fall back to `exportCharacter` for V2 bundles. There are no current `ref`, `extract` or `rig` production subcommands in the CLI; card/extraction/compilation live in the workspace library.

### Release cut and publish pipeline

Publishable packages are `pxs-gen` (root) and `@pxs-gen/cli`:

- `npm run build` runs `scripts/build-package.ts`, compiling the four core subpaths (`protocol`, `pixel`, `runtime`, `render-canvas2d`) into `dist/` with ESM and `.d.ts` output, rewritten specifiers, protocol V2 assets and the staged Viewer distribution.
- `npm run build:packages` runs `scripts/build-release-packages.ts`: it verifies the staged Viewer dist matches source, stages `@pxs-gen/cli` under `dist-packages/cli` with compiled ESM/declarations, rewritten internal specifiers, `dist/viewer`, `templates/starter-humanoid`, the `pxs-gen` bin entry and a lockstep `pxs-gen` dependency, and writes the published manifest and README from the source manifest.
- `npm run release:publish` runs `scripts/publish-release.ts`, publishing `pxs-gen` before `@pxs-gen/cli` with the same version and dist-tag through npm OIDC Trusted Publishing; `release:bootstrap` supports initial local publishing.
- `.github/workflows/release-cut.yml` computes the next lockstep version with `scripts/release-version.ts` (git-cliff or explicit bump), updates changelog/versions and opens a release PR. `.github/workflows/release-publish.yml` runs when a `release/v*` PR merges or manually in dry-run mode, publishes both packages, tags the release and creates the GitHub Release.
- `.github/workflows/ci.yml` runs typecheck, build and tests on pull requests and `main`.

### Adapter transition boundary

`packages/runtime` still exposes the V2 playback runtime (`createV2Playback`, `V2Runtime`, `V2PlaybackSample`, speed 0.25/0.5/1/2 and preset-plus-sorted-extra action ordering) over the V2 character contract. `packages/render-canvas2d` still exposes `drawFrame`, `drawFrameComposite`, `CharacterController`, `definePxsCharacter` and the `<pxs-character>` custom element over fixed 64×64 V2 frames. Neither package reads `pxs-rig-character/1` bundles, `RigProfile` sockets, Z0–Z8 layers, LUT palettes or slot overrides yet. The Beat 3 adapter upgrade to a zero-dependency rig player and shared compositor under `pxs-gen/render-canvas2d` is pending; the Viewer and exporter use the workspace rig modules directly in the meantime.

## Invariants

- Export never writes into a non-empty destination directory and never emits outside the selected output directory.
- Export outputs are deterministic for the same bundle, options and slot overrides; manifest file hashes match emitted bytes.
- `indexed` outputs are true palette-indexed PNGs; `lut` outputs are 1D palette PNGs; preset palette order and semantic grouping remain consistent with the bundle.
- CLI export auto-detects rig bundles by `schemaVersion` and preserves the V2 workspace/bundle fallback; unknown formats, actions, outfits or invalid values fail before writing outputs.
- The release pipeline stages and publishes exactly two npm packages (`pxs-gen` and `@pxs-gen/cli`) with the same version; companion dependencies pin the root package to that version.
- Staged Viewer assets must match source bytes before release staging succeeds.
- Adapter packages do not claim rig support until they implement the rig contract; current runtime/render-canvas2d behavior remains V2-only.

## Where it lives

- `packages/workspace/src/rig-export.ts` — `exportRigCharacter`, manifests and engine metadata writers.
- `packages/workspace/src/rig-pipeline.ts` — strip/layer rendering used by export.
- `packages/workspace/src/indexed-palette.ts` — indexed PNG and LUT encoders.
- `packages/cli/src/cli.ts`, `packages/cli/src/export.ts`, `packages/cli/src/preview.ts` — CLI commands and rig export detection.
- `packages/workspace/src/export.ts` — `ExportFormat`, `ExportOptions`, V2 exporter contract.
- `scripts/build-package.ts`, `scripts/build-release-packages.ts`, `scripts/publish-release.ts`, `scripts/release-packages.ts`, `scripts/release-version.ts` — build and release pipeline.
- `.github/workflows/ci.yml`, `.github/workflows/release-cut.yml`, `.github/workflows/release-publish.yml` — CI and release workflows.
- `packages/runtime/src/v2.ts`, `packages/runtime/src/index.ts`, `packages/render-canvas2d/src/` — current V2 adapter boundary.
- `packages/cli/test/export.test.ts`, `packages/workspace/test/rig.test.ts` — export and rig exporter tests.

## Change obligations

Changes to export formats, file naming, manifest schema, CLI commands/flags, release scripts or workflows, package topology or the runtime/render-canvas2d adapter contract must update this page and the relevant tests in the same change. When the Beat 3 rig adapter lands, replace the adapter boundary description and record the new public component contract here.
