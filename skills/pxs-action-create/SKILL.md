---
name: pxs-action-create
description: Use when authoring or revising a `pxs-action/1` action keyframe spec for a pxs-gen NB3-Rig profile, including card emission, extraction, compile integration, taxonomy metadata, and weapon-socket choices.
---

# pxs-action-create

## Load Order

Use this skill when creating or iterating an action for a `pxs-rig-character/1` rig: authoring `pxs-action/1` keyframes, emitting its card (`pxs-gen ref`), extracting the raw frame sheet (`pxs-gen extract`), and adding it to `pxs-gen rig compile`. Use `../pxs-character-gen/SKILL.md` for the surrounding character pipeline, `../pxs-character-export/SKILL.md` for `pxs-gen export`, and skill `nb3-pixel-character-craft` for the generation protocol and prompt execution.

Implemented profiles (`RIG_PROFILES`): `side_chibi_64`, `chibi_32`, `chibi_32_iso8`, `cozy_48`, `cozy_48_iso8`, `studio_64`, `studio_64_iso8`, `heroic_128`, `heroic_128_iso8` and `quad_pet_64`; `pxs-gen ref --list-profiles` lists all ten implemented profiles but does not by itself promise card-emitter support. `ref --action` supports all profiles except `quad_pet_64` (`quad_iso8`): `1x4` profiles (`side_chibi_64`, `heroic_128`, `heroic_128_iso8`) require 4 keyframes and `2x4` profiles (`chibi_32`, `chibi_32_iso8`, `cozy_48`, `cozy_48_iso8`, `studio_64`, `studio_64_iso8`) require 8 keyframes. `ref --id` accepts only `SIDE_CHIBI_64_ACTION_PRESETS` (side_chibi_64 presets only) and requires `--profile`. `--dir` accepts the profile's direction codes plus legacy `R`/`S`/`E`/`N` (iso8 profiles accept `SE`/`NE`/`NW`/`SW`) and rejects invalid codes. Only `quad_pet_64` deterministic cards need the read-only `nb3-pixel-character-craft` submodule or the workspace `composeActionCard` library instead of `pxs-gen ref`. Shipped `pxs-action/1` references live in `packages/workspace/actions/side_chibi_64/`.

## Workflow

1. Define the action's identity and metadata: an `id`, its taxonomy (`category` one of `locomotion`/`combat`/`defense`/`reaction`/`social`, optional `weaponClass`, `combo`, `socialGroup`, `styleVariant`, `vfxRefs`, `aliases`) and its weapon socket. Taxonomy values are metadata axes; keep weapon class, combo step, style variant and social group out of the action id. Resolution, alias tables and inference live in `.agents/specs/action-taxonomy-and-social.md`.
2. Author the `pxs-action/1` JSON: `schemaVersion`, `id`, `profile`, optional `direction`, `frameDurationMs`, optional `loop`, optional `weaponSocket`, optional `preserveAirLift`, optional `taxonomy`, and `frames` (keyframes using `bob`, `airLift`, `leanDeg`, `legRFwd`, `legLFwd`, `footRLift`, `footLLift`, `toeRPitch`, `toeLPitch`, `armRSwing`, `armLSwing`, `elbowRBend`, `elbowLBend`, `headYawDeg`, `bodyYawDeg`, optional `headFollow`). The emitter expects 4 keyframes for a 1x4 profile and 8 keyframes for a 2x4 profile; see the shipped presets for concrete poses.
3. Emit the card, mask and sockets: `pxs-gen ref --action <file> --profile <id> [--dir <dir>] --out <dir>` writes `ref2.png`, `partIdMask.png`, `sockets.json` and `prompts.json` (except for `quad_pet_64`, which `emitAction` rejects). Generate the frame sheet with NB3 using those prompts, then extract: `pxs-gen extract --input <file> --profile <id> [--layout <1x4|2x4>] --out <dir> [--preserve-air-lift] [--auto-pitch] [--dir <dir>]`, which writes `strip.png` and `telemetry.json`.
4. Integrate into compilation: add an `actions[]` entry to the rig compile config with `id`, `rawPath` (hair-bearing sheet), `baseRawPath` (bald base sheet), `keyframes` for single-direction actions, and `directions` for multi-direction profiles (each `directions.<dir>` entry carries its own `rawPath`, `baseRawPath` and optional `keyframes`); then run `pxs-gen rig compile --config <file> --out <file>`. The compile preserves authored `taxonomy` and emits a `pxs-rig-character/1` bundle with `rle-b64/1` indices. Verify with `pxs-gen rig stats <file>`.
5. Check playback and layout: run `pxs-gen preview [--port <n>] [--dist <dir>] [--slots-file <path>]`, load the bundle and play the action; use `--slots-file` to persist `pxs-slot-overrides/1` calibration. When the action carries `vfxRefs`, see `.agents/specs/vfx-layer-protocol.md`. Export selected actions with `pxs-gen export ... --actions <id>` (see `../pxs-character-export/SKILL.md`).

## Decision Rules

- `weaponSocket` is `hand_R` or `weapon_float`: combat/grip actions use `hand_R`; locomotion and floating-carrier actions such as `walk`/`cast` use `weapon_float`. Passive carries (`weapon_float`/`back`) stay screen-upright; the `side_chibi_64` `cast` front-hover is the single profile-defined exception and lives in `.agents/specs/architecture/nb3-rig-protocol-and-layers.md`. Per-item carry overrides and calibration use `pxs-slot-overrides/1`, validated before use (`SLOTS_INVALID`).
- Keep the action's canonical ID free of character names and keep metadata in `taxonomy`; explicit `taxonomy` fields win over inference from aliases. An action without taxonomy metadata resolves from its id, and the `attack` intent excludes `cast` (see the taxonomy spec).
- Keyframe fields belong to the `ActionSpec`/`ActionKeyframe` contract; start from shipped presets and preserve exact field names. `pxs-gen ref --action` writes deterministic `1x4` (4-keyframe) or `2x4` (8-keyframe) `ref2` cards for all profiles except `quad_pet_64` (`quad_iso8`); `--id` is limited to `SIDE_CHIBI_64_ACTION_PRESETS` presets and requires `--profile`. Cards render on `#FF00FF` with limb color guides, a semantic `partIdMask`, `pxs-sockets/1` sockets and dual-channel prompts; frames originate from these cards (or the NB3 submodule / `composeActionCard` for `quad_pet_64`) and `pxs-gen extract`, not from freehand sheets.
- Compile-config `keyframes` is required when `directions` is absent (including `side_chibi_64`) and determines the frame count; only multi-direction entries using `directions.<dir>` may omit it, in which case sockets are derived from silhouettes (supply `keyframes` when authored sockets and part-mask priors matter). The compile config resolves asset paths relative to the config file and requires an output path different from the input config.
- Preview stays read-only loopback unless `--slots-file` is supplied; slot writes are confined to that file.

## Evidence

Retain the `pxs-action/1` JSON, `ref` outputs (`sockets.json` is `pxs-sockets/1` with per-frame sockets and `layout`/`grid`/`scale`), `telemetry.json` (`leak_pct`, `floatingFootAlert`, `nativePitch` within threshold), `rig stats` output showing the new action id with `rle-b64/1` in `codecs`, Viewer playback of the action, and the export manifest when exported. Exit codes: `0` success, `1` usage, `2` input error, `3` validation failure, `4` internal error; errors print canonical JSON `{ code, message, details }` to stderr.

## References

- Generation protocol owner: skill `nb3-pixel-character-craft` → `SKILL.md` (`skills/nb3-pixel-character-craft`).
- Specs: `.agents/specs/action-taxonomy-and-social.md`, `.agents/specs/architecture/nb3-production-workflow.md`, `.agents/specs/architecture/nb3-rig-protocol-and-layers.md`, `.agents/specs/vfx-layer-protocol.md`, `.agents/specs/architecture/viewer-and-slot-calibration.md`.
- Shipped `pxs-action/1` presets: `packages/workspace/actions/side_chibi_64/`; compiled rigs: `packages/workspace/rigs/`.
- Sibling skills: `../pxs-character-gen/SKILL.md`, `../pxs-character-export/SKILL.md`.
