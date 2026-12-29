# Rig Canvas 2D demo

Standalone page for `pxs-gen` (source-preserving `Z0–Z8` pixel-art character rig and runtime, PXS-Rig). It mounts `<pxs-rig>` with all nine shipped complete-skin rigs (`side_chibi_64_mvp`, `cozy_48_pilot`, `studio_64_pilot`, `cozy_48_iso8`, `studio_64_iso8`, `chibi_32_iso8`, `heroic_128_pilot`, `heroic_256_pilot` and `quad_pet_64_shiba`), drives controls through `<pxs-rig>` attributes and player APIs, and compares a `raw-b64/1` bundle with a transcoded `rle-b64/1` bundle.

## Build and imports

The page imports built ES modules from `dist/` through an import map in `index.html`, so build first from the repository root (`pnpm run build` emits `dist/index.js`, `dist/runtime/src/index.js` and `dist/render-canvas2d/src/index.js`):

```sh
pnpm run build
```

The import map in `index.html` declares:

| Specifier | Mapped module | Used for |
| --- | --- | --- |
| `pxs-gen` | `../../dist/index.js` | Root barrel: the demo script imports `createRigPlayer`, `definePxsRig`, `resolveSlotSchema` and `transcodeRigBundle` from here |
| `pxs-gen/runtime` | `../../dist/runtime/src/index.js` | Headless runtime subpath (mapped for consumers; the demo imports its runtime helpers from `pxs-gen`) |
| `pxs-gen/render-canvas2d` | `../../dist/render-canvas2d/src/index.js` | Canvas 2D adapter subpath (`mountRig`, `RigController`, `drawRigFrame`, `definePxsRig`) |

`package.json` `exports` publishes only these three specifiers (`.`, `./runtime` and `./render-canvas2d`). Calling `definePxsRig()` in the demo registers `<pxs-rig>` once.

## Serve

Serve the repository root on a temporary loopback port other than `4173`, then open the demo:

```sh
python3 -m http.server 4188 --bind 127.0.0.1
# http://127.0.0.1:4188/examples/rig-canvas2d/
```

The page fetches each shipped rig from `packages/pipeline/rigs/<rig-id>/rig.json` with `fetch`, so the server root must be the repository root. The demo assigns the fetched (or transcoded) bundle directly to the element's `rig` property (`stage.rig = ...`); it does not set `src` or `vfx-src` on `#stage`.

## Controls

`populateOptions` builds option lists from the selected bundle, `resolveSlotSchema(bundle)` and a temporary `createRigPlayer(bundle)` (`getDirections()` and `getPalettes()`). Slot dropdowns are filtered by `compatibleWeaponEntries` (a gear `compatibleSlots` array must include the slot; otherwise `back` accepts `socket === 'back' || mount === 'back'` and other slots accept `kind !== 'hat'`), and unsupported slot controls are hidden via the `hidden` attribute on their `.control` label.

| Control | DOM id | Element attribute / effect |
| --- | --- | --- |
| Rig | `#rig-select` | Switches rig (`applySelectedRig` clears `stage.rig`, repopulates options from the new bundle's `slotSchema`, and calls `mountStage` with the selected codec) |
| Action | `#action-select` | `action`; defaults to `idle` when present (`side_chibi_64_mvp`, which has 14 actions), else the first `actions` key (`walk` on the other eight shipped bundles) |
| Direction | `#direction-select` | `direction`; from `player.getDirections()` — `R`/`L` for `side_chibi_64`, `S`/`E`/`N`/`W` for `topdown4` profiles (`cozy_48`, `studio_64`, `chibi_32`, `heroic_128` and `heroic_256` families), and `S`/`SE`/`E`/`NE`/`N`/`NW`/`W`/`SW` for iso8 profiles and `quad_pet_64` |
| Outfit | `#outfit-select` | `outfit`; `none` (value `''` → `setOutfit(null)`) plus `bundle.outfits` (all shipped outfits use `composition: 'complete'` with 24-color palettes), defaulting to `bundle.defaultOutfit ?? ''` |
| Weapon (Main Hand R) | `#weapon-select` | `main-hand` (`''` for `none`); hidden when `hand_R` is not in `equipmentSlots` (hidden on all nine shipped rigs, shown for custom humanoid rigs) |
| Off hand | `#off-hand-select` | `off-hand` (`''` for `none`); hidden when `hand_L` is not in `equipmentSlots` (hidden on all nine shipped rigs, shown for custom humanoid rigs) |
| Float weapon | `#float-weapon-select` | `float-weapon` (`''` for `none`); hidden when `weapon_float` is not in `equipmentSlots` (shown on `side_chibi_64_mvp`, `studio_64_pilot`, `studio_64_iso8`, `chibi_32_iso8` and `quad_pet_64_shiba`) |
| Back | `#back-select` | `back` (`''` for `none`); hidden when the `back` slot is not in `equipmentSlots` |
| Hat | `#hat-select` | `hat` (`''` for `none`); hidden when `headgear` is not in `equipmentSlots` or `bundle.hats` is empty (hidden on `side_chibi_64_mvp`) |
| Palette | `#palette-select` | `palette`; from `player.getPalettes()` (`original`, `ember`, `frost`, `forest`), defaulting to `original` |
| Hair mode | `#hair-mode-select` | `hair-mode` attribute (`setOptionalAttribute`: sets non-empty value or removes attribute); options `default` (`''`), `hat`, `accessory` |
| Carry mode | `#carry-mode-select` | `carry-mode` attribute (sets or removes); options `default` (`''`), `float`, `back`, `hand` |
| Unified outline | `#unified-outline` | Checkbox sets `unified-outline="true"` or removes the attribute (`setUnifiedOutline` on the player) |
| Scale | `#scale-select` | `scale` (`1`–`8`, default `4`); controls CSS canvas size |
| Flip | `#flip` | Checkbox sets `flip="true"` or removes the attribute |
| Paused | `#paused` | Checkbox sets `paused="true"` or removes the attribute |
| Indices codec | `#codec-select` | `raw-b64/1` or `rle-b64/1` (default `rle-b64/1`); `mountStage` reassigns `stage.rig` via cached `transcodeRigBundle(bundleSources[rigId], codec)` results |

`mountStage` sets `stage.rig = null`, writes `action`, `direction`, `outfit`, `palette`, `scale`, `flip`, `paused`, `hair-mode`, `carry-mode` and `unified-outline` attributes, removes `weapon`, syncs the slot attributes (`main-hand`, `off-hand`, `float-weapon`, `back`, `hat`) for slots present in the resolved schema, and finally assigns `stage.rig` to the transcoded bundle. Boolean attributes are written as `'true'` or removed; `hair-mode` and `carry-mode` are removed when `default` (`''`) is selected.

## `<pxs-rig>` URL attributes, handles and events

Besides the property-driven mounting above, `<pxs-rig>` supports declarative loading and inspection on `pxs-gen` or `pxs-gen/render-canvas2d`:

- URL attributes: `src` fetches a `pxs-rig-character/1` bundle with `loadRig` and assigns `this.rig`; `vfx-src` fetches a `vfx-bank/1` bank with `loadVfxBank` and assigns `this.vfxBank`. Both abort superseded requests and ignore stale completions.
- Events: `pxs-load` (`CustomEvent`, `detail: { rig, vfxBank }`) after a URL load succeeds and `pxs-error` (`CustomEvent`, `detail: { error, source: 'rig' | 'vfx' }`) on load or validation failure. Neither event bubbles or is composed.
- Public handles and properties: `.rig` (`RigCharacterBundle | null`; assigning a non-null bundle while connected swaps atomically — it builds the candidate controller, replays attributes, validates `scale`, and renders the initial frame before releasing the previous controller), read-only `.controller` (`RigController | null`), read-only `.player` (`RigPlayer | null`, `controller?.player ?? null`), read-only `.frame` (`RgbaSprite | null`), `.vfxBank` (`VfxBank | null`) and `.showVfx` (`boolean`).
- Public methods: `.play(actionId)`, `.playIntent(intent, opts?)` and `.setLoadout(loadout)` forward to `.player` and redraw one frame while paused. The demo reads `stage.player` directly (`player.step(0)` for readout state and `player.getSlots()` in the snapshot).

## Readouts and headless hooks

- `#state-readout` carries `data-rig`, `data-action`, `data-direction`, `data-player-action`, `data-player-direction`, `data-frame` (the last three from `stage.player.step(0)` when a player exists), `data-codec`, `data-parity`, `data-canvas-width`, `data-canvas-height` and `data-errors`. `data-ready="true"` is set after `main()` finishes mounting and one `requestAnimationFrame` completes; an initialization failure sets `data-ready="error"`.
- `#payload-sizes` reports UTF-8 JSON byte sizes in `data-pretty` (2-space pretty `raw-b64/1` JSON), `data-compact` (compact `raw-b64/1` JSON), `data-raw` (equal to `data-compact` in the current script), `data-rle` (compact `rle-b64/1` JSON) and `data-reduction-pct` (`Number((((pretty - rle) / pretty) * 100).toFixed(2))`), plus `data-rig`.
- `#codec-parity` renders one deterministic frame with headless `createRigPlayer` on both `raw-b64/1` and `rle-b64/1` bundles with identical controls (`play`, direction/outfit/slot/hat/palette/hair/carry/outline setters, `step(0)`, `renderFrame()`) and compares every RGBA byte. It exposes `data-parity` (`"true"`/`"false"`), `data-parity-bytes`, `data-action` and `data-direction`.
- `#demo-errors` records `window` `error` and `unhandledrejection` events (and `main()` rejection) in `data-error-count` and its text content.
- `window.__rigDemo.snapshot()` returns a JSON snapshot with `ready`, `rig`, `codec`, `controls` (`action`, `direction`, `outfit`, `weapon`, `offHand`, `floatWeapon`, `back`, `hat`, `palette`, `hairMode`, `carryMode`, `unifiedOutline`, numeric `scale`, `flip`, `paused`), `slots` (`{ ...player.getSlots() }` or `null`), `player` (`{ action, direction, frameIndex, frameCount, finished }` or `null`), `parity`, `parityBytes`, `payloadBytes` (cached size object or `null` before first computation), `canvas` (`{ width, height, cssWidth, cssHeight }` or `null`) and `errors`.

## Headless proof

A headless proof run reads the public hooks above (`window.__rigDemo.snapshot()`, the `#state-readout`, `#payload-sizes`, `#codec-parity` and `#demo-errors` data attributes) and captures the rendered `#stage` element.
