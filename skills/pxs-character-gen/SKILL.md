---
name: pxs-character-gen
description: Use when creating, generating, or editing a pxs-gen 2.0 character workspace or 64x64 pixel character bundle, including initializing from the starter-humanoid template, validating, simulating playback, rendering previews, building artifacts, and checkpointing with the pxs-gen CLI or MCP server.
---

# pxs-character-gen

## Load Order

Load for a request that creates, generates, or edits a `pxs-gen/2.0` character workspace or 64×64 pixel bundle. Outside this repository, invoke the CLI via `npx -y @pxs-gen/cli` (or install globally with `npm install -g @pxs-gen/cli` to run `pxs-gen`), and configure MCP with `npx -y @pxs-gen/mcp`; inside a repository checkout, run `node packages/cli/src/bin.ts`.

## Workflow

Run Steps 1–6 in order. Every gate is mandatory: a non-zero exit or failed condition stops the workflow until its cause is fixed and the gate reruns green. The authoring path is `starter-humanoid` → `pxs-gen/2.0` bundle edits → validate → deterministic simulate → render/build → checkpoint.

## Step 1 — Initialize the workspace

`starter-humanoid` is the only built-in template; the workspace tracks a single `character.json`:

```sh
pxs-gen init --template starter-humanoid <dir>
```

Gate: exit 0, JSON reports `revision: 1`, `template: "starter-humanoid"`, and a checkpoint `{ "id": "checkpoint-1", "name": "init" }`. An unknown template returns `TEMPLATE_UNKNOWN` and a non-empty directory returns `INIT_DIR_NOT_EMPTY` without writing.

## Step 2 — Author the pxs-gen/2.0 bundle

`<dir>/character.json` is a `pxs-gen/2.0` bundle with `base: "humanoid-64"` and `actionLib: "1.0.0"`:

- `palette`: `ramps`, `slotRamps`, `outline` (`classic_ink` or `sel_out_unified`), and `ink`; optional `vfxRamps`.
- `parts`: slot-keyed `V2Part` entries (`head`, `torso`, `bust`, `arms`, `legs`, and equipment slots), each with `id`, `slot`, and `raster.default` (optional `raster.poses` for pose variants) plus optional `hidesSlots`, `attackOnly`, `vfxId`.
- `equipment`: slot-to-part-id bindings for equipped parts; optional `vfxParts`/`vfx` and `actionExtensions` (`schemaVersion: "pxs-action-ext/2.0"`).

Edit the bundle directly or use the `@pxs-gen/workspace` kernel API (`upsertPart`, `patchPartRegion`, `patchPartAnchor`, `importPng`). Preserve the fixed `humanoid-64` base, `1.0.0` action library, slot ids, palette references, and raster shape invariants.

## Step 3 — Validate

```sh
pxs-gen validate --workspace <dir>
```

MCP: `pxs_validate { workspace }`. Gate: exit 0 and JSON `{ "ok": true, "issues": [] }`. Validation failures exit 3 with structured issues; exit 2 indicates invalid input.

## Step 4 — Simulate deterministic playback

```sh
pxs-gen simulate --workspace <dir> --action idle --ticks 300 [--dt <ms>] [--speed 0.25|0.5|1|2] [--facing e|w] [--hide-equipment]
```

Gate: exit 0 with `samples.length === ticks`; repeating the same command yields byte-identical output (`samples` and `transitions`), and the workspace remains valid.

## Step 5 — Render previews and build

```sh
pxs-gen render --workspace <dir> --mode single --out <dir>/.pxs-gen/previews/single.png [--manifest <dir>/.pxs-gen/previews/single.json]
pxs-gen render --workspace <dir> --mode inspect --out <dir>/.pxs-gen/previews/inspect.png [--scale <1-16>]
pxs-gen build --workspace <dir> --out <dir>/dist
```

MCP: `pxs_render { workspace, mode, out?, ... }`, `pxs_preview { workspace, mode, ... }`, `pxs_build { workspace, out }`. Gates: `render` writes the PNG and exits 0 with a `pxs-gen/spatial-manifest/2.0` manifest; `build` writes `character.json` and `character.build.json` (`schema: "pxs-gen/build/2.0"`) and repeated builds are byte-identical.

## Step 6 — Checkpoint, undo, and preview

```sh
pxs-gen checkpoint --workspace <dir> --name aligned
pxs-gen undo --workspace <dir> --id <checkpoint-id>
pxs-gen preview --port 4173
```

MCP: `pxs_checkpoint { workspace, name }`, `pxs_undo { workspace, checkpointId }`. Gates: `checkpoint` exits 0 with a new checkpoint id; `undo` restores the requested snapshot at a new revision; `preview` starts the static loopback preview server (`http://127.0.0.1:<port>/`) and accepts only `--port` and optional `--dist`.

Emit the host integration from [examples/starter-humanoid/](../../examples/starter-humanoid/): `index.html` imports `mountStarter` from `main.js` through an import map for `pxs-gen/protocol`, `pxs-gen/pixel`, `pxs-gen/runtime`, and `pxs-gen/render-canvas2d`, and fetches `dist/character.json`. `mountStarter({ canvas, scheduler, bundle })` returns `{ controller, character, framesDrawn, lastSample }`; the same module runs under Node with `--bundle <file> --ticks <n>`. In this repository run `node --test test/starter-standalone.test.ts`; React and Vue integrations live in `examples/react/` and `examples/vue/`.

## Decision Rules

Use `starter-humanoid` for initialization, keep bundles on `pxs-gen/2.0` with `humanoid-64`/`1.0.0`, use only the eight shipped CLI commands (`init`, `validate`, `simulate`, `render`, `build`, `checkpoint`, `undo`, `preview`) and the seven MCP tools (`pxs_init`, `pxs_validate`, `pxs_render`, `pxs_build`, `pxs_checkpoint`, `pxs_undo`, `pxs_preview`), and treat every gate in Steps 1–6 as mandatory. Never present removed commands or deleted paths as available.

## Evidence

Retain each gate command's exit code and the JSON, PNG, Spatial Manifest, build outputs, checkpoint id, or preview URL that satisfies its completion condition.

## References

Use the seven MCP tools `pxs_init`, `pxs_validate`, `pxs_render`, `pxs_build`, `pxs_checkpoint`, `pxs_undo`, and `pxs_preview` for MCP-driven work. Examples and fixtures: `fixtures/starter-humanoid/`, `examples/starter-humanoid/`, `examples/react/`, `examples/vue/`. Current package topology and release guidance: [docs/releasing.md](../../docs/releasing.md).
