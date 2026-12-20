# Architecture: VFX layer protocol

## Scope

This page defines the VFX layer protocol: the `vfx-bank/1` bank and `vfx-asset/1` asset schemas and their row-major strip packing, the `VfxRef` trigger contract that actions carry, the deterministic `resolveActiveVfx` resolver, back/front VFX composition in `composeRigFrame` and `RigPlayer`, the `<pxs-rig>` `show-vfx`, `showVfx`, `vfxBank` and `frame` surface, the Dark Studio Viewer VFX toggle, standalone gallery and runtime preview, the six shipped assets, the legacy pixel-compatibility rules and the proof commands.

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

### Strip packing

An asset's `strip` is one horizontal row-major strip with the same layout as a rig action strip: `height` equals `cell`, `width` equals `cell × frameCount`, and `indices` is an `rle-b64/1` row-major run of palette indices in which `transparentIndex` marks empty pixels. Frame `f` occupies columns `f × cell` to `(f + 1) × cell − 1` of every row, so pixel `(x, y)` of frame `f` is `indices[y × width + f × cell + x]`. Two readers cut frames out of a strip and both use that layout: the runtime reads through `sliceCellFrame(strip, cell, f)` in `rig-compositor.ts`, and the Viewer stage and gallery read through their own `sliceFrame(strip, f, cell)` in `app.js`. Each copies `cell` pixels from every row starting at column offset `f × cell`; neither reader knows any other packing.

Frame-major packing (one contiguous `cell × cell` block per frame, frames appended top-to-bottom or block-by-block) is not a valid strip: nothing decodes it that way, and the shipped bank pins the layout with a SHA-256 hash per frame taken through the row-major read (see Where it lives). Re-encoding an asset must keep every frame in its column band.

`VfxIndexedSprite` reuses the rig indexed-sprite model (`Rgb`, `PaletteLutSet` with `original`, `ember`, `frost` and `forest`), so the semantic groups `glow`, `core` and `accent` let every palette LUT recolor a VFX without a second copy of its pixels. `frameDurationMs` and `loop` drive standalone playback; inside a rig the VFX frame follows the action frame (see Resolver).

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

`packages/runtime/src/vfx-player.ts` is synchronous, deterministic and DOM-free. `actionId` is accepted for call-site symmetry and is not read. Given the current `frameIndex` and `direction`, the resolver returns one `ResolvedVfxFrame` per active ref, in ref order:

- No-op: an undefined bank or an empty `vfxRefs` returns `[]` before any validation; a `vfxId` with no entry in `bank.assets` yields no frame for that ref. Nothing is drawn and nothing throws.
- Validation: once a bank and at least one ref are present, every asset in `bank.assets` is validated (not only the referenced ones), then every ref. A failure throws an `Error` whose message starts with `invalid VFX <path>:` before anything is composed.
- Active window: a ref is active when `frameIndex >= triggerFrame` and, when `endFrame` is present, `frameIndex <= endFrame`. Both bounds are inclusive; without `endFrame` the ref stays active to the last frame of the action.
- Frame selection: `frameCount = strip.width / cell` and `local = frameIndex - triggerFrame`. A looping asset uses `local mod frameCount`; a non-looping asset clamps to `frameCount - 1` and holds its last frame.
- Mirroring: `direction` `L` or `W` sets `mirrored: true`; `R`, `E`, `S` and `N` set `false`.
- Placement metadata: `layer` and `anchor` are copied from the ref; `offset` defaults to `{ x: 0, y: 0 }`.

The validation rules:

- Bank: `schemaVersion` must be `vfx-bank/1` and `assets` a non-array object.
- Asset: `schemaVersion` `vfx-asset/1`, non-empty `id` and `label`, finite positive `frameDurationMs`, boolean `loop`, positive integer `cell`.
- Strip: `codec` `rle-b64/1`; `width` a positive multiple of `cell`; `height` equal to `cell`; `indices` a string whose decoded length is exactly `width × height` and whose every index is inside the palette; `palette` a non-empty array of RGB byte triples; `transparentIndex` inside the palette; every `groups` entry a `VfxSemanticGroup`; `luts` an object that carries `original`, `ember`, `frost` and `forest`, each the same length as the palette.
- Ref: non-empty `vfxId`; `layer` `back` or `front`; `triggerFrame` a non-negative integer; `endFrame`, when present, an integer `>= triggerFrame`; `offset`, when present, finite `x`/`y`; `anchor` either a string (a socket id, resolved at draw time) or a point with finite `x`/`y`.

### Composition

`composeRigFrame` (`packages/runtime/src/rig-compositor.ts`) takes these additional `ComposeOptions` fields: `vfxBank`, `vfxRefs`, `actionId` (default `''`), `frameIndex` (default `0`), `direction` (default `'R'`), `showVfx` and `palette` (the active LUT preset, default `original`). VFX is not a `RigLayerKey` and `DEFAULT_Z_ORDER` is unchanged. The two VFX layers sit outside the `zOrder` loop, so a custom `zOrder` never moves them; only the presence of the `outline` step matters:

- `back` VFX is drawn before the `zOrder` loop starts, below every rig layer: back attachments, `hair_back`, `base_body`, outfit, hair and everything above cover it.
- `front` VFX is drawn inside the `outline` step, before the unified outline is traced, so it covers hair and front attachments and the outline, when enabled, runs over the assembled silhouette including the VFX. When `zOrder` has no `outline` step, `front` VFX is drawn after the loop ends, on top of every layer.
- When both layers are active, `front` wins over `back` regardless of ref order.
- Each VFX frame is decoded through the same index-to-LUT path as rig sprites (`renderIndexedSprite(strip, palette)`, then `sliceCellFrame` by the asset's `cell`): `luts[preset] ?? palette`, the transparent index stays transparent, every other pixel is opaque. No blending, interpolation or anti-aliasing occurs.
- Placement: the anchor is the cell center when omitted, the current frame's socket `x`/`y` for a socket id (a ref whose socket is absent from the frame is skipped), or the given point. The frame's top-left corner lands at `Math.round(anchor − frame size / 2 + offset)` and `blitSprite` clips it to the cell; out-of-cell pixels are dropped, never wrapped or scaled.
- Mirroring: `flipX` keeps its meaning; when it is omitted, any resolved frame with `mirrored: true` mirrors the complete composed frame through `mirrorRgbaX`, base and VFX together, exactly like a rig without VFX. `RigPlayer` always passes `flipX` explicitly.
- `showVfx: false`, or no bank or refs, produces the same RGBA bytes as a call without any VFX option.

### Player

`createRigPlayer` (`packages/runtime/src/rig-player.ts`) reads `bundle.vfxBank`, defaults `showVfx` to `bundle.showVfx ?? true`, and takes the refs from the current action's `taxonomy.vfxRefs`. `renderFrame()` passes the playing `actionId`, frame index, direction, `showVfx` and the active palette preset to `composeRigFrame`, so `step`, `setPalette`, `setDirection`, `play` and outfit or gear changes all reach the VFX layer in the same frame.

Two methods complete the surface:

- `setVfxBank(bank: VfxBank | undefined)` attaches a separately loaded bank, or detaches the current one with `undefined`; it applies immediately, including while paused.
- `setShowVfx(on)` toggles the layer and overrides the bundle default; it applies immediately without a `step`.

### `<pxs-rig>` (`@pxs-gen/render-canvas2d`)

- `show-vfx` is an observed attribute. `false` and `0` disable the layer; any other value enables it; an absent attribute falls back to the bundle default (`showVfx ?? true`).
- `showVfx` is a boolean property: the getter returns the effective state, the setter writes `show-vfx`.
- `vfxBank` is a `VfxBank | null` property; assigning a bank calls `setVfxBank` on the controller's player, `null` detaches, and an unchanged value is a no-op.
- `frame` is a read-only property that returns the player's current `renderFrame()` output (`RgbaSprite`), or `null` before a controller exists. It is the surface the Viewer mirrors into its visible preview canvas.
- `show-vfx` changes and `vfxBank` assignments redraw one frame immediately while paused, without scheduling a `requestAnimationFrame`.
- `RigController` accepts `vfxBank` and `showVfx` options and forwards them to its player.
- Without a bank, or with the layer disabled, the element draws the legacy pixels.

### Viewer

The Viewer stage keeps its own compositor; `<pxs-rig>` is defined lazily, only for the standalone preview, from the vendored `@pxs-gen/render-canvas2d` build (`definePxsRig()` after a dynamic import). Both paths read the same bank.

Bank loading: `packages/viewer/assets/app.js` fetches `VFX_BANK_URL` (`./assets/vfx-bank.json`) once per page load through `fetchVfxBank(fetchImpl?, url?)` with `cache: 'no-store'`. `parseVfxBank(data)` performs the structural check: `vfx-bank/1`, a non-empty `assets` object, and per asset `vfx-asset/1`, an `id` equal to its key, a non-empty `label`, finite positive `frameDurationMs`, boolean `loop`, positive integer `cell`, `rle-b64/1`, a `width` that is a positive multiple of `cell` and a `height` equal to `cell`. A non-`ok` response or a parse failure rejects with a message that contains `VFX bank` (`invalid VFX bank` is rethrown as is, anything else is wrapped as `VFX bank unavailable: …`). The static file is a byte-identical copy of `packages/workspace/vfx/vfx-bank.json`: the Viewer server serves only `assets/` and `vendor/`, and the build copies the whole `packages/viewer/assets/` directory.

Stage playback: when a bank is loaded and the toggle is on, the Viewer compositor resolves each `taxonomy.vfxRefs` entry of the current action itself, with the same active window as the runtime, and selects the asset frame through `vfxActionFrameIndex(asset, actionFrame, triggerFrame = 0)`: `frameCount = max(1, floor(width / cell))`, `local = max(0, trunc(actionFrame) − trunc(triggerFrame))`, then `local mod frameCount` for a looping asset or `min(local, frameCount − 1)` otherwise. It draws `back` VFX before its layer loop and `front` VFX before the outline, or after the loop when the layer order has no outline, with the same center/offset/round placement as the runtime. The stage composes into the viewport-sized camera, so the anchor first goes through `vfxStageAnchorPosition(anchor, cell, viewport, sockets)`, which maps cell-space anchors into the viewport: the default anchor becomes `(cell / 2, cell / 2 + baseOffsetY)`, a point anchor keeps its `x` and gains `baseOffsetY` on `y`, and a socket anchor uses the stage's already-offset socket pose as is; a socket missing from the frame yields `null` and the ref is skipped. The VFX blit is clipped to the cell rectangle `{ x: 0, y: baseOffsetY, width: cell, height: cell }` inside the camera, so the stage and the runtime clip to the same cell.

Standalone preview: the gallery plays an asset through the real runtime. `vfxPreviewBundle(asset)` builds a VFX-only `pxs-rig-character/1` bundle (`id: 'vfx_preview'`, `profile: 'side_chibi_64'`, `cell` and viewport equal to the asset's `cell`) with a single action `preview` whose `frameDurationMs` and `loop` come from the asset, whose base strip is a fully transparent `raw-b64/1` strip with one frame per asset frame, one empty socket table per frame, and whose `taxonomy.vfxRefs` is `[{ vfxId: asset.id, layer: 'front', triggerFrame: 0 }]`. The Viewer assigns that bundle to `<pxs-rig id="vfx-preview-rig">`, attaches the bank through its `vfxBank` property and selects `action="preview"`; the element's own canvas is hidden by CSS. `drawVfxPreview()` copies `vfxPreviewRig.frame` into the visible `#vfx-preview` canvas with `putImageData` on every animation frame while playing, so the preview pixels are the runtime's composed output, not a second decoder. `vfxPreviewFrameIndex(asset, elapsedMs)` remains the pure helper for elapsed-time queries: it converts `elapsedMs` to an action frame with `floor(max(0, elapsedMs) / frameDurationMs)` and delegates to `vfxActionFrameIndex`.

The Studio toolbar and gallery card expose:

- `#vfx-toggle`, a `button` with `aria-pressed` and the label from `vfxToggleState(enabled)` (`VFX on` / `VFX off`), disabled until the bank loads. A click flips `vfxEnabled`, clears the stage frame cache, re-renders the stage, and syncs `show-vfx` on `#vfx-preview-rig`.
- `#vfx-gallery`, a `role="group"` labelled `VFX assets`, with one `button` per `vfxGalleryItems(bank)` entry (`{ id, label }` in bank order, `aria-pressed` marking the selection, a first-frame thumbnail in the `original` palette). Selecting an item rebuilds the preview bundle and updates `#vfx-preview-meta` (`label · N frames · D ms · loop|once`).
- `#vfx-preview-rig`, the hidden-canvas `<pxs-rig>` that owns preview playback; `#vfx-preview-toggle`, a Play/Pause `button` that toggles its `paused` attribute; `#vfx-preview`, the visible `role="img"` canvas.
- `#vfx-status`, a `role="status"` line with the loaded asset count or the load error.

Playback starts automatically unless `prefers-reduced-motion: reduce` matches. When the bank fails to load, both toggles stay disabled, `#vfx-preview-meta` reads `VFX unavailable` and `#vfx-status` carries the error; the stage renders without VFX.

The Viewer never writes shipped rig, action or `*data.json` files, and shipped `packages/workspace/rigs/*`, `packages/workspace/actions/*` and Viewer `*data.json` carry no `vfxBank` or `vfxRefs`: the six assets are reachable through the gallery and through any bundle that opts in with `vfxBank` plus `taxonomy.vfxRefs`.

### Shipped assets

`packages/workspace/vfx/vfx-bank.json` keys exactly these six ids; each also exists as `packages/workspace/vfx/<id>.json`, deep-equal to its bank entry. Every asset uses a 32 px `cell`, an 8-color palette grouped as `glow`/`core`/`accent`/`outline`, `transparentIndex` `0` and the four LUT presets. Layer and trigger frames are ref data, not asset fields; the layer below is the one each asset is authored for (the standalone preview plays every asset on `front` over a transparent base).

| Asset id | Label | Frames × ms | Loop | Layer |
|---|---|---|---|---|
| `vfx_slash_arc` | Slash Arc | 4 × 70 | yes | `front` — sweeping crescent blade arc for `attack`. |
| `vfx_slash_after` | Slash Afterimage | 3 × 60 | no | `front` — sharp dissipating trail that follows `vfx_slash_arc`. |
| `vfx_cast_charge` | Cast Charge | 5 × 90 | yes | `front` — swirling arcane orb and ring in front of the floating staff. |
| `vfx_cast_burst` | Cast Burst | 5 × 55 | no | `front` — radial burst flare forward from `weapon_float`. |
| `vfx_roll_ball` | Roll Ball | 4 × 80 | yes | `front` — motion-blur ring for `roll`. |
| `vfx_skid_dust` | Skid Dust | 4 × 70 | yes | `back` — ground puff trail for `skid`. |

`packages/viewer/assets/vfx-bank.json` is the byte-identical Viewer mirror.

### Compatibility

- A bundle without `vfxBank` and without `vfxRefs`, and a bundle whose VFX is disabled (`showVfx: false` or `show-vfx="false"`), produce byte-identical RGBA to the pre-VFX compositor, player and `<pxs-rig>`, for raw and RLE bundles alike, under the default layer order and under custom `zOrder` values.
- The runtime stays synchronous, deterministic, DOM-free and dependency-free; the only VFX encoding is `rle-b64/1`.
- `ActionVfxRef`, `action-taxonomy.ts` and `DEFAULT_Z_ORDER` are unchanged. `VFX_ID_ALIASES` remains data only: its four `vfx_mercury_*` → `vfx_silver_*` mappings are owned by the taxonomy spec, and none of them names a shipped asset.

## Invariants

- Bundles without `vfxBank`/`vfxRefs` and bundles with VFX disabled render byte-identical RGBA at the compositor, player and `<pxs-rig>` levels, with the default layer order and with any custom `zOrder`.
- A VFX strip is a horizontal row-major strip: pixel `(x, y)` of frame `f` is `indices[y × width + f × cell + x]`, and every shipped frame matches its pinned SHA-256 hash under that read. Frame-major packing is never produced or accepted.
- Missing banks, refs or assets are a no-op; malformed banks, assets or refs throw before composition and are never partially drawn.
- A ref is active on `triggerFrame` and `endFrame` inclusive; without `endFrame` it runs to the action's last frame. Looping assets wrap `mod frameCount`; non-looping assets hold their last frame.
- Only `L` and `W` are mirrored; `R`, `E`, `S` and `N` are not. A mirrored frame equals `mirrorRgbaX` of its canonical frame, VFX included.
- `back` VFX is drawn before the `zOrder` loop and is covered by every rig layer; `front` VFX is drawn before the unified outline, or after the loop when `zOrder` has no `outline` step, covers every rig layer and is covered only by that outline; `front` beats `back` regardless of ref order. A custom `zOrder` never changes these positions.
- VFX pixels are LUT-remapped palette indices: the transparent index stays transparent, no blending or anti-aliasing occurs, and `setPalette` recolors VFX and rig together.
- A VFX frame is centered on its anchor (cell center, socket or point) with `Math.round`, shifted by `offset`, then clipped to the cell; out-of-cell pixels are dropped, and a socket anchor missing from the frame skips that ref.
- `<pxs-rig>.frame` is exactly what `RigPlayer.renderFrame()` returns for the element's player at that moment, or `null` without a controller.
- The Viewer stage selects VFX frames through `vfxActionFrameIndex` with integer local frames (loop or clamp), and the standalone preview shows the runtime's composed `<pxs-rig>.frame`, never a Viewer-side decode of the asset.
- The six shipped ids are exactly the bank's key set, every standalone asset file deep-equals its bank entry, and the Viewer mirror is byte-identical to the workspace bank.
- Runtime resolution touches no DOM API and adds no dependency.
- The Viewer never edits shipped rig or action data; it attaches the bank to `#vfx-preview-rig` through `vfxBank` and toggles VFX through `show-vfx`.

## Where it lives

- `packages/runtime/src/vfx-types.ts` — `VfxLayer`, `VfxSemanticGroup`, `VfxIndexedSprite`, `VfxAsset`, `VfxBank`, `VfxRef`, `ResolvedVfxFrame`.
- `packages/runtime/src/vfx-player.ts` — `resolveActiveVfx`: bank, asset and ref validation, frame selection, mirroring.
- `packages/runtime/src/rig-types.ts` — `RigCharacterBundle.vfxBank`, `RigCharacterBundle.showVfx`.
- `packages/runtime/src/rig-compositor.ts` — the VFX fields on `ComposeOptions`, `drawVfx` before the `zOrder` loop and inside the `outline` step, `sliceCellFrame` (the runtime row-major frame reader), LUT application, anchoring and clipping.
- `packages/runtime/src/rig-player.ts` — `RigPlayer.setVfxBank`, `RigPlayer.setShowVfx`, the `taxonomy.vfxRefs` lookup and the `bundle.showVfx` default.
- `packages/runtime/src/index.ts` — public exports of everything above.
- `packages/runtime/src/action-taxonomy.ts` — `ActionVfxRef` and `VFX_ID_ALIASES`, both unchanged by this protocol.
- `packages/render-canvas2d/src/rig-element.ts` — the `show-vfx` observed attribute, the `showVfx`, `vfxBank` and `frame` properties, immediate paused redraws.
- `packages/render-canvas2d/src/rig-renderer.ts` — `RigControllerOptions.vfxBank`, `RigControllerOptions.showVfx`.
- `packages/workspace/vfx/vfx-bank.json`, `packages/workspace/vfx/vfx_<id>.json` — the six row-major assets and their bank.
- `packages/viewer/assets/vfx-bank.json` — the static Viewer mirror of the workspace bank.
- `packages/viewer/assets/app.js` — `VFX_BANK_URL`, `parseVfxBank`, `fetchVfxBank`, `vfxGalleryItems`, `vfxToggleState`, `vfxActionFrameIndex`, `vfxPreviewFrameIndex`, `vfxPreviewBundle`, `vfxStageAnchorPosition` (the stage's cell-to-viewport anchor mapping), `sliceFrame` (the Viewer row-major frame reader shared by the stage and the gallery), the stage `drawVfx` with its cell-rectangle clip, and `drawVfxPreview`, which mirrors `#vfx-preview-rig.frame` into `#vfx-preview`.
- `packages/viewer/assets/index.html`, `packages/viewer/assets/styles.css` — `#vfx-toggle`, `#vfx-gallery`, `#vfx-preview-rig`, `#vfx-preview`, `#vfx-preview-toggle`, `#vfx-preview-meta`, `#vfx-status`, and the rule that hides the preview rig's own canvas.
- `packages/runtime/test/vfx-player.test.ts`, `packages/runtime/test/rig-compositor.test.ts`, `packages/runtime/test/rig-player.test.ts` — resolver, composition (including the custom `zOrder` regression), player and legacy RGBA identity.
- `packages/render-canvas2d/test/vfx-adapter.test.ts`, `packages/render-canvas2d/test/rig-adapter.test.ts` — the `frame` getter, `show-vfx`, `vfxBank`, `RigController` VFX options, legacy pixels.
- `packages/viewer/test/viewer-assets.test.ts` — bank fetch/parse, gallery, toggle state, `vfxPreviewBundle`, `vfxActionFrameIndex`, `vfxPreviewFrameIndex`, `vfxStageAnchorPosition`, the VFX DOM.
- `packages/workspace/test/vfx-bank.test.ts` — six-asset validation, the row-major packing regression (`VFX frames are packed as horizontal row-major cells`, `EXPECTED_FRAME_HASHES`), mirror parity.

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
- back/front placement relative to the `zOrder` loop and the outline step, LUT application, anchoring, offset, rounding, clipping or the legacy RGBA identity: `packages/runtime/test/rig-compositor.test.ts` (including the custom `zOrder` regression) and `packages/runtime/test/rig-player.test.ts`;
- the `show-vfx` attribute, the `showVfx`, `vfxBank` or `frame` property, or the `RigController` VFX options: `packages/render-canvas2d/test/rig-adapter.test.ts` and `packages/render-canvas2d/test/vfx-adapter.test.ts`;
- the Viewer helpers (`VFX_BANK_URL`, `parseVfxBank`, `fetchVfxBank`, `vfxGalleryItems`, `vfxToggleState`, `vfxActionFrameIndex`, `vfxPreviewFrameIndex`, `vfxPreviewBundle`, `vfxStageAnchorPosition`), the stage `drawVfx` placement and its cell-rectangle clip, the preview mirroring through `#vfx-preview-rig.frame`, or the `#vfx-toggle`, `#vfx-gallery`, `#vfx-preview-rig`, `#vfx-preview`, `#vfx-preview-toggle`, `#vfx-preview-meta`, `#vfx-status` elements: `packages/viewer/test/viewer-assets.test.ts`.

Adding, removing, re-encoding or renaming an asset must change the standalone JSON, `vfx-bank.json`, the Viewer mirror, `EXPECTED_FRAME_HASHES` in `packages/workspace/test/vfx-bank.test.ts`, the asset table above, `REQUIRED_IDS` in `packages/workspace/test/vfx-bank.test.ts` and `REQUIRED_VFX_IDS` in `packages/viewer/test/viewer-assets.test.ts` together, and must keep the row-major packing. A change to `VFX_ID_ALIASES` belongs to the taxonomy spec. Never document an asset or a trigger pairing as shipped before its data exists.
