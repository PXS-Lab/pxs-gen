---
name: pxs-character-gen
description: Use when creating, generating, or editing a pxs-gen character, starter-humanoid character workspace, or pixel or voxel character bundle; requires strict grid validation, deterministic simulation, spatial preview, checkpoint, build, and standalone integration gates.
---

# pxs-character-gen

## Load Order

Load for a request that creates, generates, or edits a pxs-gen character, starter-humanoid workspace, or pixel or voxel character bundle. Read Steps 1–6 before changing character files; unrelated image generation and protocol-only edits use their own contracts.

## Workflow

Run Steps 1–6 in order. A non-zero exit or an unmet output condition stops the workflow; fix the cause and rerun the failed gate before continuing.

## Step 1 — Concept and palette

Choose the material slots with a 60-30-10 balance and list the actions. The template-only rule makes `starter-humanoid` the only starting point: its rig and behavior-tree skeleton come from the template and are never hand-written. This is a design-only gate; Step 3 strict validation and Step 4 simulation reject a hand-written rig or tree skeleton that does not satisfy the template contract.

## Step 2 — Initialize

```sh
pxs-gen init --template starter-humanoid <dir>
pxs-gen checkpoint --workspace <dir> --name init --dry-run
```

Gate: both commands exit `0`; the init JSON reports `revision: 1` and a `checkpoints` entry with `id: "checkpoint-1"` and `name: "init"`, and the dry-run checkpoint output reports the same id, name, and revision without advancing it.

## Step 3 — Parts

Add new parts through `pxs_upsert_part` (CLI: `pxs-gen upsert-part --workspace <dir> --file <part.json>`). Make every tweak through `pxs_patch_part_region` (CLI: `pxs-gen patch-part-region --workspace <dir> --part <id> --patch <patch.json>`).

```sh
pxs-gen validate --strict --workspace <dir>
```

Gate: the command exits `0` and its JSON contains zero `RAGGED_ROW`, `UNKNOWN_SYMBOL`, and `POSE_DRIFT` issues.

## Step 4 — Actions and tree

Extend the template actions and tree while preserving its rig and tree skeleton. Every `play_action` leaf uses `waitForCompletion: true`; install a changed tree with `pxs-gen set-tree --workspace <dir> --file <tree.json>`.

```sh
pxs-gen simulate --workspace <dir> --ticks 300 --seed 42 --strict
```

Gate: the command exits `0` and `stats.duplicateTriggers == 0` and `stats.rejectedIntents == 0`.

## Step 5 — Spatial acceptance

For each body part, render the aligned view and inspect its manifest:

```sh
pxs-gen render-preview --mode part_aligned --part <id> --scale 8 --workspace <dir> --out <dir>/.pxs-gen/previews/<id>.png --manifest <dir>/.pxs-gen/previews/<id>.json
```

Read `partAnchorPx.<id>` and `occupiedBBoxPx.parts.<id>`. Correct the anchor with `pxs-gen patch-part-anchor --workspace <dir> --part <id> --dx <n> --dy <n>` one pixel at a time, then repeat the aligned render until the anchor cell equals the socket projection and the bbox lies inside the frame. Finish with the inspect view and checkpoint:

```sh
pxs-gen render-preview --mode inspect --workspace <dir> --out <dir>/.pxs-gen/previews/inspect.png --manifest <dir>/.pxs-gen/previews/inspect.json
pxs-gen checkpoint --name aligned --workspace <dir>
```

Gate: the last `part_aligned` render, the `inspect` render, and the checkpoint command all exit `0`; the aligned manifest satisfies the anchor and bbox conditions.

## Step 6 — Package

```sh
pxs-gen build --out <dir>/dist --workspace <dir>
pxs-gen validate --strict --workspace <dir>
```

Emit the host integration with an import map plus `Runtime`, `CharacterController`, and `drawFrame`; `examples/starter-humanoid/` is the runnable reference. Gate: both commands exit `0`, the build writes `character.source.json` and `character.baked.json`, and the standalone proof passes. In this repository run `node --test test/starter-standalone.test.ts`; elsewhere keep `pxs-gen preview <dir>` running and confirm its tokenized `/api/state` answers `200`.

## Decision Rules

Use `starter-humanoid` as the sole rig and tree skeleton source, keep every `play_action` leaf at `waitForCompletion: true`, and treat every Step 2–6 gate as mandatory. A failed gate stops progression until its cause is fixed and the gate passes.

## Evidence

Retain each gate command's exit code and the JSON, manifest, PNG, checkpoint, or build output that satisfies its completion condition.

## References

Open `examples/starter-humanoid/index.html` and `examples/starter-humanoid/main.js` when emitting the host integration.
