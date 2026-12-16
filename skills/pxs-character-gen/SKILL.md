---
name: pxs-character-gen
description: Use when creating, generating, or editing a pxs-gen character workspace, pixel or voxel character bundle, or multi-tier template or concept-imported character; covers the six-pillar design grammar, 48/72/128/256 tiers, mandatory craft gates, spatial acceptance, deterministic simulation, build, and .aseprite export.
---

# pxs-character-gen

## Load Order

Load for a request that creates, generates, or edits a character workspace or pixel or voxel bundle. Read Steps 1–6 before changing character files; unrelated image generation and protocol-only edits use their own contracts. Outside this repository, invoke the CLI via `npx -y @pxs-gen/cli` (or install globally with `npm install -g @pxs-gen/cli` to run `pxs-gen`), and configure MCP with `npx -y @pxs-gen/mcp`; inside a repository checkout, run `node packages/cli/src/bin.ts`. MCP clients use the `pxs_*` tools listed in each step.

## Workflow

Run Steps 1–6 in order. Every gate is mandatory: a non-zero exit or an unmet output condition stops the workflow until its cause is fixed and the failed gate reruns green. The flagship visual path is multi-tier templates → adaptive concept-to-semantic pixel import → procedural motion/VFX → `.aseprite`.

## Step 1 — Six-pillar design grammar and palette

Design and audit the character against the six pillars before choosing a source:

1. **Silhouette and 60-30-10.** Split mass into roughly 60% dominant silhouette, 30% secondary movement or limb/cape mass, and 10% accent, weapon, or tip. The character must read at native 1× zoom and stay inside the frame.
2. **Roughness contrast.** Pair soft cloth/hair with hard metal/hardware and smoother skin or eye highlights; do not render every material at one shading roughness.
3. **Three or more material families with authored hue-shifted ramps.** Every palette slot owns a five-tone ramp (`deep`, `dark`, `mid`, `light`, `highlight`) with hue steps around `−12° / +0° / +10° / +22°` from dark to highlight and saturation capped at the mid tone. Each primary material (≥10% of material pixels) must use at least three distinct shades.
4. **Trim and hardware accents.** Add readable trim, buckles, gem, belt, or weapon hardware as interior accents; the detail gate expects interior hardware blobs of 2–16 px.
5. **Readable face at native zoom.** Preserve source eye, brow, and highlight pixels at every tier. The production concept import never overwrites the face; there is no face-overwrite option.
6. **Folds and native-tier detail.** Author interior garment fold runs (3–24 px in `cape`, `legs`, `legs_gear`, `torso`, `chest`, or garment-named materials), stair-step boundaries, and material breaks directly at the chosen tier. Never enlarge a lower tier.

Choose the material slots and actions, then confirm the palette has authored ramps and an ink/accent color. `starter-humanoid` remains available as the legacy 16×16 template; the flagship templates are `pro-vanguard-48`, `pro-vanguard-72`, `pro-vanguard-128`, and `pro-vanguard-256`.

## Step 2 — Choose a tier and source

### Tier selection

| Tier | Use when | Native detail expectation (`TIER_DETAIL`) | Motion unit `u = max(1, round(tier/48))` |
|---|---|---|---|
| `48` | Minimum tier, inventory icons, compact portraits, smallest bundles | boundaryTurns ≥ 24, headShadePairs ≥ 4, foldSegments ≥ 1, hardwareBlobs ≥ 1, stairRunLengths ≥ 1 | 1 px; `attack`/`idle`/`walk` only |
| `72` | Standard mobile or sprite-sheet character | ≥ 36 / ≥ 6 / ≥ 2 / ≥ 2 / ≥ 2 | 2 px |
| `128` | Hero sprite, HD display character | ≥ 60 / ≥ 10 / ≥ 3 / ≥ 3 / ≥ 2 | 3 px |
| `256` | Flagship, showcase, portrait-grade character | ≥ 120 / ≥ 16 / ≥ 5 / ≥ 5 / ≥ 2 | 5 px |

Every tier is produced natively. A frame must not be an integer upscale of a smaller image: `detectNaiveUpscale(frame, null, k)` must be `false` for `k ∈ {2, 3, 4}`, and an action frame must pass `meetsTierDetail` and the six craft gates.

### Source order (flagship first)

1. **Template (default flagship).** Initialize a pro archetype at the target tier:
   ```sh
   pxs-gen init <dir> --template pro-vanguard-<48|72|128|256>
   ```
   The template ships the 13-slot 8-direction rig, authored hue-shifted ramps, behavior tree, `LICENSE-MANIFEST.json` (MIT), and `rig.spec.json`. Rename or restyle the archetype by editing its parts through the workspace commands; keep the MIT manifest hashes valid.

2. **Concept PNG (illustration-driven flagship).** Start from a workspace whose palette slots name the concept material families, then import a 512–1024 square RGBA PNG (transparent background, continuous-tone, full-body six-pillar character) at the target tier:
   ```sh
   pxs-gen import-png --workspace <dir> --part <part-id> --file <concept.png> --mode concept --target-size <48|72|128|256> --color-mode adaptive [--allowed-slots a,b,c]
   ```
   `--color-mode adaptive` is the default and preserves source clusters with explicit per-cluster RGBA while tagging every pixel to a semantic palette slot and shade; `--allowed-slots` restricts tagging to the listed palette slots. `--no-craft` is available only for deliberate drafts. The import preserves source face pixels at every tier (there is no face-overwrite flag), normalizes L-corners/orphans/spurs, and refuses the import with `CRAFT_GATE_FAILED` if the craft audit fails.

3. **Structural bakery (drafting base, not final hero pixels).** Generate a parametric structural under-drawing and multi-pose rig:
   ```sh
   pxs-gen bake-character --spec <rig.spec.json> --out <dir> [--facing 4dir|8dir] [--no-craft]
   ```
   The bake writes a valid workspace (`character.json`, `parts/`, `bt.json`, copied `rig.spec.json`) with clean cel bands, 4/8-direction grids, `vox-3d` parts, and `cel.specklePct <= 1` in under 5 seconds at 128/256. Refine the baked grids through parts, patches, templates, or a concept pass before shipping; do not treat a raw bake as finished hero art. MCP equivalent: `pxs_bake_character { workspace, spec, facing?, craft? }`.

## Step 3 — Parts, equipment, actions, and motion

Create or replace parts with `pxs_upsert_part` (CLI: `pxs-gen upsert-part --workspace <dir> --file <part.json>`). Patch pixels with `pxs_patch_part_region` (CLI: `pxs-gen patch-part-region --workspace <dir> --part <id> --patch <patch.json>`) and adjust anchors with `pxs_patch_part_anchor` (CLI: `pxs-gen patch-part-anchor --workspace <dir> --part <id> --dx <n> --dy <n>`). Retime or edit clips with `pxs_patch_clip` (CLI: `pxs-gen patch-clip --workspace <dir> --clip <id> --op <op.json>`).

Extend actions and clips while preserving the rig's slot order and required slots. Every `play_action` leaf in the behavior tree uses `waitForCompletion: true`; install a changed tree with `pxs_set_tree` (CLI: `pxs-gen set-tree --workspace <dir> --file <tree.json>`).

Compose procedural motion, slash/dash VFX, and hitstop or camera-shake events instead of hand-authoring offsets:
```sh
pxs-gen compose-motion --workspace <dir> --spec <motion.json> [--dry-run]
```
The motion spec uses `{ schema: "pxs-gen/motion-spec/1", actionId, clipId, arc, frameCount, frameMs, primarySocket, secondary: [{ socket, lagFrames, sag }], vfx?: { partId, socket, strikeFrames, variants }, events?: [{ id, atFrame, kind: "hitstop" | "camera_shake", durationMs, scale?, amplitude?, frequencyHz? }] }`. Arcs are `anticipate_strike_follow`, `idle_breath`, `walk_cycle`, `roll`, and `dash`; VFX parts appear only on tagged actions and strike frames; events become existing `custom_action` records. MCP equivalent: `pxs_compose_motion { workspace, spec, expectedRevision?, dryRun? }`.

## Step 4 — Validation, simulation, and mandatory craft gates

Run all three gates; each must exit `0`:

```sh
pxs-gen validate --workspace <dir> --strict --craft
pxs-gen simulate --workspace <dir> --ticks 300 --seed 42 --strict
pxs-gen audit-craft --workspace <dir> --strict --json
```

- `validate --strict --craft` (MCP `pxs_validate { workspace, strict: true, craft: true }`) must report `ok: true` and `craft.passed: true`, with zero error-severity issues (`RAGGED_ROW`, `UNKNOWN_SYMBOL`, `POSE_DRIFT` are reported as diagnostics; warnings must be understood).
- `simulate --strict` (MCP `pxs_simulate { workspace, ticks, seed, strict: true }`) must report `stats.duplicateTriggers === 0` and `stats.rejectedIntents === 0` with positive `playActionIntents`.
- `audit-craft --strict --json` (MCP `pxs_audit_craft { workspace, strict: true }`) must exit `0` with `passed: true` on every action. Exit `3` is a craft gate failure; exit `2` is an input error. The six mandatory gates per frame are: `outer2pxPct <= 5`, `lCornerDoubles === 0`, `orphanColorPct <= 2`, `flatBlobPct <= 35`, `minShadesPerPrimary >= 3`, and `nonStaticFrameDelta === true` for multi-frame actions. Also verify `meetsTierDetail` and `detectNaiveUpscale(frame, null, k) === false` for `k ∈ {2, 3, 4}` at the chosen tier.

## Step 5 — Spatial acceptance and anchors

For each body part, render the aligned view and inspect its manifest:
```sh
pxs-gen render-preview --mode part_aligned --part <id> --scale 8 --workspace <dir> --out <dir>/.pxs-gen/previews/<id>.png --manifest <dir>/.pxs-gen/previews/<id>.json
```
Read `partAnchorPx.<id>` and `occupiedBBoxPx.parts.<id>`. Correct an anchor with `pxs-gen patch-part-anchor --workspace <dir> --part <id> --dx <n> --dy <n>` one pixel at a time, then rerender until the anchor cell equals the socket projection and the occupied bbox lies inside the frame. Anchors, hitboxes, and volumes must remain valid; never move an anchor by changing the grid.

Finish with the inspect view and an aligned checkpoint:
```sh
pxs-gen render-preview --mode inspect --workspace <dir> --out <dir>/.pxs-gen/previews/inspect.png --manifest <dir>/.pxs-gen/previews/inspect.json
pxs-gen checkpoint --name aligned --workspace <dir>
```
MCP equivalents: `pxs_render_preview { workspace, mode: "part_aligned" | "inspect" | "single", out?, partId?, scale?, facing?, hideEquipment?, overlays? }` and `pxs_checkpoint { workspace, name, expectedRevision?, dryRun? }`. Gate: the aligned render, inspect render, and checkpoint all exit `0`, and the manifest satisfies the anchor and bbox conditions.

## Step 6 — Package and .aseprite export

```sh
pxs-gen build --out <dir>/dist --workspace <dir>
pxs-gen validate --strict --workspace <dir>
pxs-gen export-aseprite --workspace <dir> --out <file.aseprite> --action <id> [--facing <d>]
pxs-gen import-aseprite --workspace <dir> --file <file.aseprite> [--mode append|replace]
```

`build` writes `character.source.json` and `character.baked.json`; MCP `pxs_build { workspace, out }`. `export-aseprite` writes one deterministic `.aseprite` clip with layers, tags, palette entries, and event metadata; MCP `pxs_export_aseprite { workspace, out, actionId, facing? }`. `import-aseprite` applies layers/tags/events back into the workspace; MCP `pxs_import_aseprite { workspace, file, mode?, expectedRevision?, dryRun? }`. Emit the host integration with an import map plus `Runtime`, `CharacterController`, and `drawFrame`; `examples/starter-humanoid/` is the runnable host reference and `examples/characters/` carries the tier-spanning character workspaces and compiled bundles. In this repository run `node --test test/starter-standalone.test.ts` for the standalone proof; elsewhere keep `pxs-gen preview <dir>` running and confirm its tokenized `/api/state` answers `200`.

## Decision Rules

Use the six pillars and 60-30-10 in Step 1, pick `48`/`72`/`128`/`256` natively in Step 2, prefer templates for production and adaptive concept import for illustration-driven characters, and use `bake-character` only as a structural under-drawing/multi-pose drafting base. Keep every `play_action` leaf at `waitForCompletion: true`, treat every Step 4–6 gate as mandatory, and never ship a frame that fails craft, `meetsTierDetail`, or the naive-upscale check.

## Evidence

Retain each gate command's exit code and the JSON, manifest, PNG, checkpoint, `.aseprite` hash, or build output that satisfies its completion condition. Example workspaces and compiled bundles live under `examples/characters/`.

## References

Open `examples/starter-humanoid/index.html` and `examples/starter-humanoid/main.js` when emitting the host integration. Use `pxs_workspace_open`, `pxs_upsert_part`, `pxs_patch_part_region`, `pxs_patch_part_anchor`, `pxs_patch_clip`, `pxs_import_png`, `pxs_bake_character`, `pxs_compose_motion`, `pxs_set_tree`, `pxs_validate`, `pxs_simulate`, `pxs_audit_craft`, `pxs_render_preview`, `pxs_checkpoint`, `pxs_build`, `pxs_export_aseprite`, and `pxs_import_aseprite` for MCP-driven work.
