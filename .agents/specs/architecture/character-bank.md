# Architecture: Compiled character output

## Scope

The compiled character representation produced by the 2.0 pixel compiler and consumed by playback.

## Current state

`compileV2Character` returns an immutable compiled character with ordered frames, per-action loop metadata, diagnostics and a deterministic content hash. `writeBuild` writes canonical source to `character.json` and compiled frames/metadata to the separate `character.build.json` artifact; the artifact does not embed the bundle.

## Invariants

- Compiled output is immutable and deterministic for equal inputs.
- Frames use the fixed 64x64 canvas and carry action/frame identity.
- Diagnostics and content hashes are derived from the same compiled data.

## Where it lives

- `packages/pixel/src/v2/`
- `packages/workspace/src/build.ts`
- `docs/protocol-v2.md`

## Change obligations

Changes to compiled frame shape, build artifact fields or content hashing must update this page, compiler/build tests and the protocol guide in the same change.