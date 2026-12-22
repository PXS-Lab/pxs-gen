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

`packages/cli/src/cli.ts` exposes ten commands via the `pxs-gen` binary:

- `pxs-gen init <dir> [--template <template-id>]` (starter template ids come from `TEMPLATE_IDS`)
- `pxs-gen validate <dir> [--strict]`
- `pxs-gen render <dir> --action <id> --frame <n> --out <file>`
- `pxs-gen build <dir> --out <dir>`
- `pxs-gen preview [--port <n>] [--dist <dir>] [--slots-file <path>]`
- `pxs-gen simulate --bundle <file> --ticks <n> --seed <n> [--strict]` or `pxs-gen simulate --workspace <dir> --ticks <n> [--action <id>] [--dt <ms>] [--speed 0.25|0.5|1|2] [--facing e|w] [--hide-equipment]`
- `pxs-gen export <dir|bundle.json> --out <dir> [--formats <list>] [--actions <list>] [--scale 1|2|4] [--padding 0..16] [--facing e|w] [--hide-equipment] [--bg transparent|#rrggbb] [--extension <list>] [--slots-file <slot-overrides.json>] [--outfit <id|none>]`

For `export`, the CLI checks for a `rig.json` or `*.json` source with `schemaVersion: 'pxs-rig-character/1'`; when the source is a rig bundle it calls `exportRigCharacter` and, if `--formats` is not explicit, merges `indexed` and `lut` into the default format list. Other sources fall back to `exportCharacter` for V2 bundles.

The NB3-Rig card, extraction and compilation pipeline is exposed through three more commands, all routed in `cli.ts` and built on the workspace modules:

- `pxs-gen ref --list-profiles` returns all ten implemented ids in `RIG_PROFILES`: `side_chibi_64`, `chibi_32`, `chibi_32_iso8`, `cozy_48`, `cozy_48_iso8`, `studio_64`, `studio_64_iso8`, `heroic_128`, `heroic_128_iso8` and `quad_pet_64`; listing alone does not promise card-emitter support.
- `pxs-gen ref --action <file> [--profile <id>] [--dir <dir>] --out <dir>` loads an `ActionSpec` JSON file, resolves `--profile` (defaulting to `action.profile`) from any `RIG_PROFILES` id and calls `emitAction`. `ref --action` supports all profiles except `quad_pet_64` (`quad_iso8`), whose `emitAction` error the CLI surfaces as `INPUT_INVALID`: `1x4` profiles (`side_chibi_64`, `heroic_128`, `heroic_128_iso8`) require 4 keyframes and `2x4` profiles (`chibi_32`, `chibi_32_iso8`, `cozy_48`, `cozy_48_iso8`, `studio_64`, `studio_64_iso8`) require 8 keyframes. `pxs-gen ref --id <id> --profile <id> [--dir <dir>] --out <dir>` accepts only ids in `SIDE_CHIBI_64_ACTION_PRESETS` (side_chibi_64 presets only) and still requires `--profile`. `--dir` defaults to the action's `direction` or `R`, and accepts `profile.directions.codes` plus legacy `R`/`S`/`E`/`N` (iso8 profiles therefore accept `SE`/`NE`/`NW`/`SW`) while rejecting invalid codes with `INPUT_INVALID`. Both write `ref2.png`, `partIdMask.png`, `sockets.json` and `prompts.json` (Mode A and Mode B) to `--out`. `quad_pet_64` deterministic cards come from the NB3 submodule or workspace `composeActionCard`.
- `pxs-gen extract --input <file> --profile <id> [--layout <1x4|2x4>] --out <dir> [--preserve-air-lift] [--auto-pitch] [--dir <dir>]` runs `extractNb3` on a generated card (`--layout` defaults to `auto`, `--dir` to `R` with the same profile direction codes plus legacy `R`/`S`/`E`/`N` acceptance; `2x4` is refused for profiles without an `ARCH_GRID_2X4` entry) and writes `strip.png` and `telemetry.json`.
- `pxs-gen rig compile --config <file> --out <file>` reads a JSON config with `id`, `profile`, `actions`, `gear` and optional `outfits`/`defaultOutfit`, resolves raw paths relative to the config directory, runs `compileRigCharacter` and writes the bundle with every indexed payload transcoded to `rle-b64/1`.
- `pxs-gen rig stats <file>` reports `schemaVersion`, `id`, `profile`, the codecs in use (an omitted codec counts as `raw-b64/1`), indexed layer count, directions, actions and byte size.
- `pxs-gen rig transcode <file> --codec <rle-b64/1|raw-b64/1> --out <file>` rewrites a bundle's indexed payloads in the requested codec.

`ref`, `extract`, `rig compile` and `rig stats` reject profile ids outside `RIG_PROFILES` with `INPUT_INVALID`; `rig transcode` does not perform that profile check. `rig compile` and `rig transcode` also refuse an output path equal to their input.

### Release cut and publish pipeline

Publishable packages are `pxs-gen` (root) and `@pxs-gen/cli`:

- `npm run build` runs `scripts/build-package.ts`, compiling the four core subpaths (`protocol`, `pixel`, `runtime`, `render-canvas2d`) into `dist/` with ESM and `.d.ts` output, rewritten specifiers, protocol V2 assets and the staged Viewer distribution.
- `npm run build:packages` runs `scripts/build-release-packages.ts`: it verifies the staged Viewer dist matches source, stages `@pxs-gen/cli` under `dist-packages/cli` with compiled ESM/declarations, rewritten internal specifiers, `dist/viewer`, `templates/starter-humanoid`, the `pxs-gen` bin entry and a lockstep `pxs-gen` dependency, and writes the published manifest and README from the source manifest.
- `npm run release:publish` runs `scripts/publish-release.ts`, publishing `pxs-gen` before `@pxs-gen/cli` with the same version and dist-tag through npm OIDC Trusted Publishing; `release:bootstrap` supports initial local publishing.
- `.github/workflows/release-cut.yml` computes the next lockstep version with `scripts/release-version.ts` (git-cliff or explicit bump), updates changelog/versions and opens a release PR. `.github/workflows/release-publish.yml` runs when a `release/v*` PR merges or manually in dry-run mode, publishes both packages, tags the release and creates the GitHub Release.
- `.github/workflows/ci.yml` runs typecheck, build and tests on pull requests and `main`.

### Adapter transition boundary

`packages/runtime` exposes two parallel contracts. The V2 playback runtime (`createV2Playback`, `V2Runtime`, `V2PlaybackSample`, speed 0.25/0.5/1/2 and preset-plus-sorted-extra action ordering) and `resolveActiveVfx` stay over the V2 character contract. The NB3-Rig contract is `createRigPlayer(bundle): RigPlayer`, a zero-DOM, zero-dependency player over `pxs-rig-character/1` bundles: it resolves actions and directions, outfits, hair layers, socket-mounted gear and `pxs-slot-overrides/1` calibration, then composes cell frames through the runtime copy of the Z0–Z8 compositor (`composeRigFrame`, `composeRigStrip`, `applyUnifiedOutline`, `drawGear`, `renderIndexedLayer`, `renderIndexedSprite`, `sliceCellFrame`). `step(dtMs)` returns a `RigRenderState`, `renderFrame()` the composed `RgbaSprite`, and the setters cover `play`/`playIntent`, `setDirection`, `setOutfit`, `setWeapon`, `setHat`, `setPalette`, `setHairMode`, `setCarryMode`, `setUnifiedOutline`, `setVfxBank`, `setShowVfx` and `setSpeed`. A bundle whose `profile` is outside the player's direction table (`side_chibi_64`, `cozy_48`, `cozy_48_iso8`, `studio_64`) is rejected. `encodeRigIndices`, `decodeRigIndices` and `transcodeRigBundle` own the `rle-b64/1` and `raw-b64/1` indexed payload codecs, and `rig-types.ts` re-exports the bundle, profile, socket and slot types.

`packages/render-canvas2d` keeps `drawFrame`, `drawFrameComposite`, `CharacterController`, `definePxsCharacter` and the `<pxs-character>` custom element over fixed 64×64 V2 frames, and adds the rig adapter on top of `@pxs-gen/runtime`: `drawRigFrame(ctx, frame, { x, y, flip })` blits a composed `RgbaSprite` through `ImageData` with optional horizontal flip; `RigController` owns one `createRigPlayer` for a bundle and the frame scheduler (`start`, `stop`, `setPaused`, `frame(timestamp)`, `running`/`paused` getters, an `onFrame(frame, state)` callback, optional `speed`, `vfxBank`, `showVfx` and an injectable `scheduler`); `definePxsRig()` registers the `<pxs-rig>` custom element, which takes the bundle through its `rig` property, sizes its canvas from `bundle.cell` and observes `action`, `direction`, `outfit`, `weapon`, `hat`, `palette`, `scale`, `flip`, `paused` and `show-vfx`.

## Invariants

- Export never writes into a non-empty destination directory and never emits outside the selected output directory.
- Export outputs are deterministic for the same bundle, options and slot overrides; manifest file hashes match emitted bytes.
- `indexed` outputs are true palette-indexed PNGs; `lut` outputs are 1D palette PNGs; preset palette order and semantic grouping remain consistent with the bundle.
- CLI export auto-detects rig bundles by `schemaVersion` and preserves the V2 workspace/bundle fallback; unknown formats, actions, outfits or invalid values fail before writing outputs.
- The release pipeline stages and publishes exactly two npm packages (`pxs-gen` and `@pxs-gen/cli`) with the same version; companion dependencies pin the root package to that version.
- Staged Viewer assets must match source bytes before release staging succeeds.
- The V2 exports (`createV2Playback`, `drawFrame`, `CharacterController`, `definePxsCharacter`, `<pxs-character>`) keep their V2 behavior; rig playback goes through `createRigPlayer`, `RigController` and `<pxs-rig>`, which reject any bundle whose `profile` is outside the runtime direction table.

## Where it lives

- `packages/workspace/src/rig-export.ts` — `exportRigCharacter`, manifests and engine metadata writers.
- `packages/workspace/src/rig-pipeline.ts` — strip/layer rendering used by export.
- `packages/workspace/src/indexed-palette.ts` — indexed PNG and LUT encoders.
- `packages/cli/src/cli.ts`, `packages/cli/src/export.ts`, `packages/cli/src/preview.ts`, `packages/cli/src/ref.ts`, `packages/cli/src/extract.ts`, `packages/cli/src/rig.ts` — CLI command routing, rig export detection and the `ref`, `extract` and `rig compile|stats|transcode` commands.
- `packages/workspace/src/export.ts` — `ExportFormat`, `ExportOptions`, V2 exporter contract.
- `scripts/build-package.ts`, `scripts/build-release-packages.ts`, `scripts/publish-release.ts`, `scripts/release-packages.ts`, `scripts/release-version.ts` — build and release pipeline.
- `.github/workflows/ci.yml`, `.github/workflows/release-cut.yml`, `.github/workflows/release-publish.yml` — CI and release workflows.
- `packages/runtime/src/v2.ts`, `packages/runtime/src/rig-player.ts`, `packages/runtime/src/rig-compositor.ts`, `packages/runtime/src/rig-codec.ts`, `packages/runtime/src/rig-types.ts`, `packages/runtime/src/index.ts`, `packages/render-canvas2d/src/renderer.ts`, `packages/render-canvas2d/src/controller.ts`, `packages/render-canvas2d/src/element.ts`, `packages/render-canvas2d/src/rig-renderer.ts`, `packages/render-canvas2d/src/rig-element.ts` — V2 and NB3-Rig adapter boundary.
- `packages/cli/test/export.test.ts`, `packages/cli/test/nb3-commands.test.ts`, `packages/runtime/test/rig-player.test.ts`, `packages/runtime/test/rig-compositor.test.ts`, `packages/runtime/test/rig-codec.test.ts`, `packages/render-canvas2d/test/rig-adapter.test.ts`, `packages/workspace/test/rig.test.ts` — export, `ref`/`extract`/`rig` command, rig player/compositor/codec, rig adapter and rig exporter tests.

## Change obligations

Changes to export formats, file naming, manifest schema, CLI commands/flags, release scripts or workflows, package topology or the runtime/render-canvas2d adapter contract must update this page and the relevant tests in the same change.
