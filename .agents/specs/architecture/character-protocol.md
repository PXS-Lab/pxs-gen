# Architecture: Character protocol

## Scope

The public `pxs-gen/2.0` character bundle and typed action extension contracts.

## Current state

The protocol package exports frozen humanoid baseline data, the 28-action library, bundle and extension validation, canonical serialization and deterministic fallback utilities. Bundles are self-contained deltas; extension actions use `pxs-action-ext/2.0` and resolve through the locked pose/layer vocabulary.

## Invariants

- Bundles cannot override frozen sockets, anchors or default actions.
- Validation rejects unknown fields, malformed rasters and invalid references with stable JSON Pointer diagnostics.
- Canonical serialization and content hashing are deterministic.

## Where it lives

- `packages/protocol/src/v2/`
- `packages/protocol/src/v2-assets/`
- `docs/protocol-v2.md`

## Change obligations

Changes to schema fields, validation codes, baseline data or action definitions must update this page, protocol tests, assets, public docs and dependent package tests in the same change.