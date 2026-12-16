# Architecture: compiled character bank

## Scope

This page describes the implemented `CompiledCharacterBank` contract: Baked and Live pixel character banks, content and variant hashing, frame lookup and timeline agreement. Runtime stepping and Canvas2D presentation are described in [deterministic-runtime.md](deterministic-runtime.md).

## Current state

`@pxs-gen/pixel` exports `CompiledCharacterBank`, `BankVariant`, `BakedCharacter`, `BakedVariant`, `BankStats`, `BankError`, `contentHashOf`, `compileHashOf`, `bakeCharacter`, `BakedCharacterBank` and `LiveCharacterBank` from `packages/pixel/src/bank.ts` and `packages/pixel/src/live-bank.ts`.

- `CompiledCharacterBank` exposes `contentHash`, `compileHashes`, `getFrame(actionId, frameIndex, variant?)` and `getTimeline(actionId, variant?)`. Baked and Live share the internal `sampleCompiled` lookup, so action and frame-index validation cannot diverge.
- A variant is `{ facing?: DirectionId; hideEquipment?: boolean }`; an omitted variant behaves as `{}`. Frame selection outside the bank uses protocol `sampleClipState`; the bank is a pure `(actionId, frameIndex, variant) -> PixelFrame` table. Unknown variant throws `VARIANT_MISSING`; unknown action or out-of-range index throws `FRAME_MISSING`.
- `contentHashOf(bundle)` is canonical hashing of the whole bundle, independent of record key order and sensitive to any value change including display fields, equipment, style extension and authored events. `compileHashOf(contentHash, variant)` hashes `[contentHash, facing ?? null, hideEquipment === true]`.
- `bakeCharacter(bundle, variants)` deep-clones and deep-freezes the bundle, computes its content hash, compiles each requested variant with `compilePixelCharacter`, and returns `{ schema: 'pxs-gen/baked/1', contentHash, bundle, variants }`. `BakedCharacterBank` accepts baked data only, validates schema, content hash and every variant compile hash (`BAKED_MISMATCH`), and never references the compiler or performs compilation.
- `LiveCharacterBank(bundle, { maxEntries })` lazily compiles variants into an instance-local LRU keyed by `compileHash`, refreshing recency on hits and evicting the least-recently-used entry before inserting at capacity. `maxEntries` must be a positive integer (`MAX_ENTRIES`). `stats` returns a fresh snapshot of hits, misses, evictions, size and capacity. `setBundle` recomputes the content hash and clears the cache; bundles are otherwise treated as immutable.
- `compileHashes` lists all baked variants for Baked and a sorted snapshot of currently cached entries for Live; Live remains able to compile any variant on demand.
- `getTimeline(actionId, variant)` resolves protocol `resolveActionTimeline` for both banks. Equal bundles and variants therefore share timeline records as well as pixel output.
- Tracked bank fixtures are original synthetic data in `fixtures/character-bank.ts`.

## Invariants

- Baked and Live implement one interface and one shared frame lookup; neither imports runtime or renderer code.
- Bank content identity is canonical whole-bundle hashing; key reordering leaves hashes unchanged, while part, palette, style, facing, equipment or event changes alter them.
- Baked playback performs no compilation: construction validates data and serves precompiled frames.
- Live state is bounded by `maxEntries` per instance with no module-level cache or shared statistics.
- Baked and Live output parity means equal frame dimensions and equal decoded RGBA bytes over every action, frame index and variant, plus deep-equal timelines.
- The runtime supplies `sample().clip.frameIndex` and facing; the bank does not derive time or mutate frames.

## Where it lives

- Bank interfaces and Baked implementation: `packages/pixel/src/bank.ts`
- Live implementation: `packages/pixel/src/live-bank.ts`
- Public exports: `packages/pixel/src/index.ts`
- Canonical hashing and timelines: `packages/protocol/src/hash.ts`, `packages/protocol/src/timeline.ts`
- Fixtures: `fixtures/character-bank.ts`
- Tests: `packages/pixel/test/bank.test.ts`, `packages/pixel/test/live-bank.test.ts`, `packages/pixel/test/fixtures.ts`
- Decision rationale: `.agents/adr/implemented/architecture/2026-12-14-deterministic-runtime-actions-and-behavior-tree.md`, `.agents/adr/implemented/architecture/2026-12-14-single-core-npm-package-and-subpath-topology.md`

## Change obligations

A change to the bank interface, variant shape, hash inputs, Baked validation, Live eviction or `setBundle` behavior must update the bank tests and parity fixtures, this page and the relevant ADR. Adding serialized baked storage or a new variant dimension requires explicit validation and parity coverage in the same change.
