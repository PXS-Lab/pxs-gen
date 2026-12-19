# ADR: Pixel-only fixed 64x64 humanoid convergence (pxs-gen/2.0)

Status: implemented — the protocol, compiler, runtime, Viewer, authoring surfaces and release topology now converge on one fixed pixel humanoid baseline
Archived: 2026-12-19 — superseded by NB3-Rig Plan-3 multi-layer architecture
Superseded-by: .agents/adr/implemented/architecture/2026-12-19-nb3-rig-live2d-layered-pipeline.md
Date: 2026-12-17
Supersedes: .agents/adr/archived/architecture/2026-12-14-conceptual-character-protocol-and-extensions.md
Supersedes: .agents/adr/archived/architecture/2026-12-14-deterministic-runtime-actions-and-behavior-tree.md
Supersedes: .agents/adr/archived/architecture/2026-12-14-agent-control-plane-lightweight-viewer-and-skill-gates.md
Supersedes: .agents/adr/archived/architecture/2026-12-14-vertical-slice-delivery-and-early-voxel-proof.md
Supersedes: .agents/adr/archived/architecture/2026-12-16-tri-source-procedural-pixel-voxel-studio.md

## Problem

Unconstrained rig/clip/tier authoring and the Voxel/Bakery/craft multi-tier surface produced broken generated animations, large non-core maintenance cost and no single reliable baseline. Creators needed a governed Pixel-only protocol whose baseline anatomy and action suite stay immutable while bundles vary only bounded deltas; users also needed immediate drag-and-drop inspection and proof that diverse archetypes animate correctly on first drop.

## Decision

`pxs-gen/2.0` locks one immutable `humanoid-64` 64x64 Pixel baseline (`groundY = 50`, ~24px standing humanoid, 5 body + 8 equipment + VFX slots, 14 pose variants, 10-pass compositor) and one version-pinned 28-action generic library. Character bundles declare `schemaVersion: "pxs-gen/2.0"`, `base`, `actionLib`, palette/ramps, bounded part/equipment deltas and optional typed `pxs-action-ext/2.0` extensions; they cannot redefine sockets, anchors, core clips or default actions. Extensions validate against the locked vocabulary and fall back deterministically.

The deliverable is split into a zero-DOM/dependency-free deterministic core (`@pxs-gen/protocol`, `pixel`, `runtime`, `render-canvas2d`), a transactional fixed-single-file workspace, exactly eight CLI commands and seven MCP tools, a Skill centered on the delta workflow, and a token-free static/CLI drag-and-drop Viewer with loaders, 28-action deck, auto-cycle QA, whitebox comparison, guides/overflow, slot try-on and diagnostics. A five-archetype original MIT pack proves 0/28 structural breaks, zero overflow frames, `<500ms` drop timing and neutral-palette blind distinctness >=4/5; docs, showcase assets, package metadata and release verification describe only these shipped capabilities.

All Voxel, Bakery, craft, multi-tier templates, 3D/SDF/PBR/behavior-tree and obsolete aesthetic-POC code/assets are deleted rather than shimmed. Publishable topology is the root `pxs-gen` core plus `@pxs-gen/cli` and `@pxs-gen/mcp` with source-derived metadata and strict package/browser verification.

## Alternatives considered

- Keep the multi-tier Pixel/Voxel studio and tighten validation: rejected because unconstrained rigs/clips/tiers remained the source of broken animations and carried large non-core LOC/assets.
- Keep Voxel/Bakery behind optional packages: rejected because core and release/dependency boundaries would preserve large maintenance and unclear product definition; the owner required deletion.
- Allow bundles to override sockets/anchors/core actions: rejected because it re-creates unconstrained rig authoring and prevents a reliable Viewer/QA baseline.
- Ship a read-only server-bound Viewer requiring a workspace token: rejected because the product needs standalone client-side drag-and-drop first; static and CLI modes share token-free assets.
- Validate distinctness from full-color renders: rejected because palette differences can mask silhouette similarity; the accepted proof uses one common neutral palette and fresh independent scores.

## Consequences

- Packages/*/src surface and assets shrink sharply; legacy Voxel/Bakery/craft dependencies and multi-tier artifacts are removed, and release/CI topology covers only the three-package/two-tool layout.
- Every new action enters through a library revision/repository PR; user extension actions must pass typed extension validation and fallback coverage.
- Workspace and Viewer boundaries become security/correctness invariants: fixed `character.json` transactions, non-mutating preview with pending-recovery reporting, safe ZIP/drop parsing and build-output path guards.
- Future baseline changes require changing frozen library data and updating protocol docs, tests, Viewer proof and release artifacts together; changes outside the frozen baseline must stay in validated bundle deltas/extensions.
