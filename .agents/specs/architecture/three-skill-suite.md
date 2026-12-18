# Architecture: Three-skill creation and export suite

## Scope

The three shipped agent Skills on top of the slim `pxs-gen/2.0` CLI: character workflow, deterministic export and custom action extensions.

## Current state

- **Shipped Skills.** `skills/pxs-character-gen/SKILL.md` covers workspace workflow and bundle contract; `skills/pxs-character-export/SKILL.md` covers export formats, flags and output layout; `skills/pxs-action-create/SKILL.md` covers `pxs-action-ext/2.0` extension authoring and validation.
- **Command surface.** `@pxs-gen/cli` exposes exactly seven commands: `init`, `validate`, `render`, `build`, `simulate`, `preview`, `export`. Core CLI/workspace code performs no network calls and has no third-party runtime dependencies.
- **Export.** `exportCharacter` and `packages/workspace/src/zip.ts` write PNG sheets, animated GIFs honoring `durationMs`/`loop`, frame PNG sequences, Aseprite JSON, TexturePacker JSON, Godot `SpriteFrames`, `pxs-gen/export-manifest/1` and optional ZIP archives. Outputs require an absent or empty `--out` directory (`EXPORT_OUT_NOT_EMPTY`) and equal inputs produce byte-identical files.
- **Action extensions.** Custom actions are `pxs-action-ext/2.0` objects placed in `character.json` `actionExtensions` or supplied to `export --extension`; validation enforces closed pose/layer vocabulary, unique ids and deterministic fallback diagnostics.

## Invariants

- `pxs-gen/2.0` fixed 64x64 canvas, `groundY = 50`, closed 13 slots plus `vfx`, 9 layer groups, 14 pose variants, 28 preset actions and the pinned action library are immutable.
- Exports and validation are deterministic: equal inputs produce byte-identical outputs and stable ordering.
- Output writers validate paths and metadata before mutation; export requires an empty/absent output directory and never corrupts input workspaces.
- Shipped Skills, `README.md` and `README.zh-CN.md` name only the seven shipped CLI commands and existing files.

## Where it lives

- Export: `packages/workspace/src/gif.ts`, `packages/workspace/src/zip.ts`, `packages/workspace/src/export.ts`, `packages/cli/src/export.ts`, `skills/pxs-character-export/SKILL.md`
- Character workflow: `packages/cli/src/cli.ts`, `packages/workspace/src/workspace.ts`, `skills/pxs-character-gen/SKILL.md`
- Action extensions: `packages/protocol/src/v2/types.ts`, `packages/protocol/src/v2/validate.ts`, `skills/pxs-action-create/SKILL.md`
- Tests: `packages/workspace/test/*.test.ts`, `packages/cli/test/*.test.ts`, `packages/protocol/test/public-surface.test.ts`, `packages/pixel/test/public-surface.test.ts`, `packages/runtime/test/v2.test.ts`, `packages/render-canvas2d/test/renderer.test.ts`, `packages/viewer/test/server.test.ts`

## Change obligations

Changes to export formats/flags, extension validation, CLI commands, Skill workflows or documentation parity must update this page, affected Skills, `README.md` and relevant tests in the same change. Architectural decisions belong in `.agents/adr/implemented/architecture/`.
