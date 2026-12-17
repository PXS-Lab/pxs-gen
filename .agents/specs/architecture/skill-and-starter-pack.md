# Architecture: Skill and starter pack

## Scope

The shipped agent Skill and starter bundle for authoring standard humanoid characters.

## Current state

`skills/pxs-character-gen/SKILL.md` describes the delta-only 2.0 workflow: initialize the built-in `humanoid-64` starter, validate, render/build, checkpoint, undo, simulate and inspect in the static Viewer. The starter lives at `fixtures/starter-humanoid/` with a complete self-contained bundle and MIT license manifest.

## Invariants

- The Skill names only shipped CLI commands and MCP tools.
- The starter bundle validates against the frozen humanoid baseline and compiles all preset actions.
- The starter manifest carries accurate SHA-256 provenance and MIT terms.

## Where it lives

- `skills/pxs-character-gen/SKILL.md`
- `fixtures/starter-humanoid/`
- `packages/cli/test/skill-workflow.test.ts`

## Change obligations

Changes to the Skill workflow, starter bundle or authoring commands must update this page, the Skill, starter provenance and the executable Skill workflow tests in the same change.