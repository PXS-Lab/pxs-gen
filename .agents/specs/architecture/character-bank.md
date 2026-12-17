# Architecture: compiled character bank

## Scope

This page describes the `pxs-gen/2.0` pixel compiler surface in `@pxs-gen/pixel`: deterministic compilation of a `V2Bundle` into fixed 64×64 frames, structural diagnostics and pose coverage. Protocol types are described in [character-protocol.md](character-protocol.md); runtime playback and Canvas 2D presentation are described in [deterministic-runtime.md](deterministic-runtime.md).

## Current state

`@pxs-gen/pixel` exports `compileV2Bundle`, `compileV2Character`, `diagnoseV2Character` and the types `V2ActionFrames`, `V2Character`, `V2CompileOptions`, `V2Frame`, `PoseCoverage` and `StructuralDiagnostic`:

- `compileV2Character(bundle, { facing?: 'e' | 'w', hideEquipment?: boolean })` validates the bundle with `validateV2Bundle` (throwing `V2ValidationError` with issues on failure), resolves base/action fallback via `resolveV2Bundle`, composes frames at the fixed 64×64 canvas with `groundY: 50`, and returns a `V2Character`.
- A `V2Character` carries `contentHash`, `baseId: 'humanoid-64'`, `actionLib: '1.0.0'`, `canvas: 64`, `groundY: 50`, `frames` (action id → `{ loop, frames }`), `diagnostics` and `poseCoverage`. Each `V2Frame` has `actionId`, `frameIndex`, `width`, `height`, `durationMs`, `requestedPose`, `resolvedPose` and `rgba` (`Uint8ClampedArray`, 64×64×4).
- `compileV2Bundle` validates and resolves a bundle without returning a compiled character; `resolveV2Bundle` / `resolvePose` provide the deterministic fallback chain (`exact` → part → base → library) recorded in `poseCoverage`.
- `diagnoseV2Character` / diagnostics cover `EDGE_OVERFLOW`, `ANCHOR_DRIFT`, `LAYER_CLIPPING`, `DETACHED_LIMB`, `POSE_MISSING` and `EMPTY_FRAME`, each with `severity`, `actionId`, `frameIndex`, `path` and `details`.
- Compilation is deterministic: equal bundles and options produce identical `contentHash` and identical RGBA bytes for every action and frame.

## Invariants

- Compilation depends only on the validated bundle and compile options; no DOM, wall clock, `Math.random` or module-level mutable state.
- Every compiled frame is exactly 64×64 with four RGBA bytes per pixel; the base is `humanoid-64` with the `1.0.0` action library.
- `pixel` imports only protocol code and never imports runtime, renderer or tool packages.
- Equal bundles and options produce identical content hashes, frames, diagnostics and pose coverage.

## Where it lives

- Compiler: `packages/pixel/src/v2/compile.ts`, `packages/pixel/src/v2/composit.ts`, `packages/pixel/src/v2/diagnostics.ts`
- Supporting raster and palette modules: `packages/pixel/src/raster.ts`, `packages/pixel/src/ramp.ts`, `packages/pixel/src/outline.ts`
- Public exports: `packages/pixel/src/index.ts`
- Protocol resolution and hashing: `packages/protocol/src/v2/fallback.ts`, `packages/protocol/src/hash.ts`
- Tests: `packages/pixel/test/public-surface.test.ts`, `packages/pixel/test/v2/*.test.ts`

## Change obligations

A change to compilation, frame composition, diagnostics, fallback resolution or compile options must update the pixel tests, this page and the affected runtime/renderer tests.
