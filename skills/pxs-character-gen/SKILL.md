---
name: pxs-character-gen
description: Use when creating, editing or validating a pxs-gen/2.0 delta-only 64x64 pixel humanoid character workspace, rendering a frame, building deterministic artifacts, checkpointing, undoing, simulating playback or previewing bundles in the static Viewer with the pxs-gen CLI or MCP server.
---

# pxs-character-gen

## Load Order

Use this skill for a `pxs-gen/2.0` delta-only character workflow on the locked `humanoid-64` base and `actionLib: "2.0.0"`. Outside this repository run the CLI with `npx -y @pxs-gen/cli` (or install globally and run `pxs-gen`) and configure MCP with `npx -y @pxs-gen/mcp`; inside a repository checkout run `node packages/cli/src/bin.ts`.

## Bundle Contract

A character is one self-contained `<dir>/character.json`:

- Fixed schema `pxs-gen/2.0`, immutable base `humanoid-64`, locked `actionLib: "2.0.0"`, 64x64 canvas and `groundY = 50`.
- Closed slots: body `head`, `torso`, `bust`, `arms`, `legs`; equipment `hair`, `helmet`, `chest`, `arms_gear`, `legs_gear`, `cape`, `weapon`, `offhand`; plus `vfx`.
- Closed `PoseVariant` vocabulary: `default`, `idle_a`, `idle_b`, `walk_a`, `pass_a`, `walk_b`, `pass_b`, `windup`, `strike`, `follow`, `thrust`, `guard_low`, `upward`, `back_swing`.
- Locked 28 preset actions on `actionLib: "2.0.0"`; custom actions attach only through typed `actionExtensions` (`pxs-action-ext/2.0`). Never add rig geometry, sockets, anchors, default actions or clip arrays to a bundle.
- Delta-only authoring: keep inline raster grids and palette ramps that differ from the starter bundle. Omitted body parts, equipment slots, pose rasters and VFX fall back to the immutable `humanoid-64` base and generic action library.

## Workflow

Run every gate in order. A non-zero exit or failed condition stops the workflow until the cause is fixed and the gate reruns green.

### Step 1 — Initialize the workspace

`humanoid-64` is the only built-in template and produces the `starter-humanoid` bundle with original starter rasters:

```sh
pxs-gen init <dir> [--template humanoid-64]
```

Gate: exit 0 and JSON with `revision: 1`, `template: "humanoid-64"`, and checkpoint `{ "id": "checkpoint-1", "name": "init" }`. An unknown template returns `TEMPLATE_UNKNOWN`; a non-empty directory returns `INIT_DIR_NOT_EMPTY` without writing.

### Step 2 — Author the delta bundle

Edit `<dir>/character.json` directly, or use the `@pxs-gen/workspace` kernel API (`upsertPart`, `patchPartRegion`, `patchPartAnchor`) which keeps transaction and validation gates. Keep `schemaVersion: "pxs-gen/2.0"`, `base: "humanoid-64"`, `actionLib: "2.0.0"`, closed slot and pose ids, palette references and inline raster shapes. Equipment slots require `palette.slotRamps[slot]` and a matching `equipment[slot]` part id.

### Step 3 — Validate

```sh
pxs-gen validate <dir> [--strict]
```

Gate: exit 0 and JSON `{ "ok": true, "issues": [] }`. Shape failures return exit 3 with stable `V2_*` issue codes and JSON Pointers; `--strict` additionally compiles all actions and reports 2.0 structural errors (`EDGE_OVERFLOW`, `ANCHOR_DRIFT`, `LAYER_CLIPPING`, `DETACHED_LIMB`, `EMPTY_FRAME`). Exit 2 means unreadable or malformed input.

### Step 4 — Render one action frame

```sh
pxs-gen render <dir> --action idle --frame 0 --out <dir>/.pxs-gen/previews/idle-0.png
```

Gate: exit 0, PNG written to `--out`, and stdout is a `pxs-gen/spatial-manifest/2.0` manifest with `actionId`, `frameIndex`, `scale`, `frames: {}` and single-mode geometry via `partAnchorPx`/`occupiedBBoxPx`. Out-of-range frames and unknown actions fail with `PREVIEW_INVALID`.

### Step 5 — Build deterministic artifacts

```sh
pxs-gen build <dir> --out <dir>/dist
```

Gate: exit 0, `<out>/character.json` is canonical source and `<out>/character.build.json` is a `pxs-gen/build/2.0` artifact compiled through `compileV2Character`. Repeat builds are byte-identical.

### Step 6 — Checkpoint and undo

```sh
pxs-gen checkpoint <dir> --message aligned
pxs-gen undo <dir>
```

Gates: `checkpoint` exits 0 with a new id `checkpoint-<newRevision>` matching the newly bumped revision (after `init` at revision 1 / `checkpoint-1`, the first explicit checkpoint is `checkpoint-2`/revision 2; existing checkpoints are never overwritten); CLI `undo` restores only the latest checkpoint snapshot at a new revision with exit 0 without modifying checkpoint metadata (restore a named checkpoint with MCP `pxs_undo { workspace, checkpointId }` or `CharacterWorkspace.undo(id)`; the CLI has no checkpoint-id selector).

### Step 7 — Simulate deterministic playback

```sh
pxs-gen simulate --bundle <dir>/dist/character.json --ticks 300 --seed 42 --strict
pxs-gen simulate --workspace <dir> --ticks 300 --action idle
```

Gates: exit 0 with `samples.length === ticks`; repeating the same command yields byte-identical output. `--strict` rejects bundles with compiled structural errors.

### Step 8 — Preview in the static Viewer

```sh
pxs-gen preview [--port 4173] [--dist <dir>]
```

Gate: exit 0 prints the loopback static Viewer URL (`http://127.0.0.1:<port>/`) and shuts down cleanly on interrupt. Open the Viewer page, drop `<dir>/dist/character.json` (or a bundle folder or ZIP with `character.json`/`bundle.json` at its root) plus optional `pxs-action-ext/2.0` JSON files directly onto the stage. Use the 28-preset Action Deck (Play/Pause, Step, Restart, speeds `0.25x`/`0.5x`/`1x`/`2x`), whitebox `onion-skin`/`side-by-side` comparison, Grid/Body guide/Overflow indicators, 14 slot try-on toggles, `Run auto-cycle` QA, and the diagnostics/pose-coverage tables. The Viewer is client-side, keeps files in the browser, and has no workspace or token API.

### Verified Archetypes

Five original MIT-licensed `pxs-gen/2.0` delta bundles ship as ready references and can be validated directly or dropped into the Viewer:

- `examples/characters/knight/character.json`
- `examples/characters/mage/character.json`
- `examples/characters/rogue/character.json`
- `examples/characters/engineer/character.json`
- `examples/characters/archer/character.json`

Each bundle compiles all 28 preset actions, validates clean, carries its own `LICENSE-MANIFEST.json`, and is verified in the accepted Viewer at `0/28` structural breaks, zero overflow frames, first-drop pass, and independent neutral-palette blind distinctness mean `4.9/5` (10/10 pairs at least 4, minimum pair 4). Showcase PNG/GIF assets and SHA-256 provenance are recorded in `docs/assets/showcase-provenance.json`; regenerate them with `node scripts/render-v2-showcase.ts --all --out docs/assets` and verify docs with `node scripts/verify-v2-docs.ts`.

## MCP Surface

MCP exposes exactly seven tools: `pxs_init`, `pxs_validate`, `pxs_render`, `pxs_build`, `pxs_checkpoint`, `pxs_undo`, `pxs_preview`.

- `pxs_init { workspace, template? }` — defaults to `humanoid-64`.
- `pxs_validate { workspace, strict? }`.
- `pxs_render { workspace, action, frame, out }`.
- `pxs_build { workspace, out }`.
- `pxs_checkpoint { workspace, message }`.
- `pxs_undo { workspace, checkpointId? }`.
- `pxs_preview { workspace, action?, frame? }` — read-only PNG base64 and manifest; writes no files. A standalone directory containing only `character.json` previews at revision 1 and does not create `.pxs-gen`; when `.pxs-gen` exists it reads revision metadata and checks the pending commit journal, returning `RECOVERY_REQUIRED` without recovering if a journal is pending.

## CLI Surface

The CLI exposes exactly eight commands: `init`, `validate`, `render`, `build`, `checkpoint`, `undo`, `simulate`, `preview`. Removed commands and flags return usage errors; never present them as available.

## Evidence

Retain each gate command's exit code and its JSON, PNG, Spatial Manifest, build outputs, checkpoint id, simulation samples or Viewer URL. The executable workflow test in `packages/cli/test/skill-workflow.test.ts` runs the documented CLI gates against a fresh workspace.

## References

- Starter fixture and bundle: `fixtures/starter-humanoid/`
- Standalone Viewer integration: `examples/starter-humanoid/`, `examples/react/`, `examples/vue/`
- Protocol v2 contract: [docs/protocol-v2.md](../../docs/protocol-v2.md)
- Release topology: [docs/releasing.md](../../docs/releasing.md)
