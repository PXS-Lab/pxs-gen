# ADR: Gated vertical-slice delivery with pre-freeze voxel proof and curated starter pack

Status: proposed — orders implementation slices and provenance gates before starting Slice A
Date: 2026-12-14

## Problem

Sequencing `pxs-gen` as four consecutive Pixel-only phases before testing 3D Voxel abstraction in a final phase risks hardening 2D-specific assumptions across the schema, runtime, tooling, and Skill—turning Voxel support into a breaking rewrite. At the same time, bundling migration parity, autonomous behavior trees, visual authoring, and AI character generation into early milestones creates an unmanageable integration blast radius, and bundling `PixelAlchemist` assets directly without provenance verification risks licensing violations.

## Proposal

Execute delivery as **five independently shippable, gate-driven vertical slices**, moving a thin headless Voxel abstraction proof **ahead of Schema freeze**, and curating a minimal provenance-audited starter pack:

1. **Slice A — 2D Kernel & Migration Proof**: Build `pxs-gen/protocol` (draft), `pxs-gen/pixel` compiler/atlas packer, and the `PixelAlchemist` migration adapter (explicitly mapping `attackOnly`, `hidesHair`, weapon `actionOverrides`, `large` rigs, `sel_out_unified`, and `extensions['pxs.matter']` passthrough; legacy naming fan-out lives solely in this adapter). Exit gate: pixel-exact golden PNG parity on representative migrated characters with zero chemistry dependencies loaded.
2. **Slice B — Headless Voxel Abstraction Proof (Schema Freeze Gate)**: Build a minimal headless `vox-3d` fixture (no Three.js renderer; purely contract validation, parent-local rigid socket transforms, `pxs.pbr`/`pxs.rig3d` extensions, and mock voxel sampling). Exit gate: one shared `RigArchetype + ActionSpec + ClipSpec` drives both Pixel and Voxel fixtures with zero 2D-only fields in core; freeze the initial stable protocol schema.
3. **Slice C — Deterministic Runtime & Canvas2D**: Implement `pxs-gen/runtime` (slots, action state machine, deterministic clock/events, plugins; excluding BT sandbox), `pxs-gen/render-canvas2d` (Baked/Live parity, bounded LRU cache, `<pxs-character>`), unified `pxs-gen` package build, and React/Vue examples. Exit gate: Baked/Live frame-hash parity, frame-rate/stall-invariant event hashes, and clean external `npm install` + SSR/StrictMode checks.
4. **Slice D — Behavior Tree, Control Plane, Viewer & Skill**: Implement deterministic `BehaviorTreeRunner` + headless `simulate`, transactional `@pxs-gen/cli` and `@pxs-gen/mcp`, read-only `@pxs-gen/viewer` (including BT sandbox), `skills/pxs-character-gen`, and a minimal curated `starter-humanoid` fixture pack (one rig, one documented palette, basic slot/clipping demo parts, core actions, one BT example) backed by a verified `LICENSE-MANIFEST.json` (excluding `PixelAlchemist`-named characters and alchemy assets). Exit gate: an external Agent creates a new character from scratch using only the Skill and CLI/MCP, passing `--strict` validation, BT simulation, and standalone page playback.
5. **Slice E — 3D Renderer & Optional Extensions**: Implement `@pxs-gen/voxel` (Three.js + `.vox` ingest), `@pxs-gen/render-pixi`, and optional `@pxs-gen/matter`. Exit gate: live 3D voxel rendering shares the same character bundle and BT runtime with 2D Pixel.

## Alternatives considered

- **Keep Voxel validation at the very end (Phase 5)**: Rejected because any core schema leakage discovered after CLI/MCP/Skill completion would require breaking protocol changes across every package.
- **Require full Three.js Voxel rendering before shipping 2D Pixel**: Rejected because a full 3D renderer is unnecessary to verify coordinate, transform, material, and action abstractions; a thin headless fixture gives early proof at minimal cost.
- **Open-source the entire `PixelAlchemist` asset library as starter templates**: Rejected due to unproven third-party asset provenance and game-specific alchemy coupling.

## Acceptance criteria

- Each slice has a runnable verification artifact and an explicit exit gate documented before starting the next slice.
- Slice B completes and proves zero 2D leakage in core types before the initial stable schema is frozen.
- Every asset in the `starter-humanoid` pack is accounted for in `LICENSE-MANIFEST.json` with verified redistribution rights.

## Risks

- **Slice B reveals a core abstraction flaw**: While inconvenient, catching it in Slice B avoids rewriting Slices C–D. Mitigation: keep Slice A protocol types marked draft until Slice B passes.
- **Starter asset provenance delays Slice D**: Mitigation: author clean minimal geometric/pixel starter parts directly under the repository license if any existing `PixelAlchemist` asset lacks clear attribution.
