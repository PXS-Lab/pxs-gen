# Architecture: pxs-gen/2.0 fixed 64x64 pixel humanoid platform

## Scope

This page describes the current `pxs-gen/2.0` runtime and authoring platform: the fixed-canvas protocol, immutable humanoid baseline, pixel compiler, deterministic runtime, authoring workspace, Viewer, CLI/MCP/Skill surface, five example archetypes, release topology and proof gates. It excludes historical `pxs-gen/1.0`, Voxel/Bakery/multi-tier flows and third-party asset licensing research.

## Current state

- **Protocol core.** `@pxs-gen/protocol` exports `pxs-gen/2.0` bundle validation, closed `pxs-action-ext/2.0` extensions, frozen `humanoid-64` base data, the pinned 28-action library and deterministic fallback/validation utilities. Canvas size is fixed at 64×64 with `groundY = 50`; bundles are self-contained delta records (palette/ramps, bounded slot parts, equipment, optional VFX/extensions) and cannot override rig geometry, anchors or default actions.
- **Anatomy and compositing.** `@pxs-gen/pixel` compiles delta bundles through a fixed 5 body + 8 equipment + VFX slot model, 14 pose variants and a deterministic 10-pass painter order. It returns immutable frames with structural diagnostics and deterministic content hashes.
- **Runtime and rendering.** `@pxs-gen/runtime` provides ordered action playback (presets first, then extension ids) with deterministic stepping and loop metadata. `@pxs-gen/render-canvas2d` provides `drawFrame`, `drawFrameComposite` (core RGBA alpha compositing with one pixel write), controller loop scheduling and the React/Vue element adapter. Core packages remain zero-DOM, zero third-party runtime dependencies and deterministic.
- **Authoring workspace.** `@pxs-gen/workspace` manages a single tracked `character.json` with journaled/transactional writes, checkpoint/undo and previews. Init creates `checkpoint-1`; later checkpoints use the new committed revision (`checkpoint-<newRevision>`) and never overwrite prior snapshots. `previewWorkspaceReadOnly` / `pxs_preview` do not write workspace state, create `.pxs-gen`, or recover pending journals; they report `RECOVERY_REQUIRED` instead. Standalone `character.json` directories preview at logical revision 1.
- **Authoring surfaces.** `@pxs-gen/cli` exposes exactly eight commands (`init`, `validate`, `simulate`, `render`, `build`, `checkpoint`, `undo`, `preview`); `@pxs-gen/mcp` exposes exactly seven tools (`pxs_init`, `pxs_validate`, `pxs_render`, `pxs_build`, `pxs_checkpoint`, `pxs_undo`, `pxs_preview`). The `pxs-character-gen` Skill teaches the delta-only workflow and Viewer drop/preview path.
- **Viewer.** `@pxs-gen/viewer` provides a token-free static loopback server plus client-side loaders/UI: JSON, folder, ZIP and extension drops, 28-action deck, playback controls, auto-cycle QA, whitebox onion-skin/side-by-side comparison, guides/overflow indicators, slot/VFX try-on and diagnostics/pose coverage. ZIP intake enforces path/size/method/CRC safety; native drops capture all items synchronously; eight pending extensions plus one character is valid.
- **Archetypes and showcase.** Five original MIT bundles live under `examples/characters/{knight,mage,rogue,engineer,archer}` with per-file `sourceKind: original` manifests. They compile 28/28 actions with zero broken/overflow frames; neutral-palette blind distinctness is 4.9/5 mean with 10/10 pairs ≥4. Showcase hero/PNG/GIF assets and provenance live under `docs/assets/` and are generated deterministically from compiled bundles.
- **Release topology.** Root `pxs-gen` exports the four core subpaths; `@pxs-gen/cli` and `@pxs-gen/mcp` are companion packages. Release staging derives descriptions/keywords from each source manifest and verifies staged/tarball manifests, browser specifier allowlists, Viewer asset freshness and three-tarball topology. `docs/protocol-v2.md` is the public contract guide; `README.md`, `README.zh-CN.md` and `skills/pxs-character-gen/SKILL.md` describe shipped commands only.

## Invariants

- Core packages import no DOM/global browser APIs, no legacy Voxel/Bakery/craft/tier modules and no third-party runtime dependencies; emitted core builds are deterministic.
- `humanoid-64` geometry, slot anchors, 14 pose ids, 10 pass order, action library version and 28 preset definitions are immutable library data; bundles vary only validated deltas.
- Compiled frames, diagnostic pointers, content hashes and playback sampling are deterministic for equal inputs; extension order is presets then lexicographic extension ids.
- Every write/checkpoint/preview boundary validates paths and metadata before filesystem mutation; preview is non-mutating and pending recovery is reported without side effects.
- Packaged artifacts carry only verified browser/core specifiers and matching source metadata; archetype/asset manifests carry MIT provenance and SHA-256 digests.

## Where it lives

- Public protocol guide: `docs/protocol-v2.md`
- Core source: `packages/protocol/src/`, `packages/pixel/src/`, `packages/runtime/src/`, `packages/render-canvas2d/src/`
- Workspace, CLI/MCP, Viewer: `packages/workspace/src/`, `packages/cli/src/`, `packages/mcp/src/`, `packages/viewer/src/`, `packages/viewer/assets/`
- Archetypes and provenance: `examples/characters/`, `docs/assets/showcase-provenance.json`, `fixtures/starter-humanoid/`
- Verification/release: `scripts/verify-v2-docs.ts`, `scripts/render-v2-showcase.ts`, `scripts/build-release-packages.ts`, `scripts/verify-release-packages.ts`
- Agent workflow: `skills/pxs-character-gen/SKILL.md`

## Change obligations

Updates to protocol schema, frozen base/action data, compiler/pass rules, runtime playback, workspace persistence, Viewer loaders/UI, CLI/MCP tool shapes, archetype/asset provenance or release topology must update this page, `docs/protocol-v2.md`, affected tests/scripts and plan/iteration evidence in the same change. Architectural decisions that choose among alternatives belong in `.agents/adr/implemented/architecture/`, not in this state page.
