# ADR: Gated vertical-slice delivery with pre-freeze voxel proof and curated starter pack

Status: implemented — Slices A and B are complete; later slices remain gated on this frozen schema
Date: 2026-12-14
Archived: 2026-12-17 — superseded by pixel-only fixed 64x64 humanoid convergence
Superseded-by: .agents/adr/implemented/architecture/2026-12-17-pixel-only-fixed-64x64-humanoid-convergence.md

## Problem

A Pixel-only sequence would harden 2D assumptions before testing 3D, while bundling runtime, control plane, viewer and asset distribution into early milestones would make failures hard to isolate. Copying legacy assets without provenance would create licensing risk.

## Decision

Deliver five independently shippable slices. Slice A establishes the protocol, Pixel compiler and migration proof. Slice B proves the same core with a thin headless Voxel contract before schema freeze. Slices C/D/E add deterministic runtime and Canvas2D, behavior tree/control plane/viewer/skill, and real ecosystem renderers/plugins.

Each slice has an explicit exit gate. Schema 1.0 freezes only after the shared-media proof. Migration fidelity uses local live parity against a read-only legacy checkout; tracked fixtures are original synthetic data, and no legacy asset enters public history. Starter assets require a verified license manifest and exclude unproven legacy/IP assets.

## Alternatives considered

- Keep Voxel validation until the final phase: rejected because core leakage would force rewrites across runtime, tooling and skills.
- Require Three.js before shipping 2D: rejected because a headless transform/sampling proof answers the abstraction question at much lower cost.
- Open-source the whole legacy asset library: rejected because provenance and redistribution rights are unproven.
- Deliver all runtime/tooling features in one iteration: rejected because it hides the schema and migration failure modes behind a large integration blast radius.

## Consequences

- The early Voxel fixture is test tooling, not a public renderer; real 3D rendering remains Slice E.
- Public delivery requires clean-history review in addition to functional tests.
- The frozen schema gives later slices a stable contract, but changes to it must update the protocol spec, tests and ADR together.
- Starter-pack provenance remains a Slice D gate and is not waived by completing Slices A/B.
