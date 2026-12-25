# Architecture: VFX layer protocol

## Scope

This page defines the VFX layer protocol: the `vfx-bank/1` bank and `vfx-asset/1` asset schemas and their row-major strip packing, the `VfxRef` trigger contract that actions carry, the deterministic `resolveActiveVfx` resolver and its validation/decode cache, back/front VFX composition in `composeRigFrame` and `RigPlayer`, the `<pxs-rig>` `show-vfx`, `showVfx`, `vfxBank` and `frame` surface, the Character Studio Viewer VFX toggle, standalone gallery, runtime preview and bank-load failure state, the 19 shipped assets, the legacy pixel-compatibility rules and the proof commands.

It does not cover the rest of the `pxs-rig-character/1` bundle schema or the Z0–Z8 layer rules (see [PXS-Rig protocol and semantic layers](nb3-rig-protocol-and-layers.md)), action taxonomy inference or the VFX ID alias table (see [Action taxonomy and social sub-taxonomy](action-taxonomy-and-social.md)), or the Viewer server and Slot Editor (see [Character Studio Viewer and slot calibration](viewer-and-slot-calibration.md)). There is no particle editor, timeline or scripting API; VFX data is authored JSON only.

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

`RigCharacterBundle` gains two optional fields, `vfxBank` and `showVfx`. `ActionTaxonomySpec.vfxRefs` is `ActionVfxRef[]` (`{ vfxId, layer, triggerFrame, endFrame?, anchor?, offset? }`) in `action-taxonomy.ts`; `ActionVfxRef` declares the same optional `anchor` and `offset` fields as `VfxRef`, so a `vfxRefs` entry written for the taxonomy resolves unchanged. `triggerFrame` and `endFrame` are zero-based action frame indices.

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
- Validation: once a bank and at least one ref are present, every asset in `bank.assets` is validated (not only the referenced ones) on the first call that sees that bank object, then every ref on every call. A failure throws an `Error` whose message starts with `invalid VFX <path>:` before anything is composed. A later call with the same bank object reuses the validated assets and their decoded indices instead of validating and RLE-decoding them again (see Validation and decode cache).
- Active window: a ref is active when `frameIndex >= triggerFrame` and, when `endFrame` is present, `frameIndex <= endFrame`. Both bounds are inclusive; without `endFrame` the ref stays active to the last frame of the action.
- Frame selection: `frameCount = strip.width / cell` and `local = frameIndex - triggerFrame`. A looping asset uses `local mod frameCount`; a non-looping asset clamps to `frameCount - 1` and holds its last frame.
- Mirroring: `direction` `L` or `W` sets `mirrored: true`; `R`, `E`, `S` and `N` set `false`.
- Placement metadata: `layer` and `anchor` are copied from the ref; `offset` defaults to `{ x: 0, y: 0 }`.

The validation rules:

- Bank: `schemaVersion` must be `vfx-bank/1` and `assets` a non-array object.
- Asset: `schemaVersion` `vfx-asset/1`, non-empty `id` and `label`, finite positive `frameDurationMs`, boolean `loop`, positive integer `cell`.
- Strip: `codec` `rle-b64/1`; `width` a positive multiple of `cell`; `height` equal to `cell`; `indices` a string whose decoded length is exactly `width × height` and whose every index is inside the palette; `palette` a non-empty array of RGB byte triples; `transparentIndex` inside the palette; every `groups` entry a `VfxSemanticGroup`; `luts` an object that carries `original`, `ember`, `frost` and `forest`, each the same length as the palette.
- Ref: non-empty `vfxId`; `layer` `back` or `front`; `triggerFrame` a non-negative integer; `endFrame`, when present, an integer `>= triggerFrame`; `offset`, when present, finite `x`/`y`; `anchor` either a string (a socket id, resolved at draw time) or a point with finite `x`/`y`.

### Validation and decode cache

`vfx-player.ts` owns two module-level `WeakMap`s that every caller in one runtime module instance shares: `validatedBanks` maps a bank object to its validated `Map<string, VfxAsset>` and `decodedAssetIndices` maps an asset object to the `Uint8Array` that `validateAsset` decoded from `strip.indices`. Keys are held weakly, so a bank nothing else references is not kept alive; there is no eviction, size limit or invalidation call.

- Recorded on success only: every call runs the bank envelope check. The first call that sees a bank object validates its assets in key order, and each asset that passes stores its decoded indices; once the last asset has passed, the validated map is recorded for the bank. Later calls with the same object skip asset validation and RLE decoding.
- Never recorded as a success: a bank envelope or asset failure throws before the validated map is recorded, so the next call validates that object again (an asset that passed before a later sibling failed keeps its own decoded indices). Refs are validated after the bank is recorded, on every call, so a malformed ref throws on every call until it is fixed.
- Never cached: frame selection, mirroring and placement run on every call, and the index-to-LUT render runs on every composition (see Composition), so a palette change recolors VFX without a decode.
- Keyed by object identity: a structurally equal copy of a bank (a second `JSON.parse`, a spread or a clone) is a new key and is validated and decoded again, and an asset that has not passed `validateAsset` has no decoded entry. `RigPlayer.setVfxBank` and the `<pxs-rig>` `vfxBank` setter store the reference they are given, so attaching one parsed bank once keeps every later frame on the cached path.
- Immutable after validation: only the validated map and the decoded indices are cached; `cell`, `strip.width`, `strip.height`, `loop`, `palette`, `luts` and `transparentIndex` are still read from the live object on each call. A later edit to `strip.indices` of a validated asset is ignored, and a later edit to any of those other fields takes effect without being re-validated, so a changed bank must be built as a new object.

### Composition

`composeRigFrame` (`packages/runtime/src/rig-compositor.ts`) takes these additional `ComposeOptions` fields: `vfxBank`, `vfxRefs`, `actionId` (default `''`), `frameIndex` (default `0`), `direction` (default `'R'`), `showVfx` and `palette` (the active LUT preset, default `original`). VFX is not a `RigLayerKey` and `DEFAULT_Z_ORDER` is unchanged. The two VFX layers sit outside the `zOrder` loop, so a custom `zOrder` never moves them; only the presence of the `outline` step matters:

- `back` VFX is drawn before the `zOrder` loop starts, below every rig layer: back attachments, `hair_back`, `base_body`, outfit, hair and everything above cover it.
- `front` VFX is drawn inside the `outline` step, before the unified outline is traced, so it covers hair and front attachments and the outline, when enabled, runs over the assembled silhouette including the VFX. When `zOrder` has no `outline` step, `front` VFX is drawn after the loop ends, on top of every layer.
- When both layers are active, `front` wins over `back` regardless of ref order.
- Each VFX frame goes through the same index-to-LUT path as rig sprites without the decode: `drawVfx` calls `renderIndexedSprite(strip, palette, getCachedVfxIndices(vfx.asset))`, so the compositor consumes the decoded indices that `resolveActiveVfx` recorded for that asset in the same call instead of running a second RLE decode, and `sliceCellFrame` then cuts the frame by the asset's `cell`. The render itself is not cached: `luts[preset] ?? palette` is applied on every composition, the transparent index stays transparent and every other pixel is opaque. No blending, interpolation or anti-aliasing occurs.
- Placement: the anchor is the cell center when omitted, the current frame's socket `x`/`y` for a socket id (a ref whose socket is absent from the frame is skipped), or the given point. The frame's top-left corner lands at `Math.round(anchor − frame size / 2 + offset)` and `blitSprite` clips it to the cell; out-of-cell pixels are dropped, never wrapped or scaled.
- Mirroring: `flipX` keeps its meaning; when it is omitted, any resolved frame with `mirrored: true` mirrors the complete composed frame through `mirrorRgbaX`, base and VFX together, exactly like a rig without VFX. `RigPlayer` always passes `flipX` explicitly.
- `showVfx: false`, or no bank or refs, produces the same RGBA bytes as a call without any VFX option.

`renderIndexedSprite` takes the decoded indices as an optional third argument and falls back to `decodeRigIndices` when it is omitted, which is how every other caller, the player's rig sprite path in `rig-player.ts`, still renders; non-VFX sprite rendering is unchanged. `getCachedVfxIndices` is exported from `vfx-player.ts` for `rig-compositor.ts` only; `packages/runtime/src/index.ts` still exports only `resolveActiveVfx` from that module.

### Player

`createRigPlayer` (`packages/runtime/src/rig-player.ts`) reads `bundle.vfxBank`, defaults `showVfx` to `bundle.showVfx ?? true`, and resolves refs per frame from `slotOverrides.vfx[actionId]` when `overrides.vfx` has its own property for the playing action id and otherwise from `action.taxonomy?.vfxRefs ?? []` (`bundle.slotOverrides` is validated by `validateSlotOverrides` before playback). `renderFrame()` passes the playing `actionId`, frame index, direction, `showVfx` and the active palette preset to `composeRigFrame`, so `step`, `setPalette`, `setDirection`, `play` and outfit or gear changes all reach the VFX layer in the same frame.

Two methods complete the surface:

- `setVfxBank(bank: VfxBank | undefined)` attaches a separately loaded bank, or detaches the current one with `undefined`; it applies immediately, including while paused.
- `setShowVfx(on)` toggles the layer and overrides the bundle default; it applies immediately without a `step`.

### `<pxs-rig>` (`pxs-gen/render-canvas2d` and root `pxs-gen`)

`definePxsRig` is exported from both `pxs-gen/render-canvas2d` and the root `pxs-gen` barrel. Alongside `show-vfx`, the element observes `src`, `vfx-src`, `hair-mode`, `carry-mode` and `unified-outline` (full attribute list in [Export adapters, CLI and release](export-adapters-and-release.md)). `hair-mode`, `carry-mode` and `unified-outline` delegate to `player.setHairMode`, `player.setCarryMode` and `player.setUnifiedOutline` (affecting the unified outline pass that runs after front VFX).

- `show-vfx` is an observed attribute. `false` and `0` disable the layer; any other non-null value enables it; an absent attribute (`null`) falls back to the bundle default (`showVfx ?? true`).
- `showVfx` is a boolean property: the getter returns `showVfxValue ?? rigValue?.showVfx ?? true` (the effective state), the setter writes `show-vfx` (`'true'`/`'false'`).
- `vfxBank` is a `VfxBank | null` property; assigning a bank calls `setVfxBank` on the controller's player (and stores it in `vfxBankValue` so later controllers receive it), `null` detaches, and an unchanged value is a no-op.
- URL loading (`vfx-src` and `src`): while connected, `vfx-src` loads a bank through `loadVfxBank` and `src` loads a rig bundle through `loadRig` (both with `AbortController` cancellation on replacement, removal or disconnect and monotonic-token guards against stale completions). On `vfx-src` success the element sets `vfxBank` and calls `controller?.player.renderFrame()` to validate the active render path immediately; if that throws, it restores the previous bank and dispatches `pxs-error`. Successful loads dispatch `pxs-load` (`detail: { rig, vfxBank }`); fetch or validation failures dispatch `pxs-error` (`detail: { error, source: 'rig' | 'vfx' }`). Both are `CustomEvent`s that do not bubble and are not composed.
- Public handles and methods: read-only `controller` (`RigController | null`), read-only `player` (`RigPlayer | null`, `controller?.player ?? null`), and `rig` (`RigCharacterBundle | null` getter/setter). The element methods `play(actionId)`, `playIntent(intent, opts?)` and `setLoadout(loadout)` forward to `this.controller?.player` when a controller exists.
- `frame` is a read-only property that returns `this.controller?.player.renderFrame() ?? null` (the player's current `renderFrame()` output `RgbaSprite`, or `null` before a controller exists). It is the surface the Viewer mirrors into its visible preview canvas.
- `show-vfx` changes, `hair-mode`/`carry-mode`/`unified-outline` attribute changes and `vfxBank` assignments redraw one frame immediately while paused, without scheduling a `requestAnimationFrame`.
- `RigController` accepts `vfxBank` and `showVfx` options and forwards them to its player.
- Without a bank, or with the layer disabled, the element composes rig pixels byte-identical to a player with no VFX active.

### Viewer

The Viewer stage keeps its own compositor; `<pxs-rig>` is defined lazily, only for the standalone preview, from the vendored `pxs-gen/render-canvas2d` build (`definePxsRig()` after `await import('../vendor/render-canvas2d/src/index.js')`). Both paths read the same bank, but only the preview goes through the runtime: the stage resolves refs itself and renders through the Viewer's own `renderSprite`, which keeps its own decoded-index (`indexPathCache`) and per-preset RGBA (`renderCache`) caches, so the runtime's validation/decode cache does not cover it.

Bank loading: `packages/viewer/assets/app.js` fetches `VFX_BANK_URL` (`./assets/vfx-bank.json`) once per page load through `fetchVfxBank(fetchImpl?, url?)` with `cache: 'no-store'`. `parseVfxBank(data)` performs the structural check: `vfx-bank/1`, a non-empty `assets` object, and per asset `vfx-asset/1`, an `id` equal to its key, a non-empty `label`, finite positive `frameDurationMs`, boolean `loop`, positive integer `cell`, `rle-b64/1`, a `width` that is a positive multiple of `cell` and a `height` equal to `cell`. A non-`ok` response or a parse failure rejects with a message that contains `VFX bank` (`invalid VFX bank` is rethrown as is, anything else is wrapped as `VFX bank unavailable: …`). The static file is a byte-identical copy of `packages/workspace/vfx/vfx-bank.json`: the Viewer server serves only `assets/` and `vendor/`, and the build copies the whole `packages/viewer/assets/` directory.

Stage playback: when a bank is loaded and the toggle is on, the Viewer compositor resolves each `taxonomy.vfxRefs` entry of the current action itself, with the same active window as the runtime, and selects the asset frame through `vfxActionFrameIndex(asset, actionFrame, triggerFrame = 0)`: `frameCount = max(1, floor(width / cell))`, `local = max(0, trunc(actionFrame) − trunc(triggerFrame))`, then `local mod frameCount` for a looping asset or `min(local, frameCount − 1)` otherwise. It draws `back` VFX before its layer loop and `front` VFX before the outline, or after the loop when the layer order has no outline, with the same center/offset/round placement as the runtime. The stage composes into the viewport-sized camera, so the anchor first goes through `vfxStageAnchorPosition(anchor, cell, viewport, sockets)`, which maps cell-space anchors into the viewport: the default anchor becomes `(cell / 2, cell / 2 + baseOffsetY)`, a point anchor keeps its `x` and gains `baseOffsetY` on `y`, and a socket anchor uses the stage's already-offset socket pose as is; a socket missing from the frame yields `null` and the ref is skipped. The VFX blit is clipped to the cell rectangle `{ x: 0, y: baseOffsetY, width: cell, height: cell }` inside the camera, so the stage and the runtime clip to the same cell.

Standalone preview: the gallery plays an asset through the real runtime. `vfxPreviewBundle(asset)` builds a VFX-only `pxs-rig-character/1` bundle (`id: 'vfx_preview'`, `profile: 'side_chibi_64'`, `cell` and viewport equal to the asset's `cell`) with a single action `preview` whose `frameDurationMs` and `loop` come from the asset, whose base strip is a fully transparent `raw-b64/1` strip with one frame per asset frame, one empty socket table per frame, and whose `taxonomy.vfxRefs` is `[{ vfxId: asset.id, layer: 'front', triggerFrame: 0 }]`. The Viewer assigns that bundle to `<pxs-rig id="vfx-preview-rig">`, attaches the bank through its `vfxBank` property and selects `action="preview"`; the element's own canvas is hidden by CSS. `drawVfxPreview()` copies `vfxPreviewRig.frame` into the visible `#vfx-preview` canvas with `putImageData` on every animation frame while playing, so the preview pixels are the runtime's composed output, not a second decoder. `vfxPreviewFrameIndex(asset, elapsedMs)` remains the pure helper for elapsed-time queries: it converts `elapsedMs` to an action frame with `floor(max(0, elapsedMs) / frameDurationMs)` and delegates to `vfxActionFrameIndex`.

The Studio toolbar and gallery card expose:

- `#vfx-toggle`, a `button` with `aria-pressed` and the label from `vfxToggleState(enabled)` (`VFX on` / `VFX off`), disabled until the bank loads. A click flips `vfxEnabled`, clears the stage frame cache, re-renders the stage, and syncs `show-vfx` on `#vfx-preview-rig`.
- `#vfx-gallery`, a `role="group"` labelled `VFX assets`, with one `button` per `vfxGalleryItems(bank)` entry (`{ id, label }` in bank order, `aria-pressed` marking the selection, a first-frame thumbnail in the `original` palette). Selecting an item rebuilds the preview bundle and updates `#vfx-preview-meta` (`label · N frames · D ms · loop|once`).
- `#vfx-preview-rig`, the hidden-canvas `<pxs-rig>` that owns preview playback; `#vfx-preview-toggle`, a Play/Pause `button` that toggles its `paused` attribute; `#vfx-preview`, the visible `role="img"` canvas.
- `#vfx-status`, a `role="status"` line with the loaded asset count or the load error.

Playback starts automatically unless `prefers-reduced-motion: reduce` matches.

Load failure: `loadVfx` runs once per page load, and any rejection inside it (a non-`ok` response, a parse failure or a failed import of the preview element module) reaches its `catch`, which calls the exported `applyVfxUnavailableState(controls, error)` and adopts the state it returns. The applier touches only the controls it is given (`toggle`, `gallery`, `badge`, `preview`, `previewRig`, `previewToggle`, `previewMeta`, `status`) and the pending `rafId`:

- it cancels the pending preview animation frame, when there is one;
- `#vfx-toggle` becomes `disabled`, `aria-pressed="false"` and reads `VFX unavailable`;
- every button in `#vfx-gallery` becomes `disabled` with `aria-pressed="false"` (the gallery is built only after a successful load, so it is empty at this point);
- the gallery-card badge (the `.badge` in the `VFX Gallery` card head, passed as `badge`) reads `Unavailable`;
- `#vfx-preview-rig` gets `paused="true"` and `show-vfx="false"`;
- `#vfx-preview-toggle` becomes `disabled`, `aria-pressed="false"` and reads `Unavailable`;
- `#vfx-preview` gets `aria-label="VFX preview unavailable"`, `#vfx-preview-meta` reads `VFX unavailable`, and `#vfx-status` reads the error message (`error.message` for an `Error`, `String(error)` otherwise) behind exactly one `VFX bank unavailable: ` prefix (the module constant `VFX_BANK_UNAVAILABLE_PREFIX`): `applyVfxUnavailableState` adds the prefix when the raw message lacks it and writes a message that already carries it as is, so a failed fetch (`fetchVfxBank` wraps `HTTP 404` with the prefix) reads `VFX bank unavailable: HTTP 404` and a parse failure (`invalid VFX bank`, rethrown bare) reads `VFX bank unavailable: invalid VFX bank`.

The applier returns `{ rafId: null, playing: false, enabled: false, selectedId: null, bank: null }`; `loadVfx` assigns it to its own state, bumps `vfxBankVersion`, clears the stage frame cache, redraws the now-empty preview and re-renders the stage, so the stage renders without VFX and no pressed, selected or playing state survives. Nothing retries the load: the controls stay unavailable until the page is reloaded. The disabled look of both toggles is the shared `.btn:disabled` rule in `styles.css`; there is no VFX-specific disabled style.

The Viewer never writes shipped rig, action or `*data.json` files, and shipped `packages/workspace/rigs/*`, `packages/workspace/actions/*` and Viewer `*data.json` carry no `vfxBank`. The default `side_chibi_64_mvp` rig carries `taxonomy.vfxRefs` on 6 of its 14 shipped actions (`run`, `walk_exhausted`, `skid`, `roll`, `attack_unarmed` and `cast`), and 19 of the 33 source action JSON files under `packages/workspace/actions/side_chibi_64/` carry `taxonomy.vfxRefs` with `anchor` and `offset`; those refs resolve through the same runtime path, while any bank stays Viewer- or runtime-supplied. The 19 assets (50,024 bytes in `vfx-bank.json`) are reachable through the gallery and through any bundle that opts in with `vfxBank` plus `taxonomy.vfxRefs`.

### Shipped assets

`packages/workspace/vfx/vfx-bank.json` keys exactly these 19 ids, in this order; each also exists as `packages/workspace/vfx/<id>.json`, deep-equal to its bank entry. Every asset uses a 32 px `cell`, an 8-color palette grouped as `glow`/`core`/`accent`/`outline`, `transparentIndex` `0` and the four LUT presets. Layer and trigger frames are ref data, not asset fields; the layer below is the one each asset is authored for, and `—` marks an asset with no recorded layer, so its ref's `layer` alone decides (the standalone preview plays every asset on `front` over a transparent base).

| Asset id | Label | Frames × ms | Loop | Layer |
|---|---|---|---|---|
| `vfx_slash_arc` | Slash Arc | 4 × 70 | yes | `front` — sweeping crescent blade arc for `attack`. |
| `vfx_slash_after` | Slash Afterimage | 3 × 60 | no | `front` — sharp dissipating trail that follows `vfx_slash_arc`. |
| `vfx_cast_charge` | Cast Charge | 5 × 90 | yes | `front` — swirling arcane orb and ring in front of the floating staff. |
| `vfx_cast_burst` | Cast Burst | 5 × 55 | no | `front` — radial burst flare forward from `weapon_float`. |
| `vfx_roll_ball` | Roll Ball | 4 × 80 | yes | `front` — motion-blur ring for `roll`. |
| `vfx_skid_dust` | Skid Dust | 4 × 70 | yes | `back` — ground puff trail for `skid`. |
| `vfx_arrow_shot` | Wind Arrow Trail | 4 × 60 | no | — |
| `vfx_dual_cross` | Twin Cross Slash | 4 × 55 | no | — |
| `vfx_exhaust_sweat` | Exhausted Sweat & Puff | 4 × 90 | yes | — |
| `vfx_heavy_smash` | Heavy Cleave Impact | 4 × 70 | no | — |
| `vfx_lance_thrust` | Piercing Lance Spiral | 4 × 55 | no | — |
| `vfx_punch_burst` | Quick Punch Impact | 4 × 55 | no | — |
| `vfx_sprint_legs` | Cartoon Speed-Legs Wheel | 4 × 80 | yes | — |
| `vfx_sprint_wind` | Cartoon Sprint Speed Lines | 4 × 70 | yes | — |
| `vfx_torch_flame_stk` | Sticker Torch Flame (No Outline) | 5 × 100 | yes | — |
| `vfx_silver_rapier_thrust` | Silver Mirror Rapier Thrust Jet | 4 × 55 | no | — |
| `vfx_silver_scythe_cleave` | Silver Crescent Scythe Cleave Wave | 4 × 70 | no | — |
| `vfx_silver_whip_arc` | Silver Centrifugal Whip Ribbon Arc | 4 × 65 | no | — |
| `vfx_silver_reabsorb` | Silver Reabsorb Filaments | 4 × 70 | yes | — |

`packages/viewer/assets/vfx-bank.json` is the byte-identical Viewer mirror.

`silver` genericization: the four `vfx_silver_*` ids are the genericized names of the legacy `vfx_mercury_*` ids. No shipped id or label contains `mercury`, and every `vfx_silver_*` label names `Silver`. The legacy names survive only as the left-hand side of `VFX_ID_ALIASES`, whose right-hand side maps to these four shipped ids; the resolver never consults the alias table, so a ref must name the `vfx_silver_*` bank key, and a legacy `vfx_mercury_*` `vfxId` matches no asset and yields no frame.

Torch variant: `vfx_torch_flame_stk` is the sticker/prop-flame torch variant. It alone carries two top-level metadata fields, `kind: 'sticker-prop-flame'` and `tags: ['sticker', 'prop-flame', 'torch', 'emissive']`. `VfxAsset` does not declare them, and neither `validateAsset` nor `parseVfxBank` reads them (both check the listed fields and pass anything else through), so they affect neither validation nor rendering; a consumer that needs the variant reads them from the bank entry. `packages/workspace/test/vfx-bank.test.ts` pins both `kind` and `tags`.

### Compatibility

- A bundle without `vfxBank` and without `vfxRefs`, and a bundle whose VFX is disabled (`showVfx: false` or `show-vfx="false"`), produce byte-identical RGBA to the pre-VFX compositor, player and `<pxs-rig>`, for raw and RLE bundles alike, under the default layer order and under custom `zOrder` values.
- The runtime stays synchronous, deterministic, DOM-free and dependency-free; the only VFX encoding is `rle-b64/1`.
- `ActionVfxRef` mirrors the optional `anchor` and `offset` fields of `VfxRef`; `DEFAULT_Z_ORDER` is unchanged. `VFX_ID_ALIASES` remains data only: its four `vfx_mercury_*` → `vfx_silver_*` mappings are owned by the taxonomy spec, and each target is a shipped asset (see Shipped assets).
- The cache changes no output: a repeated composition of one bank object is pixel-identical to its first composition, and a bundle without a bank or refs returns before any validation, so it never reaches the cache.

## Invariants

- Bundles without `vfxBank`/`vfxRefs` and bundles with VFX disabled render byte-identical RGBA at the compositor, player and `<pxs-rig>` levels, with the default layer order and with any custom `zOrder`.
- A VFX strip is a horizontal row-major strip: pixel `(x, y)` of frame `f` is `indices[y × width + f × cell + x]`, and every shipped frame matches its pinned SHA-256 hash under that read. Frame-major packing is never produced or accepted.
- Missing banks, refs or assets are a no-op; malformed banks, assets or refs throw before composition and are never partially drawn.
- One bank object is validated and its assets decoded once: repeated `resolveActiveVfx` and `composeRigFrame` calls with the same object neither revalidate an asset nor RLE-decode a strip, their output stays pixel-identical to the first composition, and a bank or asset that fails validation is never recorded as validated, so it throws on every call until the object validates. Ref validation, frame selection, mirroring and the index-to-LUT render run on every call.
- A ref is active on `triggerFrame` and `endFrame` inclusive; without `endFrame` it runs to the action's last frame. Looping assets wrap `mod frameCount`; non-looping assets hold their last frame.
- Only `L` and `W` are mirrored; `R`, `E`, `S` and `N` are not. A mirrored frame equals `mirrorRgbaX` of its canonical frame, VFX included.
- `back` VFX is drawn before the `zOrder` loop and is covered by every rig layer; `front` VFX is drawn before the unified outline, or after the loop when `zOrder` has no `outline` step, covers every rig layer and is covered only by that outline; `front` beats `back` regardless of ref order. A custom `zOrder` never changes these positions.
- VFX pixels are LUT-remapped palette indices: the transparent index stays transparent, no blending or anti-aliasing occurs, and `setPalette` recolors VFX and rig together.
- A VFX frame is centered on its anchor (cell center, socket or point) with `Math.round`, shifted by `offset`, then clipped to the cell; out-of-cell pixels are dropped, and a socket anchor missing from the frame skips that ref.
- `<pxs-rig>.frame` is exactly what `RigPlayer.renderFrame()` returns for the element's player at that moment, or `null` without a controller.
- The Viewer stage selects VFX frames through `vfxActionFrameIndex` with integer local frames (loop or clamp), and the standalone preview shows the runtime's composed `<pxs-rig>.frame`, never a Viewer-side decode of the asset.
- A Viewer bank load failure leaves `#vfx-toggle`, every `#vfx-gallery` button and `#vfx-preview-toggle` disabled with `aria-pressed="false"`, cancels the pending preview animation frame, pauses `#vfx-preview-rig` with `show-vfx="false"`, writes the unavailable labels on the toggle, the gallery-card badge, the preview toggle, `#vfx-preview`, `#vfx-preview-meta` and `#vfx-status`, and leaves the stage VFX-free.
- The 19 shipped ids are exactly the bank's key set, no `vfx_mercury_*` id ships, every standalone asset file deep-equals its bank entry, and the Viewer mirror is byte-identical to the workspace bank.
- Runtime resolution touches no DOM API and adds no dependency.
- The Viewer never edits shipped rig or action data; it attaches the bank to `#vfx-preview-rig` through `vfxBank` and toggles VFX through `show-vfx`.

## Where it lives

- `packages/runtime/src/vfx-types.ts` — `VfxLayer`, `VfxSemanticGroup`, `VfxIndexedSprite`, `VfxAsset`, `VfxBank`, `VfxRef`, `ResolvedVfxFrame`.
- `packages/runtime/src/vfx-player.ts` — `resolveActiveVfx`: bank, asset and ref validation, frame selection, mirroring; the `validatedBanks` and `decodedAssetIndices` caches and `getCachedVfxIndices`, their accessor for the compositor.
- `packages/runtime/src/rig-types.ts` — `RigCharacterBundle.vfxBank`, `RigCharacterBundle.showVfx`.
- `packages/runtime/src/rig-compositor.ts` — the VFX fields on `ComposeOptions`, `drawVfx` before the `zOrder` loop and inside the `outline` step, `sliceCellFrame` (the runtime row-major frame reader), LUT application, anchoring and clipping, and the optional `cachedIndices` argument of `renderIndexedSprite` (passed for VFX, omitted by every other caller).
- `packages/runtime/src/rig-player.ts` — `RigPlayer.setVfxBank`, `RigPlayer.setShowVfx`, the `slotOverrides.vfx[actionId]` / `taxonomy.vfxRefs` ref lookup and the `bundle.showVfx` default.
- `packages/runtime/src/index.ts` — public exports of everything above except the cache internals: `getCachedVfxIndices` and the two `WeakMap`s stay internal to the runtime package.
- `packages/runtime/src/action-taxonomy.ts` — `ActionVfxRef` (including optional `anchor` and `offset`) and `VFX_ID_ALIASES`.
- `packages/render-canvas2d/src/rig-element.ts` — the `show-vfx`, `src` and `vfx-src` observed attributes (`loadVfxFromSrc`, `loadRigFromSrc`), `pxs-load`/`pxs-error` dispatch, `vfxBank` restoration on failed render validation, the `showVfx`, `vfxBank`, `controller`, `player`, `rig` and `frame` properties, and immediate paused redraws.
- `packages/render-canvas2d/src/rig-renderer.ts` — `RigControllerOptions.vfxBank`, `RigControllerOptions.showVfx`.
- `packages/workspace/vfx/vfx-bank.json`, `packages/workspace/vfx/<id>.json` — the 19 row-major assets, one standalone file per id, and their bank.
- `packages/viewer/assets/vfx-bank.json` — the static Viewer mirror of the workspace bank.
- `packages/viewer/assets/app.js` — `VFX_BANK_URL`, `parseVfxBank`, `fetchVfxBank`, `vfxGalleryItems`, `vfxToggleState`, `applyVfxUnavailableState`, `vfxActionFrameIndex`, `vfxPreviewFrameIndex`, `vfxPreviewBundle`, `vfxStageAnchorPosition` (the stage's cell-to-viewport anchor mapping), `sliceFrame` (the Viewer row-major frame reader shared by the stage and the gallery), the stage `drawVfx` with its cell-rectangle clip, and `drawVfxPreview`, which mirrors `#vfx-preview-rig.frame` into `#vfx-preview`.
- `packages/viewer/assets/index.html`, `packages/viewer/assets/styles.css` — `#vfx-toggle`, `#vfx-gallery`, `#vfx-preview-rig`, `#vfx-preview`, `#vfx-preview-toggle`, `#vfx-preview-meta`, `#vfx-status`, the rule that hides the preview rig's own canvas, and the shared `.btn:disabled` rule that presents the unavailable toggles.
- `packages/runtime/test/vfx-player.test.ts`, `packages/runtime/test/rig-compositor.test.ts`, `packages/runtime/test/rig-player.test.ts` — resolver, composition (including the custom `zOrder` regression), player and legacy RGBA identity, plus the cache: validated-asset and decoded-index reuse for one bank object, no recording of a failed first-use validation, the compositor's cached-index consumption and its malformed first-use throw.
- `packages/render-canvas2d/test/vfx-adapter.test.ts`, `packages/render-canvas2d/test/rig-adapter.test.ts` — the `frame` getter, `show-vfx`, `vfxBank`, `RigController` VFX options and non-VFX RGBA identity.
- `packages/viewer/test/viewer-assets.test.ts` — bank fetch/parse, gallery, toggle state, `applyVfxUnavailableState`, `vfxPreviewBundle`, `vfxActionFrameIndex`, `vfxPreviewFrameIndex`, `vfxStageAnchorPosition`, the VFX DOM.
- `packages/workspace/test/vfx-bank.test.ts` — 19-asset validation against `REQUIRED_IDS` (exact id set, no `mercury`, `Silver` labels, torch `kind`/`tags`), the row-major packing regression (`VFX frames are packed as horizontal row-major cells`, `EXPECTED_FRAME_HASHES` for every frame of all 19), mirror parity.

### Proof commands

```sh
node --test packages/runtime/test/vfx-player.test.ts packages/runtime/test/rig-compositor.test.ts packages/runtime/test/rig-player.test.ts
node --test packages/render-canvas2d/test/vfx-adapter.test.ts packages/render-canvas2d/test/rig-adapter.test.ts
node --test packages/viewer/test/viewer-assets.test.ts packages/workspace/test/vfx-bank.test.ts
pnpm run typecheck
pnpm run build
pnpm test
mstar lint .agents/specs --type specs --profile mstar
```

## Change obligations

A change to any of the following must update this page and the matching acceptance test in the same change:

- the `vfx-bank/1` or `vfx-asset/1` schema, the validation rules, the active-window bounds, frame selection or the `L`/`W` mirroring rule: `packages/runtime/test/vfx-player.test.ts`;
- the cache keying, what a successful validation records, the failed-validation behavior or `getCachedVfxIndices`: `packages/runtime/test/vfx-player.test.ts` and `packages/runtime/test/rig-compositor.test.ts`;
- back/front placement relative to the `zOrder` loop and the outline step, LUT application, anchoring, offset, rounding, clipping, the `cachedIndices` argument of `renderIndexedSprite` or the legacy RGBA identity: `packages/runtime/test/rig-compositor.test.ts` (including the custom `zOrder` regression) and `packages/runtime/test/rig-player.test.ts`;
- the `show-vfx` attribute, the `showVfx`, `vfxBank` or `frame` property, or the `RigController` VFX options: `packages/render-canvas2d/test/rig-adapter.test.ts` and `packages/render-canvas2d/test/vfx-adapter.test.ts`;
- the Viewer helpers (`VFX_BANK_URL`, `parseVfxBank`, `fetchVfxBank`, `vfxGalleryItems`, `vfxToggleState`, `applyVfxUnavailableState`, `vfxActionFrameIndex`, `vfxPreviewFrameIndex`, `vfxPreviewBundle`, `vfxStageAnchorPosition`), the `loadVfx` catch branch and the load-failure state it applies, the stage `drawVfx` placement and its cell-rectangle clip, the preview mirroring through `#vfx-preview-rig.frame`, or the `#vfx-toggle`, `#vfx-gallery`, `#vfx-preview-rig`, `#vfx-preview`, `#vfx-preview-toggle`, `#vfx-preview-meta`, `#vfx-status` elements: `packages/viewer/test/viewer-assets.test.ts`.

Adding, removing, re-encoding or renaming an asset must change the standalone JSON, `vfx-bank.json`, the Viewer mirror, `EXPECTED_FRAME_HASHES` in `packages/workspace/test/vfx-bank.test.ts`, the asset table above, `REQUIRED_IDS` in `packages/workspace/test/vfx-bank.test.ts` and `REQUIRED_VFX_IDS` in `packages/viewer/test/viewer-assets.test.ts` together, and must keep the row-major packing. The torch `kind` and `tags` are pinned by `packages/workspace/test/vfx-bank.test.ts`; `packages/viewer/test/viewer-assets.test.ts` pins `kind`. A change to `VFX_ID_ALIASES` belongs to the taxonomy spec. Never document an asset or a trigger pairing as shipped before its data exists.
