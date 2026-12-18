# Architecture: Typed action extensions

## Scope

The shipped extension model for custom actions.

## Current state

Extensions use `pxs-action-ext/2.0`, validate against the locked layer and pose vocabulary, and compile after preset actions in lexicographic id order. The Viewer merges embedded, dropped and `extensions/*.json` sources deterministically, up to eight extensions.

## Invariants

- Extension ids cannot collide with presets or with each other.
- Frames use closed pose ids, bounded durations/offsets and known layer subsets.
- Deterministic fallback covers unavailable part poses without hiding diagnostics.

## Where it lives

- `packages/protocol/src/v2/types.ts`, `packages/protocol/src/v2/validate.ts`, `packages/protocol/src/v2/fallback.ts`
- `packages/viewer/assets/loaders.js`

## Change obligations

Changes to extension schema, merge order or fallback behavior must update this page, protocol/Viewer tests and `README.md` in the same change.
