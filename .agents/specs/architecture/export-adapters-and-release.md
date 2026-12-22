# Architecture: export adapters, CLI and release

## Scope

This page covers rig export outputs, the current CLI command surface, the two-package release cut/publish pipeline and the current adapter transition boundary for `packages/runtime` and `packages/render-canvas2d`. It does not cover rig bundle composition rules or Viewer internals.

## Current state

### Rig exporter

`exportRigCharacter` in `packages/workspace/src/rig-export.ts` exports a `pxs-rig-character/1` bundle JSON path into a destination directory that must not already contain entries (`EXPORT_OUT_NOT_EMPTY`). It validates `scale` (`1`, `2` or `4`), integer `padding` (`0`–`16`) and `background` (`transparent` or `#rrggbb`), optional `actions` filter (action keys must exist), optional `outfit` id or `'none'` (defaulting to `options.outfit ?? bundle.defaultOutfit ?? firstOutfit ?? 'none'`), optional `direction` (`ExportOptions.direction`, defaulting to `profile.directions.canonical[0]` and validated against `profile.directions.codes`; the CLI exposes no `--direction` flag) and optional `slotsFile` overrides (validated with `validateSlotOverrides` against bundle action and item ids and otherwise falling back to `bundle.slotOverrides`). Validated overrides are attached to the bundle copy via `applySlotOverrides`.

Let `dirTag` be `-${selectedDirection}` when any action in `bundle.actions` has `directions` or `options.direction` is set, and `''` otherwise (`useDirectionPaths = isMultiBundle || options.direction !== undefined`). `selectedDirection` defaults to `getRigProfile(bundle.profile).directions.canonical[0]`, and `getRigProfile` rejects profiles outside `RIG_PROFILES`. Composed frames draw only the base strip, hair layers and selected outfit layer (no gear attachments and no outfit `headOcclude`/`suppressHeadgear` options passed to `composeRigFrame`) in the `original` palette, then place them into the viewport (`composeViewportBase` with `vp` and `baseOffsetY`). A frame is mirrored horizontally (`mirrorRgbaX`, and `mirrorIndexedCells` on indexed strips) when `facing === 'w'` OR the resolved action view is mirrored (`resolved.mirrored`, e.g. `W` from `E` or `SW` from `SE`). Gear sprites are rendered and exported separately under `gear/` (gear sprite PNGs are emitted only when `png` is selected).

Formats (`ExportFormat` in `packages/workspace/src/export.ts` and `packages/cli/src/export.ts`):

- `png`: per-action viewport strip PNGs (`<rig>-<action>${dirTag}.png`), a sheet PNG (`<rig>${dirTag}-sheet.png`) stacking all selected actions vertically with `padding`, and gear sprite PNGs (`gear/<gear-id>.png` for every `weapons` and `hats` entry, in `original` palette).
- `gif`: one GIF per action (`<rig>-<action>${dirTag}.gif`) with per-frame duration and loop mode, optional transparent background.
- `frames`: per-frame viewport PNGs under `<action>${dirTag}/<index>.png` with the frame index zero-padded to three digits (for example `walk/000.png` or `walk-E/000.png`).
- `indexed`: true indexed viewport PNGs for each action and all four presets (`<rig>-<action>${dirTag}-<preset>-indexed.png` for `original`, `ember`, `frost`, `forest`), one non-preset indexed strip per hair layer (`<rig>-<action>${dirTag}-hair_bangs-indexed.png`, `-hair_back-indexed.png`, `-hair_top-indexed.png` when the action view has `hairLayers`, using the hair family palette), and per-gear indexed PNGs per preset (`gear/<gear-id>-<preset>-indexed.png`).
- `lut`: 1D palette LUT PNGs for the first selected action's base strip across all four presets (`<rig>-palette${dirTag}-<preset>.png`), per-action hair LUTs (`<rig>-<action>${dirTag}-hair-palette-<preset>.png`) and per-gear LUTs (`gear/<gear-id>-palette-<preset>.png`).
- `aseprite`: `<rig>${dirTag}.aseprite.json` with frame rects, durations and action frame tags.
- `texturepacker`: `<rig>${dirTag}.texturepacker.json` with frame rects and animation lists.
- `godot`: `<rig>${dirTag}.godot.tres` `SpriteFrames` resource referencing `sheetFile`.
- `manifest`: `<rig>${dirTag}.export.json` with schema `pxs-gen/rig-export-manifest/1`, `rigId`, `profile`, `contentHash`, viewport, options, sheet info, per-action files/rects (with `direction` recorded when `dirTag` is non-empty), palette/LUT maps, hair layer/LUT maps, gear ids, `files` (byte lengths and sha256 digests of every output file other than `.export.json` and `.zip`, sorted by path), and applied `slotOverrides` when active.
- `zip`: `<rig>${dirTag}.zip` containing `rig.json` (canonical JSON of the bundle copy including applied `slotOverrides`) plus all other generated output files under their relative paths.

When `slotOverrides` are active (from `slotsFile` or bundle `slotOverrides`), `slot-overrides.json` is also emitted. Selecting `aseprite`, `texturepacker` or `godot` implies `png` output (which in turn adds `gear/<gear-id>.png` files and `sheet` metadata in the manifest).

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
- `pxs-gen rig compile --config <file> --out <file>` reads a JSON config with `id`, `profile`, `actions`, `gear` and optional `outfits`/`defaultOutfit`, resolves raw paths relative to the config directory, runs `compileRigCharacter` (which emits profile-derived `slotSchema` with `supportsSwappableHead: false`) and writes `transcodeRigBundle(compiled, 'rle-b64/1')` JSON (creating parent directories as needed and refusing `out` equal to `config`).
- `pxs-gen rig stats <file>` validates the bundle shape and resolves `profile` through `RIG_PROFILES`, then reports `schemaVersion`, `id`, `profile`, `codecs` (sorted codec set; an omitted codec counts as `raw-b64/1`), `layerCount` (`countIndexedPayloads` indexed payload count), `directions` (sorted union of canonical directions for single-direction actions and keys of `action.directions` for multi-direction actions), `actions` (`Object.keys(bundle.actions).sort()`) and `bytes` (the full input `rig.json` file byte length `data.byteLength`, rather than only the encoded index strings).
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

`packages/runtime` exposes two parallel contracts. The V2 playback runtime (`createV2Playback`, `V2Runtime`, `V2PlaybackSample`, speed 0.25/0.5/1/2 and preset-plus-sorted-extra action ordering) and `resolveActiveVfx` stay over the V2 character contract. The NB3-Rig contract is `createRigPlayer(bundle): RigPlayer`, a zero-DOM, zero-dependency player over `pxs-rig-character/1` bundles: it resolves actions and directions, outfits, hair layers, simultaneous multi-slot gear and `pxs-slot-overrides/1` calibration (including `slotOverrides.vfx`), then composes cell frames through the runtime copy of the Z0–Z8 compositor (`composeRigFrame`, `composeRigStrip`, `applyUnifiedOutline`, `drawGear`, `resizeNearest`, `renderIndexedLayer`, `renderIndexedSprite`, `sliceCellFrame`). `step(dtMs)` returns a `RigRenderState` and `renderFrame()` the composed `RgbaSprite`.

The `RigPlayer` interface exposes playback methods `play`, `playIntent` and `setDirection`; outfit/appearance methods `setOutfit`, `setPalette`, `setHairMode`, `setCarryMode`, `setUnifiedOutline`, `setVfxBank` and `setShowVfx`; timing methods `setSpeed` and `step`; and the multi-slot equipment surface:

- `setSlot(slotId: EquipmentSlotId, itemId: string | null): void` assigns `itemId` (or `null` to unequip) into a declared `slotSchema.equipmentSlots` slot. It throws `unsupported equipment slot "<slotId>" for profile "<profile>"` when the slot is not declared, applies the two two-handed rules (`2h` in `hand_R` clears `reservedByTwoHand` slots; a `hand_L` assignment clears `hand_R` when either the new item is `2h` or `hand_R` currently holds a `2h` item) and never clears `weapon_float` via those rules.
- `getSlots(): EquipmentSlotLoadout` returns a shallow copy (`{ ...slots }`) of the current `EquipmentSlotId` to item-id-or-`null` map.
- `setMainHand(id)` (`hand_R`), `setOffHand(id)` (`hand_L`), `setFloatWeapon(id)` (`weapon_float`) and `setBack(id)` (`back`) are aliases for `setSlot` on those slots. `setSlot('hand_R', id)` clears the legacy carry item marker so `hand_R` renders on the `hand_R` socket.
- `setWeapon(id)` (legacy-compatible) assigns to `slotSchema.primaryWeaponSlot` (or fallback `hand_R`/`weapon_float`) and sets the legacy carry item marker on `hand_R`, enabling action/carry-mode socket remapping only while `weapon_float` is empty. `setHat(id)` assigns `headgear`.

`setWeapon` and `setHat` are preserved for legacy callers; `setSlot` and its aliases are additive. Equipped slots render simultaneously at their `EquipmentSlotSpec.socket` (except the legacy carry branch above), and `full_head` outfits suppress `headgear` via `suppressesHeadgear` and occlude hair via `headOcclude` without clearing `slots.headgear` (details in [NB3-Rig protocol and semantic layers](nb3-rig-protocol-and-layers.md)). `playIntent` resolves candidates from the current slot loadout using unlocked-first selection: `playIntent` prefers matching candidates that `evaluateActionAvailability(bundle, slots)` lists as unlocked and only falls back to all matching candidates when none are unlocked (rules in [Action taxonomy and social sub-taxonomy](action-taxonomy-and-social.md)). Alongside `createRigPlayer`, `packages/runtime/src/index.ts` exports `resolveSlotSchema(bundle)` (returning `bundle.slotSchema ?? LEGACY_SLOT_SCHEMA`) and the pure availability helpers `evaluateActionAvailability(bundle, loadout)` and `inferActionRequirements(actionId, taxonomy)` — `evaluateActionAvailability` is a module-level function on `bundle` and `loadout`, not a method on `RigPlayer`.

`createRigPlayer` gates `bundle.profile` on `PROFILE_DIRECTIONS` in `packages/runtime/src/rig-player.ts`, which covers all ten `RIG_PROFILES` profiles. A bundle whose `profile` is absent from `PROFILE_DIRECTIONS` throws `Error('unsupported rig profile: "<profile>"')` at player creation. Each entry is a `RigDirectionTable` (`codes`, `canonical`, `mirror` list of `{ from, to, flipX: true }`):

| Profile | `codes` | `canonical` | Mirrored directions (`to` from `from`) |
|---|---|---|---|
| `side_chibi_64` | `R`, `L` | `R` | `L` from `R` |
| `cozy_48` | `S`, `E`, `N`, `W` | `S`, `E`, `N` | `W` from `E` |
| `cozy_48_iso8` | `S`, `SE`, `E`, `NE`, `N`, `NW`, `W`, `SW` | `S`, `SE`, `E`, `NE`, `N` | `SW` from `SE`, `W` from `E`, `NW` from `NE` |
| `studio_64` | `S`, `E`, `N`, `W` | `S`, `E`, `N` | `W` from `E` |
| `studio_64_iso8` | `S`, `SE`, `E`, `NE`, `N`, `NW`, `W`, `SW` | `S`, `SE`, `E`, `NE`, `N` | `SW` from `SE`, `W` from `E`, `NW` from `NE` |
| `chibi_32` | `S`, `E`, `N`, `W` | `S`, `E`, `N` | `W` from `E` |
| `chibi_32_iso8` | `S`, `SE`, `E`, `NE`, `N`, `NW`, `W`, `SW` | `S`, `SE`, `E`, `NE`, `N` | `SW` from `SE`, `W` from `E`, `NW` from `NE` |
| `heroic_128` | `S`, `E`, `N`, `W` | `S`, `E`, `N` | `W` from `E` |
| `heroic_128_iso8` | `S`, `SE`, `E`, `NE`, `N`, `NW`, `W`, `SW` | `S`, `SE`, `E`, `NE`, `N` | `SW` from `SE`, `W` from `E`, `NW` from `NE` |
| `quad_pet_64` | `S`, `SE`, `E`, `NE`, `N`, `NW`, `W`, `SW` | `S`, `SE`, `E`, `NE`, `N` | `SW` from `SE`, `W` from `E`, `NW` from `NE` |

Initial player direction is `directions.canonical[0]` (`R` or `S` by profile). `setDirection(direction)` rejects codes outside `directions.codes` with `unknown direction "<dir>" for profile "<profile>" (expected <codes joined by />)`. Direction-to-view resolution (`resolveActionDirection`): on an action with `directions`, an exact canonical/stored key wins (`mirrored: false`), else a mirror table entry whose `mirror.from` view exists resolves to that `from` view with `mirrored: mirror.flipX` (`true` for all shipped mirror entries), else it throws `action "<id>" has no direction "<dir>"`. On a single-direction action (no `directions`), only `canonical[0]` (unmirrored) and its mirror target when `mirror.from === canonical[0]` (mirrored, e.g. `L` from `R`) resolve; other codes throw `action "<id>" is single-direction and cannot resolve "<dir>"`. `step` and `renderFrame` read views through `resolveActionDirection` and mirror composed RGBA through `flipX: resolved.mirrored`.

`encodeRigIndices`, `decodeRigIndices` and `transcodeRigBundle` own the `rle-b64/1` and `raw-b64/1` indexed payload codecs, and `rig-types.ts` defines the bundle, profile, socket, equipment-slot and slot-override types.

`packages/render-canvas2d` keeps `drawFrame`, `drawFrameComposite`, `CharacterController`, `definePxsCharacter` and the `<pxs-character>` custom element over fixed 64×64 V2 frames, and adds the rig adapter on top of `@pxs-gen/runtime`: `drawRigFrame(ctx, frame, { x, y, flip })` blits a composed `RgbaSprite` through `ImageData` with optional horizontal flip; `RigController` owns one `createRigPlayer` for a bundle and the frame scheduler (`start`, `stop`, `setPaused`, `frame(timestamp)`, `running`/`paused` getters, an `onFrame(frame, state)` callback, optional `speed`, `vfxBank`, `showVfx` and an injectable `scheduler`).

`definePxsRig()` registers the `<pxs-rig>` custom element (`PxsRigElement` in `packages/render-canvas2d/src/rig-element.ts`), which takes the bundle through its `rig` property, sizes its canvas from `bundle.cell` initially (and to `frame.width`/`frame.height` on paint, scaled in CSS by `scale`), and observes `action`, `direction`, `outfit`, `weapon`, `hat`, `main-hand`, `off-hand`, `float-weapon`, `back`, `palette`, `scale`, `flip`, `paused` and `show-vfx` (`PXS_RIG_ATTRIBUTES`).

- The additive slot attributes `main-hand`, `off-hand`, `float-weapon` and `back` map to `player.setMainHand`, `player.setOffHand`, `player.setFloatWeapon` and `player.setBack` respectively; `''` or a missing attribute value resolves to `null` (unequip). On controller creation (`ensureController`) attributes replay in `PXS_RIG_PLAYER_ATTRIBUTES` order (`action`, `direction`, `outfit`, `weapon`, `hat`, `main-hand`, `off-hand`, `float-weapon`, `back`, `palette`); any of the four additive slot attributes whose attribute is `null` is skipped (`PXS_RIG_SLOT_ATTRIBUTES`), so legacy `weapon` and `hat` alone still assign `primaryWeaponSlot` (with legacy carry) and `headgear`. When both `weapon` and `main-hand` are present on initial mount, `weapon` applies first and `main-hand` then overwrites `hand_R` via `setMainHand` (clearing `legacyCarryItemId`).
- `weapon` calls `player.setWeapon`, `hat` calls `player.setHat`, `outfit` calls `player.setOutfit(present)`, `action` calls `player.play` when non-null and `palette` calls `player.setPalette(present ?? 'original')`; `direction` calls `player.setDirection(present ?? defaultDirection())` (default from a fresh player's initial step direction). `scale` (`Number` > 0, else `RangeError`), `flip`, `paused` and `show-vfx` update element state without a slot assignment. Attribute changes and VFX property writes while paused call `renderPausedFrame()` without scheduling `requestAnimationFrame`.
- Properties include `rig` (`RigCharacterBundle | null` setter/getter, restarting the controller when connected), read-only `frame` (`controller.player.renderFrame()` or `null` without a controller), `vfxBank` (`VfxBank | null`, delegating to `setVfxBank`) and boolean `showVfx` (getter returns `showVfxValue ?? bundle.showVfx ?? true`, setter writes `show-vfx` attribute `'true'`/`'false'`).

## Invariants

- Export never writes into a non-empty destination directory and never emits outside the selected output directory.
- Export outputs are deterministic for the same bundle, options and slot overrides; every entry in the manifest `files` list matches the byte length and sha256 digest of its emitted file (the manifest and `.zip` themselves are not entries in `files`).
- `indexed` outputs are true palette-indexed PNGs; `lut` outputs are 1D palette PNGs; preset palette order and semantic grouping remain consistent with the bundle.
- CLI export auto-detects rig bundles by `schemaVersion` and preserves the V2 workspace/bundle fallback; unknown formats, actions, outfits or invalid values fail before writing outputs.
- The release pipeline stages and publishes exactly two npm packages (`pxs-gen` and `@pxs-gen/cli`) with the same version; companion dependencies pin the root package to that version.
- Staged Viewer assets must match source bytes before release staging succeeds.
- The V2 exports (`createV2Playback`, `drawFrame`, `CharacterController`, `definePxsCharacter`, `<pxs-character>`) keep their V2 behavior; rig playback goes through `createRigPlayer`, `RigController` and `<pxs-rig>`, and `createRigPlayer` rejects any bundle whose `profile` is outside the ten-entry `PROFILE_DIRECTIONS` table.
- Legacy `setWeapon`/`setHat` and `<pxs-rig>` `weapon`/`hat` remain supported alongside `setSlot`/`getSlots`/`setMainHand`/`setOffHand`/`setFloatWeapon`/`setBack` and `main-hand`/`off-hand`/`float-weapon`/`back`. Bundles without `slotSchema` resolve to the deterministic humanoid `LEGACY_SLOT_SCHEMA` through `resolveSlotSchema`, and omitted additive slot attributes on `<pxs-rig>` do not overwrite `weapon`/`hat` assignments during controller initialization.

## Where it lives

- `packages/workspace/src/rig-export.ts` — `exportRigCharacter`, manifests and engine metadata writers.
- `packages/workspace/src/rig-pipeline.ts` — strip/layer rendering used by export.
- `packages/workspace/src/indexed-palette.ts` — indexed PNG and LUT encoders.
- `packages/cli/src/cli.ts`, `packages/cli/src/export.ts`, `packages/cli/src/preview.ts`, `packages/cli/src/ref.ts`, `packages/cli/src/extract.ts`, `packages/cli/src/rig.ts` — CLI command routing, rig export detection and the `ref`, `extract` and `rig compile|stats|transcode` commands.
- `packages/workspace/src/export.ts` — `ExportFormat`, `ExportOptions`, V2 exporter contract.
- `scripts/build-package.ts`, `scripts/build-release-packages.ts`, `scripts/publish-release.ts`, `scripts/release-packages.ts`, `scripts/release-version.ts` — build and release pipeline.
- `.github/workflows/ci.yml`, `.github/workflows/release-cut.yml`, `.github/workflows/release-publish.yml` — CI and release workflows.
- `packages/runtime/src/v2.ts`, `packages/runtime/src/rig-player.ts` (`createRigPlayer`, `RigPlayer` multi-slot methods, `resolveSlotSchema`, `LEGACY_SLOT_SCHEMA`, `PROFILE_DIRECTIONS`, `resolveActionDirection`), `packages/runtime/src/action-taxonomy.ts` (`evaluateActionAvailability`, `inferActionRequirements`, `gearWeaponClass`), `packages/runtime/src/rig-compositor.ts`, `packages/runtime/src/rig-codec.ts`, `packages/runtime/src/rig-types.ts`, `packages/runtime/src/index.ts`, `packages/render-canvas2d/src/renderer.ts`, `packages/render-canvas2d/src/controller.ts`, `packages/render-canvas2d/src/element.ts`, `packages/render-canvas2d/src/rig-renderer.ts`, `packages/render-canvas2d/src/rig-element.ts` (`PXS_RIG_ATTRIBUTES`, `PXS_RIG_PLAYER_ATTRIBUTES`, `PXS_RIG_SLOT_ATTRIBUTES`, `applyAttribute`, `PxsRigElement`) — V2 and NB3-Rig adapter boundary.
- `packages/cli/test/export.test.ts`, `packages/cli/test/nb3-commands.test.ts`, `packages/runtime/test/rig-player.test.ts`, `packages/runtime/test/action-taxonomy.test.ts`, `packages/runtime/test/rig-compositor.test.ts`, `packages/runtime/test/rig-codec.test.ts`, `packages/render-canvas2d/test/rig-adapter.test.ts`, `packages/render-canvas2d/test/vfx-adapter.test.ts`, `packages/workspace/test/rig.test.ts` — export, `ref`/`extract`/`rig` command, rig player/multi-slot/direction/compositor/codec, rig adapter and `<pxs-rig>` attribute and rig exporter tests.

## Change obligations

Changes to export formats, file naming (`dirTag` and preset/layer suffixes), manifest schema, CLI commands/flags (or `rig stats` fields), release scripts or workflows, package topology, `PROFILE_DIRECTIONS` or `resolveActionDirection`, `RigPlayer` slot methods/2H or carry rules, `evaluateActionAvailability` exports or `<pxs-rig>` attributes (`main-hand`, `off-hand`, `float-weapon`, `back` or replay order) must update this page and the relevant tests in the same change.
