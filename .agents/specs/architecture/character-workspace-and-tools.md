# Architecture: transactional character workspace and tool adapters

## Scope

This page describes the `@pxs-gen/workspace` transactional kernel, the shared `pxs-gen` CLI workspace commands, the `@pxs-gen/mcp` stdio server, preview/manifest rendering, PNG helpers and build outputs. Starter pack and skill are described in [skill-and-starter-pack.md](skill-and-starter-pack.md); the viewer server is described in [viewer.md](viewer.md).

## Current state

A workspace directory has this layout:

```text
<workspace>/character.json                     pxs-gen/2.0 V2Bundle
<workspace>/.pxs-gen/revision.json             { "schema": "pxs-gen/workspace/1", "revision": <integer> }
<workspace>/.pxs-gen/checkpoints/<checkpointId>.json
<workspace>/.pxs-gen/tmp/                      staging, backups and commit journal
```

- `@pxs-gen/workspace` exposes `CharacterWorkspace.open`/`create`, `path`, `revision`, `readBundle()`, `validate()`, `mutate(operation, { expectedRevision, dryRun })`, `checkpoint`, `undo`, `listCheckpoints`, `renderPreview`, and convenience methods `upsertPart`, `patchPartRegion`, `patchPartAnchor`, `importPng`, plus `decodeGridFromPng`, `decodePng`, `encodePng`, `validateWorkspaceBundle`, `writeBuild`, `readBuild`, `WorkspaceError`, and template helpers `TEMPLATE_IDS`, `listTemplates`, `readTemplate`, `resolveTemplate`.
- Mutations check `expectedRevision` before writing (`STALE_REVISION` with expected/actual); `dryRun` returns planned changes with zero file, staging or revision changes. Commit writes every target to temp files, backs up existing targets and a journal, renames data targets, writes `revision.json` last, then cleans up; a failure at any phase rolls back to the pre-commit bytes and revision (`COMMIT_FAILED`), and `open()` recovers or cleans a leftover journal. Revisions increase monotonically; checkpoints capture `character.json` and undo writes restored bytes as a new revision.
- Supported `WorkspaceOperation` kinds: `upsert_part` (validate a `V2Part` for its declared slot), `patch_part_region` (rectangular grid patch at `(row, col)` on the default or named pose raster, `boundsMode: 'strict' | 'truncate'`, optional integer `anchorDelta { x, y }`), `patch_part_anchor` (integer `{ x, y }` delta, optional pose variant), and `import_png` (exact RGBA-symbol PNG import into a part). Every mutation validates the resulting bundle with `validateWorkspaceBundle` before staging.
- PNG helpers implement 8-bit non-interlaced RGBA/RGB encode/decode with CRC/signature checks and `PNG_INVALID` on unsupported input; import maps alpha 0 to `.` and other pixels to exact supplied RGBA symbols, refusing unmapped colors.
- `renderPreview({ mode })` supports `single` and `inspect` (scale 1–16, facing `e`/`w`, optional `hideEquipment`, `partId`, `actionId`, `frameIndex`, overlays `ground`/`center`/`anchors`) and returns PNG bytes plus a Spatial Manifest v2 `{ schema: 'pxs-gen/spatial-manifest/2.0', revision, mode, scale, width, height, canvas, groundY, cellWidth, cellHeight, actionId, frameIndex, elapsedMs, facing, mirrored, frames, partAnchorPx, occupiedBBoxPx }`. Preview pixels and manifest coordinates come from the same compiled frames.
- `writeBuild(workspace, outDir)` emits canonical `character.json` and `character.build.json` (`schema: 'pxs-gen/build/2.0'`, `contentHash`, `frames` with base64 RGBA and `diagnostics`); `readBuild(path)` returns the validated `BuildArtifact`.
- `@pxs-gen/cli` exposes the `pxs-gen` bin with exactly eight commands:
  - Workspace commands `validate`, `render`, `build`, `checkpoint`, `undo` accept `--workspace <dir>`, optional `--expected-revision <n>` and (where supported) `--dry-run`, print canonical JSON and exit 0 success / 1 usage / 2 invalid input (including `WORKSPACE_INVALID`, `PNG_INVALID`, `TEMPLATE_UNKNOWN`, `INIT_DIR_NOT_EMPTY`, `INPUT_INVALID`) / 3 `VALIDATION_FAILED` / 4 other `WorkspaceError` codes, with `{ code, message, details }` on stderr.
  - `init` takes a positional `<dir>` plus `--template <id>` (only `starter-humanoid`); `simulate` takes `--workspace <dir>` (or run flags) with `--ticks <n>`, optional `--action`, `--dt`, `--speed`, `--facing`, `--hide-equipment` and accepts neither `--dry-run` nor `--expected-revision`; `preview` accepts only `--port <n>` and optional `--dist <dir>`.
- `@pxs-gen/mcp` exposes the `pxs-gen-mcp` bin (side-effect-free `src/index.ts`, entry `src/bin.ts`) speaking newline-delimited JSON-RPC 2.0 over stdio: `initialize`, `ping`, `tools/list`, `tools/call` for exactly seven tools (`pxs_init`, `pxs_validate`, `pxs_render`, `pxs_build`, `pxs_checkpoint`, `pxs_undo`, `pxs_preview`). Each tool schema requires `workspace` and rejects additional properties; `pxs_init` also requires `template`. Domain errors are `isError: true` results with `{ code, message, details }`; unknown methods return `-32601`, unknown tools `-32602`, unparsable input `-32700`. MCP results match CLI results for the same operations.
- Core package graph boundary: no file under `packages/{protocol,pixel,runtime,render-canvas2d}/src` imports tool packages or a tool module; runtime imports only protocol; tool package manifests depend only on `@pxs-gen/*`; the packed tarball graph excludes `cli`, `mcp`, `workspace` and `viewer`; root exports remain the four core subpaths.

## Invariants

- Failed or stale mutations leave zero partial writes and the previous revision intact; `dryRun` never mutates files or state; revision never decreases.
- Preview PNG pixels and Spatial Manifest coordinates come from the same compiled frames.
- CLI and MCP are adapters over the single kernel and never enter the core `pxs-gen` dependency graph or build include list.
- PNG import and patch bounds/ops fail loudly at the boundary rather than committing a silent no-op.
- All fixtures are original synthetic MIT data; no third-party asset or dependency enters the repository.

## Where it lives

- Kernel: `packages/workspace/src/` (`workspace.ts`, `transaction.ts`, `patch.ts`, `png.ts`, `preview.ts`, `manifest.ts`, `validate.ts`, `build.ts`, `templates.ts`, `index.ts`)
- CLI: `packages/cli/src/` (`cli.ts`, `bin.ts`, `workspace-commands.ts`, `simulate.ts`, `preview.ts`, `init.ts`)
- MCP: `packages/mcp/src/` (`index.ts`, `bin.ts`, `server.ts`, `tools.ts`)
- Tests: `packages/workspace/test/*.test.ts`, `packages/cli/test/*.test.ts`, `packages/mcp/test/server.test.ts`, `test/tooling-boundaries.test.ts`, `test/build-package.test.ts`, `test/release-scripts.test.ts`
- Decision rationale: `.agents/adr/implemented/architecture/2026-12-14-agent-control-plane-lightweight-viewer-and-skill-gates.md`

## Change obligations

A change to workspace layout, revision/commit phases, mutation operations, patch/PNG semantics, preview modes or Spatial Manifest fields, CLI flags/exit codes, MCP tool schemas/protocol, or tool package dependency edges must update the corresponding tests, boundary/graph proofs, this page and the ADR. Any new workspace operation must preserve atomic rollback, revision monotonicity and zero-partial-write guarantees.
