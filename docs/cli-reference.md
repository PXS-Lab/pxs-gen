# CLI reference

This reference covers the `pxs-gen` binary published in `@pxs-gen/cli`. Run it with `npx -y @pxs-gen/cli <command>` or install `@pxs-gen/cli` globally. Commands accept `.json`, `.rig.json`, and `.pxsrig` interchangeably as UTF-8 `pxs-rig-character/1` JSON.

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

Starts the unified Pixel Atelier v2 PXS Studio loopback server (built from `packages/studio/`) or writes a portless self-contained HTML preview. HTML-only flags (`--out-html`, `--vfx`, `--with-default-vfx`, `--title`) cannot be mixed with server flags (`--port`, `--dist`, `--slots-file`, `--dir`).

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
pxs-gen ref --ref1 --profile <id> [--species <species>] [--background <transparent|magenta>] --out <dir>
pxs-gen ref --id <actionId> --profile <id> [--dir <code|all>] [--species <species>] [--layout <1x4|2x4>] [--background <transparent|magenta>] --out <dir>
pxs-gen ref --action <file> [--profile <id>] [--dir <dir>] [--background <transparent|magenta>] --out <dir>
```

| Flag | Default | Description |
| --- | --- | --- |
| `--list-profiles` | `false` | Prints `{ profiles, actions, species }` for all 10 `RIG_PROFILES` and 4 quadruped species (`cat_chibi`, `dog_shiba`, `fox_spirit`, `teacup_piggy`). Cannot be combined with other flags. |
| `--ref1` | `false` | Writes `prompts.json` and, when available, `ref1_pose.png`. Cannot be combined with `--action`, `--id`, `--dir`, or `--layout`. |
| `--id <actionId>` | None | Emits action reference cards for all 10 profiles (`side_chibi_64` presets plus `attack`; other 9 profiles `idle`, `walk`, `run`). |
| `--action <file>` | None | Reads a `pxs-action/1` JSON spec for any profile except `quad_pet_64`. `1x4` profiles require 4 keyframes and `2x4` profiles require 8 keyframes. |
| `--profile <id>` | Required (optional with `--action`) | Any supported `RIG_PROFILES` ID. |
| `--dir <code\|all>` | Canonical first direction | Direction code from the profile, or `all` with `--id` to write every canonical direction under `<out>/<DIR>/`. With `--action`, defaults to `action.direction` or `R`. |
| `--species <species>` | `dog_shiba` | Applies only to `quad_pet_64` with `--ref1` or `--id`. |
| `--layout <1x4\|2x4>` | Profile default | Accepted only with `--id`. `heroic_128` and `heroic_128_iso8` support `2x4`, targeting `4K` `4:3` sprite sheets (`3200x2400` reference cards). Other profiles must match their virtual grid layout. |
| `--background <transparent\|magenta>` | `transparent` | Sets prompt background mode. `transparent` emits native-alpha RGBA settings (`--background transparent`); `magenta` requests `#FF00FF` chroma-key fallback. |
| `--out <dir>` | Required | Output directory for reference cards and `prompts.json`. |

### `extract`

Extracts a raw character sheet into `strip.png` and `telemetry.json`. Automatically detects native transparent RGBA sheets (`backgroundMode: 'alpha'`), falling back to chroma-key removal (`backgroundMode: 'magenta'`) for `#FF00FF` sheets. `telemetry.json` includes `leak_pct`, `var_score`, `floatingFootAlert`, `backgroundMode`, and `lowPitchAlert`.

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
| `--dir <dir>` | `R` | Direction code from the profile, or compatibility aliases `R`, `S`, `E`, `N`. |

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

### `modular`

Builds Zero-AIGC `64×64` character bundles locally from modular recipes, parts, animations, and palettes. The built-in library ships 2 recipes (`base_female`, `base_male`), 28 built-in animations, 7 body parts, 0 equipment parts, 14 VFX parts, and 2 palettes (`crimson_valkyrie`, `dungeon_knight`). Each built-in recipe lists **11** animations and compiles to **13** actions (`guard` and `parry_recoil` are auto-appended when `attack` or `hit` is present).

```bash
pxs-gen modular list [--assets-dir <dir>]
pxs-gen modular compile --recipe <id|path.json> [--assets-dir <dir>] [--id <charId>] [--palette <id>] [--actions <a,b,c>] [--outfit-id <id>] [--outfit-label <label>] [--hide-equipment] --out <file.pxsrig>
```

#### `modular list`

Lists available modular assets. Passing `--assets-dir <dir>` overlays custom JSON assets from `<dir>/{palettes,animations,recipes,parts/body,parts/equipment,parts/vfx}` on top of the built-in library.

Stdout reports `{ pipeline: "modular-64", recipes, animations, palettes, parts: { body, equipment, vfx } }`. Each entry in `recipes` contains `{ id, name, cell, groundY, paletteId, animations }`.

#### `modular compile`

Compiles a built-in recipe ID or a JSON file (either a bare `CharacterRecipe` or a bundle object with `{ recipe, palettes?, parts?, animations? }`) into a `pxs-rig-character/1` bundle.

| Flag | Default | Description |
| --- | --- | --- |
| `--recipe <id\|path.json>` | Required | Built-in recipe ID (`base_female`, `base_male`) or path to a recipe JSON file. |
| `--assets-dir <dir>` | Built-in only | Optional external modular-assets directory merged over the built-in database. |
| `--id <charId>` | Recipe ID | Overrides the output bundle `id`. |
| `--palette <id>` | Recipe palette | Overrides `recipe.paletteId` (must exist in the merged palette registry). |
| `--actions <a,b,c>` | Recipe animations | Comma-separated animation ID filter. |
| `--outfit-id <id>` | None | Registers the compiled sprites under a named outfit ID. |
| `--outfit-label <label>` | None | Display label for `--outfit-id`. |
| `--hide-equipment` | `false` | Omits equipment layers during compilation. |
| `--out <file.pxsrig>` | Required | Destination bundle path. Parent directories are created automatically. |

Stdout reports `{ pipeline: "modular-64", id, profile, out, bytes, actions, directions, paletteId, defaultOutfit, maxLeakPct, floatingFootAlerts }`.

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
