# ADR: Transactional agent control plane, lightweight viewer, and tool-guarded skill

Status: proposed — no control plane, viewer or generation skill is implemented in Slices A/B
Date: 2026-12-14

## Problem

Legacy tools edit individual PXS drafts but do not operate on complete characters with revision safety, spatial feedback or deterministic behavior verification. The human studio is too large for a lightweight read-only viewer, and prose-only agent guidance does not prevent ragged grids, pose drift or broken behavior trees.

## Proposal

Build a transactional CharacterWorkspace kernel shared by CLI and MCP, with monotonic revisions, staging/commit writes, checkpoints, region-first patches and structured spatial manifests. Provide a minimal read-only viewer with secured loopback live reload. Enforce generation workflow through executable validation, simulation and preview tools rather than prose alone.

## Alternatives considered

- Strip down the existing Vue studio: rejected because the engine mode still ships the full human IDE.
- Keep MCP limited to whole-grid edits: rejected because it amplifies spatial errors.
- Rely on a prompt-only skill: rejected because deterministic guards are needed for known failure modes.

## Acceptance criteria

- An agent can initialize, edit, patch anchors, simulate, preview, validate strictly and build using documented tools.
- Failed multi-file edits leave no partial writes and stale revisions are rejected.
- Preview returns PNG plus matching spatial coordinates.
- Viewer uses Origin/token-protected loopback reload and exposes BT state without a pixel editor.

## Risks

The MCP surface can become too fine-grained; tool families should stay cohesive. BT sandbox and full control plane remain Slice D to avoid pulling runtime/viewer complexity into the schema freeze.
