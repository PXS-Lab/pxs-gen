# Architecture: Workspace and authoring tools

## Scope

The transactional character workspace and the shipped CLI/MCP authoring surfaces.

## Current state

`CharacterWorkspace` manages one tracked `character.json` with journaled commits, checkpoints, undo and read-only preview. The CLI exposes twelve commands: `init`, `validate`, `simulate`, `render`, `build`, `checkpoint`, `undo`, `preview`, `export`, `guide`, `import` and `slice`; MCP exposes eight tools without CLI simulation or guide/import/slice: `pxs_init`, `pxs_validate`, `pxs_render`, `pxs_build`, `pxs_checkpoint`, `pxs_undo`, `pxs_preview` and `pxs_export`. Preview never mutates workspace state and reports pending recovery without performing it; export/import/slice validate canonical output paths before any mutation. See `.agents/specs/architecture/three-skill-suite.md` for guide/import/export/slice contracts.

## Invariants

- Init creates `checkpoint-1`; later checkpoints use the committed new revision and never overwrite prior snapshots.
- Workspace writes validate paths and metadata before filesystem mutation.
- CLI and MCP tool surfaces remain aligned and reject removed commands.

## Where it lives

- `packages/workspace/src/`
- `packages/cli/src/`
- `packages/mcp/src/`

## Change obligations

Changes to workspace persistence, checkpoint/undo, preview or CLI/MCP tools must update this page, package tests, Skill docs and the protocol guide in the same change.