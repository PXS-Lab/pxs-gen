# Architecture: pxs-gen/2.0 fixed 64x64 pixel humanoid platform

## Scope

The current `pxs-gen/2.0` runtime and authoring platform after the Batch 1 slim baseline: fixed-canvas protocol, immutable humanoid baseline, pixel compiler, deterministic runtime, workspace, Viewer, CLI, two published packages and the restored release pipeline.

## Current state

- **Protocol core.** `@pxs-gen/protocol` exports bundle validation, `pxs-action-ext/2.0` extension validation, frozen `humanoid-64` base data (version 2), the pinned 28-action library, 14 generic VFX ids, 9 layer groups, 14 pose variants, deterministic fallback and canonical hashing. Bundles carry 3-tone or 6-tone `#rrggbb` ramps, materials, `slotRamps`, per-part symbols, part flags and per-layer action frames.
- **Compiler and rendering.** `@pxs-gen/pixel` resolves layer transforms and pose fallback in deterministic order, then composes the fixed 10-pass order. `@pxs-gen/runtime` provides ordered playback (`createV2Playback`). `@pxs-gen/render-canvas2d` provides `drawFrame`, `drawFrameComposite`, `CharacterController` and the custom element adapter. Core packages stay zero-DOM and carry no third-party runtime dependencies.
- **Workspace and CLI.** `@pxs-gen/workspace` tracks one `character.json` and `.pxs-gen/revision.json`; `CharacterWorkspace.open` and `create` are the only writers, while `previewWorkspaceReadOnly` reads without creating state. `@pxs-gen/cli` exposes exactly seven commands: `init`, `validate`, `render`, `build`, `simulate`, `preview`, `export`.
- **Viewer.** `@pxs-gen/viewer` provides a token-free loopback static server and browser assets for JSON, folder, ZIP and extension drops, playback controls, comparison modes, guides, slot toggles and diagnostics. `SHOWCASE_ENTRIES` is an empty stub in this baseline; bundles load through drops or file input.
- **Skills and characters.** Three slim Skills (`skills/pxs-character-gen/SKILL.md`, `skills/pxs-character-export/SKILL.md`, `skills/pxs-action-create/SKILL.md`) document only shipped commands. `fixtures/starter-humanoid/character.json` and `examples/characters/` hold the starter and example bundles; `docs/assets/` retains static showcase assets.
- **Export and release.** `exportCharacter` writes PNG sheets, GIFs, frame sequences, Aseprite/TexturePacker/Godot metadata, a canonical manifest and optional ZIP. Published packages are `pxs-gen` and `@pxs-gen/cli`; `scripts/build-release-packages.ts`, `scripts/release-version.ts` and `scripts/publish-release.ts` support lockstep builds, version bumps and OIDC publishing, with `.github/workflows/release-cut.yml` and `.github/workflows/release-publish.yml` driving release PRs and publication.

## Invariants

- Core packages load no DOM/global browser APIs and no third-party runtime dependencies; emitted core builds are deterministic.
- `humanoid-64` geometry, anchors, 14 pose ids, 10-pass order, action library version and 28 preset definitions are immutable.
- Compiled frames, diagnostic pointers, content hashes and playback sampling are deterministic for equal inputs; extension order is presets then lexicographic extension ids.
- Read-only preview never mutates the caller's directory; workspace writes validate paths and metadata before filesystem mutation.

## Where it lives

- Core source: `packages/protocol/src/`, `packages/pixel/src/`, `packages/runtime/src/`, `packages/render-canvas2d/src/`
- Workspace, CLI, Viewer: `packages/workspace/src/`, `packages/cli/src/`, `packages/viewer/src/`, `packages/viewer/assets/`
- Release pipeline: `scripts/release-packages.ts`, `scripts/build-release-packages.ts`, `scripts/release-version.ts`, `scripts/publish-release.ts`, `.github/workflows/release-cut.yml`, `.github/workflows/release-publish.yml`
- Skills: `skills/pxs-character-gen/SKILL.md`, `skills/pxs-character-export/SKILL.md`, `skills/pxs-action-create/SKILL.md`

## Change obligations

Changes to schema, compiler passes, runtime playback, workspace persistence, Viewer controls, CLI commands, Skills, published packages or release workflows must update this page, `three-skill-suite.md`, affected tests and `README.md` in the same change. Architectural decisions that choose among alternatives belong in `.agents/adr/implemented/architecture/`.
