# Architecture: Skill and starter pack

## Scope

The shipped agent Skills and starter bundle for authoring standard humanoid characters, exporting multi-engine assets and creating new actions.

## Current state

Three Skills share one `pxs-gen/2.0` workflow surface: `skills/pxs-character-gen/SKILL.md` (delta-only 2.0 workflow: initialize the built-in `humanoid-64` starter, validate, render/build, checkpoint, undo, simulate, inspect in the static Viewer; plus `guide --subject character` reference guides/prompts and deterministic `import` delta-bundle tooling), `skills/pxs-character-export/SKILL.md` (deterministic `export` CLI/`pxs_export` MCP for PNG spritesheets, animated GIF, frame sequences, Aseprite/TexturePacker/Phaser/Godot metadata, `pxs-gen/export-manifest/1` and optional Viewer-ready ZIP bundles) and `skills/pxs-action-create/SKILL.md` (action guides/prompts, raw/mask/layered slicer/decomposer emitting `pxs-action-ext/2.0` or open-pose `pxs-action-ext-proposal/1` PR drafts). The starter lives at `fixtures/starter-humanoid/` with a complete self-contained bundle and MIT license manifest; see `.agents/specs/architecture/three-skill-suite.md` for the suite contract.

## Invariants

- Each Skill names only shipped CLI commands and MCP tools (twelve CLI commands, eight MCP tools).
- The starter bundle validates against the frozen humanoid baseline and compiles all preset actions.
- The starter manifest carries accurate SHA-256 provenance and MIT terms.
- Three Skills share the fixed 64x64/groundY=50/13-slot+`vfx`/9-group/14-pose/28-preset/action-library invariants and zero external runtime dependencies.

## Where it lives

- `skills/pxs-character-gen/SKILL.md`
- `skills/pxs-character-export/SKILL.md`
- `skills/pxs-action-create/SKILL.md`
- `fixtures/starter-humanoid/`
- `packages/cli/test/skill-workflow.test.ts`
- `packages/cli/test/skills.test.ts`
- `.agents/specs/architecture/three-skill-suite.md`

## Change obligations

Changes to a Skill workflow, starter bundle, authoring/export/action commands or tool surfaces must update this page, the affected Skills, starter provenance, `three-skill-suite.md` and the executable Skill workflow tests in the same change.