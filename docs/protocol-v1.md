# pxs-gen 1.0 Protocol Contract

Status: **stable** (`SCHEMA_VERSION = 'pxs-gen/1.0'`, `SCHEMA_STATUS = 'stable'`).

The schema is frozen only after one deep-frozen `SHARED_BUNDLE` drives both the DOM-free
Pixel compiler and the headless voxel fixture with identical `ClipState` and an unchanged
bundle hash. The freeze report (`packages/voxel-fixture/test/freeze-report.ts`) prints the
shared bundle, Pixel and Voxel hashes and verifies this document states the exact schema
identifier:

```ts
schemaVersion: 'pxs-gen/1.0'
```

## Core bundle contract

`CharacterBundle` is flat and is the only compiler input:

```ts
export interface CharacterBundle {
  schemaVersion: 'pxs-gen/1.0';
  id: string;
  rig: RigArchetype;
  palette: MaterialPalette;
  parts: Record<string, PartAsset>;
  actions: Record<string, ActionSpec>;
  clips: Record<string, ClipSpec>;
  equipment: Record<string, string>;
  actionMap?: Record<string, string>;
}
```

- **Coordinate contract:** `CANONICAL_COORDINATE_CONTRACT` fixes the Rig-Local canonical
  space as right-handed, `+x` forward, `+y` up, origin at the feet, unit
  `reference_height`. It carries no projection parameters.
- **Core types:** `Vec3`, `RGBA`, `DirectionId`, `CoordinateContract`, `FacingSpec`,
  `RigSocketDef`, `RigSlotDef`, `RigArchetype`, `MaterialSlotDef`, `MaterialPalette`,
  `PartVisibilityPredicate`, `PartAsset`, `ActionSpec`, `ClipSpec`, `ClipKeyframe`,
  `SocketChannelTransform`, `CharacterBundle`, `RenderStyleDescriptor`, `ClipState`,
  `ActionResolution`.
- **Core API:** `SCHEMA_VERSION`, `SCHEMA_STATUS`, `CANONICAL_COORDINATE_CONTRACT`,
  `validateBundle`, `ID_RE`, `BACKEND_CAPABILITIES`, `RENDER_STYLES`,
  `validateCapabilities`, `validateExtensions`, `registerExtensionValidator`, `verdictOf`,
  `BUILTIN_EXTENSION_NAMESPACES`, `resolveActionId`, `resolveClipId`, `sampleClipState`.

### Validation and routing

`validateBundle` is representation-agnostic and reports: `ID_SYNTAX`,
`RECORD_KEY_MISMATCH`, `REF_UNKNOWN`, `SOCKET_CYCLE`, `REF_MATERIAL`, `REF_FACING`,
`SLOT_REQUIRED`, `ROUTE_AMBIGUOUS_OVERRIDE`, `GRID_RECT`, `KEY_UNKNOWN`,
`EASING_UNSUPPORTED` and `SCHEMA_VERSION`. Unknown core fields are rejected with
`KEY_UNKNOWN`: backend data belongs under `representations` or `extensions`.

`validateCapabilities` checks backend fitness against `BACKEND_CAPABILITIES` and
`RENDER_STYLES`: `CAP_STYLE_BACKEND`, `CAP_MISSING_REPRESENTATION`,
`CAP_UNSUPPORTED_CHANNEL` and `CAP_MISSING_EXTENSION`. Declared backend channels are:

| Backend | Supported channels |
|---|---|
| `pxs-2d` | `translateXY`, `pose`, `partOverride`, `hidden` |
| `vox-3d` | `translateXY`, `translate3D`, `rotateEuler`, `scale3D`, `pose`, `partOverride`, `hidden` |

Routing is pure and media-agnostic. `resolveActionId` walks part `actionOverrides`
(highest slot `actionOverridePriority`, slot-name tie-break), then `actionMap`, then
`actions`. `resolveClipId` selects the most specific `clipRules` match. `sampleClipState`
is the single source of action/clip-derived state: it resolves the facing clip or base
clip, wraps looping clips, clamps non-looping clips, fills socket transform defaults and
returns `ClipState`. Both Pixel frames and Voxel samples expose the `ClipState` they were
built from.

## Extension and representation contract

Extensions live only in namespaced `extensions['pxs.*']` payloads. Validators check shape
and never execute behavior. Built-in namespaces are:

- `pxs.rig2d` (rig): `defaultProjection` (`cellWidth`, `cellHeight`, `groundY`,
  `pixelsPerUnit`), ordered `batches` (`RenderBatch2DDef`), optional `facingMirrors`.
- `pxs.shading2d` (palette): optional `ink`, `defaultOutlineStyle` and `slotRamps`.
- `pxs.pbr` (palette): optional `defaultShading` (`flat` or `pbr`), `silhouetteOutline`
  and per-slot `slotParams` (`roughness`, `metallic`, `emissive`).
- `pxs.rig3d` (rig): optional `transparentSortOrder`.
- `pxs.matter`: opaque JSON passthrough; core never reads or executes it.

Unknown extension namespaces are preserved: `unknown_preserved` is a warning in `lenient`
mode and an error in `strict` mode. Extension shape failures use `EXT_SHAPE`.

Backend geometry lives in opaque `representations` entries:

- `pxs-2d`: `anchor`, `symbols`, `grid`, optional `noOutline`, `squareBottomCorners` and
  `variants`; grids must be strictly rectangular (`GRID_RECT`).
- `vox-3d`: `pivot`, `voxelSize`, sparse `voxels` (`[x, y, z, materialSlot]`) and
  optional `variants`. The headless sampler composes parent-local rigid socket transforms
  with intrinsic XYZ Euler rotation, inherits poses on `inheritPose`, quantizes Rig-Local
  positions with `round(p / voxelSize)`, resolves cell winners by
  `transparentSortOrder` (later wins, unlisted parts by id), and applies PBR emissive only
  under `defaultShading: 'pbr'`. `silhouetteOutline` is renderer scope and ignored.

Core types contain zero 2D-only fields (`grid`, `anchor`, `symbols`, `outline`, ramps,
projection parameters, batches, clipping or mirror fields). Those keys exist only inside
`representations['pxs-2d']` or `pxs.rig2d`/`pxs.shading2d`.

## Cross-media proof

- `fixtures/shared-character.ts` exports the deep-frozen `SHARED_BUNDLE`, with both
  `pxs-2d` and `vox-3d` payloads on every equipped part and shared actions/clips.
- `packages/voxel-fixture` is a development-only headless fixture. Its `src` imports only
  `@pxs-gen/protocol` and Node built-ins; `@pxs-gen/pixel` is a test-only dependency.
- Pixel and Voxel consume the same bundle hash; the hash is equal before Pixel, after
  Pixel and after Voxel.
- No file under `packages/protocol/src` or `packages/voxel-fixture/src` imports Pixel, a
  DOM or canvas global, or `@pixel-engine/*`; `@pxs-gen/protocol` declares no runtime
  dependency.

## Explicit exclusions

This frozen contract excludes runtime/gameplay systems, a real renderer or Three.js, UI,
`.vox` ingestion, chemistry implementation, Slice C/D/E work, and any PixelAlchemist writes.
The voxel fixture is test/tooling proof only, not a public renderer package. Breaking the
frozen public core or extension contract requires a new schema version rather than an
in-place change to `pxs-gen/1.0`.
