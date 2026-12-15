# Architecture: optional extension packages (voxel, render-pixi, matter)

## Scope

This page describes the optional ecosystem packages shipped under `packages/` outside the core `pxs-gen` dependency graph: `@pxs-gen/voxel` (Three.js voxel scene graph and MagicaVoxel `.vox` importer), `@pxs-gen/render-pixi` (PixiJS 2D adapter over the shared compiled bank and runtime loop), and `@pxs-gen/matter` (optional `pxs.matter` validator registration and runtime plugin). Core protocol, runtime, bank and Canvas2D contracts are described in [character-protocol.md](character-protocol.md), [deterministic-runtime.md](deterministic-runtime.md) and [character-bank.md](character-bank.md).

## Current state

### Package topology

Three independent optional workspaces extend the frozen core without entering the core `pxs-gen` package graph:

| Package | Dependencies | Purpose |
|---|---|---|
| `@pxs-gen/voxel` | `@pxs-gen/protocol`, `@pxs-gen/runtime`, `three`; dev `@types/three`, `@pxs-gen/voxel-fixture` | Deterministic voxel sampling aligned with `packages/voxel-fixture`, Three.js scene graph from `representations['vox-3d']`, `extensions['pxs.pbr']` and `extensions['pxs.rig3d']`, and MagicaVoxel version 150 `.vox` parsing/import |
| `@pxs-gen/render-pixi` | `@pxs-gen/pixel`, `@pxs-gen/runtime`, `@pxs-gen/render-canvas2d`, `pixi.js` | PixiJS 2D renderer adapter over `CompiledCharacterBank` (Baked and Live) and the shared `CharacterController` loop, with lazy/injectable Pixi surface binding |
| `@pxs-gen/matter` | `@pxs-gen/protocol`, `@pxs-gen/runtime` | Optional `pxs.matter` validator registration, deterministic matter state resolution and `RuntimePlugin` integration through `PluginRegistry` |

- All three packages are private, type module, with source export `".": "./src/index.ts"`, a package `tsconfig.json` extending `tsconfig.base.json`, and a `test` script using `node --test`.
- Root `package.json` remains `pxs-gen` with no runtime dependencies and exactly four exports (`./protocol`, `./pixel`, `./runtime`, `./render-canvas2d`); `tsconfig.build.json` includes exactly those four source trees. None of the optional packages is imported by core packages or added to the core package graph or tarball.

### `@pxs-gen/voxel`

Public surface (re-exported from `packages/voxel/src/index.ts`):

- `VoxError` (`code: 'VOX_INVALID' | 'VOX_UNSUPPORTED'`, `name === 'VoxError'`), `VOX_VERSION = 150`, `VOX_MAX_AXIS = 256`.
- `parseVox(bytes, { fallbackPalette? }) → VoxModel { size, voxels, palette }` parses binary MagicaVoxel version 150 `VOX `/`MAIN`/`SIZE`/`XYZI`/`RGBA` chunks with strict bounds/error checks. Stored RGBA entries 0..254 map to palette indices 1..255; stored entry 255 is ignored; `palette[0]` is always `[0,0,0,0]`. Without `RGBA`, a caller-supplied 256-entry `fallbackPalette` is required. Scene-graph chunks `PACK`/`nTRN`/`nGRP`/`nSHP` throw `VOX_UNSUPPORTED`; other chunk ids are skipped by declared size; duplicate coordinates keep first position/last colorIndex.
- `importVoxAsPart(bytes, options) → { part, paletteSlots }` validates options, maps color indices to material names (`materialByColorIndex` → `defaultMaterial` → `vox_<rrggbbaa>`), rejects conflicting colors for one material, and returns a `PartAsset` with `representations['vox-3d']` plus `MaterialSlotDef` palette slots that validate strictly when merged into a bundle.
- `sampleVoxelCharacter(bundle, actionId, elapsedMs, { facing?, hideEquipment?, equipment?, state? }) → VoxelSample { state, voxels, sampleSha256, order }` consumes `sampleClipState` and parent-local rigid socket hierarchy (`pivot`, `inheritTransform: full|position|none`, `inheritPose`, `motionScale`), `representations['vox-3d']` voxels/variants, visibility, `partOverride`/`hidden`, facing, `hideEquipment`, per-part `slotColorOverrides`, `extensions['pxs.pbr']` (flat/pbr emissive/shading) and `extensions['pxs.rig3d'].transparentSortOrder`; output positions/colors/hash match `packages/voxel-fixture` for equivalent inputs.
- `createVoxelScene({ bundle, facing?, hideEquipment? }) → VoxelScene { scene, sockets, parts, silhouetteOutline, update, updateFromRuntime, dispose }` builds a Three.js `Scene` with one `Group` per rig socket (`matrixAutoUpdate = false`, local matrix `inverse(parent.matrixWorld) * affineToMatrix4(socketTransform())`), one shared unit `BoxGeometry`, and one `InstancedMesh` per drawn `(slot, partId, material)` with `MeshStandardMaterial` parameters from `pxs.pbr`/overrides and `renderOrder` from draw order. `updateFromRuntime(runtime, options?)` reads only `runtime.sample()`/`snapshot().equipment`/`facing`; scene updates never mutate the bundle or change runtime hashes. `dispose()` is idempotent; methods after dispose throw `Error('voxel scene is disposed')`.
- The package exports no WebGL renderer helper and never constructs `WebGLRenderer`, so importing it in Node defines no DOM/WebGL globals and performs no top-level WebGL/canvas access. `silhouetteOutline` is exposed as an informational flag only in this slice.

### `@pxs-gen/render-pixi`

Public surface (re-exported from `packages/render-pixi/src/index.ts`):

- Re-exports `FrameScheduler`; exports `PixiFrameCallback`, `PixiTextureSurface { upload(frame), destroy() }`, `PixiAdapterOptions`, `PixiAdapterUpdateOptions`, `PixiCharacterAdapter { running, pendingFrames, mount, update, step, destroy }` and `mountPixiCharacter(options)`.
- The adapter owns exactly one `CharacterController` from `@pxs-gen/render-canvas2d` constructed with a forwarding `CompiledCharacterBank` (delegating `getFrame`/`getTimeline`, `contentHash`, `compileHashes` to the current bank) and an `onFrame` wrapper. It uploads non-null bank frames to the surface before invoking the callback; Baked and Live banks are byte-equal across actions/frames/variants and every upload is the bank's `getFrame(sample.actionId, sample.clip.frameIndex, resolvedVariant)` object.
- `mount()` is idempotent and delegates to `controller.start()`; `step(timestamp)` runs one frame; `update({ bank?, variant?, onFrame? })` swaps the forwarding target/variant/callback without rebuilding the controller or resetting the runtime clock; `destroy()` stops the controller, marks destroyed, calls `surface.destroy()` once, and is idempotent; after destroy `step` is a no-op and `mount`/`update` throw `Error('pixi adapter is destroyed')`.
- `createPixiCanvasSurface({ canvas, pixi?, antialias? })` lazily resolves `options.pixi ?? await import('pixi.js')` inside the function (no top-level `pixi.js` or DOM access), initializes a `PixiModule` application with `{ canvas, antialias: options.antialias ?? false, autoStart: false, width, height }`, uses one `BufferImageSource`/`Texture`/`Sprite` with `scaleMode 'nearest'` and anchor `(0, 0)`, reuses it for same-size uploads (`resource.set` + `source.update()`), rebuilds and resizes on dimension change, renders once per upload, and destroys idempotently.
- `packages/render-pixi/src` contains no static `pixi.js` import (dynamic import allowed only in `pixi-surface.ts`); the SSR import test runs in a clean Node process and proves zero DOM/WebGL globals and no `pixi.js` resolution.

### `@pxs-gen/matter`

Public surface (re-exported from `packages/matter/src/index.ts`):

- Schema/validator: `MatterSubstanceDef`, `PxsMatterSpec`, `MATTER_NAMESPACE = 'pxs.matter'`, `validateMatterPayload(payload, ctx?)` returning only `EXT_SHAPE` issues at `pxs.matter.<path>` for malformed known fields (`materials`, `default`, `bySlot`, and `MatterSubstanceDef` `ref`/`density`/`hardness`/`conductivity`/`traits`); `zones`, `note` and unknown fields remain opaque and legacy payloads validate with zero issues. `registerMatterExtension()` idempotently registers `validateMatterPayload` via protocol `registerExtensionValidator('pxs.matter', validateMatterPayload, { replace: true })`.
- Protocol additive capability: `RegisterExtensionValidatorOptions { replace?: boolean }` is an optional third argument to `registerExtensionValidator(namespace, validator, options?)`. Default/`{ replace: false }` keeps `ID_RE` enforcement and duplicate throws; `{ replace: true }` validates `ID_RE` and overwrites a built-in or previously registered validator, returning `void`; `verdictOf`, `BUILTIN_EXTENSION_NAMESPACES`, `validateExtensionNamespace`, `validateExtensions` and `validateBundle` semantics are unchanged. `validateBundle` never consults extension validators; only extension/capability validators observe the strict `pxs.matter` validator after explicit registration. Documented in `docs/protocol-v1.md`.
- Plugin: `MATTER_PLUGIN_ID = 'pxs.matter'`, `MatterPartState { partId, slot, substance, definition, source }`, `MatterTickState { tick, simTimeMs, actionId, parts, hash }`, `MatterPluginOptions { bundle, onState? }`, `resolveMatterState(bundle, snapshot)`, `createMatterPlugin(options) → RuntimePlugin`, `registerMatterPlugin(registry, options)`. Resolution iterates snapshot equipment sorted by slot, applies `bySlot[slot]` else `default`, resolves string `materials` refs (missing ref → `definition: null`) or inline definitions (`substance = ref ?? null`), skips parts without object matter payload, sorts parts by slot and hashes canonical `{ actionId, parts: [[slot, partId, substance, definition]] }`. The plugin has no vocabulary/onEvent and calls `onState` on each tick; no wall clock, RNG or module-level mutable state; separate runtimes produce equal hashes for equal inputs and equal state/event hashes to plugin-less runtimes.

### Core isolation proofs

- `test/no-chemistry.test.ts` scans core sources (`protocol`, `pixel`, `migration`, `runtime`, `render-canvas2d`) for legacy/chemistry/PixelAlchemist and optional-package/`three`/`pixi.js` specifiers, rejects forbidden URL path segments, runs a five-entry child process resolution probe asserting no forbidden resolutions, and includes a non-vacuity matcher check.
- `scripts/verify-external-consumer.ts` (run by `test/package-exports.test.ts`) asserts the packed tarball contains only `package.json`, `LICENSE`, `README.md` and `dist/**` with exactly the four core `dist/<subpath>/src/index.js` entries, no forbidden resolutions (including `matter`, `voxel`, `render-pixi`), rejects optional subpath imports (`pxs-gen/matter`, `pxs-gen/voxel`, `pxs-gen/render-pixi`) and `import('pxs-gen')`, and loads the four core entries without DOM globals.
- `test/slice-e-boundaries.test.ts` covers root manifest exports/dependencies/devDependencies/workspaces, `tsconfig.build.json` include, optional manifest metadata and dependency whitelists, parsed cross-package import isolation (including no optional package importing another, matter core-only imports, no PixelAlchemist/chemistry content), and absence of static `pixi.js` imports in `packages/render-pixi/src` with non-vacuity checks.
- `test/slice-d-boundaries.test.ts` remains unchanged and continues to guard core/tool-package boundaries.

## Invariants

- Core package graph, root manifest exports, `tsconfig.build.json` and published tarball remain exactly the four core subpaths; optional packages are never imported by core and import no other optional package.
- Voxel sampling and scene updates are deterministic and consume the unmodified protocol/runtime/bank contracts; they never mutate `CharacterBundle` or alter `Runtime` state/event hashes.
- `@pxs-gen/voxel` and `@pxs-gen/render-pixi` top-level imports are SSR-safe (zero DOM/WebGL globals); browser-only WebGL/PixiJS objects are constructed only inside explicit browser-called functions or injected surfaces.
- Core has zero chemistry or `pxs.matter` interpretation: protocol's built-in `pxs.matter` validator stays opaque until a host explicitly calls `registerMatterExtension()` with `{ replace: true }`; legacy opaque matter passes through unchanged.
- Matter plugin resolution is deterministic (fixed snapshot inputs, slot-sorted parts, `canonicalHash`), uses no wall clock/RNG/global state, and is optional.

## Where it lives

- Voxel: `packages/voxel/src/` (`vox.ts`, `transforms.ts`, `sample.ts`, `scene.ts`, `index.ts`), tests `packages/voxel/test/` (`vox`, `sample`, `scene`, `ssr-import`).
- Pixi adapter: `packages/render-pixi/src/` (`adapter.ts`, `pixi-surface.ts`, `index.ts`), tests `packages/render-pixi/test/` (`adapter`, `parity`, `pixi-surface`, `ssr-import`, `fakes`).
- Matter: `packages/matter/src/` (`schema.ts`, `plugin.ts`, `index.ts`), tests `packages/matter/test/` (`schema`, `plugin`).
- Protocol additive capability: `packages/protocol/src/extensions.ts`, `packages/protocol/test/core.test.ts`, `docs/protocol-v1.md`.
- Isolation proofs: `test/no-chemistry.test.ts`, `test/package-exports.test.ts`, `scripts/verify-external-consumer.ts`, `test/slice-e-boundaries.test.ts`.
- Decision rationale: `.agents/adr/implemented/architecture/2026-12-14-conceptual-character-protocol-and-extensions.md`, `.agents/adr/implemented/architecture/2026-12-14-single-core-npm-package-and-subpath-topology.md`, `.agents/adr/implemented/architecture/2026-12-14-vertical-slice-delivery-and-early-voxel-proof.md`.
- Commands: `npm run typecheck`, `npm run build`, `npm run verify:package`, per-package scoped `node --test` commands, and the root boundary tests listed above.

## Change obligations

A change to any optional package public surface, sampling/transform/material rules, `.vox` supported chunks, adapter lifecycle or lazy surface binding, `pxs.matter` schema/plugin resolution, protocol validator replacement semantics or isolation proofs must update the affected package tests, the root boundary/no-chemistry/package-exports proofs, `docs/protocol-v1.md` when protocol behavior or docs change, and this page in the same change. Adding an optional dependency or exporting it from core requires updating the manifest whitelists, boundary tests, packed-consumer proof and the single-core-package ADR.
