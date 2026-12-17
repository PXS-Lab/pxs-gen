# Architecture: Workspace and authoring tools

## Scope

The transactional character workspace and the shipped CLI/MCP authoring surfaces.

## Current state

`CharacterWorkspace` manages one tracked `character.json` with journaled commits, checkpoints, undo and read-only preview. The CLI exposes eight commands: `init`, `validate`, `simulate`, `render`, `build`, `checkpoint`, `undo` and `preview`; MCP exposes the seven authoring tools without CLI simulation. Preview never mutates workspace state and reports pending recovery without performing it.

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