# Architecture: Retained showcase assets

## Scope

Static showcase images retained under `docs/assets/` and their provenance metadata.

## Current state

The Batch 1 slim change removed the showcase generator scripts. `docs/assets/` retains the original PNG/GIF hero and character showcase images plus `showcase-provenance.json`. The Viewer loads bundle inputs in the browser and currently exposes an empty `SHOWCASE_ENTRIES` list until the Viewer rewrite.

## Invariants

- Retained showcase metadata records reference bundle and output hashes as static provenance.
- No generator or external service runs at runtime.

## Where it lives

- `docs/assets/`
- `packages/viewer/assets/showcase.js`

## Change obligations

Changes to showcase assets, provenance or Viewer showcase data must update this page and `README.md` in the same change.
