# Architecture: Workspace and CLI tools

## Scope

Character workspace storage and the shipped CLI surface.

## Current state

`CharacterWorkspace` tracks one `character.json` with a single `.pxs-gen/revision.json` revision marker. `open` creates or initializes the marker; `create` validates before writing; `previewWorkspaceReadOnly` reads `character.json` and the optional revision marker without writing any file. `@pxs-gen/cli` exposes seven commands: `init`, `validate`, `render`, `build`, `simulate`, `preview`, `export`.

## Invariants

- No journal, snapshot or rollback persistence remains.
- Workspace creation requires an absent or empty directory and a valid starter template.
- Read-only preview never creates or modifies files; standalone bundles default to revision 1.
- Unknown commands and flags fail with `USAGE` exit 1.

## Where it lives

- `packages/workspace/src/workspace.ts`, `packages/workspace/src/preview.ts`, `packages/workspace/src/manifest.ts`
- `packages/cli/src/cli.ts`, `packages/cli/src/workspace-commands.ts`, `packages/cli/src/init.ts`, `packages/cli/src/export.ts`, `packages/cli/src/preview.ts`
- `packages/workspace/test/workspace.test.ts`, `packages/cli/test/*.test.ts`

## Change obligations

Changes to workspace persistence, preview or CLI commands must update this page, CLI/workspace tests, affected skills and `README.md` in the same change.
