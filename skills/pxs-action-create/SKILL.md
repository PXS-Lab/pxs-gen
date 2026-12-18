---
name: pxs-action-create
description: Use when creating a pxs-gen/2.0 custom action from a motion brief or reference spritesheet with the pxs-gen CLI — emit action guides and prompts, generate sheets outside the tools, slice and decompose closed poses into a validating pxs-action-ext/2.0 extension, or emit a pxs-action-ext-proposal/1 PR-contribution draft for open poses without mutating protocol assets.
---

# pxs-action-create

## Load Order

Start from a validated `pxs-gen/2.0` bundle on the immutable `humanoid-64` base (`starter-humanoid`, or the verified `knight`, `mage`, `rogue`, `engineer` and `archer` bundles). Outside this repository run the CLI with `npx -y @pxs-gen/cli` (or install globally and run `pxs-gen`) and configure MCP with `npx -y @pxs-gen/mcp`; inside a repository checkout run `node packages/cli/src/bin.ts`. For character authoring use [pxs-character-gen](../pxs-character-gen/SKILL.md); for export use [pxs-character-export](../pxs-character-export/SKILL.md).

## Inputs

- Bundle source: a workspace directory with `character.json` or a read-only `bundle.json` (for example `fixtures/starter-humanoid/character.json`). The action id must not collide with one of the 28 presets or an existing `actionExtensions` id.
- Motion brief: action id (`^[a-z][a-z0-9_]{0,31}$`), display name, frame count (`guide --subject action` accepts `1..16`; `slice` accepts `1..256`), loop flag (`--loop` / `--no-loop`), optional per-frame duration (`--duration`, default `140` ms).
- Reference sheet: a `64 * k` strip or grid PNG generated outside the tools (`--sheet`, the documented default input contract); optional color-key mask sheet (`--mask`) and/or per-layer sheets (`--layer`) are recommended when raw matching yields open-pose proposals or exact layer ownership is needed.
- Outputs: `--out <file>` for a closed-pose `pxs-action-ext/2.0` extension, or `--out-dir <dir>` (default `./pxs-action-proposals/<action-id>/`) for a `pxs-action-ext-proposal/1` PR draft.

## Step 1 Guide and prompt

```sh
pxs-gen guide --subject action --id wave --name Wave --frames 4 --out ./guides/action-wave
```

Writes `action-wave-grid.png` (one 256 px cell per frame with the whitebox at `idle` frame 0, cell borders, the `groundY` line and `SLOT_ANCHORS` crosses), `action-wave-masks.png` (base `LayerGroup` silhouettes filled with the fixed nine-color layer key plus a legend row; emitted by default, `--no-masks` opts out) and `prompt-template.md` / `prompt-template.json` (`pxs-gen/prompt-template/1`). The generated prompt always includes the `Layer color key` section and asks for a color-coded mask sheet in its checklist as optional guidance for exact layer ownership; `Pose rules` for the 14 closed pose variants, `dx/dy` bounds in `[-8, 8]`, negative constraints and the checklist are always included. The `--mask` slice input itself is optional and the raw sprite sheet remains the documented default input contract (`manualRedrawShare` `0.4692 <= 0.5`). `--id` must match `^[a-z][a-z0-9_]{0,31}$` and must not be a preset id; `--frames` accepts `1..16`; `--loop` marks the motion brief as looping.

## Step 2 Generate outside the tools

Image generation is never built into the CLI, MCP server or packages. Use the guide images and prompt with an external image model to produce the `frames`-cell raw spritesheet (the documented default input contract); optionally supply the matching color-coded mask sheet (`--mask`) or per-layer PNGs (`--layer`) when raw matching yields open-pose proposals or exact layer ownership is needed. Revise outside and re-run slicing; no provider call or credential belongs in core tools.

## Step 3 Slice and decompose

```sh
pxs-gen slice <dir|bundle.json> --sheet <png> --id <action-id> --name <text> --frames <n> \
  [--layout strip|grid] [--columns <n>] [--loop|--no-loop] [--duration <ms>] \
  [--mask <png>] [--layer <group>=<png>[,...]] [--align 0..8] [--colors 4|8|16] \
  [--pass 1|2|3] [--bg transparent|#rrggbb] [--out <file>] [--out-dir <dir>]
```

Input contracts:

- Sprite sheet: width and height are multiples of `64` with the same scale `k` (`k x (frames * 64)` for a strip; `k x (rows * 64)` by `k x (columns * 64)` for a grid), read row-major. Defaults: `--layout strip`, `--columns <frames>`, `--loop`, `--duration 140`, `--align 2`, `--colors 16`.
- Mask input (`--mask`, optional; recommended when raw matching yields open-pose proposals or exact layer ownership is needed): same pixel dimensions as the sheet; each pixel maps to the nearest fixed layer key color within RGB distance `<= 48`, farther opaque pixels count as `MASK_AMBIGUOUS` and are background, transparent or `#000000` is background. Keys: `cape #aa00ff`, `legs #ffff00`, `torso #00ffff`, `bust #ff00ff`, `head #ff8800`, `arms #00ff00`, `offhand #0000ff`, `weapon #ff0000`, `vfx #ffffff`.
- Layered input (`--layer <group>=<png>[,...]`): one sheet per `LayerGroup` with the same geometry as the sprite sheet; non-background pixels belong to that layer.
- Background for the sprite sheet and layered inputs follows `--bg` (`transparent` default, or `#rrggbb` with distance `<= 48`).

Raw-sheet default decision: the refreshed cheapest falsifier on a real 4-frame AI-generated `wave` sheet with the final solver recorded minimum `manualRedrawShare` `0.4692` across passes 1-3 (`<= 0.5`; the prior figure was `0.5184210526315789 > 0.5`), so the raw sprite sheet (`--sheet`) is the documented default input contract. The `--mask` color-coded mask input and `--layer` layered inputs are optional and recommended when raw matching yields `POSE_OUTSIDE_CLOSED_SET` proposals or needs exact layer ownership; raw multi-layer full-character sheets may yield proposals when a layer's silhouette is small relative to its remaining prior-support target.

Each frame is downscaled to 64x64 by majority vote, aligned to ground `y = 49` and center `x = 32` (`SLICE_DRIFT`), checked for border contact (`SLICE_OVERFLOW`) and emptiness (`SLICE_EMPTY`), and decomposed per layer against the closed 14 `PoseVariant` vocabulary within `LAYER_VARIANT_WHITELIST`. Frame RGB is median-cut quantized to the selected `--colors` budget (`4`, `8` or `16`) for matching and color tie-breaking; raw greedy ownership follows `cape, legs, torso, bust, head, arms, offhand, weapon, vfx` and each raw layer target `L = remaining ∩ priorSupport` (spatial union of that layer's allowed candidate silhouettes swept over the bounded alignment/transform offsets) is scored with harmonic `F1 = 2P / (|S| + |L|)`, where `P = |S ∩ L|`; the coverage union includes every in-bounds pixel of each selected silhouette while ownership claims only `S ∩ L`, and residuals are computed once from union coverage versus the aligned sprite (so missing counts silhouette pixels outside the sprite, including holes). When `|L_f[g]| >= 16` and best F1 is below `0.5` the layer/frame is reported as `POSE_OUTSIDE_CLOSED_SET` and the run requires a proposal. `manualRedrawShare = sum(unexplained + missing) / sum(target)`. Passes: `1` uses `--align`/`--colors`, `2` forces align `4`, `3` forces align `8` and colors `8`; run each to compare the share. Stdout is canonical `{ ok, manualRedrawShare, diagnostics, perFrame, output? }`; exit `0` when a closed-pose extension is emitted, `3` when a proposal is required or the sheet is unusable, `1` on usage errors and `2` on input errors (`SHEET_INVALID`, `INPUT_INVALID`, `OUTPUT_PATH_REFUSED`, unknown `--layer` group, id clashes). Closed-pose `--out <file>` writes `{ schemaVersion: 'pxs-action-ext/2.0', id, name, loop, frames, layers }` with default-valued fields omitted.

## Step 4 Attach and verify

Closed-pose extension: it must validate with `validateActionExtension(ext, { presetIds: PRESET_ACTION_IDS })` and never name pose ids outside the closed 14. Attach it to a proof workspace `<proof-dir>/character.json` (kept distinct from the original character bundle used for the Viewer extension check) and run the gates:

```sh
pxs-gen validate <proof-dir> --strict
node scripts/qa-fidelity.ts --bundle <proof-dir>/character.json --strict
node scripts/qa-viewer.ts --dist packages/viewer/dist --out <trial>/viewer --character <original-character.json> --extension <trial>/wave.json
pxs-gen simulate --bundle <proof-dir>/character.json --ticks 300 --action <id> --strict
```

`simulate` accepts `--bundle <proof-dir>/character.json` (or `--workspace <proof-dir>`); a proof workspace directory is not a JSON bundle file.

Each gate must exit `0`; the Viewer diagnostics list the extension id with `errors: 0`, and `simulate` returns `samples.length === 300`. Inside a checkout `pxs-gen build <dir> --out <dir>/dist` and `pxs-gen render` / `pxs-gen export` / `pxs-gen preview` / `pxs-gen init` / `pxs-gen checkpoint` / `pxs-gen undo` / `pxs-gen import` follow the same shipped command surface.

## Step 5 Open poses

When slicing reports `POSE_OUTSIDE_CLOSED_SET`, exit `3` and no extension is emitted. Open-pose frames use placeholder variant ids `<layer>_open_<k>` (`k` = occurrence order per layer) in `pxs-action-ext-proposal/1` frames (`frameCount` holds the frame count; `frames` is the array of frame layers); the proposal also carries `actionId`, `name`, `loop`, `durationMs`, `basedOnBundle`, `openPoses` (`{ layer, frames, samplePrefix: 'open-poses/<layer>' }`) and the `requiredChanges` list naming the protocol and doc files to change (`packages/protocol/src/v2/constants.ts POSE_VARIANTS`, `packages/protocol/src/v2/poses.ts REQUIRED_LAYER_POSES`, `packages/protocol/src/v2/validate.ts LAYER_VARIANT_WHITELIST`, `packages/protocol/src/v2/base.ts part poses`, `packages/protocol/src/v2/actions.ts`, `docs/protocol-v2.md`, `scripts/verify-v2-docs.ts POSE_VARIANTS`). The proposal is not a `pxs-action-ext/2.0` document and is rejected by `validateActionExtension` only on the placeholder variant ids, so it can never be attached as an extension.

`--out-dir <dir>` defaults to `./pxs-action-proposals/<action-id>/` under the cwd and writes `<action-id>.proposal.json`, `open-poses/<layer>-<frame>.png` (64x64 RGBA of that layer's pixels) and `README.md` with the PR title, motion brief, open-pose table with image links, the `requiredChanges` list and the note that `actionLib: "2.0.0"` changes only through this reviewed PR. Output guards resolve real destination paths and repository roots regardless of cwd, refuse `packages/`/`fixtures/`/`.pxs-gen` destinations, symlinked targets into protected files, input-bundle aliases, `--out-dir .`, and overwriting unrelated existing files (`OUTPUT_PATH_REFUSED`, exit 2). Proposal `README.md` starts with `<!-- pxs-action-proposal -->` and `<id>.proposal.json` is `pxs-action-ext-proposal/1`; re-running into a prior proposal directory or prior slice `--out` JSON is allowed, while unrelated existing files are left unchanged. Non-mutation rule: slicing never writes `packages/**`, `fixtures/**`, any workspace `character.json` or `.pxs-gen`, and `actionLib: "2.0.0"` changes only through a reviewed PR.

## Troubleshooting

- Exit `1` (`USAGE`): unknown flag, malformed `--layer` entry, invalid `--id`, `--frames` outside `1..256`, `--out` and `--out-dir` together, `--loop` and `--no-loop` together, invalid `--bg`/`--align`/`--colors`/`--pass`.
- Exit `2` input errors: `SHEET_INVALID` (geometry, mask/layer size mismatch), `INPUT_INVALID` (missing sheet/mask/layer file, unknown `--layer` group, or duplicate action id), `OUTPUT_PATH_REFUSED` (protected/aliased destination, symlink target into a protected file, or overwriting an unrelated existing file).
- Exit `3`: `POSE_OUTSIDE_CLOSED_SET` requires the proposal workflow; `SLICE_EMPTY` on every frame means an all-background sheet. Diagnostics also include `SLICE_DRIFT` (alignment shift), `SLICE_OVERFLOW` (border contact), `SLICE_CLIPPING` (layer silhouette clipped at frame edge) and `MASK_AMBIGUOUS` (off-key mask pixels).
- Low F1 or high `manualRedrawShare`: redraw the raw sheet outside the tools and rerun, or optionally supply `--mask`/`--layer` sheets (recommended for open-pose proposals or exact layer ownership) and rerun with `--pass 2` or `--pass 3`.

## MCP Surface

MCP exposes exactly eight tools: `pxs_init`, `pxs_validate`, `pxs_render`, `pxs_build`, `pxs_checkpoint`, `pxs_undo`, `pxs_preview`, `pxs_export`. Action slicing and action guide generation are CLI-only (`pxs-gen guide`, `pxs-gen slice`); MCP tools author, validate, render, build, checkpoint, undo, preview and export the resulting bundle and extension files.

## CLI Surface

The CLI exposes exactly twelve commands: `init`, `validate`, `render`, `build`, `checkpoint`, `undo`, `simulate`, `preview`, `export`, `guide`, `import`, `slice`.

```text
pxs-gen init <dir> [--template humanoid-64]
pxs-gen validate <dir> [--strict]
pxs-gen render <dir> --action <id> --frame <n> --out <file>
pxs-gen build <dir> --out <dir>
pxs-gen checkpoint <dir> --message <text>
pxs-gen undo <dir>
pxs-gen simulate --bundle <file> --ticks <n> --seed <n> [--strict]
pxs-gen preview [--port <n>] [--dist <dir>]
pxs-gen export <dir|bundle.json> --out <dir> [--formats <list>] [--actions <list>]
pxs-gen guide --subject action --id <action-id> --name <text> --frames <n> --out <dir> [--loop] [--masks|--no-masks] [--bg transparent|#rrggbb]
pxs-gen import <dir|bundle.json> --parts <slot>=<png>[,...] [--poses <slot>:<variant>=<png>[,...]] [--out <file>] [--write]
pxs-gen slice <dir|bundle.json> --sheet <png> --id <action-id> --name <text> --frames <n> [--layout strip|grid] [--columns <n>] [--loop|--no-loop] [--duration <ms>] [--mask <png>] [--layer <group>=<png>[,...]] [--align 0..8] [--colors 4|8|16] [--pass 1|2|3] [--bg transparent|#rrggbb] [--out <file>] [--out-dir <dir>]
```

Removed commands and flags return usage errors; never present them as available.

## Evidence

Retain each command's exit code, stdout JSON (`ok`, `manualRedrawShare`, `diagnostics`, `perFrame`, `output?`), the emitted `pxs-action-ext/2.0` file or the `pxs-action-ext-proposal/1` directory (`<id>.proposal.json`, `open-poses/*.png`, `README.md`), `validate --strict` `{ "ok": true, "issues": [] }`, `qa-fidelity` `errorCount: 0`, `qa-viewer` diagnostics and `simulate` sample count. Keep `requiredChanges` paths and the non-mutation check (packages, fixtures and input workspace unchanged; no `.pxs-gen` created) in the PR record.
