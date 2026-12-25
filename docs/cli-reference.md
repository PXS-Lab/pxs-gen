# CLI reference

This reference covers the `pxs-gen` binary published in `@pxs-gen/cli`. Run it with `npx -y @pxs-gen/cli@next <command>` or install `@pxs-gen/cli` globally. Commands accept `.json`, `.rig.json`, and `.pxsrig` interchangeably as UTF-8 `pxs-rig-character/1` JSON.

On success, `preview` writes either the loopback URL (server mode) or `{ out, bytes, title }` JSON (`--out-html` mode) to stdout. All other commands write canonical JSON to stdout. On failure, the CLI writes `{ code, message, details }` JSON to stderr.

## Exit codes

| Code | Meaning |
| --- | --- |
| `0` | Success. |
| `1` | `USAGE` error (missing command, unknown command or flag, duplicate flag, bad value, or Studio startup error). |
| `2` | `INPUT_INVALID` or input error (`WORKSPACE_INVALID`, `PNG_INVALID`, `TEMPLATE_UNKNOWN`, `EXTENSION_INVALID`, `ACTION_UNKNOWN`, `EXPORT_OUT_NOT_EMPTY`, `GIF_PALETTE_EXCEEDED`, `ZIP_TOO_LARGE`), or `INTERNAL_ERROR`. |
| `3` | `VALIDATION_FAILED` from workspace validation. |
| `4` | Any other `WorkspaceError`. |

## Commands

### `preview`

Starts the unified Pixel Atelier v2 PXS Studio loopback server (built from `packages/studio/`) or writes a portless self-contained HTML preview. The legacy standalone viewer app and old CLI HTML renderer are retired. HTML-only flags (`--out-html`, `--vfx`, `--with-default-vfx`, `--title`) cannot be mixed with server flags (`--port`, `--dist`, `--slots-file`, `--dir`).

```bash
pxs-gen preview [--port <n>] [--dist <dir>] [--slots-file <path>] [--bundle <file>] [--dir <dir>]
pxs-gen preview --bundle <rig.json|file.pxsrig> --out-html <file.html> [--vfx <vfx-bank.json>] [--with-default-vfx] [--title <str>]
```

| Flag | Default | Description |
| --- | --- | --- |
| `--port <n>` | `4173` | Loopback port integer from `0` to `65535`. |
| `--dist <dir>` | Auto-resolved | Studio dist directory containing the built HTML and runtime assets. |
| `--slots-file <path>` | Read-only | Enables validated `GET` and `PUT` on `/api/slots`. |
| `--bundle <file>` | None | Primary user rig (`.json`, `.rig.json`, or `.pxsrig`). Required for `--out-html`. |
| `--dir <dir>` | None | Scans root and one level down for `rig.json`, `*.rig.json`, and `*.pxsrig`. |
| `--out-html <file.html>` | None | Writes one self-contained interactive HTML file with no localhost port. |
| `--vfx <vfx-bank.json>` | None | Embeds a custom `vfx-bank/1` file into HTML output. Mutually exclusive with `--with-default-vfx`. |
| `--with-default-vfx` | `false` | Embeds the bundled 19-asset `vfx-bank.json`. |
| `--title <str>` | Derived | Sets the HTML preview title. |

### `ref`

Lists profiles or emits self-contained reference cards and prompts without Python or the optional submodule.

```bash
pxs-gen ref --list-profiles
pxs-gen ref --ref1 --profile <id> [--species <species>] --out <dir>
pxs-gen ref --id <actionId> --profile <id> [--dir <code|all>] [--species <species>] --out <dir>
pxs-gen ref --action <file> [--profile <id>] [--dir <dir>] --out <dir>
```

- `--list-profiles` prints `{ profiles, actions, species }` for all 10 `RIG_PROFILES` and the 4 quadruped species (`cat_chibi`, `dog_shiba`, `fox_spirit`, `teacup_piggy`).
- `--ref1` writes `prompts.json` and, when available, `ref1_pose.png`. `--species` applies only to `quad_pet_64` and defaults to `dog_shiba`.
- `--id` emits reference cards for all 10 profiles (`side_chibi_64` presets plus `attack`; other 9 profiles `idle`, `walk`, `run`). `heroic_128` and `heroic_128_iso8` emit `ref2_h0.png` and `ref2_h1.png`. `--dir all` writes every canonical direction under `<out>/<DIR>/`.
- `--action` reads a `pxs-action/1` JSON spec for any profile except `quad_pet_64`. `1x4` profiles require 4 keyframes and `2x4` profiles require 8 keyframes.

### `extract`

Extracts a raw character sheet into `strip.png` and `telemetry.json`.

```bash
pxs-gen extract --input <file> --profile <id> [--layout <1x4|2x4>] --out <dir> [--preserve-air-lift] [--auto-pitch] [--dir <dir>]
```

| Flag | Default | Description |
| --- | --- | --- |
| `--input <file>` | Required | Generated raw sprite sheet PNG. |
| `--profile <id>` | Required | Any supported `RIG_PROFILES` ID. |
| `--layout <1x4\|2x4>` | `auto` | Grid layout. `2x4` requires an `ARCH_GRID_2X4` profile; `1x4` is rejected for `quad_pet_64`. |
| `--out <dir>` | Required | Output directory for `strip.png` and `telemetry.json`. |
| `--preserve-air-lift` | `false` | Samples each frame inside its own vertical bounding box before a clamped post-sample shift. |
| `--auto-pitch` | `false` | Enables automatic pitch adjustment. |
| `--dir <dir>` | `R` | Direction code from the profile or legacy `R`, `S`, `E`, `N`. |

### `rig compile`

Compiles a JSON config into an `rle-b64/1` `pxs-rig-character/1` bundle. Output path cannot equal `--config`.

```bash
pxs-gen rig compile --config <file> --out <file>
```

### `rig stats`

Validates a bundle and reports `{ schemaVersion, id, profile, codecs, layerCount, directions, actions, bytes }`. `bytes` equals the full input file byte length.

```bash
pxs-gen rig stats <file>
```

### `rig inspect`

Reports bundle inventory (`schemaVersion`, `id`, `profile`, `cell`, `viewport`, `defaultOutfit`, `outfits`, `actions`, `directions`, `weapons`, `hats`, `palettes`, `codecs`, `bytes`) and an integration `snippet` object (`{ html, js }`).

```bash
pxs-gen rig inspect <file>
```

### `rig transcode`

Rewrites indexed layer payloads between `rle-b64/1` and `raw-b64/1`. Output path cannot equal input.

```bash
pxs-gen rig transcode <file> --codec <rle-b64/1|raw-b64/1> --out <file>
```

### `rig pack`

Compiles complete-skin bundles (`baseComposition: 'complete'`, `omitHairLayers: true`, `rle-b64/1`) or merges actions and outfits incrementally into an existing bundle with `--base`.

```bash
pxs-gen rig pack --id <charId> --profile <id> --action <spec> [--action <spec> ...] [--base <file>] [--outfit-id <id>] [--outfit-label <label>] [--out <rig.json>]
```

Accepted `--action <spec>` forms are `<actionId>=<rawPath>`, `<actionId>=<rawPath>@<action.json>`, `<actionId>:<DIR>=<rawPath>`, and `<actionId>:<DIR>=<h0.png>,<h1.png>` (`heroic_128` and `heroic_128_iso8` only). `--out` defaults to `<id>.rig.json`. With `--base`, untouched actions and outfits stay byte-identical; adding a new outfit requires an `--action` spec for every existing action.

Stdout reports `{ id, profile, out, bytes, layerCount, actions, directions, maxLeakPct, floatingFootAlerts }`.

### `rig vfx-bank`

Writes the bundled `vfx-bank/1` JSON to `--out` and reports `{ out, bytes, schemaVersion, assetCount }`.

```bash
pxs-gen rig vfx-bank --out <file.json>
```

### `rig starter`

Lists built-in zero-image starters or exports one starter bundle (and optional `vfx-bank.json`).

```bash
pxs-gen rig starter --list
pxs-gen rig starter --id <rigId> --out <file-or-dir> [--with-vfx]
```

`--list` cannot be combined with `--id`, `--out`, or `--with-vfx`. When `--out` ends in `.json` or `.pxsrig`, it writes directly to that file; otherwise it writes `<out>/rig.json`.

### `export`

Exports a rig bundle file (`.json` or `.pxsrig`) or a directory containing `rig.json` (or a single top-level `*.pxsrig`) into an empty `--out` directory.

```bash
pxs-gen export <dir|rig.json|.pxsrig> --out <dir> [--formats <list>] [--actions <list>] [--scale 1|2|4] [--padding 0..16] [--facing e|w] [--bg <transparent|#rrggbb>] [--slots-file <path>] [--outfit <id|none>] [--hide-equipment] [--extension <list>]
```

| Flag | Default | Description |
| --- | --- | --- |
| `--out <dir>` | Required | Empty destination directory. Fails with `EXPORT_OUT_NOT_EMPTY` if non-empty. |
| `--formats <list>` | `indexed,lut` | Comma-separated list from the 10 export formats below. |
| `--actions <list>` | All | Comma-separated action ID filter. |
| `--scale <1\|2\|4>` | `1` | Nearest-neighbor export scale factor. |
| `--padding <0..16>` | `0` | Integer pixel padding between stacked sheet actions. |
| `--facing <e\|w>` | `e` | Horizontal facing for exported strips. |
| `--bg <value>` | `transparent` | `transparent` or `#rrggbb`. |
| `--slots-file <path>` | Bundle overrides | Validated `pxs-slot-overrides/1` JSON file. |
| `--outfit <id\|none>` | Default outfit | Outfit ID or `none` for base only. |
| `--hide-equipment` | `false` | Accepted on `ExportOptions`; currently a no-op for rig export. |
| `--extension <list>` | `[]` | Accepted on `ExportOptions`; currently a no-op for rig export. |

#### 10 export formats

| Format | Emitted files | Notes |
| --- | --- | --- |
| `png` | `<rig>-<action><dirTag>.png`, `<rig><dirTag>-sheet.png`, `gear/<id>.png` | Viewport strips, stacked sheet, and gear sprites in `original` palette. |
| `gif` | `<rig>-<action><dirTag>.gif` | One animated GIF per action. |
| `frames` | `<action><dirTag>/000.png` | Per-frame viewport PNGs zero-padded to 3 digits. |
| `indexed` | `<rig>-<action><dirTag>-<preset>-indexed.png`, gear and hair indexed PNGs | True palette-indexed PNGs for all 4 presets. |
| `lut` | `<rig>-palette<dirTag>-<preset>.png`, action hair LUTs, gear LUTs | 1D palette LUT PNGs. |
| `aseprite` | `<rig><dirTag>.aseprite.json` | Frame rects, durations, and action tags. Implies `png`. |
| `texturepacker` | `<rig><dirTag>.texturepacker.json` | Frame rects and animation lists. Implies `png`. |
| `godot` | `<rig><dirTag>.godot.tres` | `SpriteFrames` resource referencing the sheet PNG. Implies `png`. |
| `manifest` | `<rig><dirTag>.export.json` | Schema `pxs-gen/rig-export-manifest/1` with sha256 digests and sizes. |
| `zip` | `<rig><dirTag>.zip` | Contains canonical `rig.json` plus all other generated files. |

When `slotOverrides` are active, export also writes `slot-overrides.json`.
