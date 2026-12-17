# Architecture: Typed action extensions

## Scope

The shipped extension model for user-defined actions.

## Current state

Action extensions use `pxs-action-ext/2.0`, validate against locked layers and pose vocabulary, and compile after preset actions in lexicographic id order. The Viewer merges embedded, dropped and `extensions/*.json` sources deterministically.

## Invariants

- Extension ids cannot collide with presets or each other.
- Frames use closed pose ids, bounded durations/offsets and known layer subsets.
- Deterministic fallback covers unavailable part poses without hiding diagnostics.

## Where it lives

- `packages/protocol/src/v2/`
- `packages/viewer/assets/loaders.js`
- `docs/protocol-v2.md`

## Change obligations

Changes to extension schema, merge order or fallback behavior must update this page, protocol/Viewer tests and the protocol guide in the same change.