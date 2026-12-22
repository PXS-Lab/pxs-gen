# Architecture: NB3-Rig protocol and semantic layers

## Scope

This page defines the current `pxs-rig-character/1` rig bundle contract, the `rig-profile/1` profile schema, the non-destructive `Z0–Z8` compositor, `pxs-slot-overrides/1` calibration, the indexed palette/LUT model, hair occlusion and action-aware weapon carry. It does not cover raw card generation, extraction, Viewer UI or export packaging.

## Current state

### Profile and bundle

A `RigProfile` (`schemaVersion: 'rig-profile/1'`) describes one parametric rig: `id`, `cell`, `footY`, `perspective`, `directions`, `virtualGrid`, `viewport`, `faceBudget`, `headHairSplit`, `neckY`, `weaponFloatBob`, `body`, `ikParams`, `sockets` and `capabilities`. `RIG_PROFILES` ships the ten profiles `side_chibi_64`, `chibi_32`, `chibi_32_iso8`, `cozy_48`, `cozy_48_iso8`, `studio_64`, `studio_64_iso8`, `heroic_128`, `heroic_128_iso8` and `quad_pet_64`; `getRigProfile` rejects any id not present in `RIG_PROFILES` (the `ref` and `extract` CLI commands, `rig compile`, `rig stats` and the runtime player apply the same gate; `rig transcode` does not perform that profile check, because it re-encodes sprite indices without resolving the profile).

- `side_chibi_64`: 64×64 cell, `side2` perspective, `R`/`L` directions, `1x4` virtual grid.
- `chibi_32` and `heroic_128`: `topdown4` perspective, canonical `S`/`E`/`N` with `W` mirrored from `E`; `chibi_32` uses a 32×32 cell, 32×40 viewport and `2x4` grid, while `heroic_128` uses a 128×128 cell, 128×148 viewport and `1x4` grid.
- `cozy_48` and `studio_64`: `topdown4` perspective, canonical `S`/`E`/`N` with `W` mirrored from `E`, `2x4` virtual grid; 48×48 / 48×60 and 64×64 / 64×80 cells and viewports.
- `chibi_32_iso8`, `cozy_48_iso8`, `heroic_128_iso8` and `studio_64_iso8`: their base profile cloned with an `iso8` perspective and canonical `S`/`SE`/`E`/`NE`/`N` with `SW`/`W`/`NW` mirrored from `SE`/`E`/`NE`; grid, viewport, body, IK, sockets and capabilities are inherited from the base profile (with the calibrated `head_top` offset on `studio_64_iso8`).
- `quad_pet_64`: 64×64 cell, `quad_iso8` perspective, 8-direction `iso8` grid, `2x4` virtual grid and 64×72 viewport.

The shipped `side_chibi_64` profile uses a 64×64 cell, a 64×80 viewport with `baseOffsetY: 14`, a `side2` perspective, `R`/`L` directions (L mirrored horizontally from R), a 192×108 1×4 virtual grid with `baseY: 92`, a 0.5 `neckY`, 5 sockets (`hand_R`, `hand_L`, `head_top`, `back`, `weapon_float`), capabilities `idle`, `walk`, `run`, `jump`, `attack`, `hit` and `cast`, weapons `iron_sword`/`crystal_staff` and no hats. Its shipped bundle `side_chibi_64_mvp` declares 33 actions (`walk`, `attack` and `cast` among them), two outfits (`adventurer_tunic`, default, and `mage_robe`), hatless `hats: {}` and 16-color base and 12-color hair palettes; the Viewer ships 19 VFX assets in its VFX bank. The other shipped bundles declare only `walk`: `cozy_48_pilot` and `cozy_48_iso8` use `cozy_tunic`, `cozy_blade` and `cozy_hat`; `studio_64_pilot` and `studio_64_iso8` use `xianxia_robe`, `jade_sword` and `jade_crown`; `chibi_32_iso8` uses `urban_jacket`, `chibi_wand` and `chibi_beret`; `heroic_128_pilot` uses `paladin_armor`, `paladin_greatsword` and `paladin_circlet`; `quad_pet_64_shiba` uses `adventure_bandana`, `mini_pack` and `tiny_crown`.

A `RigCharacterBundle` (`schemaVersion: 'pxs-rig-character/1'`) carries `id`, `profile`, `cell`, `viewport`, `actions`, `weapons`, `hats`, `outfits`, `defaultOutfit`, `telemetry` and optional `slotOverrides`. Each `SerializedAction` has `id`, `frameDurationMs`, `loop`, a base64-indexed `strip` (Z2 base body), optional `hairLayers` with `hair_bangs`/`hair_back`/`hair_top` per frame, optional per-outfit `outfits` layer sets, `weaponSocket` and per-frame `sockets`. Palette indices are base64 row-major bytes into each layer family's palette/LUT; `transparentIndex` marks background pixels.

### Action metadata and grouped Action Browser

Actions may carry an optional `taxonomy` object (`category`, `weaponClass`, `combo`, `socialGroup`, `styleVariant`, `vfxRefs`, `aliases`); `weaponClass` and `vfxRefs` are metadata axes, never part of the action id, and fields absent from `taxonomy` are inferred from the action id. The Character Studio Action Browser mirrors this contract instead of a flat action deck: actions are grouped by category (`locomotion`, `combat`, `defense`, `reaction`, `social`), combat expands into weapon-family groups, and combo and social sub-groups are folded. Taxonomy resolution, aliases and inference live in [Action taxonomy and social sub-taxonomy](../action-taxonomy-and-social.md); VFX references and the `vfx-bank/1` protocol live in [VFX layer protocol](../vfx-layer-protocol.md).

### Z0–Z8 compositor order

`composeRigFrame` composes one cell frame in this order:

1. `Z0` the `back` attachment bucket — `weapon_float` and back-mounted weapons by default — sorted by socket `z`.
2. `Z1` `hair_back` (back-of-head volume, nape and outer side hair).
3. `Z2` intact bald `base_body` (full head, face and body; never dug out, pruned or capped).
4. `Z3` `outfit` layer (transparent above `neckY`, clothing below).
5. `Z4` `hair_bangs` (forehead fringe and inner temple strands).
6. `Z5` `hair_top` (upper crown and top tufts), optionally with a hair-top transform; a hair-top transform assigned to the `back` layer draws before `Z0`.
7. `Z6` front headgear and `Z7` `hand_R` weapon: the `front` attachment bucket, sorted by socket `z`. A `weapon_float` socket whose layer is `front` is drawn in this bucket, above the base body and outfit.
8. `Z8` optional unified 1px outer outline around the assembled silhouette, followed by optional horizontal mirror.

Attachments without a matching socket are skipped. Attachments are bucketed by effective layer — the attachment's `layer` override, else its socket's `layer` — not by socket name or mount: a `back` layer draws in `Z0`, a `front` layer in the `front` bucket. Hair layers are omitted when no `hair` set is supplied. `blitSprite` copies opaque pixels (alpha >= 128) with nearest-neighbor placement; gear is rotated clockwise around its anchor with nearest-neighbor sampling.

### Hair occlusion modes

Headgear carries `hairMode` (`helmet`, `hat`, `accessory`) or the legacy `hidesHairTop` boolean (`true` → `hat`, `false` → `accessory`). Effective occlusion is resolved per attachment from slot override, item override, gear `hairMode` or legacy flag, defaulting to `accessory`. Across headwear attachments the strongest mode wins: `helmet` > `hat` > `accessory`. Visibility rules:

- `helmet` hides `hair_back` and `hair_top`, keeps `hair_bangs`.
- `hat` hides `hair_top`, keeps `hair_back` and `hair_bangs`.
- `accessory` (or no headgear) keeps all three layers.

Manual `hairVisibility` toggles can hide any layer additionally; they cannot restore a layer hidden by headgear occlusion.

### Indexed palette and 1D LUTs

`quantizeToIndexed` quantizes sprites to 8–24 colors (16 for the shipped base, 12 for hair), groups each palette entry as `hair`, `skin`, `outfit`, `accent` or `outline`, and uses a semantic `partIdMask` prior when available. `buildPaletteLuts` produces index-aligned LUT palettes for `original`, `ember`, `frost` and `forest`, preserving neutral highlight pixels; each layer family (base, hair, each outfit, each gear sprite) stores its own palette, group list and LUT set. `encodeIndexedPng` writes a true color-type-3 PNG with `PLTE` and `tRNS`; `encodePaletteLut`/`decodePaletteLut` write and read a 1D horizontal LUT PNG.

### Slot overrides (`pxs-slot-overrides/1`)

`SlotOverrides` has `schemaVersion: 'pxs-slot-overrides/1'`, `slots` for `weapon`, `weapon_float`, `headgear` and `hair_top`, and optional `items` keyed by item id. Each override has `all` and `frames` (keyed by action id then frame index). All-frame gear fields are `offset`, `anchor`, `rotationDeg`, `layer`, `scale`; item entries additionally allow `hairMode`, legacy `hidesHairTop` and `carryMode`. Frame entries allow `dx`, `dy`, `angleDeg`, `layer`. Validation enforces finite numeric ranges, allowed layers/modes, action/item id syntax, frame index ≤ 63, no unknown keys and no `__proto__`/`constructor`/`prototype` item ids; failures throw with code `SLOTS_INVALID` and `issues`. Resolution precedence is frame over all-frame, item-specific over slot base, then gear defaults; gear rotation follows the socket unless the slot is `weapon_float` or the gear does not rotate with the socket.

### Action-aware weapon carry

`defaultWeaponCarry` maps an action's `weaponSocket` to `hand` when it is `hand_R`, otherwise `float`. `resolveWeaponCarry` lets `items.<id>.all.carryMode` override the action default. `weaponSocketForCarry` maps `hand` → `hand_R`, `back` → `back`, `float` → `weapon_float`; `weaponSlotForCarry` maps `hand` → `weapon`, otherwise `weapon_float`. Shipped `walk` and `cast` declare `weaponSocket: 'weapon_float'` and `attack` declares `weaponSocket: 'hand_R'`. Passive carries (`weapon_float`/`back`) stay screen-upright.

The `weapon_float` socket pose is generated per frame by `resolveWeaponFloatSocket(profile, actionId, frameIndex, back, mode)`, the single owner shared by both socket derivation paths, each passing its own `mode`: `renderSide2Frame` passes `'keyframe'` for actions compiled from action keyframes and `deriveSilhouetteSockets` passes `'silhouette'` for actions compiled without keyframes. Outside the cast exception below the helper keeps its mode's default: the socket stays behind the back on `profile.sockets.weapon_float.layer` (`back`, so the compositor draws it in `Z0`), is derived from the frame's `back` socket plus the profile offset (`offset x -10, y 5` in `side_chibi_64`), and has `angleDeg: 0`. `'keyframe'` adds the profile's phase-shifted per-frame `weaponFloatBob` to `y` and rounds `x`, `y` and `z` to one decimal, with `z = back.z - 0.4`; `'silhouette'` has no bob and no rounding, with `z = profile.sockets.weapon_float.zBias`.

`side_chibi_64` `cast` is the front-hover exception: the helper overrides `x` and `y` regardless of the `back` socket, offset and bob, and emits `layer: 'front'` with `angleDeg: 0`, so the compositor draws the floating weapon in front of the torso instead of in `Z0`. Zero-based `frameIndex` `0`–`3` (bundle entries `frame: 1`–`4`) map to `(x, y) = (50,38), (50,30), (54,34), (50,40)`. `x`, `y`, `angleDeg` and `layer` are identical in both modes; `z` alone stays mode-specific (`back.z - 0.4` rounded to one decimal for `'keyframe'`, `profile.sockets.weapon_float.zBias` for `'silhouette'`; `-2.1` in the shipped keyframe-compiled bundle). The four coordinates exist only in the helper's `CAST_FRONT_HOVER_XY` table. Every other action keeps its mode's default derivation.

## Invariants

- `Z2 base_body` is never modified by hiding or showing any other layer; toggling outfits, hair layers or headgear modes must leave every opaque base pixel intact and produce zero transparent holes in the base silhouette.
- `Z3 outfit` pixels above `neckY` are transparent; hair layers have zero opaque pixels below `headBox.y1`.
- `hair_back` stays outside the opaque skull silhouette so full hair never exposes bald patches through the head; `hair_bangs` and `hair_top` own head-overlapping hair pixels.
- `helmet` hides `back` and `top`; `hat` hides `top`; `accessory` hides none; precedence is `helmet` > `hat` > `accessory`.
- Every rendered pixel is copied or sampled with nearest-neighbor rules; no blending, interpolation or anti-aliasing occurs in compositing.
- `side_chibi_64` `cast` is the only `weapon_float` front-hover exception: its four frames use the fixed coordinates above on the `front` layer in both derivation modes; every other action keeps `weapon_float` on the profile's `back` layer, derived from its `back` socket by the mode's default (rounded offset plus bob for `'keyframe'`, unrounded offset and no bob for `'silhouette'`).
- Slot overrides are strictly validated before use; invalid payloads throw `SLOTS_INVALID` and are never partially applied.
- LUT application preserves palette indices and never changes transparent pixels.
- `RIG_PROFILES` exposes the ten implemented profiles; `getRigProfile` and the CLI gates reject ids outside that table.

## Where it lives

- `packages/workspace/src/rig-profile.ts` — profile schema, the ten `RIG_PROFILES` profiles, `RIG_PROFILES` and `getRigProfile`.
- `packages/workspace/src/rig-compositor.ts` — `composeRigFrame`, `composeRigStrip`, `applyUnifiedOutline`, `blitSprite`, `drawGear`, `mirrorRgbaX`, hair visibility and occlusion logic.
- `packages/workspace/src/rig-slots.ts` — `pxs-slot-overrides/1` schema, validation, gear/hair/carry resolution.
- `packages/workspace/src/ik-emitter.ts` — `renderSide2Frame` and `resolveWeaponFloatSocket(profile, actionId, frameIndex, back, mode)`, the shared `weapon_float` generator helper whose `'keyframe' | 'silhouette'` mode keeps each derivation path's default and that owns the `CAST_FRONT_HOVER_XY` cast coordinates.
- `packages/workspace/src/rig-pipeline.ts` — `RigCharacterBundle`, serialized layer types, layer rendering, `compileRigCharacter` and `deriveSilhouetteSockets` (the keyframe-free socket derivation path).
- `packages/workspace/src/indexed-palette.ts` — quantization, semantic groups, LUT palettes, indexed PNG and 1D LUT codecs.
- `packages/workspace/rigs/side_chibi_64_mvp/rig.json`, `packages/workspace/rigs/cozy_48_pilot/rig.json`, `packages/workspace/rigs/studio_64_pilot/rig.json`, `packages/workspace/rigs/cozy_48_iso8/rig.json`, `packages/workspace/rigs/studio_64_iso8/rig.json`, `packages/workspace/rigs/chibi_32_iso8/rig.json`, `packages/workspace/rigs/heroic_128_pilot/rig.json`, `packages/workspace/rigs/quad_pet_64_shiba/rig.json` — eight shipped rig bundles.
- `packages/workspace/actions/side_chibi_64/walk.json`, `packages/workspace/actions/side_chibi_64/attack.json` — shipped action specs and weapon sockets.
- `packages/workspace/test/rig.test.ts` — compositor, occlusion, palette, carry and slot tests, including the cast and non-cast `weapon_float` socket assertions and the `'silhouette'`-mode helper default assertion.

## Change obligations

Changes to the profile schema, layer order, occlusion rules, palette/LUT format, slot-override schema, carry resolution or shipped rig bundle must update this page and the corresponding tests in `packages/workspace/test/rig.test.ts` in the same change. Adding a profile or action must update the profile tables, validation options and this page; do not document profiles outside `RIG_PROFILES` as available.

The cast front-hover coordinates, their `front` layer and the per-mode non-cast `weapon_float` derivation are generator rules: changing any of them must change `resolveWeaponFloatSocket` in `packages/workspace/src/ik-emitter.ts`, this page and the `weapon_float` socket assertions in `packages/workspace/test/rig.test.ts` in the same change. Those assertions live in the `compileRigCharacter supports 7 actions with preserveAirLift, weaponSocket defaults, and head_top drift <= 1px` test: they deep-equal the compiled `cast` `weapon_float` poses against the four front-layer sockets and against the shipped bundle, re-derive every non-cast `weapon_float` from its frame's `back` socket, the profile offset, `weaponFloatBob`, the one-decimal `back.z - 0.4` depth and the profile layer, and call `resolveWeaponFloatSocket(…, 'silhouette')` directly to pin the silhouette default (unrounded `back + offset`, no bob, `z = profile.sockets.weapon_float.zBias`, profile layer).
