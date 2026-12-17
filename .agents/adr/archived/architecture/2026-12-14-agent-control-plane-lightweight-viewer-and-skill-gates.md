# ADR: Transactional agent control plane, lightweight viewer, and tool-guarded skill

Status: implemented — CharacterWorkspace, CLI/MCP adapters, read-only viewer and the pxs-character-gen skill with its fresh MIT starter-humanoid pack are implemented and verified
Date: 2026-12-14
Archived: 2026-12-17 — superseded by pixel-only fixed 64x64 humanoid convergence
Superseded-by: .agents/adr/implemented/architecture/2026-12-17-pixel-only-fixed-64x64-humanoid-convergence.md

## Problem

Legacy tools edit individual PXS drafts but do not operate on complete characters with revision safety, spatial feedback or deterministic behavior verification. The human studio is too large for a lightweight read-only viewer, and prose-only agent guidance does not prevent ragged grids, pose drift or broken behavior trees.

## Decision

A transactional `CharacterWorkspace` kernel in `@pxs-gen/workspace` is shared by separate workspace packages `@pxs-gen/cli`, `@pxs-gen/mcp` and the viewer server; none of them enters the core `pxs-gen` dependency graph. A workspace holds `character.json` (bundle without parts), `parts/<id>.json`, optional `bt.json` and `.pxs-gen/` state. Every mutation checks `expectedRevision`, stages files through a journaled temp/backup/rename commit with rollback and crash recovery, supports `dryRun`, and records monotonic revisions; checkpoints and undo restore bytes at a new revision. Region patches (`' '` keep, `'!'` erase to `.`, strict/clip bounds, atomic `anchorDelta`), anchor patches, clip frame operations with time-offset warnings, PNG import and strict validation (`RAGGED_ROW`, `UNKNOWN_SYMBOL`, advisory `POSE_DRIFT`) operate on one kernel. `renderPreview` produces PNG pixels and Spatial Manifest JSON from one coordinate pipeline using additive `projectPoint`/`socketPosition` exports from `@pxs-gen/pixel`.

`@pxs-gen/viewer` serves a framework-free read-only page from a Node server bound only to `127.0.0.1`, guarded by Host/Origin/Sec-Fetch-Site checks and a per-session bearer token delivered in the URL fragment. It serves the built core subpaths under `/vendor/`, long-polls `/api/events` for monotonic `{ revision, workspaceRevision, changedIds, diagnostics }` pushes from a debounced watcher, and exposes Live Stage, Inspect Sheet, Read-Only Spec and BT Live Sandbox panels; the BT sandbox runs client-side through the runtime runner and the server is stateless and read-only.

`skills/pxs-character-gen` binds Steps 2–6 to executable CLI/MCP gates (init, region/anchor patches, strict validation, `pxs-gen simulate`, `part_aligned` manifest inspection, inspect preview, checkpoint, build and standalone integration), with Step 1 constrained to the starter template. `fixtures/starter-humanoid` is authored fresh under MIT and ships `LICENSE-MANIFEST.json` listing every pack file with matching `sha256`, `source: "fresh"` and `license: "MIT"`. The standalone page mounts from built `pxs-gen` subpaths and is proven with a 300-frame headless-equal draw test.

## Alternatives considered

- Strip down the existing Vue studio: rejected because the engine mode still ships the full human IDE.
- Keep MCP limited to whole-grid edits: rejected because it amplifies spatial errors.
- Rely on a prompt-only skill: rejected because deterministic guards are needed for known failure modes.
- Reuse generic PixelAlchemist assets for the starter pack: rejected because provenance is unattested; the pack is authored fresh under MIT.
- Reuse the private 2D placement formula in the manifest: rejected because preview coordinates and compiled frames must share one exported pipeline.

## Consequences

- One writer process per workspace is assumed; `expectedRevision` is an optimistic guard, not a cross-process lock, and external edits do not advance the kernel revision (the viewer reload sequence is independent).
- `POSE_DRIFT` is an advisory warning in both lenient and strict modes so legitimate attack variants pass strict validation; structural errors and unknown vocabulary fail strict mode.
- PNG import maps exact RGBA values against a supplied symbol table; automatic symbol allocation and palette PNGs are not implemented.
- The viewer serves built `dist/` subpaths, so `npm run build` is a prerequisite of `pxs-gen preview`; the standalone proof builds into an isolated temporary package directory so it never races the shared-dist consumer proof.
- Part renaming/deletion and equipment changes are outside the kernel mutation surface; viewer try-on is local to the page.
