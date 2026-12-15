# Protocol: cross-media character core

## Scope

This page describes the stable `pxs-gen/1.0` conceptual protocol, its validation and routing contracts, and the boundary between core concepts and backend payloads. Runtime execution, behavior trees, rendering and gameplay are outside this page.

## Current state

`CharacterBundle` is the flat compiler input: `schemaVersion`, `id`, `rig`, `palette`, `parts`, `actions`, `clips`, `equipment`, and optional `actionMap`.

- `RigArchetype` declares canonical Rig-Local sockets, slots and facing. The coordinate contract is right-handed, `+y` up, `+x` forward, feet origin, normalized to reference height.
- `MaterialSlotDef` carries only `baseColor`, optional tags and extensions. `MaterialPalette` is the semantic color source shared by 2D and 3D.
- `PartAsset` carries structured visibility, slot hiding, action overrides, per-part color overrides and opaque backend representations. Geometry is confined to `representations['pxs-2d']` or `representations['vox-3d']`.
- `ActionSpec` and `ClipSpec` describe semantic actions, deterministic routing and keyframes. Core contains no clock, FSM, combat values or implicit weapon naming.
- Backend capabilities declare supported channels. `pxs-2d` rejects non-zero rotation, non-unit scale and non-zero Z translation; `vox-3d` supports full 3D affine/TRS transforms through `translate3D`, `rotateEuler` and `scale3D`.
- One extension registry accepts any `ID_RE` namespace. Built-ins are `pxs.shading2d`, `pxs.rig2d`, `pxs.pbr`, `pxs.rig3d`, and opaque `pxs.matter`. Unknown namespaces are preserved, warned in lenient mode and rejected in strict mode. `registerExtensionValidator(namespace, validator, { replace: true })` lets a host explicitly replace a built-in or previously registered namespace validator without changing `verdictOf` or default duplicate-registration errors; `@pxs-gen/matter` uses this opt-in to register the structured `pxs.matter` validator, while core and unloaded hosts keep the opaque passthrough behavior.

Public APIs and exact field shapes are documented in `docs/protocol-v1.md`; executable contracts live in `packages/protocol/src/`.

## Invariants

- Core types and imports contain no 2D grid, pixel anchor, ramp, outline, projection or chemistry fields. `PartAsset.asymmetric.mirrorPolicy` is a core semantic declaration; `mirror2D` stays backend-only.
- Record keys equal asset ids; all ids match `ID_RE`.
- Socket, slot, material, action, clip, equipment and override references must resolve.
- Socket parent chains must be acyclic; keyframes, clip rules and extension payloads must have valid shapes.
- Action resolution is deterministic: equipped part overrides by slot priority, then `actionMap`, then asset actions. Clip rules rank by criteria tier: part tags + facing, then part tags, then facing, then unconditional; within a tier the first rule in array order wins.
- `sampleClipState` is the single source of action/clip-derived state for every backend.
- `pxs.matter` is never interpreted by protocol, Pixel or Voxel code; only an explicitly loaded optional package may replace the opaque validator with structured validation.

## Where it lives

- Core implementation: `packages/protocol/src/`
- Public API reference: `docs/protocol-v1.md`
- Shared-media fixture: `fixtures/shared-character.ts`
- Headless Voxel proof: `packages/voxel-fixture/`
- Decision rationale: `.agents/adr/implemented/architecture/2026-12-14-conceptual-character-protocol-and-extensions.md`

## Change obligations

A change to core fields, validation codes, routing, capabilities, extension namespaces or schema status must update `docs/protocol-v1.md`, the protocol tests, the shared-media fixture and this page in the same change. A change that alters the core/backend boundary requires a new or updated ADR.
