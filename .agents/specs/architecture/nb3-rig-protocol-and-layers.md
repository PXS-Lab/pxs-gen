# Architecture: NB3-Rig protocol and semantic layers

## Scope

This page defines the current `pxs-rig-character/1` rig bundle contract, the `rig-profile/1` profile schema, the non-destructive `Z0–Z8` compositor, `pxs-slot-overrides/1` calibration, the indexed palette/LUT model, hair occlusion and action-aware weapon carry. It does not cover raw card generation, extraction, Viewer UI or export packaging.

## Current state

### Profile and bundle

A `RigProfile` (`schemaVersion: 'rig-profile/1'`) describes one parametric rig: `id`, `cell`, `footY`, `perspective`, `directions`, `virtualGrid`, `viewport`, `faceBudget`, `headHairSplit`, `neckY`, `weaponFloatBob`, `body`, `ikParams`, `sockets` and `capabilities`. `RIG_PROFILES` ships only `side_chibi_64`; the `RigProfileId` type also names `chibi_32`, `cozy_48`, `studio_64`, `heroic_128` and `quad_pet_64` as future template ids, and `getRigProfile` rejects any id not present in `RIG_PROFILES`.

The shipped `side_chibi_64` profile uses a 64×64 cell, a 64×80 viewport with `baseOffsetY: 14`, a `side2` perspective, `R`/`L` directions (L mirrored horizontally from R), a 192×108 1×4 virtual grid with `baseY: 92`, a 0.5 `neckY`, 5 sockets (`hand_R`, `hand_L`, `head_top`, `back`, `weapon_float`), capabilities `walk` and `attack`, weapons `iron_sword`/`crystal_staff` and hats `knight_helm`/`wizard_hat`. The shipped bundle `side_chibi_64_mvp` has `walk` and `attack`, two outfits (`adventurer_tunic`, default, and `mage_robe`) and 16-color base and 12-color hair palettes.

A `RigCharacterBundle` (`schemaVersion: 'pxs-rig-character/1'`) carries `id`, `profile`, `cell`, `viewport`, `actions`, `weapons`, `hats`, `outfits`, `defaultOutfit`, `telemetry` and optional `slotOverrides`. Each `SerializedAction` has `id`, `frameDurationMs`, `loop`, a base64-indexed `strip` (Z2 base body), optional `hairLayers` with `hair_bangs`/`hair_back`/`hair_top` per frame, optional per-outfit `outfits` layer sets, `weaponSocket` and per-frame `sockets`. Palette indices are base64 row-major bytes into each layer family's palette/LUT; `transparentIndex` marks background pixels.

### Z0–Z8 compositor order

`composeRigFrame` composes one cell frame in this order:

1. `Z0` back attachments (`weapon_float` or back-mounted weapons), sorted by socket `z`.
2. `Z1` `hair_back` (back-of-head volume, nape and outer side hair).
3. `Z2` intact bald `base_body` (full head, face and body; never dug out, pruned or capped).
4. `Z3` `outfit` layer (transparent above `neckY`, clothing below).
5. `Z4` `hair_bangs` (forehead fringe and inner temple strands).
6. `Z5` `hair_top` (upper crown and top tufts), optionally with a hair-top transform; a hair-top transform assigned to the `back` layer draws before `Z0`.
7. `Z6` front headgear and `Z7` `hand_R` weapon, sorted by socket `z`.
8. `Z8` optional unified 1px outer outline around the assembled silhouette, followed by optional horizontal mirror.

Attachments without a matching socket are skipped. Hair layers are omitted when no `hair` set is supplied. `blitSprite` copies opaque pixels (alpha >= 128) with nearest-neighbor placement; gear is rotated clockwise around its anchor with nearest-neighbor sampling.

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

`defaultWeaponCarry` maps an action's `weaponSocket` to `hand` when it is `hand_R`, otherwise `float`. `resolveWeaponCarry` lets `items.<id>.all.carryMode` override the action default. `weaponSocketForCarry` maps `hand` → `hand_R`, `back` → `back`, `float` → `weapon_float`; `weaponSlotForCarry` maps `hand` → `weapon`, otherwise `weapon_float`. Shipped `walk` declares `weaponSocket: 'weapon_float'` and `attack` declares `weaponSocket: 'hand_R'`. The `weapon_float` socket is offset from the back socket (`offset x -10, y 5` in `side_chibi_64`) and receives the profile's phase-shifted `weaponFloatBob`; passive carries (`weapon_float`/`back`) stay screen-upright.

## Invariants

- `Z2 base_body` is never modified by hiding or showing any other layer; toggling outfits, hair layers or headgear modes must leave every opaque base pixel intact and produce zero transparent holes in the base silhouette.
- `Z3 outfit` pixels above `neckY` are transparent; hair layers have zero opaque pixels below `headBox.y1`.
- `hair_back` stays outside the opaque skull silhouette so full hair never exposes bald patches through the head; `hair_bangs` and `hair_top` own head-overlapping hair pixels.
- `helmet` hides `back` and `top`; `hat` hides `top`; `accessory` hides none; precedence is `helmet` > `hat` > `accessory`.
- Every rendered pixel is copied or sampled with nearest-neighbor rules; no blending, interpolation or anti-aliasing occurs in compositing.
- Slot overrides are strictly validated before use; invalid payloads throw `SLOTS_INVALID` and are never partially applied.
- LUT application preserves palette indices and never changes transparent pixels.
- `RIG_PROFILES` only exposes implemented profiles; declared future template ids must be treated as unsupported until their profile and layout tables exist.

## Where it lives

- `packages/workspace/src/rig-profile.ts` — profile schema, `side_chibi_64` profile and `RIG_PROFILES`.
- `packages/workspace/src/rig-compositor.ts` — `composeRigFrame`, `composeRigStrip`, `applyUnifiedOutline`, `blitSprite`, `drawGear`, `mirrorRgbaX`, hair visibility and occlusion logic.
- `packages/workspace/src/rig-slots.ts` — `pxs-slot-overrides/1` schema, validation, gear/hair/carry resolution.
- `packages/workspace/src/rig-pipeline.ts` — `RigCharacterBundle`, serialized layer types and layer rendering.
- `packages/workspace/src/indexed-palette.ts` — quantization, semantic groups, LUT palettes, indexed PNG and 1D LUT codecs.
- `packages/workspace/rigs/side_chibi_64_mvp/rig.json` — shipped rig bundle.
- `packages/workspace/actions/side_chibi_64/walk.json`, `packages/workspace/actions/side_chibi_64/attack.json` — shipped action specs and weapon sockets.
- `packages/workspace/test/rig.test.ts` — compositor, occlusion, palette, carry and slot tests.

## Change obligations

Changes to the profile schema, layer order, occlusion rules, palette/LUT format, slot-override schema, carry resolution or shipped rig bundle must update this page and the corresponding tests in `packages/workspace/test/rig.test.ts` in the same change. Adding a template profile or action must update the profile tables, validation options and this page; do not document unshipped profiles as available.
