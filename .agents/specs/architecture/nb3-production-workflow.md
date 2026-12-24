# Architecture: PXS-Rig production workflow

## Scope

This page covers how PXS-Rig raw character assets are authored and compiled: Dual-Channel Mode A/B cards and prompts, the AGY `image-generator` default channel, the 2-Bone IK Z-buffer emitter, the native-pitch lossless extractor, the four-skill system, pilot-gate/falsifier discipline, rig bundle compilation and the optional skill submodule and licensing model. It does not describe runtime compositing rules or export formats.

## Current state

### Dual-Channel cards and prompts

`packages/workspace/src/ref-card.ts` produces `pxs-ref/1` cards on a flat `#FF00FF` magenta background:

- `composeRef1Card` composes a square style-master grid onto a `ref1` card.
- `composeActionCard` composes a 3-greyscale virtual grid onto a `ref2-action` card in a `1x4` or `2x4` layout, with frame count, centers, base Y and face budget metadata.
- `composePartCard` composes a zero-occlusion 1×4 part-sticker grid onto a `ref2-part` card with up to four isolated views.

`FACE_BUDGET` and `CARD_GEOMETRY` define cell size, virtual grids, proportions and face rules for `chibi_24`, `chibi_32`, `cozy_48`, `studio_64`, `heroic_128`, `side_chibi_64` and `quad_pet_64`. `buildPrompt` implements Dual-Channel execution for each card kind: Mode A is the API/multimodal-edit channel with reference images, aspect ratio and resolution settings; Mode B is the manual web-chat drop channel that instructs the operator where to save the returned image. Prompts specify magenta background, hard pixel blocks, limb color guides, camera/facing, prop scope, back-view zero-eyes and face rules. The AGY built-in `image-generator` (Nano Banana, zero configuration, no API key) is the default image channel in the Skills; outside AGY they fall back to the `gemini-api` CLI and then to Mode B manual upload.

### 2-Bone IK Z-buffer emitter

`packages/workspace/src/ik-emitter.ts` is a TypeScript port of the MIT-licensed NB3 mannequin emitters. `solve2BoneIkYZ` solves analytic 2-bone IK in the sagittal plane with forward knee bend and clamped reach. `PixelZCanvas` projects 3D points into the cell and rasterizes ellipsoids and multi-step capsules with a per-pixel depth buffer. `renderSide2Frame` consumes a declarative `ActionKeyframe` (`bob`, `airLift`, `leanDeg`, leg/arm/foot/toe/elbow/head/body-yaw fields) and the active `RigProfile`, then emits an RGBA `ref2` frame, an exact semantic `partIdMask` with nine layers (`bg`, `head`, `torso`, `waist`, `arm_R`, `arm_L`, `leg_R`, `leg_L`, `outline`) and socket poses for `hand_R`, `hand_L`, `head_top`, `back` and `weapon_float`. `emitAction` packages the `1x4` (4-keyframe) or `2x4` (8-keyframe) card, part mask, `pxs-sockets/1` socket JSON and metadata for every profile except `quad_pet_64` (`quad_iso8`), which it rejects.

### Native-pitch lossless extractor

`packages/workspace/src/extract.ts` is a TypeScript port of the MIT-licensed NB3 extractor with no Python dependency. `ARCH_GRID` and `ARCH_GRID_2X4` hold virtual-grid layouts per archetype. `extractNb3` auto-detects `2x4` versus `1x4` from aspect ratio when `layout` is `auto`. `side_chibi_64` and explicit `autoPitch` use `extract4FramesAutoPitch`, which detects the native virtual-pixel pitch by gradient autocorrelation, performs sub-pixel phase search with 3×3 inner-core median sampling, keys strong/soft magenta with border flood and fringe despill, enforces frame slots, and reports `leak_pct`, `var_score`, `floatingFootAlert`, `nativePitch` and per-frame bounding boxes. When `preserveAirLift` is enabled, each frame is sampled inside its own vertical bounding box (`yOrigin` from that frame's `maxY`) before applying a clamped post-sample shift from `stripMaxY - maxY`, preventing pre-crop on tall airborne frames. Optional `lockHead` stabilizes the head band and applies whole-body core X alignment, reporting `lockHead.neckY` and `appliedDx`.

### Rig compilation

`compileRigCharacter` consumes a `CompileRigInput` and produces a `pxs-rig-character/1` bundle:

- For each action, the authoritative bald `baseRawPath` sheet is extracted with auto-pitch on `side2`; frames must match the declared frame count and cell size. The hair-bearing `rawPath` sheet is extracted at the same dimensions and aligned to every base frame with 2D face/head correlation (`alignFrameToReference`); hair pixels are derived by pixel diff inside `headBox` above `neckY` and split into `hair_bangs`/`hair_back`/`hair_top` using the profile's split boxes.
- Per-action keyframes drive `renderSide2Frame` to produce sockets and part-mask priors; `lockHeadTopSockets` aligns `head_top` across actions and frames.
- Base body, hair layers and each outfit are quantized separately into indexed layer families with independent palettes/LUTs. Outfits declare `composition: 'complete' | 'layered'` (default `'layered'`). For `'complete'` outfits (used by all eight shipped bundles), full character frames are quantized with a 24-color cap, `hairLayers` are omitted unless explicitly requested, and the outfit layer omits `neckY` clipping so zero-ghosting playback skips `base_body` and split hair layers. `buildRigPack` (`pxs-gen rig pack`) is the Wave 12 zero-ghosting one-command compiler: it sets `baseComposition: 'complete'` and `omitHairLayers: true` by default, compiling `rle-b64/1` `pxs-rig-character/1` bundles with 24-color complete outfits. For `'layered'` outfits, frames come from per-action raw sheets matched to the base strip's cell width and height and extracted at the action's layout (`1x4` or `2x4`): for default `'body'` humanoid outfits, frames are aligned to the base frame by face correlation (or contour alignment where `usesFaceAlignment` is false) and clipped below the pose-adjusted `neckY` cut with nearest-outfit edge filling for pose-edge gaps; for `coverage: 'full_head'` outfits, frames are copied from row `0` without `neckY` clipping (`shifts` `{ dx: 0, dy: 0 }`) and passed through `closeFullHeadSeam` and `occludeFullHeadBase`; for quadrupeds, `copyQuadOutfitFrame` builds a full-frame layer without humanoid `neckY` collar clipping.
- Gear stickers are extracted at native virtual-pixel pitch first (zero mixels), resized nearest-neighbor to target proportions, and indexed; `gearTelemetry` records `nativeSize`, `targetSize`, `step` and `leak_pct`, while each `SerializedGear` records `hairMode`, `socket` and `mount` plus optional `weaponClass`, `grip` and `compatibleSlots`.
- Telemetry records extraction metrics, gear metrics, palette metrics and `layerAlign` offsets for review.

The pipeline is exposed through the CLI (`packages/cli/src/cli.ts`): `pxs-gen ref --list-profiles` returns the catalog of all ten `RIG_PROFILES` and the four quadruped species (`cat_chibi`, `dog_shiba`, `fox_spirit`, `teacup_piggy`); `pxs-gen ref --ref1 --profile <id> [--species <species>] --out <dir>` emits `prompts.json` and (when a pose template exists) `ref1_pose.png`; `pxs-gen ref --id <actionId> --profile <id> [--dir <code|all>] [--species <species>] --out <dir>` emits `ref2` card(s) and Mode A/B prompts self-contained from bundled mannequins (no git submodule or Python): `side_chibi_64` writes `ref2.png`, `partIdMask.png`, `sockets.json` and `prompts.json`, `heroic_128`/`heroic_128_iso8` write `ref2_h0.png`, `ref2_h1.png` and `prompts.json`, and the remaining profiles write `ref2.png` and `prompts.json`; `--dir all` writes each canonical direction under `<out>/<DIR>/`, and `quad_pet_64` defaults `--species` to `dog_shiba`; `--species` is accepted only for `quad_pet_64` and any other profile rejects it as `INPUT_INVALID`. `pxs-gen ref --action <file> [--profile <id>] [--dir <dir>] --out <dir>` keeps the custom `ActionSpec` card path through `emitAction` (all profiles except `quad_pet_64`; `1x4` requires 4 keyframes, `2x4` requires 8). `pxs-gen extract` runs the extractor on a generated card (`--input`, `--profile`, `--out`, `--layout <1x4|2x4>`, `--dir <dir>`, `--auto-pitch`, `--preserve-air-lift`) and writes `strip.png` plus `telemetry.json`. `pxs-gen rig compile --config <file> --out <file>` runs `compileRigCharacter` from a JSON config whose raw paths resolve relative to the config file, writing the bundle with `rle-b64/1` payloads and a profile-derived `slotSchema` (`sockets` filtered from `SOCKET_IDS` to keys present in `profile.sockets`, `equipmentSlots: profile.equipmentSlots`, `primaryWeaponSlot: profile.primaryWeaponSlot`, `supportsSwappableHead: false`). `pxs-gen rig pack --id <charId> --profile <id> --action <spec> [...] --out <rig.json>` runs `buildRigPack` (complete 24-color zero-ghosting defaults, four `<spec>` forms: single-direction specs are `side_chibi_64` only, dual-card specs are `heroic_128`/`heroic_128_iso8` only, and a multi-direction action must cover every canonical direction of the profile) and reports `maxLeakPct`/`floatingFootAlerts`; `pxs-gen rig vfx-bank --out <file.json>` exports the bundled `vfx-bank/1`; `pxs-gen rig stats <file>` and `pxs-gen rig transcode <file> --codec <rle-b64/1|raw-b64/1> --out <file>` inspect and re-encode compiled bundles. `pxs-gen preview --bundle <rig.json> --out-html <file.html> [--vfx <vfx-bank.json>] [--with-default-vfx] [--title <str>]` writes the portless single-file HTML preview. `ref`, `extract`, `rig compile` and `rig stats` reject profile ids outside `RIG_PROFILES`; `rig transcode` does not perform that profile check. Command details live in `export-adapters-and-release.md`.

### Skill system and AGY plugin

The repository ships four Agent Skills and a single-repo AGY plugin:

- `skills/pxs-create/SKILL.md` is the master entry from one prompt to a rigged character integrated into the project: it detects the project type, isolates all intermediates under `./.pxs-gen/<char-id>/` in the user workspace, runs the Pilot Gate, batches generation and `rig pack`, previews through `preview --bundle ... --out-html`, and wires the runtime (`<pxs-rig>`, `mountRig`, React, Vue or headless).
- `skills/pxs-character-gen/SKILL.md`, `skills/pxs-action-create/SKILL.md` and `skills/pxs-character-export/SKILL.md` cover build/compile/preview/calibration, `pxs-action/1` action authoring and rig export.
- Skills default to Wave 12 `PXS-Rig`: 24-color zero-ghosting `composition: 'complete'` with `omitHairLayers: true`, the AGY built-in `image-generator` as the primary image channel (falling back to `gemini-api` then Mode B), the Pilot Gate before batch generation, and `./.pxs-gen/` workspace isolation (never the plugin directory, the read-only submodule or `/tmp`). The legacy `'layered'` composition remains documented for compatible custom rigs.
- `.antigravity-plugin/plugin.json`, `.antigravity-plugin/README.md` and `assets/logo.svg` package the single-repo AGY plugin for the Desktop App Marketplace/Overview with no `mcp_config.json` or `sidecars/`; the Desktop App Auxiliary Pane opens the portless `preview --out-html` file and Chat Canvas supplies reference images.

### Pilot gate and falsifier discipline

Production runs follow a pilot-first workflow:

- A pilot gate requires user/owner verification of the `ref1` character design and one canonical direction/action before batch-generating remaining directions or actions. The skill mandates this gate (`ref1` plus one canonical direction such as `R` for `side2`) to avoid wasted generation calls.
- Before a batch, a small falsifier proves the riskiest assumption first (for example a single new action's raw sheet through extraction, toe/air-lift preservation and head-socket drift checks); only then does the full batch run. Extraction telemetry (`leak_pct`, `floatingFootAlert`, `nativePitch`) and workspace tests are the acceptance signals; a falsifier failure stops the batch and fixes the profile/card/keyframes instead of accumulating bad sheets.

### Skill submodule and licensing

`skills/nb3-pixel-character-craft` is an optional, read-only git submodule tracking the upstream `nb3-pixel-character-craft` repository, pinned at commit `519beae`. Its `SKILL.md` defines the original NB3 generation protocol (archetypes, perspectives, Pilot Gate, Mode A/B execution, extraction and assembly workflows); the repository's own Skills and ref synthesis do not require it. Bundled CC0 mannequin strips in `packages/workspace/mannequins/` let all ten `RIG_PROFILES` and four quadruped species synthesize `ref` cards and `ref1` poses without the submodule or Python. Core packages, CLI and tests build without checking out the submodule.

The repository is dual-licensed via `LICENSE`: code, tools, Viewer and documentation are MIT (including NB3-ported code with its upstream copyright notice), while original art assets, mannequins, pose cards and sample sprites are CC0 1.0 Universal.

## Invariants

- Every generated frame originates from a deterministic `ref2` card with `#FF00FF` background, exact virtual grid and limb color guide; no direct freehand sprite sheet enters the rig pipeline.
- Extraction is lossless at native pitch: output frame pixels equal sampled virtual-grid pixels (nearest-neighbor placement only), and reported `leak_pct` stays within the extraction's acceptance threshold before a sheet is accepted.
- The base body raw sheet is authoritative and bald; hair and outfit layers are derived relative to aligned base frames, not generated as replacements for base pixels.
- `alignFrameToReference` keeps layer alignment within the profile's head box; head/hat socket drift is checked across actions and frames.
- Skills default to `composition: 'complete'` with `omitHairLayers: true` and the AGY `image-generator` channel; generation intermediates stay under the project workspace's `./.pxs-gen/<char-id>/` and never in the plugin directory, `/tmp` or the read-only submodule directory.
- All ten `RIG_PROFILES` and four quadruped species synthesize `ref` cards from bundled mannequin assets without the git submodule or Python; the submodule remains optional and read-only.
- Only MIT-compatible code and CC0 assets are imported; upstream notices are preserved in ported source headers.
- A pilot gate precedes batch generation, and a falsifier precedes expensive batches.

## Where it lives

- `packages/workspace/src/ref-card.ts` — ref1/ref2 card composition, `FACE_BUDGET`, Dual-Channel Mode A/B prompt builder.
- `packages/workspace/src/mannequin-assets.ts`, `packages/workspace/mannequins/` — bundled CC0 mannequin strips, `listRefProfiles`, `synthesizeRef1` and `synthesizeRefAction` across all ten profiles and four quadruped species.
- `packages/workspace/src/rig-pack.ts` — `parseRigPackSpecs` and `buildRigPack` (complete/zero-ghosting one-command compiler).
- `packages/workspace/src/ik-emitter.ts` — analytic 2-bone IK, Z-buffer rasterizer, socket/part-mask emission.
- `packages/workspace/src/extract.ts` — virtual-grid extraction, auto-pitch, head lock and extraction telemetry.
- `packages/workspace/src/rig-pipeline.ts` — `compileRigCharacter`, hair/outfit layer derivation, face alignment and indexing.
- `packages/cli/src/cli.ts`, `packages/cli/src/ref.ts`, `packages/cli/src/extract.ts`, `packages/cli/src/rig.ts`, `packages/cli/src/preview.ts`, `packages/cli/src/preview-html.ts` — `pxs-gen ref`, `pxs-gen extract`, `pxs-gen rig compile|stats|transcode|pack|vfx-bank` and `pxs-gen preview --out-html` over the workspace card, extraction, compilation and preview modules.
- `skills/pxs-create/SKILL.md`, `skills/pxs-character-gen/SKILL.md`, `skills/pxs-action-create/SKILL.md`, `skills/pxs-character-export/SKILL.md` — four Agent Skills (master entry plus build, action and export workflows).
- `.antigravity-plugin/plugin.json`, `.antigravity-plugin/README.md`, `assets/logo.svg` — single-repo AGY plugin packaging.
- `packages/workspace/test/extract.test.ts`, `packages/workspace/test/rig.test.ts` — card, extraction, alignment and pipeline tests.
- `skills/nb3-pixel-character-craft/SKILL.md` — optional read-only submodule's NB3 generation protocol, archetypes, pilot gate and mode workflows.
- `.gitmodules`, `LICENSE` — submodule declaration and dual-license terms.

## Change obligations

Changes to card layouts, face budgets, prompt channels (including the AGY `image-generator` default and fallbacks), IK kinematics, extraction sampling, layer derivation, `rig pack` defaults, pilot/falsifier rules, Skill workflow steps or `./.pxs-gen/` workspace isolation, the `ref`/`extract`/`rig`/`preview --out-html` CLI surface, AGY plugin packaging or submodule pinning must update this page and the affected tests in the same change. Changes to the skill submodule pin must update the recorded commit reference here.
