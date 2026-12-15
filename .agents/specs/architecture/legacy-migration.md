# Migration: PixelAlchemist adapter and parity

## Scope

This page describes the legacy-format migration adapter, original synthetic regression fixtures and opt-in local PixelAlchemist parity runner. It does not grant redistribution rights to PixelAlchemist assets.

## Current state

`packages/migration` converts legacy recipes, palettes, parts and animations into `CharacterBundle`. Legacy implicit routing is expanded explicitly in the adapter; core and Pixel never perform weapon-name fan-out.

- `attackOnly` becomes a structured visibility predicate; `hidesHair` becomes `hidesSlots`.
- Legacy standard/large anchors, motion scaling, ordered batches, clipping and outline styles map to namespaced 2D extensions and representations.
- Weapon `animationOverrides`, weapon-class fallback and sorted fan-out become explicit action maps, actions, clips and routing log entries.
- Matter is copied opaquely to `extensions['pxs.matter']`. PXS props return `part: null` and never enter a character bundle.
- Unsupported layer-group part overrides and non-weapon animation overrides fail closed instead of producing output the legacy oracle would not render.

Tracked fixtures under `packages/migration/fixtures/synthetic/` are four original synthetic recipes (`ember_scout`, `titan_golem`, `sticker_sprite`, `selout_dryad`) plus one synthetic prop (`prop_crate_synthetic.pxs.json`). Their goldens are regression snapshots, not independent fidelity evidence.

The live runner reads a local checkout only when `PIXELALCHEMIST_ROOT` is set. It skips cleanly when absent, discovers every recipe under `assets/recipes` by default, lets `PXS_LIVE_RECIPES` (comma-separated recipe ids) override that selection, refuses a dirty legacy tree, blocks chemistry and `node_modules` resolutions, and writes golden/report output only inside the gitignored `.mstar/` tree, defaulting to `.mstar/live-parity/` and overridable via `PXS_LIVE_OUTPUT_DIR` within `.mstar/`.

## Invariants

- No PixelAlchemist asset blob, character-specific grid or copied asset file enters tracked repository content.
- Live parity is opt-in and read-only toward PixelAlchemist.
- Product and oracle graphs load zero chemistry modules.
- The live runner discovers all recipes by default and the operator may narrow the run with `PXS_LIVE_RECIPES`, but local acceptance must include the five required recipes — `edward_elric`, `base_boss_large`, `sticker_hero_torch`, `vera` (with weapon `weapon_vera_quicksilver_lantern`) and `knight` — plus `prop_barrel`. This is a local operator check against a PixelAlchemist checkout; the tracked synthetic fixtures only pin adapter regressions.
- Matter passthrough is judged by structural/byte equality, not JavaScript object identity.
- Golden hashes must not be updated to hide a behavioral mismatch.

## Where it lives

- Adapter: `packages/migration/src/migrate.ts`
- Fixture loader: `packages/migration/src/legacy.ts`
- Synthetic fixtures: `packages/migration/fixtures/synthetic/`
- Live runner: `packages/migration/test/live-parity.ts`
- Local reports: `.mstar/live-parity/` by default, overridable within `.mstar/` via `PXS_LIVE_OUTPUT_DIR` (gitignored)

## Change obligations

Changes to legacy mapping, fixture provenance, live-runner safety or parity scope must update this page, synthetic semantic tests and the local live-parity evidence in the same change. New tracked assets must be original and provenance-reviewed.
