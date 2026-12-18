# Architecture: Character protocol

## Scope

The public `pxs-gen/2.0` character bundle and `pxs-action-ext/2.0` extension contracts.

## Current state

`@pxs-gen/protocol` exports frozen humanoid baseline data, the 28-action library, bundle and extension validation, canonical JSON serialization and hashing, and deterministic fallback utilities. Bundles are self-contained deltas; extension actions use the closed pose and layer vocabulary.

## Invariants

- Bundles cannot override rig geometry, slot anchors or preset actions.
- Validation rejects unknown fields, malformed rasters and invalid references with stable JSON Pointer diagnostics.
- Canonical serialization and content hashing are deterministic.

## Where it lives

- `packages/protocol/src/v2/`
- `packages/protocol/src/hash.ts`
- `packages/protocol/test/public-surface.test.ts`, `packages/protocol/test/hash.test.ts`

## Change obligations

Changes to schema fields, validation codes, frozen baseline data or action definitions must update this page, protocol tests and dependent package tests in the same change.
