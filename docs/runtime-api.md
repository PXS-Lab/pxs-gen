# Runtime API

This reference describes the public exports of `pxs-gen`, `pxs-gen/runtime`, and `pxs-gen/render-canvas2d`. All three entry points are safe to import in Node.js and SSR. Browser DOM globals are needed only when calling `mountRig` or `definePxsRig`.

## Package entry points

| Import specifier | Target | Exports | Environment |
| --- | --- | --- | --- |
| `pxs-gen` | `./dist/index.js` | All exports of `pxs-gen/runtime` plus `RigController`, `definePxsRig`, `drawRigFrame`, `mountRig`, and Canvas types | Safe to import in Node.js and SSR |
| `pxs-gen/runtime` | `./dist/runtime/src/index.js` | `loadRig`, `loadVfxBank`, `createRigPlayer`, `resolveSlotSchema`, `evaluateActionAvailability`, `inferActionRequirements`, `inferActionTaxonomy`, `resolveActionId`, `listActionsByCategory`, `getComboChain`, `resolveActiveVfx`, compositor helpers, codec helpers, and runtime types | Zero-DOM headless runtime |
| `pxs-gen/render-canvas2d` | `./dist/render-canvas2d/src/index.js` | `drawRigFrame`, `mountRig`, `RigController`, `definePxsRig`, Canvas types, `PxsRigElement`, `PxsRigElementAttributes`, and `PxsRigIntrinsicElements` (augments `HTMLElementTagNameMap['pxs-rig']`) | Browser-only at call time |

Internal workspace packages (`packages/workspace`, `packages/viewer`, `packages/cli`, `packages/mcp-studio`) are not exported subpaths of `pxs-gen`.

## Loaders

Both loaders accept `input: string | URL`, optional `init?: RequestInit`, and optional `fetchImpl?: typeof fetch` (defaulting to global `fetch`). They parse the response body as JSON regardless of file extension or `Content-Type`, so `.pxsrig`, `.json`, and `.rig.json` load identically.

- `loadRig(input, init?, fetchImpl?): Promise<RigCharacterBundle>` validates `schemaVersion === 'pxs-rig-character/1'`, non-empty string `id` and `profile`, positive finite `cell`, object fields `viewport`, `actions`, `weapons`, `hats`, `outfits`, and `telemetry`, and a non-empty `actions` object.
- `loadVfxBank(input, init?, fetchImpl?): Promise<VfxBank>` validates `schemaVersion === 'vfx-bank/1'` and an `assets` object where every entry matches `vfx-asset/1` with `strip.codec === 'rle-b64/1'`. Deep strip validation and RLE decoding run lazily in `resolveActiveVfx`.

Non-`ok` responses reject with `failed to load <label> from <url>: HTTP <status>`. Invalid JSON rejects with `failed to parse <label> JSON from <url>: <reason>`.

## `createRigPlayer`

`createRigPlayer(bundle, options?: RigPlayerOptions): RigPlayer` creates a zero-DOM player over a `pxs-rig-character/1` bundle. It rejects profiles missing from `PROFILE_DIRECTIONS` with `unsupported rig profile: "<profile>"`.

### `RigPlayerOptions`

| Field | Type | Default |
| --- | --- | --- |
| `action` | `string` | `'idle'` when present, otherwise the first key of `bundle.actions` |
| `direction` | `string` | `PROFILE_DIRECTIONS[bundle.profile].canonical[0]` |
| `outfit` | `string \| null` | `bundle.defaultOutfit ?? null` |
| `loadout` | `EquipmentSlotLoadout` | `{}` |
| `weapon` | `string \| null` | `null` |
| `hat` | `string \| null` | `null` |
| `palette` | `string` | `'original'` |
| `hairMode` | `HairOcclusionMode \| null` | `null` |
| `carryMode` | `WeaponCarryMode \| null` | `null` |
| `unifiedOutline` | `boolean` | `false` |
| `vfxBank` | `VfxBank` | `undefined` |
| `showVfx` | `boolean` | `bundle.showVfx ?? true` |
| `speed` | `number` | `1` (must be positive and finite) |
| `slotOverrides` | `SlotOverrides` | `bundle.slotOverrides` |

### `RigPlayer` methods

All setter methods return the same `RigPlayer` instance for chaining. `play` and `playIntent` return `void`.

| Group | Method | Behavior |
| --- | --- | --- |
| Playback | `play(actionId)` | Switches to `actionId` and resets frame timing. |
| Playback | `playIntent(intent, opts?)` | Resolves matching actions, preferring unlocked actions from `evaluateActionAvailability`. |
| Playback | `step(dtMs)` | Advances playback by `dtMs` and returns `RigRenderState` (`actionId`, `direction`, `frameIndex`, `frameCount`, `elapsedMs`, `finished`). |
| Playback | `renderFrame()` | Composes and returns the current `RgbaSprite` (`{ width, height, rgba }`). |
| Playback | `setSpeed(speed)` | Sets playback speed multiplier. Throws `RangeError` if not positive and finite. |
| Equipment | `setSlot(slotId, itemId)` | Assigns or clears one declared `equipmentSlots` slot and enforces two-handed rules. |
| Equipment | `setLoadout(loadout)` | Applies a partial slot patch atomically after validating every key. |
| Equipment | `setMainHand(id)` | Alias for `setSlot('hand_R', id)`. Clears `legacyCarryItemId`. |
| Equipment | `setOffHand(id)` | Alias for `setSlot('hand_L', id)`. |
| Equipment | `setFloatWeapon(id)` | Alias for `setSlot('weapon_float', id)`. |
| Equipment | `setBack(id)` | Alias for `setSlot('back', id)`. |
| Equipment | `setWeapon(id)` | Assigns `slotSchema.primaryWeaponSlot` (or `hand_R` or `weapon_float`) and enables legacy carry remapping on `hand_R`. |
| Equipment | `setHat(id)` | Assigns `headgear`. |
| Appearance | `setDirection(direction)` | Selects a direction code from `PROFILE_DIRECTIONS`. |
| Appearance | `setOutfit(outfitId)` | Selects an outfit ID or `null` for base only. |
| Appearance | `setPalette(preset)` | Selects `'original'`, `'ember'`, `'frost'`, or `'forest'`. |
| Appearance | `setHairMode(mode)` | Sets `'hat'`, `'accessory'`, `'helmet'`, or `null`. |
| Appearance | `setCarryMode(mode)` | Sets `'float'`, `'back'`, `'hand'`, or `null`. |
| Appearance | `setUnifiedOutline(on)` | Enables or disables the unified outer outline pass. |
| VFX | `setVfxBank(bank)` | Attaches or clears a `VfxBank`. |
| VFX | `setShowVfx(on)` | Enables or disables VFX compositing. |
| Introspection | `getState()` | Returns the current `RigRenderState` without advancing time. |
| Introspection | `getSlots()` | Returns a shallow copy of the current `EquipmentSlotLoadout`. |
| Introspection | `getSchema()` | Returns the resolved `BundleSlotSchema`. |
| Introspection | `getDirections()` | Returns a copy of `directions.codes`. |
| Introspection | `getPalettes()` | Returns `['original', 'ember', 'frost', 'forest']`. |
| Introspection | `getAvailableActions()` | Returns `Record<string, ActionAvailability>` computed from `evaluateActionAvailability`. |

## Canvas 2D adapter

### `drawRigFrame`

`drawRigFrame(ctx, frame, { x = 0, y = 0, flip = false } = {})` writes an `RgbaSprite` onto a 2D canvas context through `createImageData` and `putImageData`. It does not clear pixels outside the sprite rectangle.

### `RigController`

`new RigController(options: RigControllerOptions)` creates `this.player = createRigPlayer(options.bundle, options)` and manages frame scheduling. `RigControllerOptions` extends `RigPlayerOptions` with required `bundle`, optional `paused` (default `false`), optional `onFrame(frame, state)`, and optional `scheduler` (`requestAnimationFrame` and `cancelAnimationFrame`). Exposed members are `player`, `running`, `paused`, `start()`, `stop()`, `setPaused(paused)`, and `frame(timestamp)`.

### `mountRig`

`mountRig(canvas, bundle, options?: MountRigOptions): MountedRig` mounts synchronously without fetching. `MountRigOptions` extends `Omit<RigControllerOptions, 'bundle'>` with `scale` (default `1`) and `flip` (default `false`). It sets `canvas.width` and `canvas.height` to `bundle.cell`, applies `imageRendering: 'pixelated'`, scales CSS dimensions by `scale`, and starts the controller (or renders one frame when `paused: true`). It returns `{ player, controller, setScale(scale), setFlip(flip), destroy() }`.

## `<pxs-rig>` custom element

Call `definePxsRig()` once to register `<pxs-rig>`. It returns `true` on initial registration and `false` if already defined.

### 19 observed attributes

| Attribute | Maps to | Notes |
| --- | --- | --- |
| `src` | `loadRig(src, { signal })` | Aborts previous fetch on change or disconnect. Empty `src` does not clear `.rig`. |
| `vfx-src` | `loadVfxBank(src, { signal })` | Restores previous bank if render validation throws. |
| `action` | `player.play(value)` | Applied when non-null. |
| `direction` | `player.setDirection(value)` | Falls back to canonical default when removed. |
| `outfit` | `player.setOutfit(value)` | Empty string or removal sets `null`. |
| `weapon` | `player.setWeapon(value)` | Runs before `main-hand` during controller initialization. |
| `hat` | `player.setHat(value)` | Empty string or removal sets `null`. |
| `main-hand` | `player.setMainHand(value)` | Skipped when absent on init so `weapon` can apply. Overwrites `hand_R` if present. |
| `off-hand` | `player.setOffHand(value)` | Skipped when absent on init. |
| `float-weapon` | `player.setFloatWeapon(value)` | Skipped when absent on init. |
| `back` | `player.setBack(value)` | Skipped when absent on init. |
| `palette` | `player.setPalette(value)` | Defaults to `'original'` when absent. |
| `scale` | CSS display multiplier | Default `1`. Throws `RangeError` if non-finite or `<= 0`. |
| `flip` | Horizontal mirror | `true` unless `null`, `'false'`, or `'0'`. |
| `paused` | `controller.setPaused(on)` | `true` unless `null`, `'false'`, or `'0'`. |
| `show-vfx` | `player.setShowVfx(on)` | `'false'` or `'0'` disables. `null` restores bundle default. |
| `hair-mode` | `player.setHairMode(mode)` | `'hat'`, `'accessory'`, `'helmet'`, or `null`. |
| `carry-mode` | `player.setCarryMode(mode)` | `'float'`, `'back'`, `'hand'`, or `null`. |
| `unified-outline` | `player.setUnifiedOutline(on)` | `true` unless `null`, `'false'`, or `'0'`. |

On controller creation, attributes replay in order: `action`, `direction`, `outfit`, `weapon`, `hat`, `main-hand`, `off-hand`, `float-weapon`, `back`, `palette`, `hair-mode`, `carry-mode`, `unified-outline`.

### Properties, methods, and events

- **Properties.** `rig` (atomic swap on assignment while connected), `vfxBank`, `showVfx`, and read-only `controller`, `player`, and `frame`.
- **Methods.** `play(actionId)`, `playIntent(intent, opts?)`, and `setLoadout(loadout)`. Each repaints immediately when paused.
- **Events.** `pxs-load` (`detail: { rig, vfxBank }`) and `pxs-error` (`detail: { error, source: 'rig' | 'vfx' }`). Both are non-bubbling, non-composed `CustomEvent` instances.

## Slot schema and availability helpers

- `resolveSlotSchema(bundle)` returns `bundle.slotSchema` when declared, otherwise the 5-socket humanoid `LEGACY_SLOT_SCHEMA`.
- `evaluateActionAvailability(bundle, loadout)` is a pure module function (not a `RigPlayer` method). It returns `{ unlocked, locked }` where `unlocked` entries hold `{ id, matchedBySlots }` and `locked` entries hold `{ id, missingReason }`. Requirements come from `action.taxonomy.requirements` or inferred combat rules.
- `inferActionRequirements(actionId, taxonomy)` returns the inferred slot requirement rules for a combat action.
- `resolveActionId(bundle, idOrAlias)` checks exact action IDs, `LEGACY_ACTION_ALIASES`, taxonomy `canonicalId`, and taxonomy aliases.
- `getComboChain(bundle, actionId)` returns combo step IDs present in the bundle, sorted by `combo.step`.

## `PROFILE_DIRECTIONS`

`createRigPlayer` accepts only profiles present in `PROFILE_DIRECTIONS`.

| Profile | `codes` | `canonical` | Mirrored (`to` from `from`) |
| --- | --- | --- | --- |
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
