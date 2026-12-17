---
module: pxs-gen/2.0 convergence
date: 2026-12-17
problem_type: architecture_pattern
category: architecture-patterns
severity: high
plan_id: pxs-gen-2.0-core-convergence
tags:
  - delta-only
  - immutable-baseline
  - action-ordering
  - fallback-visibility
  - workspace-security
related_components:
  - protocol
  - pixel
  - runtime
  - render-canvas2d
  - workspace
  - cli
  - mcp
  - viewer
---

# Locked Baseline Convergence Patterns

## Context

`pxs-gen/2.0` replaces unconstrained rig, clip and tier authoring with one immutable `humanoid-64` baseline, a version-locked 28-action library and self-contained delta bundles. The cutover crosses protocol validation, pixel composition, runtime playback, workspace transactions and release packaging.

## Guidance

- Keep anatomical geometry, sockets, anchors, layer order and default actions in frozen library data. Bundles may override bounded part rasters and equipment only; they cannot redefine the baseline.
- Treat a compiled character as an ordered action deck, not a plain object map. Construct playback order from `PRESET_ACTION_IDS` followed by lexicographically sorted extension ids. JavaScript enumerates integer-like keys before other keys, so valid numeric extension ids otherwise move ahead of `idle` and change the controller default.
- Resolve pose fallback only for participants that can render in the selected action. Apply preset VFX eligibility, extension layer subsets, `attackOnly` and helmet hair occlusion before generating warnings. Diagnostics, manifests and compilation must use the same visibility boundary.
- Attribute structural diagnostics to the frame that selected the offending raster. An unused pose anchor must not contaminate every action; compare the actual scene raster anchor with the frozen base anchor.
- Validate implicit data as well as supplied data. When a body slot ramp is rebound without a replacement part, check the frozen base raster's symbol capacity against the effective ramp before compilation.
- Treat workspace journal and checkpoint metadata as untrusted input. Validate tracked paths, checkpoint ids, filenames and backup basenames before any read, write, rename or delete. A fixed single-file workspace should accept only `character.json` as a tracked snapshot path.
- Keep core packages DOM-free and dependency-free. Put Node/browser adapters at the edges, and prove release topology with installed tarballs rather than workspace aliases.
- Do not use `putImageData` plus `globalAlpha` for overlay compositing: `putImageData` ignores canvas compositing state. Keep frame blending in a core compositor (`drawFrameComposite`) that returns a deterministic RGBA result and performs one pixel write, so Viewer code owns layout only.
- Capture browser drop payloads synchronously before any `await`. `DataTransferItem` handles expire after the synchronous drop handler; walking the first item asynchronously otherwise silently loses later items in the same batch.
- Classify mixed JSON uploads by schema before enforcing per-category limits. Eight pending extensions plus one character bundle is valid and must not be counted as nine extensions.
- Treat build output paths as an allowlisted trust boundary before `rmSync`: reject symlinked, nested, coincident or source-containing output roots for both core and Viewer builds. Release verification must compare actual bytes and permit only the fixed browser import-map specifiers, not skip the whole asset tree.
- Make playback notifications explicit across scheduled versus priming ticks. A controller that samples frame zero without notifying may appear to play while never redrawing; behavioral tests must assert the rendered frame/label, not only internal counters.
- Allocate checkpoint ids from the committed snapshot revision, not the pre-commit current revision. A direct JSON edit does not bump the workspace revision, so deriving the id from the current revision makes the first user checkpoint overwrite the `checkpoint-1` init snapshot; commit the checkpoint revision first and reject an existing metadata target.
- Separate preview from writable workspace open. A read-only preview must require no `.pxs-gen` state, must not create metadata or recover a pending journal, and should expose a narrower helper returning preview data rather than a writable workspace object. Report pending recovery instead of performing it.
- Derive release package descriptions and keywords from each package's source manifest during staging, and assert the staged and tarball manifests against the published fields. Hand-maintained release SSOT drifts from refreshed package metadata even when source tests pass.
- When comparing blind visual distinctness, flatten every sheet to one fixed neutral palette (luminance quantization; transparent pixels remain transparent) and obtain fresh scores for the new packet. Archiving old packets/reviews separately prevents stale color-based scores from being reused.
- Make documentation verification executable and LFS-aware. Extract and validate fenced bundle examples with the shipped validator, compute documented render dimensions from the implementation, check generated package READMEs against canonical examples, and compare committed asset provenance through pointer OIDs while decoding freshly rendered temporary outputs.

## Why This Works

The expensive failures in this convergence were integration mismatches rather than isolated syntax errors: a valid bundle could pass validation and fail compilation, a plain object could reorder the action deck, an invisible part could emit a false warning, and metadata could escape the workspace during recovery. Centralizing immutable data, explicit ordering, action-aware visibility, frame-local attribution and path confinement makes those invariants testable through public APIs.

## When to Apply

- Adding new preset or extension actions.
- Changing palette/ramp binding, pose fallback or diagnostic rules.
- Migrating character storage, checkpoint or undo code.
- Writing authoring previews, checkpoint/undo flows or docs verification scripts.
- Staging publishable package metadata or validating blind visual evidence.
- Releasing core libraries through CLI/MCP/Viewer bundles.
- Building neutral-palette blind packets or LFS-backed showcase assets.

## Examples

### Before

```ts
const actionIds = Object.keys(character.frames);
const allPoseAnchors = Object.values(part.raster.poses ?? {});
const target = join(workspaceRoot, journalEntry.path);
```

### After

```ts
const actionIds = [
  ...PRESET_ACTION_IDS.filter((id) => Object.hasOwn(character.frames, id)),
  ...Object.keys(character.frames)
    .filter((id) => !PRESET_ACTION_IDS.includes(id))
    .sort(),
];
const selectedRaster = resolveRaster(part, framePose);
assertSafeTrackedPath(journalEntry.path);
```
