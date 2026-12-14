# ADR: Transactional agent control plane, lightweight viewer, and tool-guarded skill

Status: proposed — defines the agent parametric editing surface, read-only viewer, and generation skill guardrails before tooling implementation
Date: 2026-12-14

## Problem

`PixelAlchemist` lacks character-level Agent authoring tools: `apps/mcp-server` only edits single PXS drafts and cannot write recipes, animations, or palettes or render a composed character; `apps/studio-admin` (even under `VITE_STUDIO_MODE='engine'`) still ships a 4,000-line human pixel/factory IDE; and `.agents/skills/` encodes pixel craft and aesthetic prose without character QA or executable guards against LLM failure modes (ragged ASCII rows, multi-frame pose drift, blind rig-anchor edits, and buggy behavior trees).

## Proposal

Build a shared, transactional **`CharacterWorkspace` control kernel** powering `@pxs-gen/cli`, `@pxs-gen/mcp`, a minimal read-only **`@pxs-gen/viewer`**, and a tool-enforced **`skills/pxs-character-gen`** workflow:

1. **Transactional `CharacterWorkspace` API (CLI + MCP parity)**:
   - Maintain a monotonic workspace `revision`; all mutators accept `expectedRevision` and `dryRun`, execute multi-file writes atomically via staging/commit, automatically repair or report shared-asset references on rename/delete, and support `checkpoint`, `undo`, and `restore`.
   - Enforce region-first editing via `patch_part_region` using explicit PXS patch semantics (`' '` skip, `'!'` erase to transparent, `boundsMode: 'strict' | 'clip'`, atomic `anchorDelta`), alongside structural `patch_clip` operations (`insert_frame`, `delete_frame`, `reorder_frame`, `set_duration`) that warn on shifted event or volume timestamps.
2. **Spatial inspection and `part_aligned` rendering**: Extend `render_preview` with three modes—`single`, `inspect`, and **`part_aligned`** (100% opaque target part over 30% ghosted body with 1-pixel coordinate rulers and anchor crosshairs)—and always return a structured **Spatial Manifest JSON** (`revision`, `scale`, `cellMap`, `socketsScreenPx`, `partAnchorPx`, `occupiedBBoxPx`, `volumesScreenRects`). Tool guidance directs Agents to correct local offsets via `patch_part_anchor` before altering shared rig sockets.
3. **Lightweight read-only `@pxs-gen/viewer`**: Exclude all human pixel-painting editors. Dogfood `pxs-gen/runtime` and `pxs-gen/render-canvas2d` into four minimal panels (Live Stage, Inspect Sheet, Read-Only Spec with non-persisting preview swaps, and BT Live Sandbox). Live reload binds strictly to `127.0.0.1`, validates `Origin` and a session token, debounces file changes, and delivers monotonic `revision` updates so stale payloads never overwrite newer state.
4. **Executable guards in `skills/pxs-character-gen`**: Replace prose-only checklists with tool-enforced gates: initialize from validated templates; reject ragged ASCII grids (`RAGGED_ROW` error unless explicit `normalize: true`) and report unknown symbols with `(row, col)` coordinates; run cross-variant `POSE_DRIFT` checks (dimensions, anchor deltas, bounding boxes, palette coverage); and require headless `pxs-gen simulate` BT trace verification before visual acceptance.

## Alternatives considered

- **Strip down `apps/studio-admin` via `VITE_STUDIO_MODE='engine'`**: Rejected because `engine` mode only hides four game extension tabs while retaining Vue, heavy editor components, and cross-app constraints.
- **Keep MCP limited to whole-grid writes and inspect sheets**: Rejected because full-grid rewrites amplify LLM spatial drift, and downscaled inspect sheets cannot resolve one-pixel anchor errors without coordinate manifests and `part_aligned` views.
- **Rely on Skill prompt instructions alone to prevent LLM pixel/BT errors**: Rejected because prompt instructions do not catch ragged rows, multi-frame drift, or infinite BT loops deterministically.

## Acceptance criteria

- An Agent can perform `init -> upsert/patch part -> patch anchor -> simulate BT -> render_preview (part_aligned + inspect) -> validate --strict -> build` using only documented CLI/MCP tools, with failed multi-file edits leaving zero partial writes and stale `expectedRevision` writes rejected.
- `render_preview` returns both PNG image output and matching Spatial Manifest JSON coordinates enabling 1-pixel anchor correction.
- `@pxs-gen/viewer` runs without Vue or PixiJS, displays live-reloaded changes over an Origin/token-protected loopback socket, and highlights active BT nodes and blackboard state during sandbox stimulation.

## Risks

- **Over-complex MCP schema surface**: Too many fine-grained tools can confuse tool selection. Mitigation: consolidate into cohesive verb families (`inspect`, `equip`, `patch_material`, `patch_rig`, `upsert_part`, `patch_part_region`, `patch_clip`, `set_behavior`, `render_preview`, `validate`, `checkpoint`/`undo`, `build`) shared 1:1 with CLI subcommands.
- **BT sandbox scope creep in the viewer**: Mitigation: defer the viewer's BT sandbox and full control plane to the dedicated Slice D milestone after the runtime intent/sensor contracts are proven headless.
