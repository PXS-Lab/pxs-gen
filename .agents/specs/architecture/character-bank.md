# Architecture: Compiled character output

## Scope

Compiled character representation produced by the `pxs-gen/2.0` pixel compiler.

## Current state

`compileV2Character` returns immutable ordered frames, action loop metadata, diagnostics and a deterministic content hash. `writeBuild` writes canonical `character.json` and separate `character.build.json` (`pxs-gen/build/2.0`) without embedding the source bundle.

## Invariants

- Compiled output is immutable and deterministic for equal inputs on the fixed 64x64 canvas with `groundY = 50`.
- Frames carry action/frame identity; diagnostics and content hashes derive from the compiled data.

## Where it lives

- `packages/pixel/src/v2/compile.ts`, `packages/pixel/src/v2/composit.ts`
- `packages/workspace/src/build.ts`
- `packages/workspace/test/build.test.ts`

## Change obligations

Changes to frame shape, build artifact fields or content hashing must update this page and compiler/build tests in the same change.
