# Advanced CLI and `layered` compatibility path

Open from `../SKILL.md` step 5 when you need incremental bundle updates, codec transcoding, bundle inspection details, transparent gear cutouts, or the optional `layered` (`pxs-gen extract` + `pxs-gen rig compile`) path.

Command prefix: `pxs-gen` below means `npx -y @pxs-gen/cli`, plain `pxs-gen` when installed globally, or `node packages/cli/src/bin.ts` in a checkout. The runtime package is `pxs-gen`. Node `>= 22.18.0` is required; run every command from the project root.

## Dual compatibility and zero-image starters

`.pxsrig`, `.json`, and `.rig.json` are the same UTF-8 `pxs-rig-character/1` JSON and are accepted identically by `rig starter`, `rig inspect`, `rig pack`, `rig pack --base`, `rig compile`, `rig stats`, `rig transcode`, `preview --bundle/--dir`, `pxs-gen export`, and the Viewer/Studio. `.pxsrig` is only a file extension; do not convert between them.

For a zero-image start (no `image-generator`, `gemini-api`, or `pxs-gen ref` call required), use `pxs-gen rig starter --list` or `pxs-gen rig starter --id <id> --out <dir> [--with-vfx]`, or compile a declarative `64×64` character locally via `zero-aigc-modular-pipeline.md` (`pxs-gen modular list`, `pxs-gen modular compile`). The full zero-image quickstart and project integration flow live in `../../pxs-use/SKILL.md`.

## Incremental `rig pack --base`

Add or update specific actions or an outfit inside an existing `pxs-rig-character/1` bundle without recompiling the rest:

```bash
pxs-gen rig pack --base <existing.rig.json|.pxsrig> --action <spec> [--action <spec> ...] [--outfit-id <id>] [--outfit-label <label>] --out <rig.json>
```

Rules:
- Only the supplied actions and target outfit are compiled; untouched actions and outfits stay byte-identical.
- `--id` and `--profile` default to the base bundle's values.
- The base bundle must use `composition: 'complete'` with zero `hairLayers`.
- On a multi-outfit base, pass `--outfit-id <id>` to select the target outfit.
- On a new bundle without `--base`, `--outfit-id` defaults to `outfit`, `--outfit-label` defaults to the id, and omitting both leaves the bundle without an outfit.
- Adding a new outfit requires an `--action <spec>` for every action already in the bundle.
- Single-card and dual-card `<spec>` forms cannot be mixed across directions of one action; canonical directions only are accepted (mirrored directions are produced at playback).

## Bundle inspection and codec transcoding

- `pxs-gen rig stats <file>` validates the bundle's `profile` against `RIG_PROFILES` and prints `{ schemaVersion, id, profile, codecs, layerCount, directions, actions, bytes }`. `codecs` contains `rle-b64/1` for `rig pack`, `rig compile`, and `modular compile` outputs.
- `pxs-gen rig inspect <file>` adds `outfits`, `weapons`, `hats`, `palettes`, `cell`, `viewport`, `defaultOutfit`, and `snippet` (`{ html, js }`, pre-filled for `mountRig`) to the bundle inventory. It reports `directions` as `{ canonical, all }` and omits `layerCount`. Use it before previewing or integrating a bundle from elsewhere.
- `pxs-gen rig transcode <file> --codec <rle-b64/1|raw-b64/1> --out <file>` switches the indexed payload codec. The output path must differ from the input path.

## Optional `layered` compatibility path

Take this path only when the user explicitly asks for swappable hair layers or must maintain an existing `layered` rig. It runs manual extraction, a compile config, and `pxs-gen rig compile`.

1. **Extract each raw sheet.**

   ```bash
   pxs-gen extract --input <file> --profile <id> [--layout <1x4|2x4>] --out <dir> [--preserve-air-lift] [--auto-pitch] [--dir <dir>]
   ```

   - Writes `strip.png` and `telemetry.json`.
   - Accepts PNGs up to `8192px` per side (supporting `4K` sheets).
   - Auto-detects native transparent RGBA PNGs via `hasTransparentBackground`, reporting `backgroundMode: 'alpha' | 'magenta'`. Alpha mode bypasses magenta chroma-keying and despill; `#FF00FF` remains the opaque / Mode B fallback (`backgroundMode: 'magenta'`).
   - Applies a `1px` idle bounce tolerance in `floatingFootAlert` and sets `lowPitchAlert` when `nativePitch` is `< 6.5`.
   - Check `backgroundMode`, `leak_pct`, `lowPitchAlert`, `floatingFootAlert`, and `nativePitch` before batching. Run one new action or direction first and stop the batch if telemetry fails.
   - Layout auto-detects from aspect ratio; pass `--layout 1x4` or `--layout 2x4` to force a grid. A `2x4` layout requires a profile with a `2x4` grid, and `quad_pet_64` rejects `1x4`.

2. **Write the compile config.**

   - Required fields: `id`, `profile`, `actions`, `gear`.
   - Optional fields: `outfits`, `defaultOutfit`, `baseComposition`, `omitHairLayers`, `socketReferenceOutfitId`.
   - Single-direction action entry: `id`, `rawPath` (hair-bearing sheet), `baseRawPath` (authoritative bald base), `preserveAirLift`, and `keyframes`. `keyframes` is required when `directions` is absent and sets the frame count.
   - Multi-direction action entry: `directions.<dir>` entries, one per canonical direction, each with its own `rawPath`, `baseRawPath`, and optional `keyframes`. When `keyframes` is omitted, sockets are derived from silhouettes.

3. **Compile the bundle.**

   ```bash
   pxs-gen rig compile --config <file> --out <file>
   ```

   - Writes a `pxs-rig-character/1` bundle with `rle-b64/1` indices and validates `profile` against `RIG_PROFILES`.
   - Asset paths in the config resolve relative to the config file directory.
   - The output path must differ from the config path.
   - When `baseComposition` is absent, compilation produces a `layered` bundle: the base body is quantized to 16 colors, hair is diffed from the bald base into `hairLayers` (`hair_bangs`, `hair_back`, `hair_top`), and each outfit defaults to `composition: 'layered'`.
   - With `baseComposition: 'complete'`, compilation matches `rig pack` (24-color zero-ghosting frames and `omitHairLayers` defaulting to `true`). Prefer `rig pack` for complete bundles.

4. **Inspect, preview, and export.**

   - Run `pxs-gen rig stats <file>` and `pxs-gen rig inspect <file>`.
   - Preview with `pxs_preview_rig` / `pxs_open_studio`, `pxs-gen preview --bundle <rig.json> --out-html <file.html>`, or `pxs-gen preview --bundle <rig.json> [--dir <dir>]` (see `../SKILL.md` step 6).
   - Export with `pxs-gen export` (see `../../pxs-character-export/SKILL.md`).

## Transparent gear cutouts

Transparent gear cutouts — including NB3 Layer Decomposition outputs — pass directly through `extractGearSticker` without manual chroma-keying. Fix a bad sheet or cutout by regenerating it, never by editing its pixels.

## Bundle structure and `Z0–Z8` compositing invariants

- A `pxs-rig-character/1` bundle carries `id`, `profile`, `cell`, `viewport`, `actions`, `weapons`, `hats`, `outfits`, `defaultOutfit`, `telemetry`, and optional `slotOverrides`.
- Each action carries `weaponSocket`, optional `taxonomy`, and either a single direction view or per-direction views.
- Each layer family keeps its own palette and four LUTs: `original`, `ember`, `frost`, `forest`.
- Compositing follows the `Z0–Z8` invariants of `.agents/specs/architecture/nb3-rig-protocol-and-layers.md`:
  - The `Z2` base body stays intact.
  - A `layered` outfit keeps its pixels above `neckY` transparent.
  - Hair occlusion precedence is `helmet` > `hat` > `accessory`.
  - Pixels are placed nearest-neighbor with no blending.

## Optional read-only submodule

`skills/nb3-pixel-character-craft` is an optional, read-only git submodule documenting the fallback generation protocol. It is empty in a plugin install, so treat it as optional and write all generation outputs to the project workspace (`./.pxs-gen/<char-id>/`).

## Evidence and errors

Retain each command's exit code and stdout: `rig pack --base` summary JSON (`maxLeakPct`, `floatingFootAlerts`), `rig stats` and `rig inspect` outputs, and on the `layered` path each `telemetry.json` within the extraction acceptance threshold.

Errors print canonical JSON `{ code, message, details }` to stderr. Exit codes: `0` success, `1` usage, `2` input error or unexpected internal error (`INTERNAL_ERROR`), `3` validation failure (`VALIDATION_FAILED`), `4` a `WorkspaceError` whose code is not an input error.
