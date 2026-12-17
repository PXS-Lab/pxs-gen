# Protocol: cross-media character core

## Scope

This page describes the `pxs-gen/2.0` character protocol, its validation and pose-resolution contracts, and the boundary between core types and tooling payloads. Runtime execution, compilation, rendering and tooling are outside this page.

## Current state

A `V2Bundle` is the canonical `pxs-gen/2.0` input:

- Top-level fields: `schemaVersion: 'pxs-gen/2.0'`, `id`, `base: 'humanoid-64'`, `actionLib: '1.0.0'`, `palette`, `parts`, optional `vfxParts`, `vfx`, and `actionExtensions`.
- `V2Palette` carries `ramps` (named color ramps), `slotRamps` (slot-to-ramp references), optional `vfxRamps`, `outline` (`classic_ink` or `sel_out_unified`) and `ink`.
- `V2Part` carries `id`, `slot` (body or equipment slot, or `vfx`), `raster { default, poses? }` with grid and anchor per pose, plus optional `hidesSlots`, `attackOnly` and `vfxId`.
- `HUMANOID_64_BASE` fixes the 64×64 canvas, `groundY: 50`, body slots, equipment slots, layer groups, pose variants, anchors, protected joints and default ramps. `ACTION_LIBRARY` defines the `1.0.0` preset actions (`PRESET_ACTION_IDS`); `GENERIC_VFX_IDS` defines generic VFX ids.
- `ActionExtension` uses `schemaVersion: 'pxs-action-ext/2.0'` with `id`, `name`, `loop`, `frames` and optional `layers`.

Public functions:

- `validateV2Bundle(input)` returns `{ ok, issues }` with `V2Issue { code, severity, path, message }` using stable `V2_*` codes (`V2_SCHEMA_REQUIRED`, `V2_SCHEMA_UNSUPPORTED`, `V2_BASE_UNKNOWN`, `V2_ACTIONLIB_UNSUPPORTED`, `V2_FIELD_FORBIDDEN`, `V2_FIELD_MISSING`, `V2_ID_INVALID`, `V2_LIMIT_EXCEEDED`, `V2_SLOT_UNKNOWN`, `V2_PART_SLOT_MISMATCH`, `V2_PART_UNRESOLVED`, `V2_PART_DUPLICATE`, `V2_RASTER_INVALID`, `V2_ANCHOR_INVALID`, `V2_PALETTE_INVALID`, `V2_HIDE_INVALID`, `V2_VFX_UNKNOWN`, `V2_POSE_UNKNOWN`, `V2_ACTION_DUPLICATE`, `V2_ACTION_INVALID`, `V2_FRAME_INVALID`, `V2_LAYER_UNKNOWN`, `V2_POSE_MISSING`). `V2ValidationError` wraps error issues.
- `resolveV2Bundle(input)` validates and resolves bundles into actions, frames, parts and fallback choices; `resolvePose` resolves a requested pose through exact, part, base and library fallbacks.
- `validateActionExtension` validates custom action extensions against preset/extension ids.
- `canonicalHash` and `canonicalStringify` provide deterministic hashing/serialization; `V2_SCHEMA_VERSION` and `V2_ACTION_EXTENSION_SCHEMA_VERSION` export the schema strings.

## Invariants

- Schema, validation codes and resolution precedence remain stable and deterministic; equal input yields equal issues, resolution and hashes.
- Core protocol types and imports contain no DOM, filesystem, runtime, renderer or tool-package dependencies.
- Core types stay backend-agnostic: palette, raster, slots, equipment, VFX and action data are plain JSON values validated at the boundary.
- `resolveV2Bundle` never mutates its input and rejects invalid bundles with structured issues.

## Where it lives

- Types and constants: `packages/protocol/src/v2/types.ts`, `packages/protocol/src/v2/constants.ts`, `packages/protocol/src/v2/base.ts`, `packages/protocol/src/v2/actions.ts`
- Validation and resolution: `packages/protocol/src/v2/validate.ts`, `packages/protocol/src/v2/extensions.ts`, `packages/protocol/src/v2/fallback.ts`
- Public exports and helpers: `packages/protocol/src/index.ts`, `packages/protocol/src/hash.ts`, `packages/protocol/src/schema-version.ts`
- Provenance assets: `packages/protocol/src/v2-assets/`
- Tests: `packages/protocol/test/core-boundary.test.ts`, `packages/protocol/test/hash.test.ts`, `packages/protocol/test/public-surface.test.ts`, `packages/protocol/test/v2/*.test.ts`
- Decision rationale: `.agents/adr/implemented/architecture/2026-12-14-conceptual-character-protocol-and-extensions.md`

## Change obligations

A change to schema fields, validation codes, resolution precedence, constants or action-library behavior must update the protocol tests, this page and the ADR in the same change.
