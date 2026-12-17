# Architecture: Deterministic playback simulation

## Scope

The current deterministic playback and simulation surface for pxs-gen/2.0 characters.

## Current state

`@pxs-gen/runtime` provides ordered action playback from compiled frames. `pxs-gen simulate` runs deterministic sampling for a bundle or workspace and prints frame samples and transition events; there is no separate decision-tree editor or runtime package in the shipped product.

## Invariants

- Playback order is preset actions first, then extension ids.
- Sampling and speed changes are deterministic for equal inputs and seeds.
- Simulation consumes only compiled 2.0 frames and never reads wall-clock time.

## Where it lives

- `packages/runtime/src/`
- `packages/cli/src/simulate.ts`
- `packages/cli/test/simulate.test.ts`

## Change obligations

Changes to playback order, simulation output or runtime sampling must update this page, runtime/CLI tests and the public protocol guide in the same change.