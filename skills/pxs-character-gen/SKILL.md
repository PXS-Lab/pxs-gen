---
name: pxs-character-gen
description: Use when building, compiling, previewing, or calibrating a layered NB3-Rig pixel character (`pxs-rig-character/1`) with the pxs-gen CLI, including ref cards, rig profiles, extraction, outfits, gear, and slot overrides.
---

# pxs-character-gen

## Load Order

Use this skill for the NB3-Rig character pipeline: action cards (`pxs-gen ref`), lossless extraction (`pxs-gen extract`), rig compilation (`pxs-gen rig compile`), inspection and transcoding (`pxs-gen rig stats`, `pxs-gen rig transcode`), Viewer preview and calibration (`pxs-gen preview`), then hand-off to `pxs-gen export`.

Run the CLI as `pxs-gen` (or `node packages/cli/src/bin.ts` in a checkout). Load `../pxs-action-create/SKILL.md` when authoring `pxs-action/1` keyframes and `../pxs-character-export/SKILL.md` for export flags and outputs. The NB3 generation protocol (archetypes, Pilot Gate, Mode A/B) is owned by skill `nb3-pixel-character-craft`; open it before generating cards or prompts.

Implemented profiles (`RIG_PROFILES`): `side_chibi_64` (`side2`, `R`; `L` mirrors `R`), `chibi_32`, `cozy_48`, `heroic_128` and `studio_64` (`topdown4`, `S`/`E`/`N`; `W` mirrors `E`), `chibi_32_iso8`, `cozy_48_iso8`, `heroic_128_iso8` and `studio_64_iso8` (`iso8`, `S`/`SE`/`E`/`NE`/`N`; `SW`/`W`/`NW` mirrored), and `quad_pet_64` (`quad_iso8`, 8 directions). Confirm the list with `pxs-gen ref --list-profiles`; it lists all ten implemented profiles but does not by itself promise card-emitter support (`quad_pet_64` is listed yet rejected by `emitAction`), and ids outside `RIG_PROFILES` are unsupported.

## Workflow

1. Pick the profile and run a pilot: confirm the `ref1` character design and one canonical direction with the owner before batch generation (see `nb3-pixel-character-craft`). For an existing action, start from a `pxs-action/1` spec (`packages/workspace/actions/side_chibi_64/*.json` are shipped references) or choose a shipped id.
2. Emit the action card, masks and sockets: `pxs-gen ref --action <file> --profile <id> [--dir <dir>] --out <dir>` (or `pxs-gen ref --id <id> --profile <id> ...`). `--action` resolves any `RIG_PROFILES` id (`--profile` defaults to `action.profile`) and calls `emitAction`, which supports all profiles except `quad_pet_64` (`quad_iso8`): `1x4` profiles require 4 keyframes (`side_chibi_64`, `heroic_128`, `heroic_128_iso8`) and `2x4` profiles require 8 keyframes (the other six supported profiles). `--id` accepts only `SIDE_CHIBI_64_ACTION_PRESETS` (side_chibi_64 presets only) and still requires `--profile`. `--dir` defaults to `action.direction` or `R` and accepts the profile's direction codes plus legacy `R`/`S`/`E`/`N` (iso8 profiles therefore accept `SE`/`NE`/`NW`/`SW`), rejecting invalid codes. The command writes `ref2.png`, `partIdMask.png`, `sockets.json` and `prompts.json` (Mode A/B prompts). Only `quad_pet_64` cards must come from the read-only `nb3-pixel-character-craft` submodule or the workspace `composeActionCard` library instead of `pxs-gen ref`.
3. Generate raw sheets with NB3 using the emitted card and prompts (Mode A multimodal API or Mode B manual chat; see `nb3-pixel-character-craft`), keeping the authoritative bald base sheet, the hair-bearing sheet, outfit sheets and gear stickers per direction.
4. Extract and inspect telemetry: `pxs-gen extract --input <file> --profile <id> [--layout <1x4|2x4>] --out <dir> [--preserve-air-lift] [--auto-pitch] [--dir <dir>]`. It writes `strip.png` and `telemetry.json`; check `leak_pct`, `floatingFootAlert` and `nativePitch` before batching. Layout auto-detects; pass `1x4` or `2x4` for an explicit grid (a `2x4` layout needs a profile with a 2x4 grid).
5. Write the rig compile config JSON and compile: `pxs-gen rig compile --config <file> --out <file>`. Config requires `id`, `profile`, `actions`, `gear`; optional `outfits`, `defaultOutfit`. Each action entry carries `id`, `rawPath` (hair-bearing sheet), `baseRawPath` (authoritative bald base), `preserveAirLift`, and `directions` for multi-direction profiles. `keyframes` (`pxs-action/1`) is required when `directions` is absent (including `side_chibi_64`) and determines the frame count; only multi-direction entries using `directions.<dir>` may omit it, in which case sockets are derived from silhouettes. Asset paths resolve relative to the config directory. The output is a compact `pxs-rig-character/1` bundle whose indexed payloads use `rle-b64/1`; keep the output path distinct from the config path.
6. Inspect and transcode: `pxs-gen rig stats <file>` prints `schemaVersion`, `id`, `profile`, `codecs`, `layerCount`, `directions`, `actions`, `bytes`; `pxs-gen rig transcode <file> --codec <rle-b64/1|raw-b64/1> --out <file>` switches the index codec.
7. Preview and calibrate: `pxs-gen preview [--port <n>] [--dist <dir>] [--slots-file <path>]`. The Viewer binds `127.0.0.1` only (default port `4173`), loads shipped rigs and accepts local rig bundles; without `--slots-file` it is read-only (`/api/slots` returns `403 VIEWER_SLOTS_READ_ONLY`), with `--slots-file` it saves `pxs-slot-overrides/1` calibration to that file.
8. Export: `pxs-gen export <dir|rig.json> --out <dir> ...`; see `../pxs-character-export/SKILL.md` for formats, defaults and naming.

## Decision Rules

- A `pxs-rig-character/1` bundle is the artifact of record: `id`, `profile`, `cell`, `viewport`, `actions`, `weapons`, `hats`, `outfits`, `defaultOutfit`, `telemetry`, optional `slotOverrides`. Each action carries `weaponSocket`, optional `taxonomy`, and either a single direction view or per-direction views; each layer family keeps its own palette and four LUTs (`original`, `ember`, `frost`, `forest`). Full schema and compositor order live in `.agents/specs/architecture/nb3-rig-protocol-and-layers.md`.
- Keep the `Z0–Z8` compositor invariants from that spec: `Z2` base body stays intact, outfit pixels above `neckY` stay transparent, hair occlusion follows `helmet` > `hat` > `accessory`, and compositing is nearest-neighbor with no blending.
- Generate raw frames only from the deterministic `ref2` card and extract losslessly at native pitch; no freehand sheet bypasses `pxs-gen extract`. The bald base sheet is authoritative; hair and outfit layers are derived against aligned base frames. Run a small falsifier (one new action or direction through extraction and socket checks) before an expensive batch, and stop the batch when telemetry fails.
- `pxs-gen rig compile` accepts only profiles in `RIG_PROFILES` (`side_chibi_64`, `chibi_32`, `chibi_32_iso8`, `cozy_48`, `cozy_48_iso8`, `studio_64`, `studio_64_iso8`, `heroic_128`, `heroic_128_iso8`, `quad_pet_64`); ids outside that table are rejected. `pxs-gen preview` stays loopback and read-only unless started with `--slots-file`.
- Treat `skills/nb3-pixel-character-craft` as a read-only submodule: generation outputs go to your workspace, and upstream notices stay intact.

## Evidence

Retain each command's exit code and stdout: `ref` artifacts (`ref2.png`, `partIdMask.png`, `sockets.json`, `prompts.json`), `extract` `telemetry.json` metrics within the extraction acceptance threshold, `rig stats` output with `rle-b64/1` in `codecs` and the expected actions, directions and layer count, the compiled bundle JSON, the Viewer URL plus loaded bundle, and any saved `pxs-slot-overrides/1` file. Errors print canonical JSON `{ code, message, details }` to stderr; exit codes are `0` success, `1` usage, `2` input error, `3` validation failure, `4` internal error.

## References

- NB3 generation protocol: skill `nb3-pixel-character-craft` → `SKILL.md` (read-only submodule at `skills/nb3-pixel-character-craft`).
- Specs: `.agents/specs/architecture/nb3-production-workflow.md`, `.agents/specs/architecture/nb3-rig-protocol-and-layers.md`, `.agents/specs/architecture/viewer-and-slot-calibration.md`, `.agents/specs/action-taxonomy-and-social.md`.
- Shipped rigs: `packages/workspace/rigs/`; shipped action specs: `packages/workspace/actions/side_chibi_64/`; runtime demo: `examples/rig-canvas2d/`.
- Sibling skills: `../pxs-action-create/SKILL.md`, `../pxs-character-export/SKILL.md`.
