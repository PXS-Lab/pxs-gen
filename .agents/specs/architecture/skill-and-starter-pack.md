# Architecture: Skill and starter pack

## Scope

The three shipped agent Skills and the `humanoid-64` starter bundle.

## Current state

- `skills/pxs-character-gen/SKILL.md`: workspace `init`, `validate`, `render`, `build`, `simulate` and `preview` workflow plus the bundle contract.
- `skills/pxs-character-export/SKILL.md`: `export` formats, flags, output naming and error codes.
- `skills/pxs-action-create/SKILL.md`: `pxs-action-ext/2.0` extension shape and validation/preview/export workflow.
- `fixtures/starter-humanoid/character.json` is the starter bundle; `examples/characters/` holds knight, mage, rogue, engineer and archer.

## Invariants

- Each Skill documents only commands exposed by `@pxs-gen/cli`.
- The starter bundle validates against the frozen `humanoid-64` base and compiles all 28 preset actions.
- The starter manifest carries SHA-256 provenance and MIT terms.
- Shared invariants: 64x64 canvas, `groundY = 50`, 13 slots plus `vfx`, 9 layer groups, 14 pose variants and 28 preset actions.

## Where it lives

- `skills/*/SKILL.md`
- `fixtures/starter-humanoid/`
- `examples/characters/`
- `packages/cli/src/cli.ts`

## Change obligations

Changes to Skill workflows, the starter bundle or CLI commands must update this page, affected Skills, starter provenance and CLI tests in the same change.
