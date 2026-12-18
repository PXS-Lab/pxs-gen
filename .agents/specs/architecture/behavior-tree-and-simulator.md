# Architecture: Deterministic playback simulation

## Scope

Deterministic playback runtime and the `pxs-gen simulate` command.

## Current state

`@pxs-gen/runtime` plays ordered compiled frames through `createV2Playback`. `pxs-gen simulate` samples a workspace or bundle for a fixed tick count and prints frame samples and transitions. No decision-tree editor or external simulation runtime is shipped.

## Invariants

- Action order is the 28 preset actions first, then extension ids sorted lexicographically.
- Sampling and speed changes are deterministic for equal compiled inputs (default `dt` 16 ms, speed 1).
- Simulation reads only compiled frames and never uses wall-clock time or network resources.

## Where it lives

- `packages/runtime/src/v2.ts`
- `packages/cli/src/simulate.ts`, `packages/cli/src/cli.ts`
- `packages/runtime/test/v2.test.ts`, `packages/render-canvas2d/test/renderer.test.ts`

## Change obligations

Changes to playback order, simulation output or sampling must update this page, runtime/CLI tests and `README.md` in the same change.
