# Architecture: Showcase generation

## Scope

Deterministic generation of hero and showcase assets from verified 2.0 bundles.

## Current state

`scripts/render-v2-showcase.ts` compiles the five example archetypes through `compileV2Character` and core `drawFrame`, then emits the hero PNG and five PNG/GIF sets with `docs/assets/showcase-provenance.json`. No external service or third-party asset is used.

## Invariants

- Generated assets are byte-identical across repeated local renders.
- Provenance records bundle and output SHA-256 hashes.
- Tests compare committed LFS pointer OIDs and decode freshly rendered temporary outputs.

## Where it lives

- `scripts/render-v2-showcase.ts`
- `docs/assets/`
- `scripts/render-v2-showcase.test.ts`

## Change obligations

Changes to bundle selection, rendering, asset format or provenance must update this page, generated assets, provenance and renderer tests in the same change.