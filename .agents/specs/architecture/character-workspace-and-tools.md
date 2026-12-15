# Architecture: transactional character workspace and tool adapters

## Scope

This page describes the `@pxs-gen/workspace` transactional kernel, the shared `pxs-gen` CLI workspace commands, the `@pxs-gen/mcp` stdio server, preview/manifest rendering, PNG import and build outputs. Strict validation rules and the starter pack/skill are described in [skill-and-starter-pack.md](skill-and-starter-pack.md); the viewer server is described in [viewer.md](viewer.md).

## Current state

A workspace directory has this layout:

```text
<workspace>/character.json          CharacterBundle without its `parts` record
<workspace>/parts/<partId>.json     one PartAsset per file; `id` equals the file stem
<workspace>/bt.json                 optional BehaviorTreeSpec
<workspace>/.pxs-gen/revision.json  { "schema": "pxs-gen/workspace/1", "revision": <integer> }
<workspace>/.pxs-gen/checkpoints/<checkpointId>.json
<workspace>/.pxs-gen/tmp/           staging, backups and commit journal
```

- `@pxs-gen/workspace` exposes `CharacterWorkspace.open`/`create`, `revision`, `tree`, `readBundle()`, `validate({ strict })`, `mutate(operation, { expectedRevision, dryRun, strict })`, `checkpoint`, `undo`, `listCheckpoints`, `renderPreview` and convenience methods (`upsertPart`, `patchPartRegion`, `patchPartAnchor`, `patchClip`, `importPng`, `setTree`), plus `decodeGridFromPng`, `validateWorkspaceBundle`, `writeBuild` and `readBakedBuild`.
- Mutations check `expectedRevision` before writing (`STALE_REVISION` with expected/actual); `dryRun` returns planned changes and warnings with zero file, staging or revision changes. Commit writes every target to temp files, backs up existing targets and a journal, renames data targets, writes `revision.json` last, then cleans up; a failure at any phase rolls back to the pre-commit bytes and revision (`COMMIT_FAILED`), and `open()` recovers or cleans a leftover journal.
- Revisions increase monotonically; undo writes restored bytes as a new revision. Checkpoints capture every tracked file and are listed/restored by id.
- `patch_part_region` places a rectangular grid patch at `(row, col)` on the base grid or a named variant: `' '` keeps a cell, `'!'` writes `.`, other characters write themselves; `boundsMode` is `strict` (overflow refuses `PATCH_BOUNDS`) or `clip`; the grid never grows; optional integer `anchorDelta` commits atomically with the cells. `patch_part_anchor` adds an integer delta. `patch_clip` supports `insert_frame`, `delete_frame`, `reorder_frame` and `set_duration` (last frame never deleted; unknown ops throw `PATCH_SHAPE`) and reports `TIME_OFFSET_CHANGED` warnings for affected action events/volumes. `upsert_part` and `set_tree` validate before staging.
- PNG encode/decode lives only in the workspace kernel: 8-bit non-interlaced RGBA or RGB output/input, scanline filters 0–5, dimensions at most 256, CRC/signature checks, `PNG_INVALID` on unsupported input; import maps alpha 0 to `.` and other pixels to exact supplied RGBA symbols, refusing unmapped colors.
- `renderPreview({ mode })` supports `single`, `part_aligned` and `inspect`, returning PNG bytes plus a Spatial Manifest JSON with `{ schema, revision, mode, scale, width, height, cellMap, socketsScreenPx, partAnchorPx, occupiedBBoxPx, volumesScreenRects }`. Coordinates are PNG pixels from one pipeline using compiled frames and `projectPoint`/`socketPosition` exported from `@pxs-gen/pixel`; `cellMap.origin` stays in canvas cells and respects facing mirroring. `part_aligned` overlays the target part over a 30% ghost body with a ruler and anchor cross; `inspect` lays out actions as rows and frames as columns.
- `writeBuild` emits `character.source.json` (canonical assembled bundle) and `character.baked.json` (base64 RGBA baked variants inside a `pxs-gen/baked-json/1` tool-layer envelope); `readBakedBuild` restores a `BakedCharacter` accepted by `BakedCharacterBank`.
- `@pxs-gen/cli` exposes the `pxs-gen` bin. Workspace commands (`upsert-part`, `patch-part-region`, `patch-part-anchor`, `patch-clip`, `import-png`, `set-tree`, `validate`, `render-preview`, `build`, `checkpoint`, `undo`) accept `--workspace <dir>`, optional `--expected-revision <n>` and `--dry-run`, print canonical JSON and exit 0 success / 1 usage / 2 invalid input (including `WORKSPACE_INVALID`, `PNG_INVALID`, `BUNDLE_INVALID`, `BT_TREE_INVALID`) / 3 `VALIDATION_FAILED` or strict vocabulary / 4 other `WorkspaceError` codes, with `{ code, message, details }` on stderr. `init` takes a positional `<dir>` plus `--template`; `preview` takes a positional `<workspace>` plus `--port`; `simulate` takes `--workspace <dir>` (or `--bundle`/`--tree`) with `--ticks`, `--seed`, `--fixed-dt`, `--sensors` and `--strict`, and accepts neither `--dry-run` nor `--expected-revision`.
- `@pxs-gen/mcp` exposes the `pxs-gen-mcp` bin (side-effect-free `src/index.ts`, entry `src/bin.ts`) speaking newline-delimited JSON-RPC 2.0 over stdio: `initialize`, `ping`, `tools/list`, `tools/call` for thirteen tools (`pxs_workspace_open`, `pxs_upsert_part`, `pxs_patch_part_region`, `pxs_patch_part_anchor`, `pxs_patch_clip`, `pxs_import_png`, `pxs_set_tree`, `pxs_validate`, `pxs_render_preview`, `pxs_build`, `pxs_checkpoint`, `pxs_undo`, `pxs_simulate`). Domain errors are `isError: true` results with `{ code, message, details }`, not protocol errors; unknown methods return `-32601`, unparsable input `-32700`. MCP results match CLI results for the same operations, including malformed clip-op/PNG-symbol input validation.
- Core package graph boundary: no file under `packages/{protocol,pixel,runtime,render-canvas2d}/src` imports tool packages or a tool module; runtime imports only protocol; tool package manifests depend only on `@pxs-gen/*`; the packed tarball graph excludes `cli`, `mcp`, `workspace` and `viewer`; root exports remain the four core subpaths.

## Invariants

- Failed or stale mutations leave zero partial writes and the previous revision intact; `dryRun` never mutates files or state; revision never decreases.
- Preview PNG pixels and Spatial Manifest coordinates come from the same compiled frames and projection calls; `cellMap.origin` is canvas cells, not scaled pixels.
- CLI and MCP are adapters over the single kernel and never enter the core `pxs-gen` dependency graph or build include list.
- PNG import and patch bounds/ops fail loudly at the boundary rather than committing a silent no-op.
- All fixtures are original synthetic MIT data; no PixelAlchemist asset or chemistry dependency enters the repository.

## Where it lives

- Kernel: `packages/workspace/src/` (`workspace.ts`, `transaction.ts`, `patch.ts`, `png.ts`, `preview.ts`, `manifest.ts`, `validate.ts`, `build.ts`, `index.ts`)
- CLI: `packages/cli/src/` (`cli.ts`, `bin.ts`, `workspace-commands.ts`, `simulate.ts`, `preview.ts`, `init.ts`)
- MCP: `packages/mcp/src/` (`index.ts`, `bin.ts`, `server.ts`, `tools.ts`)
- Additive protocol-adjacent placement export: `packages/pixel/src/index.ts` (`projectPoint`, `socketPosition`)
- Tests: `packages/workspace/test/*.test.ts`, `packages/cli/test/*.test.ts`, `packages/mcp/test/server.test.ts`, `test/slice-d-boundaries.test.ts`
- Decision rationale: `.agents/adr/implemented/architecture/2026-12-14-agent-control-plane-lightweight-viewer-and-skill-gates.md`

## Change obligations

A change to workspace layout, revision/commit phases, mutation operations, patch/PNG semantics, preview modes or Spatial Manifest fields, CLI flags/exit codes, MCP tool schemas/protocol, or tool package dependency edges must update the corresponding tests, boundary/graph proofs, this page and the ADR. Any new workspace operation must preserve atomic rollback, revision monotonicity and zero-partial-write guarantees.
