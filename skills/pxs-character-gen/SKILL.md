---
name: pxs-character-gen
description: Use when creating, editing or validating a pxs-gen/2.0 delta-only 64x64 pixel humanoid character workspace, emitting reference guides and prompts, importing reference PNGs, rendering a frame, building deterministic artifacts, checkpointing, undoing, simulating playback or previewing bundles in the static Viewer with the pxs-gen CLI or MCP server.
---

# pxs-character-gen

## Load Order

Use this skill for a `pxs-gen/2.0` delta-only character workflow on the locked `humanoid-64` base and `actionLib: "2.0.0"`. Outside this repository run the CLI with `npx -y @pxs-gen/cli` (or install globally and run `pxs-gen`) and configure MCP with `npx -y @pxs-gen/mcp`; inside a repository checkout run `node packages/cli/src/bin.ts`.

## Bundle Contract

A character is one self-contained `<dir>/character.json`:

- Fixed schema `pxs-gen/2.0`, immutable base `humanoid-64` (version 2), locked `actionLib: "2.0.0"`, 64x64 canvas and `groundY = 50`.
- Palette ramps are 3-tone or 6-tone `#rrggbb` tuples: `[dark, mid, light]` or `[outline, deep, dark, mid, light, highlight]`, with authored luma strictly increasing `dark < mid < light`. `palette.materials` maps every non-primary letter material to a ramp, and `palette.slotRamps` maps every supplied slot to a ramp; `materials.primary` is forbidden, and the reserved base ramp names (`body_primary`, `body_shadow`, `body_skin`, `body_skin_shadow`, `vfx`) cannot be replaced.
- Rasters use the closed 33-character symbol alphabet: `.` and space transparent, `#` ink, digits `1`..`6` for the part's primary material (`dark`, `mid`, `light`, `highlight`, `deep`, `outline`), and letters `s/S` skin, `h/H` hair, `m/M` metal, `w/W` wood, `c/C` cloth, `u/U` under, `t/T` trim, `a/A` accent, `g/G` gem, `o/O` glow, `v/V` vfx, `b/B` beta (lowercase dark, uppercase light). Bind digits per part to another declared material or `'primary'` with `part.symbols`; letters are never rebound.
- Part flags: `hidesHair` on helmet parts only, `noOutline` (required `true` on every `vfx` part), `attackOnly` on `weapon` parts only. `hidesSlots` and the flat frame fields `pose`/`dx`/`dy`/`flip` are retired.
- Closed slots: body `head`, `torso`, `bust`, `arms`, `legs`; equipment `hair`, `helmet`, `chest`, `arms_gear`, `legs_gear`, `cape`, `weapon`, `offhand`; plus `vfx`. Closed `PoseVariant` vocabulary: `default`, `idle_a`, `idle_b`, `walk_a`, `pass_a`, `walk_b`, `pass_b`, `windup`, `strike`, `follow`, `thrust`, `guard_low`, `upward`, `back_swing`.
- Per-layer action frames: each frame is `{ durationMs, layers }` where `layers` maps layer groups to `{ dx?, dy?, variant?, hidden?, partOverride? }`; `partOverride` is legal only on the `vfx` layer. Whole-body motion comes from each body layer's `dx`/`dy`; facing is chosen only by compile options `{ facing: 'e' | 'w', hideEquipment?: boolean }`.
- Locked 28 preset actions on `actionLib: "2.0.0"` total 110 frames and expose 14 generic VFX ids; custom actions attach only through typed `actionExtensions` (`pxs-action-ext/2.0`, optional extension `layers` scope). Never add rig geometry, sockets, anchors, default actions or clip arrays to a bundle.
- Variant matrix: every supplied part must provide `raster.poses` for every member of `REQUIRED_LAYER_POSES[SLOT_LAYER[slot]]`. Concretely `head`, `torso`, `hair`, `helmet`, `chest` need only `default`; `bust` needs `follow, walk_a, walk_b, strike`; `legs`, `legs_gear` need `pass_a, pass_b, strike, walk_a, walk_b`; `arms`, `arms_gear` need `follow, guard_low, strike, thrust, upward, walk_a, walk_b, windup`; `cape` needs `walk_a, walk_b`; `weapon` needs `back_swing, follow, strike, thrust, upward, walk_a, walk_b, windup`; `offhand` needs `follow, strike, windup` (these equipment sets are exactly the non-`default` variants `REQUIRED_LAYER_POSES` derives from the shipped library). Do not use broadcast-default substitutes. Pose fallback applies only when a layer explicitly requests a non-`default` variant: a non-exact outcome emits a `POSE_MISSING` warning, while `default` layers are never pose-checked.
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

Edit `<dir>/character.json` directly, or use the `@pxs-gen/workspace` kernel API (`upsertPart`, `patchPartRegion`, `patchPartAnchor`) which keeps transaction and validation gates. Keep `schemaVersion: "pxs-gen/2.0"`, `base: "humanoid-64"`, `actionLib: "2.0.0"`, closed slot and pose ids, palette references and inline raster shapes. Author 3-tone or 6-tone ramps, declared `materials`, `part.symbols` bindings, part flags and per-part poses matching `REQUIRED_LAYER_POSES`. Equipment slots require `palette.slotRamps[slot]` and a matching `equipment[slot]` part id.

### Step 3 — Validate

```sh
pxs-gen validate <dir> [--strict]
```

Gate: exit 0 and JSON `{ "ok": true, "issues": [] }`. Shape failures return exit 3 with stable `V2_*` issue codes and JSON Pointers; `--strict` additionally compiles all actions and reports 2.0 structural errors (`EDGE_OVERFLOW`, `ANCHOR_DRIFT`, `LAYER_CLIPPING`, `DETACHED_LIMB`, `EMPTY_FRAME`) and warnings. Exit 2 means unreadable or malformed input.

Run the deterministic fidelity self-check before rendering or previewing (inside a repository checkout; outside a checkout use `pxs-gen validate <dir> --strict` for schema and structural checks):

```sh
node scripts/qa-fidelity.ts --bundle <dir> --strict
```

Gate: exit 0 with a `pxs-gen/qa/1` report whose bundle entry has `errorCount: 0`, `poseMissingCount: 0`, `overflowCount: 0` and `uniqueFrameHashes >= 2` on all 28 preset actions. The report lists per-action frame counts, unique frame hashes, error/warning counts and diagnostic `codes`; `--out <dir> --sheets <ids> --gifs <ids>` writes deterministic contact-sheet PNG/GIF proofs.

### Step 4 — Render one action frame

```sh
pxs-gen render <dir> --action idle --frame 0 --out <dir>/.pxs-gen/previews/idle-0.png
```

Gate: exit 0, PNG written to `--out`, and stdout is a `pxs-gen/spatial-manifest/2.0` manifest with `actionId`, `frameIndex`, `scale`, `frames: {}` and single-mode geometry via `partAnchorPx`/`occupiedBBoxPx`. Out-of-range frames and unknown actions fail with `PREVIEW_INVALID`.

### Step 5 — Build deterministic artifacts

```sh
pxs-gen build <dir> --out <dir>/dist
```

Gate: exit 0, `<out>/character.json` is canonical source and `<out>/character.build.json` is a `pxs-gen/build/2.0` artifact compiled through `compileV2Character`. Repeat builds are byte-identical. Frames carry no per-frame pose summary fields; poses resolve per layer.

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

Gate: exit 0 prints the loopback static Viewer URL (`http://127.0.0.1:<port>/`) and shuts down cleanly on interrupt. Open the Viewer page; it auto-loads the `Whitebox` (`humanoid-64`) showcase entry, plays `idle` and reports `Loaded`. The Showcase switcher loads Whitebox, Starter, Knight, Mage, Rogue, Engineer and Archer through the same showcase path. Drop `<dir>/dist/character.json` (or a bundle folder or ZIP with `character.json`/`bundle.json` at its root) plus optional `pxs-action-ext/2.0` JSON files directly onto the stage; a file/folder/ZIP replaces the showcase entry, and invalid character or extension drops keep the previous character loaded while showing a plain-language toast.

Review controls and diagnostics in the Viewer studio:

- **Stage and view** — Zoom `4x`, `6x`, `8x`; Facing `Right` (`e`) / `Left` (`w`, mirrored recompile); Whitebox compare `Off`, `Onion-skin` and `Side-by-side`; Guides `Grid`, `Ground` (`y = 50`) and `Body` (32×32 at `[16, 18]`).
- **Action Deck** — grouped under `Locomotion`, `Combat`, `Reactions` and `Extensions`; all 28 presets in constant order plus validated extension actions sorted by id; Play/Pause, Step, Restart and speeds `0.25x`/`0.5x`/`1x`/`2x`.
- **Slot try-on** — one checkbox per body slot (5), equipment slot (8) and `vfx` (1), 14 toggles total, plus a `Whitebox` toggle for `hideEquipment`; slots absent from the loaded bundle are disabled with `title="Not present on this character"`.
- **Viewer diagnostics** — after every load, extension attach and slot toggle, read `window.__PXS_VIEWER_DIAGNOSTICS__` (deep-frozen `pxs-gen/viewer-diagnostics/1`) and confirm the hidden `<script id="pxs-viewer-diagnostics" type="application/json">` last body child contains the identical canonical JSON. Fields: `bundleId`, `contentHash`, `actionLib`, `source`, `extensions`, `actionCount`, `frameCount`, `brokenActions`, `errorCount`, `warningCount`, `poseMissingCount`, `overflowCount`, `loadMs`, and per-action `frameCount`, `uniqueFrameHashes`, `errors`, `warnings`, `codes`. The human UI shows no `V2_*` codes, JSON Pointers or stack traces; details stay in this machine channel. For the headless proof run `node scripts/qa-viewer.ts --dist packages/viewer/dist --out <dir>`. The Viewer is client-side, keeps files in the browser, and has no workspace or token API.

### Verified Characters

Six original MIT-licensed `pxs-gen/2.0` delta bundles ship as ready references and can be validated directly or dropped into the Viewer:

- `fixtures/starter-humanoid/character.json` (`starter-humanoid`)
- `examples/characters/knight/character.json`
- `examples/characters/mage/character.json`
- `examples/characters/rogue/character.json`
- `examples/characters/engineer/character.json`
- `examples/characters/archer/character.json`

Each bundle compiles all 28 preset actions and 110 frames with 0 errors, 0 `POSE_MISSING`, 0 overflow and at least 2 unique frame hashes per preset action under `node scripts/qa-fidelity.ts --strict`, carries its own `LICENSE-MANIFEST.json`, and has pairwise-distinct idle frame 0 `hashBytes` hashes across the six (asserted by `examples/characters/archetypes.test.ts`). Showcase PNG/GIF assets, the six-tile hero and `characters[]` SHA-256 provenance are recorded in `docs/assets/showcase-provenance.json`; regenerate them with `node scripts/render-v2-showcase.ts --all --out docs/assets` and verify docs with `node scripts/verify-v2-docs.ts`.

## Reference and prompt workflow

Image generation always happens outside the core tools; the CLI emits deterministic reference guides and a readable prompt, and imports the resulting PNGs as a delta-only bundle. Use this workflow when generating a new character variant from reference art:

1. `guide` — emit the whitebox reference images and `pxs-gen/prompt-template/1` prompt template.
2. External generation — generate the character PNGs with an image tool outside `pxs-gen` using the guide images and prompt.
3. `import` — convert the PNGs into a delta bundle on the `humanoid-64` base.
4. Feedback loop — run the four validation gates below, revise the inputs, and stop at the first passing loop (maximum `3` loops).

### Step 1 — Emit the guide and prompt

```sh
pxs-gen guide --subject character --out ./guides [--bg transparent|#rrggbb]
```

Defaults: subject `character`, background `transparent` and scale `4` (the scale option accepts `1..8`). The command writes `character-whitebox.png`, `character-slot-regions.png`, `character-anchor-grid.png`, `prompt-template.md` and `prompt-template.json` (`pxs-gen/prompt-template/1`), and prints `canonicalStringify({ out, files, schema })`. The prompt template is original readable text with no provider names.

### Step 2 — Generate reference PNGs outside the tools

Use the three guide PNGs plus `prompt-template.md` with any external image tool. Supply one PNG per equipment slot, or per slot and required pose. Every PNG is `64x64` or an integer multiple (`128`, `192` or `256`); larger images are rejected with `PNG_INVALID`. Transparent background (`--bg transparent`) treats `alpha < 128` as background; a key color (`--bg #rrggbb`) treats pixels within RGB distance `<= 48` as background and suppresses foreground key fringe within distance `<= 96` (two passes); 4-connected foreground components smaller than `4` px are removed as speckles.

### Step 3 — Convert reference PNGs with import

```sh
pxs-gen import <dir|bundle.json> --parts <slot>=<png>[,...] [--poses <slot>:<variant>=<png>[,...]] [--id <character-id>] [--ramp 3|6] [--bg transparent|#rrggbb] [--name-ramp <slot>=<name>[,...]] [--fit] [--out <file>] [--write]
```

- `--parts` supplies one PNG per equipment slot (`hair`, `helmet`, `chest`, `arms_gear`, `legs_gear`, `cape`, `weapon`, `offhand`); body slots in `--parts` report `SLOT_NOT_ALLOWED`. `--poses` supplies `<slot>:<variant>=<png>` images for required pose variants.
- Each image is downscaled by majority vote, cleaned of key-fringe (within distance `<= 96` of the key, two passes) and speckle components (area `< 4` px), quantized to at most 16 colors, aligned within `±2 px` to its slot region (or fitted with `--fit` on body-worn equipment slots), cropped to `SLOT_REGIONS` (`IMPORT_DRIFT` and `IMPORT_OVERFLOW` are warnings), and mapped to a 3-tone or 6-tone ramp (`--ramp 3|6`) from the slot's dominant hue cluster (dark outline and skin-like outliers excluded unless dark pixels are the majority; fewer than `ramp` distinct luma levels on the default image report `IMPORT_UNMAPPED`; supplied pose images map through the default slot ramp and may use any subset of its tones with no independent eligibility check). `--name-ramp` sets a ramp name; the default is `<slot>_<characterId>`.
- `--fit` standardizes a full-character reference supplied per slot for body-worn equipment slots (`hair`, `helmet`, `chest`, `arms_gear`, `legs_gear`): 4-connected components with height `<= 2` px are dropped, the remaining silhouette is nearest-neighbor scaled to height `24` px (width proportional) with pixel-center sampling on both axes (a one-pixel target axis samples the source center), centered at `x = 32` with its bottom row at `y = 49` (`groundY = 50`), and `±2 px` alignment is skipped with no `IMPORT_DRIFT`. The remaining body-worn equipment slots (`weapon`, `offhand`, `cape`) always keep the `±2 px` alignment even when `--fit` is true.
- Overlap priority is `helmet`, `hair`, `chest`, `arms_gear`, `legs_gear`, `weapon`, `offhand`, `cape`, except inside the torso band (`y >= 34`, `x 26..37`) where `chest` owns pixels ahead of `helmet` and `hair`. Hair imports clear the face/eyes window (`x 29..36`, `y 30..34` inclusive) before bounds and palette mapping by default (`ImportOptions.preserveFace`, default `true`; `false` keeps the pixels). After ownership, the base rig's protected joints (`[29,32]`, `[35,32]`, `[30,42]`, `[34,42]`) inside the slot region are cleared from every equipment crop after out-of-region overflow counting and before bounds and palette mapping. Dark colors (`luma < 40`) bucket into the dark/neutral ramp bucket before the saturation test; weighted quantile picks stay bounded to feasible distinct levels so skewed pixel weights never reject eligible levels; pose grids map through the slot's default ramp (`mapped.picked`) with no separate eligibility check. Emitted `helmet` parts carry `hidesHair: true` by default (`ImportOptions.hidesHair`, default `true`; `false` omits it).
- `SLOT_REGIONS` are inclusive canvas pixels (`x0..x1`, `y0..y1`):

| Slot | Region (inclusive x, y) |
| --- | --- |
| `helmet` | `20..44, 12..39` |
| `hair` | `21..43, 14..39` |
| `chest` | `23..40, 32..42` |
| `arms_gear` | `18..46, 36..45` |
| `legs_gear` | `23..40, 41..49` |
| `weapon` | `40..63, 12..49` |
| `offhand` | `0..21, 22..48` |
| `cape` | `8..25, 24..49` |

Pose coverage is explicit-only: every supplied slot must provide every variant in `REQUIRED_LAYER_POSES` for its layer via `--poses` (`hair`, `helmet` and `chest` need only `default`; `cape` also needs `walk_a`, `walk_b`; `weapon` also needs `back_swing`, `follow`, `strike`, `thrust`, `upward`, `walk_a`, `walk_b`, `windup`). Missing variants report `POSE_COVERAGE_REQUIRED` and `ok: false`; no pose is derived, mirrored or copied from `default`.

The output is a copy of the positional target's own base bundle (`<dir>/character.json` for a workspace directory or the given `bundle.json`; `fixtures/starter-humanoid/character.json` is only an explicit example target inside a repo checkout, not a default) with `id` set to `--id` (default `<base-id>-variant`; at most 54 characters so derived part and ramp ids fit, longer ids fail `IMPORT_INPUT_INVALID` before conversion) and only the converted slots written into parts, equipment and palette ramps; body slots and every other base field stay intact. `--out <file>` writes the canonical delta bundle JSON; `--write` checkpoints `before-import` and writes `<dir>/character.json` transactionally; with neither flag the command is a dry run. Stdout is `canonicalStringify({ ok, diagnostics, parts, written? })`; exit `0` when `ok`, `3` when diagnostics block the import, `1` on usage, `2` on input errors.

### Step 4 — Run the feedback loop

Run these four gates for each variant in order; any non-zero exit means revise the inputs (regenerated PNG, added pose images, changed `--bg`, `--ramp` or ramp names) and loop:

```sh
pxs-gen import ./my-hero --parts hair=./hair.png --out <trial>/character.json
pxs-gen validate <trial-dir> --strict
node scripts/qa-fidelity.ts --bundle <trial>/character.json --strict
node scripts/qa-viewer.ts --dist packages/viewer/dist --out <trial>/viewer --character <trial>/character.json
```

1. `import` exits `0`.
2. `validate <trial-dir> --strict` on a fresh workspace containing `character.json` exits `0` with `{ "ok": true, "issues": [] }`.
3. `qa-fidelity.ts --strict` exits `0` with `errorCount: 0`, `poseMissingCount: 0`, `overflowCount: 0` and `uniqueFrameHashes >= 2` on all 28 preset actions.
4. `qa-viewer.ts` exits `0`; `viewer-diagnostics.json` contains `window.bundleId` equal to the trial id, `errorCount: 0`, `poseMissingCount: 0`, `overflowCount: 0` and `equal: true`. Optional `--character <file>` and `--extension <file>` select the bundle and extension under test (defaults: `fixtures/starter-humanoid/character.json` and `packages/viewer/test/fixtures/wave.json`).

## MCP Surface

MCP exposes exactly eight tools: `pxs_init`, `pxs_validate`, `pxs_render`, `pxs_build`, `pxs_checkpoint`, `pxs_undo`, `pxs_preview`, `pxs_export`.

- `pxs_init { workspace, template? }` — defaults to `humanoid-64`.
- `pxs_validate { workspace, strict? }`.
- `pxs_render { workspace, action, frame, out }`.
- `pxs_build { workspace, out }`.
- `pxs_checkpoint { workspace, message }`.
- `pxs_undo { workspace, checkpointId? }`.
- `pxs_preview { workspace, action?, frame? }` — read-only PNG base64 and manifest; writes no files. A standalone directory containing only `character.json` previews at revision 1 and does not create `.pxs-gen`; when `.pxs-gen` exists it reads revision metadata and checks the pending commit journal, returning `RECOVERY_REQUIRED` without recovering if a journal is pending.

## CLI Surface

The CLI exposes exactly twelve commands: `init`, `validate`, `render`, `build`, `checkpoint`, `undo`, `simulate`, `preview`, `export`, `guide`, `import`, `slice`. Removed commands and flags return usage errors; never present them as available.

## Create an action

Create custom `pxs-action-ext/2.0` action extensions or open-pose PR proposals with `pxs-gen guide --subject action` / `pxs-gen guide --subject action --id <action-id> --name <text> --frames <n> --out <dir>` and `pxs-gen slice <dir|bundle.json> --sheet <png> --id <action-id> --name <text> --frames <n> --out <file>`; see [pxs-action-create](../pxs-action-create/SKILL.md).

## Export

Export sprite sheets, GIFs, frame sequences, Aseprite/TexturePacker JSON, Godot SpriteFrames, manifests and Viewer-ready ZIP archives with `pxs-gen export` or MCP `pxs_export`; see [pxs-character-export](../pxs-character-export/SKILL.md).

## Evidence

Retain each gate command's exit code and its JSON, PNG, Spatial Manifest, build outputs, checkpoint id, simulation samples, fidelity QA report (`pxs-gen/qa/1`) or Viewer diagnostics JSON (`pxs-gen/viewer-diagnostics/1`) and URL. The executable workflow test in `packages/cli/test/skill-workflow.test.ts` runs the documented CLI gates against a fresh workspace.

## References

- Starter fixture and bundle: `fixtures/starter-humanoid/`
- Standalone Viewer integration: `examples/starter-humanoid/`, `examples/react/`, `examples/vue/`
- Protocol v2 contract: [docs/protocol-v2.md](../../docs/protocol-v2.md)
- Release topology: [docs/releasing.md](../../docs/releasing.md)
