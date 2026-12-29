---
name: pxs-action-create
description: Use when authoring or revising a custom action for a PXS-Rig profile, either AIGC-Native `pxs-action/1` keyframe specs (action id, taxonomy metadata, weapon socket, card emission, extraction, and `rig pack` or `rig compile`) or Zero-AIGC `64×64` modular `ModularAnimationSpec` keyframes (`modular list`, `modular compile`). Not for the end-to-end or step-by-step character pipeline (`pxs-create`) or export formats (`pxs-character-export`).
---

# pxs-action-create

## Load Order

Use this skill when an action no preset covers has to exist on a `pxs-rig-character/1` rig. Pick the track that matches the rig pipeline:

- **Track A (AIGC-Native `pxs-action/1`):** follow Steps 1–7 below (author `pxs-action/1`, run `pxs-gen ref --action`, generate and run `pxs-gen extract`, compile via `pxs-gen rig pack` or `pxs-gen rig compile`, then verify).
- **Track B (Zero-AIGC `64×64` Modular `ModularAnimationSpec`):** read `references/zero-aigc-modular-action.md`, author the custom animation inside `RecipeBundleInput.animations`, compile with `pxs-gen modular compile --recipe <file.json> --out <file.pxsrig>`, then jump to Step 7 (`rig inspect`, PXS Studio Play Mode and transparent `GIF89a`, or CLI preview).

`../pxs-create/SKILL.md` owns character creation and the step-by-step CLI pipeline, including image channels and `ref`/`rig pack` defaults. `../pxs-create/references/advanced-cli-and-layered.md` holds incremental `rig pack --base`, `extract` telemetry and the full `layered` compile-config rules. Open `../pxs-character-export/SKILL.md` for `pxs-gen export`.

Command prefix: `pxs-gen` below means `npx -y @pxs-gen/cli`, plain `pxs-gen` when installed globally, or `node packages/cli/src/bin.ts` in a checkout. The runtime package is `pxs-gen`. Run every command from the project root.

Bundle compatibility: `.pxsrig`, `.json` and `.rig.json` are the same UTF-8 `pxs-rig-character/1` JSON and are accepted identically by `rig pack`, `rig pack --base`, `rig compile`, `rig stats`, `rig inspect`, `rig transcode`, `preview --bundle/--dir`, `pxs-gen export` and the Viewer/Studio. `.pxsrig` is only a file extension; serve any of them as JSON.

## Workflow

Each step ends at a stated criterion; start the next one only when it holds.

1. **Confirm the action needs authoring.** Done when the action is either a preset or confirmed missing.
   - `pxs-gen ref --list-profiles` prints the preset action ids per profile. `side_chibi_64` ships `idle`, `walk`, `run`, `walk_exhausted`, `skid`, `jump`, `fall`, `roll`, `guard`, `parry_recoil`, `hit`, `death`, `attack_unarmed`, `cast` and `attack`; every other profile ships `idle`, `walk`, `run`. A preset action is emitted with `pxs-gen ref --id <actionId> --profile <id> ...` and needs no spec.
2. **Define the action's identity.** Done when it has an `id`, taxonomy metadata and a weapon socket.
   - Taxonomy: `category` is one of `locomotion`, `combat`, `defense`, `reaction`, `social`; `weaponClass`, `combo`, `socialGroup`, `styleVariant`, `vfxRefs` and `aliases` are optional.
   - `weaponSocket`: among the shipped `side_chibi_64` presets only `attack` uses `hand_R`; the other fourteen (including `guard`, `attack_unarmed` and `cast`) use `weapon_float`. For a custom spec, pick `hand_R` for a gripped weapon or `weapon_float` for a floating or passive carry.
   - Resolution, alias tables and inference: `.agents/specs/action-taxonomy-and-social.md`.
3. **Author the `pxs-action/1` JSON.** Done when it matches the shape of the shipped presets.
   - Fields: `schemaVersion`, `id`, `profile`, optional `direction`, `frameDurationMs`, optional `loop`, optional `weaponSocket`, optional `preserveAirLift`, optional `taxonomy`, and `frames`.
   - Keyframe fields: `bob`, `airLift`, `leanDeg`, `legRFwd`, `legLFwd`, `footRLift`, `footLLift`, `toeRPitch`, `toeLPitch`, `armRSwing`, `armLSwing`, `elbowRBend`, `elbowLBend`, `headYawDeg`, `bodyYawDeg`, optional `headFollow`.
   - Count: 4 keyframes for a `1x4` profile (`side_chibi_64`, `heroic_128`, `heroic_128_iso8`), 8 for a `2x4` profile (`chibi_32`, `chibi_32_iso8`, `cozy_48`, `cozy_48_iso8`, `studio_64`, `studio_64_iso8`). Start from a shipped preset in `packages/pipeline/actions/side_chibi_64/`.
4. **Emit the card.** Done when `<out>` holds `ref2.png`, `partIdMask.png`, `sockets.json` and `prompts.json`.
   - `pxs-gen ref --action <file> --profile <id> [--dir <dir>] [--background <transparent|magenta>] --out <dir>`. `--profile` defaults to the spec's `profile`; `--dir` defaults to the spec's `direction` or `R` and accepts the profile's direction codes plus legacy `R`/`S`/`E`/`N`; `--background` defaults to `transparent`.
   - The card is deterministic: `#FF00FF` guide background, limb color guides, a semantic `partIdMask`, `pxs-sockets/1` sockets and Mode A/B prompts. `prompts.json` also carries `settings.nb3` (`gemini-api image` `cliCommand`, lossless `image/png`, defaulting to `--background transparent` across `ref1`, `part`, and `action`; `--background magenta` selects the opaque `#FF00FF` fallback). The emitter rejects `quad_pet_64` (`quad_iso8`); its preset cards come from `pxs-gen ref --id` instead.
5. **Generate and extract the raw sheet.** Done when `telemetry.json` passes.
   - Feed the card and prompts to `image-generator` (`generate_image`, exposing `AspectRatio`, `ImageName`, `ImagePaths`, `Prompt`; zero API key, `1K` cap — `1344x756` at `16:9`, `1152x864` at `4:3`, no `image_size`/`background`/`mime_type` args) with the approved `ref1` portrait (from `pxs-gen ref --ref1`) as identity reference. **Prompt for a native transparent RGBA PNG (omit `#FF00FF` and checkerboard):** it natively returns a lossless 8-bit RGBA PNG at the requested aspect's `1K` size (`1344x756` at `16:9`, `1152x864` at `4:3`; `backgroundMode: 'alpha'`, zero chroma-key leak, pink/magenta art preserved), whereas `#FF00FF` opaque prompts fall back to lossy RGB JPEG. Prefer `studio_64`, `side_chibi_64`, `cozy_48`, or `chibi_32`; warn before `heroic_128*` (`~5.25x` pitch on `1x4`, `lowPitchAlert: true`). When available, use `gemini-api` CLI (`settings.nb3.cliCommand`, default `--background transparent`, lossless `image/png`, `2K`/`4K`, `--thinking-level`, `--input-resolution ultra_high`, `--previous-interaction-id` for `ref1` edits). Reserve `#FF00FF` (`--background magenta`) strictly for opaque channels or manual Mode B uploads.
   - `pxs-gen extract --input <file> --profile <id> [--layout <1x4|2x4>] --out <dir> [--preserve-air-lift] [--auto-pitch] [--dir <dir>]` writes `strip.png` and `telemetry.json` (accepting PNGs up to `8192px` per side). Extraction is alpha-first (`backgroundMode: 'alpha' | 'magenta'`), tolerates `1px` idle bounce in `floatingFootAlert`, and emits `lowPitchAlert` when native pitch is `< 6.5`. The layout auto-detects; an explicit `2x4` needs a profile with a 2x4 grid and an explicit `1x4` is refused for `quad_pet_64`. Check that `leak_pct` stays within the extraction acceptance threshold, `floatingFootAlert` is `false`, `lowPitchAlert` is `false`, and `nativePitch` is as expected.
6. **Compile.** Done when the bundle contains the new action id.
   - Default, `side_chibi_64`: `pxs-gen rig pack --id <charId> --profile side_chibi_64 --action <actionId>=<rawPath>@<action.json> --out <rig.json>`. The spec file is a `pxs-action/1` object whose `profile` equals `--profile`, with a positive `frameDurationMs`, an optional boolean `loop` and 4 `frames`. The result is a 24-color zero-ghosting bundle: `composition: 'complete'` plus `omitHairLayers: true`, `rle-b64/1` indices, no `hairLayers`.
   - Adding to an existing bundle: `pxs-gen rig pack --base <existing.rig.json|.pxsrig> --action <actionId>=<rawPath>@<action.json> [--outfit-id <id>] --out <rig.json>` merges the new action while leaving untouched actions and outfits byte-identical; `--id` and `--profile` default to the base bundle's.
   - Layered path, or any profile other than `side_chibi_64` (the `@` spec form is single-direction `side_chibi_64` only): add an `actions[]` entry to the compile config and run `pxs-gen rig compile --config <file> --out <file>`. A single-direction entry carries `id`, `rawPath`, `baseRawPath` and `keyframes`; a multi-direction entry carries `directions.<dir>` with per-direction `rawPath`, `baseRawPath` and optional `keyframes`. Setting `baseComposition: 'complete'` in the config gives the 24-color zero-ghosting result. Rules: `../pxs-create/references/advanced-cli-and-layered.md`.
7. **Verify.** Done when the action plays with the intended socket carry.
   - `pxs-gen rig stats <file>` and `pxs-gen rig inspect <file>` list the action id with `rle-b64/1` in `codecs`; both accept `.json`, `.rig.json` and `.pxsrig` outputs from `rig pack`, `rig compile`, and `modular compile`.
   - In the AGY Desktop App with the plugin's `studio` MCP server connected, `pxs_preview_rig` previews the bundle inline and `pxs_open_studio` opens the Pixel Atelier v2 PXS Studio workbench (side panel or Global Hub, with **Interactive Play Mode**, **Export PNG & GIF** for transparent animated `GIF89a`, and direct `slotOverrides` writeback via `pxs_save_rig_overrides` for workspace rigs); CLI fallback is `pxs-gen preview --bundle <rig.json> --out-html <file.html> [--title <str>]`, a self-contained HTML preview built from `packages/studio/`. When the action carries `vfxRefs`, first write a bank with `pxs-gen rig vfx-bank --out <file.json>` and pass it with `--vfx`, or use `--with-default-vfx`.
   - Slot calibration the action needs is saved directly via `pxs_save_rig_overrides` in Studio, via `resources/write` in `pxs_view_rig_file`, or through the local server: `pxs-gen preview --slots-file <path>` (`pxs-slot-overrides/1`).

## Decision Rules

- Keep the action id free of character names, and keep weapon class, combo step, style variant and social group in `taxonomy`, not in the id. Explicit `taxonomy` fields win over inference from aliases; an action without taxonomy resolves from its id, and the `attack` intent excludes `cast`.
- Passive carries (`weapon_float`/`back`) stay screen-upright. The `side_chibi_64` `cast` front-hover is the single profile-defined exception (`.agents/specs/architecture/nb3-rig-protocol-and-layers.md`).
- Keyframe fields belong to the `ActionSpec`/`ActionKeyframe` contract: keep the exact field names of the shipped presets.
- Frames originate from an emitted card and the extractor (`pxs-gen extract` by hand, or inside `rig pack` and `rig compile`), never from a freehand sheet. `ref --action` supports every profile except `quad_pet_64`; `ref --id` covers the presets of all ten profiles.
- In a compile config, `keyframes` is required when `directions` is absent and sets the frame count. Only a multi-direction entry may omit it, in which case sockets are derived from silhouettes; supply it when authored sockets and part-mask priors matter.
- Per-item carry overrides and calibration use `pxs-slot-overrides/1`, validated before use (`SLOTS_INVALID`).
- `rig pack` accepts canonical directions only; the mirrored ones are produced at playback.
- `.pxsrig`, `.json` and `.rig.json` are interchangeable inputs and outputs for compile, preview and the Viewer/Studio; `.pxsrig` is only an extension, never a different format.
- `rig inspect` before integrating: only use action ids present in the bundle's `actions`.

## Evidence

Retain the `pxs-action/1` JSON, the `ref` outputs (`sockets.json` is `pxs-sockets/1` with per-frame sockets and `layout`/`grid`/`scale`), `telemetry.json`, the `rig pack` summary JSON or `rig stats` / `rig inspect` output showing the new action id with `rle-b64/1` in `codecs`, the preview path used (MCP App card or Studio, or the `preview --out-html` file), and the export manifest when the action is exported (`pxs-gen export ... --actions <id>`).

Errors print canonical JSON `{ code, message, details }` to stderr. Exit codes: `0` success, `1` usage, `2` input error or an unexpected internal error (`INTERNAL_ERROR`), `3` validation failure (`VALIDATION_FAILED`), `4` a `WorkspaceError` whose code is not an input error.

## References

- Zero-AIGC modular actions: `references/zero-aigc-modular-action.md` and `../pxs-create/references/zero-aigc-modular-pipeline.md`.
- Master entry: `../pxs-create/SKILL.md` (and `../pxs-create/references/advanced-cli-and-layered.md`). Sibling skills: `../pxs-character-export/SKILL.md`; consumer integration: `../pxs-use/SKILL.md`.
- Specs: `.agents/specs/action-taxonomy-and-social.md`, `.agents/specs/architecture/nb3-production-workflow.md`, `.agents/specs/architecture/nb3-rig-protocol-and-layers.md`, `.agents/specs/vfx-layer-protocol.md`, `.agents/specs/architecture/viewer-and-slot-calibration.md`.
- Shipped `pxs-action/1` presets: `packages/pipeline/actions/side_chibi_64/`; compiled rigs: `packages/pipeline/rigs/`.
- Generation protocol detail for the fallback channels: skill `nb3-pixel-character-craft` → `SKILL.md` (read-only submodule at `skills/nb3-pixel-character-craft`; it is empty in a plugin install, so treat it as optional).
