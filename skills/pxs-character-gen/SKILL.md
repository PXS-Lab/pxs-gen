---
name: pxs-character-gen
description: Use when driving a PXS-Rig pixel character (`pxs-rig-character/1`) through the pxs-gen CLI one command at a time — ref cards and prompts, image generation, `rig pack` zero-ghosting compilation, the manual `extract` plus `rig compile` layered compatibility path, rig inspection and preview. Not for the one-prompt path with project integration (`pxs-create`), a custom action spec alone (`pxs-action-create`) or export formats alone (`pxs-character-export`).
---

# pxs-character-gen

## Load Order

Use this skill to run the PXS-Rig character pipeline command by command: zero-image starters and bundle inspection (`pxs-gen rig starter`, `pxs-gen rig inspect`), reference cards and prompts (`pxs-gen ref`), raw sheet generation, zero-ghosting compilation (`pxs-gen rig pack`, incremental `rig pack --base`), inspection (`pxs-gen rig stats`, `pxs-gen rig transcode`), preview (AGY MCP App `pxs_preview_rig` / `pxs_open_studio`, `pxs-gen preview --out-html`, `preview --bundle` / `--dir` loopback Studio) and hand-off to `pxs-gen export`. It also owns the optional `layered` compatibility path: manual `pxs-gen extract` plus `pxs-gen rig compile` with swappable hair layers.

`../pxs-create/SKILL.md` is the master entry. Read it when the user wants a character created and wired into a project from one prompt; it owns brief detection, the `./.pxs-gen/<char-id>/` workspace layout, the Pilot Gate and project integration. This file is the manual reference it hands the single commands to.

Open `../pxs-action-create/SKILL.md` when an action needs a custom `pxs-action/1` spec, `../pxs-character-export/SKILL.md` for export flags and outputs, and `../pxs-use/SKILL.md` for project integration and game loops.

Command prefix: `pxs-gen` below means `npx -y @pxs-gen/cli@next` while the CLI ships under the `next` dist-tag, plain `pxs-gen` at GA, or `node packages/cli/src/bin.ts` in a checkout. The runtime package follows the same rule: `pxs-gen@next` under the `next` dist-tag, `pxs-gen` at GA. Node `>= 22.18.0` is required; run every command from the project root.

Image channel (dual-channel routing): the AGY built-in `image-generator` (`generate_image`, exposing `AspectRatio`, `ImageName`, `ImagePaths`, `Prompt`; zero API key, `1K` cap — `1344x756` at `16:9`, `1152x864` at `4:3`, no `image_size`/`background`/`mime_type` args) is the default. Prompt it for a **native transparent RGBA PNG (omitting `#FF00FF` and checkerboard)**: it returns a lossless `1344x756` 8-bit RGBA PNG (`backgroundMode: 'alpha'`, zero chroma-key leak, pink/magenta art preserved), whereas `#FF00FF` opaque prompts fall back to lossy RGB JPEG. Prefer `studio_64`, `side_chibi_64`, `cozy_48`, or `chibi_32`; warn before picking `heroic_128*` (`~5.25x` pitch on `1x4`, `lowPitchAlert: true`). When `gemini-api` CLI (`gemini-nano-banana-3` `v1beta`) is available, run `settings.nb3.cliCommand` from `prompts.json` (defaults to `--background transparent` across `ref1`, `part`, and `action`) for lossless `image/png`, `--thinking-level` (`medium` for `ref1`, `high` for `action`/`part`), `--input-resolution ultra_high`, `2K`/`4K` (`4K` `4:3` for `heroic_128*` `--layout 2x4`), and `--previous-interaction-id` for `ref1` edits. Pure `#FF00FF` (`--background magenta`) is strictly the opaque / manual Mode B fallback.

## Workflow

Each step ends at a stated criterion; start the next one only when it holds.

0. **Optional zero-image start or existing bundle.** Done when a `pxs-rig-character/1` bundle exists at a known path and its contents are known.
   - `pxs-gen rig starter --list` prints the eight bundled starters (`side_chibi_64_mvp`, `cozy_48_pilot`, `studio_64_pilot`, `cozy_48_iso8`, `studio_64_iso8`, `chibi_32_iso8`, `heroic_128_pilot`, `quad_pet_64_shiba`) as `{ id, profile, label, cell, actions, directions }`; `--list` cannot be combined with `--id`, `--out` or `--with-vfx`.
   - `pxs-gen rig starter --id <id> --out <dir> --with-vfx` writes `<dir>/rig.json` plus `<dir>/vfx-bank.json` (drop `--with-vfx` for the bundle alone; an `--out` ending in `.json` or `.pxsrig` is the output file path). No image generation is needed on this path; skip to step 4 to inspect it or step 5 to preview it.
   - `pxs-gen rig inspect <file>` prints the bundle inventory as JSON: `schemaVersion`, `id`, `profile`, `cell`, `viewport`, `defaultOutfit`, `outfits`, `actions`, `directions` (`{ canonical, all }`), `weapons`, `hats`, `palettes`, `codecs`, `bytes` and a `snippet` (`{ html, js }`) pre-filled for `mountRig`. Use it before previewing or integrating a bundle from elsewhere.
   - `.pxsrig`, `.json` and `.rig.json` are the same UTF-8 `pxs-rig-character/1` JSON and are accepted identically by `rig inspect`, `rig pack`, `rig pack --base`, `rig compile`, `rig stats`, `rig transcode`, `preview --bundle/--dir`, `export` and the Viewer/Studio. `.pxsrig` is only an extension; do not convert between them.
1. **Lock the profile and pass the Pilot Gate.** Done when the user has approved the `ref1` portrait.
   - `pxs-gen ref --list-profiles` prints the inventory to select from: the ten `RIG_PROFILES`, the preset action ids each one supports, and the quadruped species `["cat_chibi", "dog_shiba", "fox_spirit", "teacup_piggy"]`. `ref`, `extract` and `rig pack` reject `--profile` ids outside `RIG_PROFILES`; `rig compile` validates the config's `profile` and `rig stats` validates the bundle's `profile` against the same table.

     | `profile` | Perspective | Cell | Canonical directions | Preset actions |
     |---|---|---|---|---|
     | `side_chibi_64` | `side2` | 64 | `R` (`L` mirrored) | `idle`, `walk`, `run`, `walk_exhausted`, `skid`, `jump`, `fall`, `roll`, `guard`, `parry_recoil`, `hit`, `death`, `attack_unarmed`, `cast`, plus `attack` |
     | `chibi_32`, `cozy_48`, `studio_64` | `topdown4` | 32 / 48 / 64 | `S`, `E`, `N` (`W` mirrored) | `idle`, `walk`, `run` |
     | `chibi_32_iso8`, `cozy_48_iso8`, `studio_64_iso8` | `iso8` | 32 / 48 / 64 | `S`, `SE`, `E`, `NE`, `N` (`SW`, `W`, `NW` mirrored) | `idle`, `walk`, `run` |
     | `heroic_128`, `heroic_128_iso8` | `topdown4`, `iso8` | 128 | as the two rows above | `idle`, `walk`, `run` |
     | `quad_pet_64` | `quad_iso8` | 64 | isometric 8-direction | `idle`, `walk`, `run` |

   - `pxs-gen ref --ref1 --profile <id> [--species <species>] [--background <transparent|magenta>] --out <dir>` writes `prompts.json` (`FACE_BUDGET`-based `ref1` prompt; `--background` defaults to `transparent`) and `ref1_pose.png` when the profile or species has a pose template. `--species` is accepted only with `quad_pet_64`; any other profile rejects it.
   - Generate the portrait with `image-generator`, requesting a native transparent RGBA PNG (no `#FF00FF`, no checkerboard) and passing `ref1_pose.png` and any user reference image with the prompt. Show it to the user and wait for approval or edits before any action sheet is generated.
2. **Emit the action cards and generate the raw sheets.** Done when every approved action has one sheet per canonical direction.
   - `pxs-gen ref --id <actionId> --profile <id> [--dir <dir|all>] [--species <species>] [--layout <1x4|2x4>] [--background <transparent|magenta>] --out <dir>` emits the grey-model reference card(s) and `prompts.json`. `--dir all` writes each canonical direction to `<out>/<DIR>/`; `--background` defaults to `transparent`. For `heroic_128` and `heroic_128_iso8`, omitted/`--layout 1x4` emits two cards (`ref2_h0.png`, `ref2_h1.png`), while `--layout 2x4` emits one `320x240` (`3200x2400` @ `10x`, `80x120` slots, `4:3`, `4K`) `ref2.png` + `prompts.json`. `--species` is accepted only with `quad_pet_64` (default `dog_shiba`); any other profile rejects it.
   - Per card, use `image-generator` (requesting a native transparent RGBA PNG, omitting `#FF00FF` and checkerboard) or `settings.nb3.cliCommand` via `gemini-api` (defaults to `--background transparent` across `ref1`/`part`/`action`; `4K` `4:3` for `heroic_128*` `--layout 2x4`), keeping the card grid, pose order and cell size, with approved `ref1` as identity reference. `#FF00FF` (`--background magenta`) is strictly the opaque / Mode B fallback. Transparent gear cutouts (including NB3 Layer Decomposition outputs) work directly via `extractGearSticker`.
3. **Compile with `rig pack`.** Done when the summary JSON reports no floating-foot alert and a `maxLeakPct` within the extraction acceptance threshold.
   - `pxs-gen rig pack --id <charId> --profile <id> --action <spec> [--action <spec> ...] [--outfit-id <id>] [--outfit-label <label>] --out <rig.json>`
   - Pass one `--action <spec>` per action and canonical direction. A multi-direction action must supply every canonical direction of the profile; a missing direction fails the run. `rig pack` accepts canonical directions only; the mirrored ones are produced at playback. A `side_chibi_64` preset action loads its own keyframes, taxonomy and `preserveAirLift`; a custom `pxs-action/1` spec is attached with `@` (see `../pxs-action-create/SKILL.md`).

     | `<spec>` form | Use it for |
     |---|---|
     | `<actionId>=<rawPath>` | a `side_chibi_64` preset action |
     | `<actionId>=<rawPath>@<action.json>` | a `side_chibi_64` action with a custom `pxs-action/1` spec |
     | `<actionId>:<DIR>=<rawPath>` | a multi-direction `2x4` profile or `heroic_128*` `--layout 2x4` single-card cycle, one spec per canonical direction |
     | `<actionId>:<DIR>=<h0.png>,<h1.png>` | the `heroic_128` and `heroic_128_iso8` dual-card `1x4` cycle |

   - Single-card and dual-card specs cannot be mixed across directions of one action.

   - `--outfit-id <id>` and `--outfit-label <label>` wrap the same raw sheets into one outfit and make it the `defaultOutfit`; the id defaults to `outfit` and the label to the id. Without them the bundle has no outfit.
   - The output is a `pxs-rig-character/1` bundle with `rle-b64/1` indices, compiled with `baseComposition: 'complete'` and `omitHairLayers: true`. Each 24-color outfit carries complete frames and reports `composition: 'complete'`, and no `hairLayers` are serialized; playback then skips the base body and hair layers, which is what removes ghosting.
   - Extraction auto-detects native transparent RGBA PNGs (`hasTransparentBackground`, `backgroundMode: 'alpha'`) with `#FF00FF` fallback (`backgroundMode: 'magenta'`), tolerates `1px` idle bounce in `floatingFootAlert`, and emits `lowPitchAlert` when native pitch is `< 6.5`.
   - Stdout is the summary JSON `{ id, profile, out, bytes, layerCount, actions, directions, maxLeakPct, floatingFootAlerts }`. Read `maxLeakPct` and `floatingFootAlerts` first. On a failed check, regenerate only the offending sheet and run `rig pack` again, with at most 2 redraws per sheet.
   - Incremental add or update: `pxs-gen rig pack --base <existing.rig.json|.pxsrig> --action <spec> [--action <spec> ...] [--outfit-id <id>] [--outfit-label <label>] --out <rig.json>` compiles only the supplied actions and outfit into an existing bundle, leaving untouched actions and outfits byte-identical. `--id` and `--profile` default to the base bundle's; the base must be `composition: 'complete'` with zero `hairLayers`. On a multi-outfit base pass `--outfit-id` to select the target outfit; adding a new outfit requires an `--action` spec for every action already in the bundle.
4. **Inspect the bundle.** Done when `rig stats` and `rig inspect` list the expected actions, directions and codec.
   - `pxs-gen rig stats <file>` prints `schemaVersion`, `id`, `profile`, `codecs`, `layerCount`, `directions`, `actions`, `bytes`; `codecs` contains `rle-b64/1`. `pxs-gen rig inspect <file>` adds `outfits`, `weapons`, `hats`, `palettes`, `cell`, `viewport`, `defaultOutfit` and `snippet` (`{ html, js }`) to the bundle inventory; it reports `directions` as `{ canonical, all }` and no `layerCount`.
   - `pxs-gen rig transcode <file> --codec <rle-b64/1|raw-b64/1> --out <file>` switches the index codec; the output path must differ from the input path.
5. **Preview.** Done when the user has seen every action play.
   - AGY Desktop App native MCP App when the plugin's `studio` MCP server is connected: `pxs_preview_rig` opens an inline preview card for a `.json`, `.rig.json` or `.pxsrig` bundle (**Use in Project**, **Refine…**, **Get Code**); `pxs_open_studio` opens the Pixel Atelier v2 PXS Studio workbench in the side panel (`aux_pane`) or Global Hub (`global`) with direct `slotOverrides` writeback via `pxs_save_rig_overrides` for workspace rigs; double-clicking a `.pxsrig` file opens `pxs_view_rig_file` to save named `defaultOutfit` (never Base body) and `slotOverrides` via `resources/write`.
   - CLI fallback single file (built from `packages/studio/`): `pxs-gen preview --bundle <rig.json> --out-html <file.html> [--vfx <vfx-bank.json>] [--with-default-vfx] [--title <str>]` writes one self-contained HTML file with an embedded Canvas 2D player, the bundle and an optional VFX bank. It needs no port or server; `--vfx` and `--with-default-vfx` are mutually exclusive.
   - CLI fallback live Studio (built from `packages/studio/`): `pxs-gen preview --bundle <rig.json> [--dir <dir>] [--port <n>] [--dist <dir>] [--slots-file <path>]` starts on `127.0.0.1` (default port `4173`). `--bundle` is the primary user rig; `--dir` is scanned at its root and one level down for `rig.json`, `*.rig.json` and `*.pxsrig`; both are served through `/api/rigs` and `/api/rigs/<id>`. Read-only without `--slots-file`; with it, slot calibration is saved as `pxs-slot-overrides/1` to that file. The `--out-html` form cannot be mixed with the server flags (`--port`, `--dist`, `--slots-file`, `--dir`).
6. **Hand off.** Done when the next skill has its input.
   - Export: `../pxs-character-export/SKILL.md`. When actions carry `vfxRefs`, write the bank first: `pxs-gen rig vfx-bank --out <file.json>` writes the bundled `vfx-bank/1` JSON to the target path.
   - Project integration: `../pxs-use/SKILL.md` (consumer integration, `.pxsrig` dual compatibility, `<pxs-rig>`, `mountRig`, framework and Node usage, game loops); the one-prompt entry is `../pxs-create/SKILL.md`.

### `layered` compatibility path (optional)

Take this path only when the user asks for swappable hair layers or must maintain a rig compiled that way. It is the manual route: one `pxs-gen extract` per sheet, a compile config, then `pxs-gen rig compile`.

1. Extract each sheet: `pxs-gen extract --input <file> --profile <id> [--layout <1x4|2x4>] --out <dir> [--preserve-air-lift] [--auto-pitch] [--dir <dir>]` writes `strip.png` and `telemetry.json`. The CLI accepts PNGs up to `8192px` per side (supporting `4K` sheets). Extraction auto-detects transparent RGBA PNGs (`hasTransparentBackground`, `backgroundMode: 'alpha' | 'magenta'`), bypasses magenta keying/despill in alpha mode, applies `1px` idle tolerance in `floatingFootAlert`, and flags `lowPitchAlert` when native pitch is `< 6.5`. Check `backgroundMode`, `leak_pct`, `lowPitchAlert`, `floatingFootAlert` and `nativePitch` before batching. The layout auto-detects; pass `1x4` or `2x4` for an explicit grid. A `2x4` layout needs a profile with a 2x4 grid, and a `1x4` layout is refused for `quad_pet_64`.
2. Write the compile config. `id`, `profile`, `actions` and `gear` are required; `outfits`, `defaultOutfit`, `baseComposition`, `omitHairLayers` and `socketReferenceOutfitId` are optional.
   - A single-direction action carries `id`, `rawPath` (hair-bearing sheet), `baseRawPath` (authoritative bald base), `preserveAirLift` and `keyframes`. `keyframes` is required when `directions` is absent and sets the frame count.
   - A multi-direction action carries `directions.<dir>` entries, one per canonical direction, each with its own `rawPath`, `baseRawPath` and optional `keyframes`; without `keyframes`, sockets are derived from silhouettes.
3. Compile: `pxs-gen rig compile --config <file> --out <file>` writes a `pxs-rig-character/1` bundle with `rle-b64/1` indices. Asset paths resolve relative to the config file, and the output path must differ from the config path.
4. Inspect and preview as in steps 4 and 5 above.

When `baseComposition` is absent the result is `layered`: the base body is quantized to 16 colors, hair is diffed from the bald base into `hairLayers` (`hair_bangs`, `hair_back`, `hair_top`) and each outfit defaults to `composition: 'layered'`. With `baseComposition: 'complete'` the compile gives the same 24-color zero-ghosting result as `rig pack` (`omitHairLayers` then defaults to `true`), so prefer `rig pack` for that.

## Decision Rules

- `rig pack` is the default compiler. Its result is 24-color zero-ghosting: `composition: 'complete'` plus `omitHairLayers: true`. Choose `layered` for swappable hair layers or an existing layered rig. Use `rig pack --base` to add or update actions or outfits without recompiling the rest of the bundle.
- `.pxsrig`, `.json` and `.rig.json` are interchangeable for every command and the Viewer/Studio; `.pxsrig` is only a file extension. Use `rig inspect` to read a bundle's `actions`, `directions`, `outfits`, `palettes`, `weapons` and `hats` before integrating it.
- `rig starter` is the zero-image path: no `image-generator`, `gemini-api` or `pxs-gen ref` call is needed to get a playable bundle.
- The approved `ref1` portrait is the identity reference for every action sheet; a change to it restarts step 2.
- Raw sheets default to a native transparent RGBA PNG (`backgroundMode: 'alpha'`, no `#FF00FF` or checkerboard) and keep the card grid; `#FF00FF` (`--background magenta`, `backgroundMode: 'magenta'`) is strictly the opaque / Mode B fallback. Every frame enters the rig through the native-pitch extractor (inside `rig pack` and `rig compile`, or by hand as `pxs-gen extract`, up to `8192px`). Transparent gear cutouts (including NB3 Layer Decomposition outputs) pass directly through `extractGearSticker`. Fix a sheet by regenerating it, not by editing its pixels.
- A `pxs-rig-character/1` bundle carries `id`, `profile`, `cell`, `viewport`, `actions`, `weapons`, `hats`, `outfits`, `defaultOutfit`, `telemetry` and optional `slotOverrides`. Each action carries `weaponSocket`, optional `taxonomy`, and a single direction view or per-direction views; each layer family keeps its own palette and four LUTs (`original`, `ember`, `frost`, `forest`).
- Compositing follows the `Z0–Z8` invariants of the protocol spec: the `Z2` base body stays intact, a `layered` outfit keeps its pixels above `neckY` transparent, hair occlusion follows `helmet` > `hat` > `accessory`, and pixels are placed nearest-neighbor with no blending.
- Run one new action or direction through extraction and the socket checks before an expensive batch, and stop the batch when telemetry fails.
- `pxs-gen preview` stays on loopback and is read-only unless it is started with `--slots-file`.
- `skills/nb3-pixel-character-craft` is a read-only git submodule: generation outputs go to the workspace.

## Evidence

Retain each command's exit code and stdout: the `rig starter` or `rig inspect` output when used, the `ref` outputs (`prompts.json`, `ref1_pose.png`, the reference cards), the `rig pack` summary JSON with `maxLeakPct` and `floatingFootAlerts`, `rig stats` output with `rle-b64/1` in `codecs` and the expected actions, directions and layer count, the bundle path, the preview path used (MCP App card or Studio, `preview --bundle ... --dir ...`, or the `preview --out-html` file), and any saved `pxs-slot-overrides/1` file. On the `layered` path, also retain each `telemetry.json` within the extraction acceptance threshold.

Errors print canonical JSON `{ code, message, details }` to stderr. Exit codes: `0` success, `1` usage, `2` input error or an unexpected internal error (`INTERNAL_ERROR`), `3` validation failure (`VALIDATION_FAILED`), `4` a `WorkspaceError` whose code is not an input error.

## References

- Master entry: `../pxs-create/SKILL.md`; consumer integration: `../pxs-use/SKILL.md`.
- Sibling skills: `../pxs-action-create/SKILL.md`, `../pxs-character-export/SKILL.md`.
- Specs: `.agents/specs/architecture/nb3-production-workflow.md`, `.agents/specs/architecture/nb3-rig-protocol-and-layers.md`, `.agents/specs/architecture/viewer-and-slot-calibration.md`, `.agents/specs/architecture/export-adapters-and-release.md`.
- Generation protocol detail for the fallback channels: skill `nb3-pixel-character-craft` → `SKILL.md` (read-only submodule at `skills/nb3-pixel-character-craft`; it is empty in a plugin install, so treat it as optional).
- Shipped rigs: `packages/pipeline/rigs/`; shipped action specs: `packages/pipeline/actions/side_chibi_64/`; runtime demo: `examples/rig-canvas2d/`; playable game loop: `examples/game-loop-canvas2d/`.
