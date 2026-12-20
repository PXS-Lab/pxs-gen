# Architecture: VFX layer protocol

## Scope

This page defines the VFX layer protocol: the `vfx-bank/1` bank and `vfx-asset/1` asset schemas, the `VfxRef` trigger contract that actions carry, the deterministic `resolveActiveVfx` resolver, back/front VFX composition in `composeRigFrame` and `RigPlayer`, the `<pxs-rig>` `show-vfx` and `vfxBank` surface, the Dark Studio Viewer VFX toggle and standalone gallery, the six shipped asset ids, the legacy pixel-compatibility rules and the proof commands.

It does not cover the rest of the `pxs-rig-character/1` bundle schema or the Z0–Z8 layer rules (see [NB3-Rig protocol and semantic layers](architecture/nb3-rig-protocol-and-layers.md)), action taxonomy inference or the VFX ID alias table (see [Action taxonomy and social sub-taxonomy](action-taxonomy-and-social.md)), or the Viewer server and Slot Editor (see [Dark Studio Viewer and slot calibration](architecture/viewer-and-slot-calibration.md)). There is no particle editor, timeline or scripting API; VFX data is authored JSON only.

## Current state

### Schemas

`packages/runtime/src/vfx-types.ts` defines the protocol types; all of them are exported from `packages/runtime/src/index.ts`.

```ts
type VfxLayer = 'back' | 'front';
type VfxSemanticGroup = 'glow' | 'core' | 'accent' | 'outline';

interface VfxIndexedSprite {
  width: number;
  height: number;
  transparentIndex: number;
  palette: readonly Rgb[];
  indices: string;
  codec: 'rle-b64/1';
  groups: readonly VfxSemanticGroup[];
  luts: PaletteLutSet;
}

interface VfxAsset {
  schemaVersion: 'vfx-asset/1';
  id: string;
  label: string;
  frameDurationMs: number;
  loop: boolean;
  cell: number;
  strip: VfxIndexedSprite;
}

interface VfxBank {
  schemaVersion: 'vfx-bank/1';
  assets: Record<string, VfxAsset>;
}

interface VfxRef {
  vfxId: string;
  layer: VfxLayer;
  triggerFrame: number;
  endFrame?: number;
  offset?: { x: number; y: number };
  anchor?: string | { x: number; y: number };
}

interface ResolvedVfxFrame {
  asset: VfxAsset;
  frameIndex: number;
  layer: VfxLayer;
  offset: { x: number; y: number };
  anchor?: string | { x: number; y: number };
  mirrored: boolean;
}
```

An asset's `strip` is a horizontal frame strip: `height` equals `cell`, `width` equals `cell × frameCount`, and `indices` is an `rle-b64/1` row-major run of palette indices in which `transparentIndex` marks empty pixels. `VfxIndexedSprite` reuses the rig indexed-sprite model (`Rgb`, `PaletteLutSet` with `original`, `ember`, `frost` and `forest`), so the semantic groups `glow`, `core` and `accent` let every palette LUT recolor a VFX without a second copy of its pixels. `frameDurationMs` and `loop` drive standalone playback; inside a rig the VFX frame follows the action frame (see Resolver).

`RigCharacterBundle` gains two optional fields, `vfxBank` and `showVfx`. `ActionTaxonomySpec.vfxRefs` stays `ActionVfxRef[]` (`{ vfxId, layer, triggerFrame, endFrame? }`) in `action-taxonomy.ts`; `VfxRef` is its structurally compatible superset with optional `offset` and `anchor`, so a `vfxRefs` entry written for the taxonomy resolves unchanged. `triggerFrame` and `endFrame` are zero-based action frame indices.

### Resolver: `resolveActiveVfx`

```ts
function resolveActiveVfx(
  vfxBank: VfxBank | undefined,
  actionId: string,
  frameIndex: number,
  direction: string,
  vfxRefs: readonly VfxRef[] = [],
): ResolvedVfxFrame[];
```

`packages/runtime/src/vfx-player.ts` is synchronous, deterministic and DOM-free. Given the playing `actionId`, its current `frameIndex` and `direction`, it returns one `ResolvedVfxFrame` per active ref, in ref order:

- No-op: an undefined bank, an empty or omitted `vfxRefs`, or a `vfxId` with no entry in `bank.assets` yields `[]`; nothing is drawn and nothing throws.
- Active window: a ref is active when `frameIndex >= triggerFrame` and, when `endFrame` is present, `frameIndex <= endFrame`. Both bounds are inclusive; without `endFrame` the ref stays active to the last frame of the action.
- Frame selection: `frameCount = strip.width / cell` and `local = frameIndex - triggerFrame`. A looping asset uses `local mod frameCount`; a non-looping asset clamps to `frameCount - 1` and holds its last frame.
- Mirroring: `direction` `L` or `W` sets `mirrored: true`; `R`, `E`, `S` and `N` set `false`.
- Placement metadata: `layer` and `anchor` are copied from the ref; `offset` defaults to `{ x: 0, y: 0 }`.

Malformed input throws before anything is composed and is never partially applied:

- Bank: `schemaVersion` must be `vfx-bank/1` and `assets` a non-array object.
- Asset: `schemaVersion` `vfx-asset/1`, non-empty `id` and `label`, finite positive `frameDurationMs`, boolean `loop`, positive integer `cell`.
- Strip: `codec` `rle-b64/1`; `width` a positive multiple of `cell`, `height` equal to `cell`, and the decoded payload exactly `width × height` indices; non-empty `palette`; `transparentIndex` inside the palette; every `groups` entry a `VfxSemanticGroup`; every LUT the same length as the palette.
- Ref: non-empty `vfxId`; `layer` `back` or `front`; `triggerFrame` a non-negative integer; `endFrame`, when present, an integer `>= triggerFrame`; finite `offset` numbers; `anchor` either a string or a point with finite `x` and `y`.

### Composition

`composeRigFrame` (`packages/runtime/src/rig-compositor.ts`) takes these additional `ComposeOptions` fields: `vfxBank`, `vfxRefs`, `actionId`, `frameIndex`, `direction`, `showVfx` and `palette` (the active LUT preset, default `original`). VFX is not a `RigLayerKey` and `DEFAULT_Z_ORDER` is unchanged; the two VFX layers attach to the existing `back` and `front` steps:

- `back` VFX is drawn before `hair_back` and `base_body`, so hair, base body, outfit and everything above cover it.
- `front` VFX is drawn after the front attachment bucket and before the outline step: it covers hair and front attachments, and the unified outline, when enabled, is traced over the assembled silhouette including the VFX.
- When both layers are active, `front` wins over `back` regardless of ref order.
- Each VFX frame is decoded through the same index-to-LUT path as rig sprites: `luts[preset] ?? palette`, the transparent index stays transparent, every other pixel is opaque. No blending, interpolation or anti-aliasing occurs.
- Placement: the frame is centered on its anchor, then shifted by `offset`, then clipped to the cell. The anchor is the cell center when omitted, the current frame's socket `x`/`y` for a socket id, or the given point. Out-of-cell pixels are dropped, never wrapped or scaled.
- `direction` `L`/`W` mirrors the complete composed frame, base and VFX together, through `mirrorRgbaX`, exactly like a rig without VFX.
- `showVfx: false`, or no bank or refs, produces the same RGBA bytes as a call without any VFX option.

### Player

`createRigPlayer` (`packages/runtime/src/rig-player.ts`) reads `bundle.vfxBank`, defaults `showVfx` to `bundle.showVfx ?? true`, and takes the refs from the current action's `taxonomy.vfxRefs`. `renderFrame()` resolves VFX against the playing `actionId`, frame index and direction and passes the active palette preset, so `step`, `setPalette`, `setDirection`, `play` and outfit or gear changes all reach the VFX layer in the same frame.

Two methods complete the surface:

- `setVfxBank(bank)` attaches a separately loaded bank (the Viewer path) and applies immediately, including while paused.
- `setShowVfx(on)` toggles the layer and overrides the bundle default; it applies immediately without a `step`.

### `<pxs-rig>` (`@pxs-gen/render-canvas2d`)

- `show-vfx` is an observed attribute; it disables the layer when its value is `false`, and an absent attribute keeps the default on state.
- `vfxBank` is an element property; assigning a bank attaches it to the controller's player.
- Both changes redraw one frame immediately while paused, without scheduling a `requestAnimationFrame`.
- `RigController` accepts `vfxBank` and `showVfx` options and forwards them to its player.
- Without a bank, or with the layer disabled, the element draws the legacy pixels.

### Viewer

The Viewer does not import the runtime. `packages/viewer/assets/app.js` loads the bank once from `VFX_BANK_URL` (`./assets/vfx-bank.json`) with `fetchVfxBank(fetchImpl?, url?)`, which rejects on a non-`ok` response with a `VFX bank` message, and validates it with `parseVfxBank(data)`, which throws `invalid VFX bank` for a wrong `schemaVersion`. The static file is a generated copy of `packages/workspace/vfx/vfx-bank.json`: the Viewer server serves only `assets/` and `vendor/`, and the build copies the whole `packages/viewer/assets/` directory.

The Studio toolbar gains:

- `#vfx-toggle`, a `button` whose `aria-pressed` state drives `show-vfx` on the active `<pxs-rig>`; `vfxToggleState(enabled)` returns `{ ariaPressed, label }` with the label `VFX on` or `VFX off`.
- `#vfx-gallery`, a `role="group"` with an `aria-label`, listing `vfxGalleryItems(bank)`: one `{ id, label }` per asset in bank order.
- `#vfx-preview`, a `canvas` that plays the selected asset standalone through `vfxPreviewFrameIndex(asset, elapsedMs)`: a looping asset advances `mod frameCount`, a non-looping asset clamps to its last frame.

The bank is attached to the active rig element through its `vfxBank` property. The Viewer never writes shipped rig, action or `*data.json` files, and shipped `packages/workspace/rigs/*` and `packages/workspace/actions/*` carry no `vfxRefs`: the six assets are reachable through the gallery and through any bundle that opts in with `vfxBank` plus `taxonomy.vfxRefs`.

### Shipped assets

`packages/workspace/vfx/vfx-bank.json` keys exactly these six ids; each also exists as `packages/workspace/vfx/<id>.json`, deep-equal to its bank entry. Layer and trigger frames are ref data, not asset fields; the layer below is the one each asset is authored for.

| Asset id | Layer | Silhouette |
|---|---|---|
| `vfx_slash_arc` | `front` | Sweeping crescent blade arc for `attack`. |
| `vfx_slash_after` | `front` | Sharp dissipating trail that follows `vfx_slash_arc`. |
| `vfx_cast_charge` | `front` | Swirling arcane orb and ring in front of the floating staff. |
| `vfx_cast_burst` | `front` | Radial burst flare forward from `weapon_float`. |
| `vfx_roll_ball` | `front` | Motion-blur ring for `roll`. |
| `vfx_skid_dust` | `back` | Ground puff trail for `skid`. |

Every asset is `vfx-asset/1` with an `rle-b64/1` strip, a positive integer `cell`, a positive `frameDurationMs`, and declares `glow`, `core` and `accent` groups. `packages/viewer/assets/vfx-bank.json` is the byte-identical Viewer mirror.

### Compatibility

- A bundle without `vfxBank` and without `vfxRefs`, and a bundle whose VFX is disabled (`showVfx: false` or `show-vfx="false"`), produce byte-identical RGBA to the pre-VFX compositor, player and `<pxs-rig>`, for raw and RLE bundles alike.
- The runtime stays synchronous, deterministic, DOM-free and dependency-free; the only VFX encoding is `rle-b64/1`.
- `ActionVfxRef`, `action-taxonomy.ts` and `DEFAULT_Z_ORDER` are unchanged. `VFX_ID_ALIASES` remains data only: its four `vfx_mercury_*` → `vfx_silver_*` mappings are owned by the taxonomy spec, and none of them names a shipped asset.

## Invariants

- Bundles without `vfxBank`/`vfxRefs` and bundles with VFX disabled render byte-identical RGBA at the compositor, player and `<pxs-rig>` levels.
- Missing banks, refs or assets are a no-op; malformed banks, assets or refs throw before composition and are never partially drawn.
- A ref is active on `triggerFrame` and `endFrame` inclusive; without `endFrame` it runs to the action's last frame. Looping assets wrap `mod frameCount`; non-looping assets hold their last frame.
- Only `L` and `W` are mirrored; `R`, `E`, `S` and `N` are not. A mirrored frame equals `mirrorRgbaX` of its canonical frame, VFX included.
- `back` VFX is always covered by `hair_back` and `base_body`; `front` VFX always covers hair and front attachments and is covered by the unified outline; `front` beats `back` regardless of ref order.
- VFX pixels are LUT-remapped palette indices: the transparent index stays transparent, no blending or anti-aliasing occurs, and `setPalette` recolors VFX and rig together.
- A VFX frame is centered on its anchor (cell center, socket or point), shifted by `offset`, then clipped to the cell; out-of-cell pixels are dropped.
- The six shipped ids are exactly the bank's key set, every standalone asset file deep-equals its bank entry, and the Viewer mirror is byte-identical to the workspace bank.
- Runtime resolution touches no DOM API and adds no dependency.
- The Viewer never edits shipped rig or action data; it attaches the bank to the active `<pxs-rig>` through `vfxBank` and toggles it through `show-vfx`.

## Where it lives

- `packages/runtime/src/vfx-types.ts` — `VfxLayer`, `VfxSemanticGroup`, `VfxIndexedSprite`, `VfxAsset`, `VfxBank`, `VfxRef`, `ResolvedVfxFrame`.
- `packages/runtime/src/vfx-player.ts` — `resolveActiveVfx`: bank, asset and ref validation, frame selection, mirroring.
- `packages/runtime/src/rig-types.ts` — `RigCharacterBundle.vfxBank`, `RigCharacterBundle.showVfx`.
- `packages/runtime/src/rig-compositor.ts` — the VFX fields on `ComposeOptions`, back/front placement, LUT application, anchoring and clipping.
- `packages/runtime/src/rig-player.ts` — `RigPlayer.setVfxBank`, `RigPlayer.setShowVfx`, the `taxonomy.vfxRefs` lookup and the `bundle.showVfx` default.
- `packages/runtime/src/index.ts` — public exports of everything above.
- `packages/runtime/src/action-taxonomy.ts` — `ActionVfxRef` and `VFX_ID_ALIASES`, both unchanged by this protocol.
- `packages/render-canvas2d/src/rig-element.ts` — the `show-vfx` observed attribute, the `vfxBank` property, immediate paused redraws.
- `packages/render-canvas2d/src/rig-renderer.ts` — `RigControllerOptions.vfxBank`, `RigControllerOptions.showVfx`.
- `packages/workspace/vfx/vfx-bank.json`, `packages/workspace/vfx/vfx_<id>.json` — the six assets and their bank.
- `packages/viewer/assets/vfx-bank.json` — the static Viewer mirror of the workspace bank.
- `packages/viewer/assets/app.js`, `packages/viewer/assets/index.html`, `packages/viewer/assets/styles.css` — `VFX_BANK_URL`, `fetchVfxBank`, `parseVfxBank`, `vfxGalleryItems`, `vfxToggleState`, `vfxPreviewFrameIndex`, `#vfx-toggle`, `#vfx-gallery`, `#vfx-preview`.
- `packages/runtime/test/vfx-player.test.ts`, `packages/runtime/test/rig-compositor.test.ts`, `packages/runtime/test/rig-player.test.ts` — resolver, composition, player and legacy RGBA identity.
- `packages/render-canvas2d/test/vfx-adapter.test.ts`, `packages/render-canvas2d/test/rig-adapter.test.ts` — `<pxs-rig>` attribute and property behavior, legacy pixels.
- `packages/viewer/test/viewer-assets.test.ts`, `packages/workspace/test/vfx-bank.test.ts` — Viewer helpers and DOM, six-asset validation, mirror parity.

### Proof commands

```sh
node --test packages/runtime/test/vfx-player.test.ts packages/runtime/test/rig-compositor.test.ts packages/runtime/test/rig-player.test.ts
node --test packages/render-canvas2d/test/vfx-adapter.test.ts packages/render-canvas2d/test/rig-adapter.test.ts
node --test packages/viewer/test/viewer-assets.test.ts packages/workspace/test/vfx-bank.test.ts
npm run typecheck
npm run build
npm test
mstar lint .agents/specs --type specs --profile mstar
```

## Change obligations

A change to any of the following must update this page and the matching acceptance test in the same change:

- the `vfx-bank/1` or `vfx-asset/1` schema, the validation rules, the active-window bounds, frame selection or the `L`/`W` mirroring rule: `packages/runtime/test/vfx-player.test.ts`;
- back/front placement, LUT application, anchoring, offset, clipping or the legacy RGBA identity: `packages/runtime/test/rig-compositor.test.ts` and `packages/runtime/test/rig-player.test.ts`;
- the `show-vfx` attribute, the `vfxBank` property or the `RigController` VFX options: `packages/render-canvas2d/test/rig-adapter.test.ts` and `packages/render-canvas2d/test/vfx-adapter.test.ts`;
- the Viewer helpers, `VFX_BANK_URL` or the `#vfx-toggle`, `#vfx-gallery`, `#vfx-preview` elements: `packages/viewer/test/viewer-assets.test.ts`.

Adding, removing or renaming an asset must change the standalone JSON, `vfx-bank.json`, the Viewer mirror, the asset table above, `REQUIRED_IDS` in `packages/workspace/test/vfx-bank.test.ts` and `REQUIRED_VFX_IDS` in `packages/viewer/test/viewer-assets.test.ts` together. A change to `VFX_ID_ALIASES` belongs to the taxonomy spec. Never document an asset or a trigger pairing as shipped before its data exists.
