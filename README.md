# pxs-gen

<p align="center">
  <a href="./README.zh-CN.md">简体中文</a> | <strong>English</strong>
</p>

![Character Studio Viewer switcher showing three shipped rigs (side_chibi_64, cozy_48 and studio_64) in an earlier capture](./docs/assets/hero-3-rigs.png)

Pixel-art character rigs on a Live2D-style, source-preserving `Z0–Z8` layered pipeline (`NB3-Rig`), with a deterministic runtime, Canvas 2D adapter, CLI, exporter and Character Studio Viewer. Eight rigs ship across ten profiles.

## Shipped pipeline

`NB3-Rig` compiles layered pixel art through a source-preserving `Z0–Z8` pipeline. Each rig keeps its indexed layers and its outfit, weapon, hat and LUT slots separate, so equipment, palette, direction and action changes composite at runtime. The shipped `rigs-manifest.json` registers eight rigs: `side_chibi_64_mvp` (default), `cozy_48_pilot`, `studio_64_pilot`, `cozy_48_iso8`, `studio_64_iso8`, `chibi_32_iso8`, `heroic_128_pilot` and `quad_pet_64_shiba`.

Ten `RIG_PROFILES` profiles ship: `side_chibi_64`, `chibi_32`, `chibi_32_iso8`, `cozy_48`, `cozy_48_iso8`, `studio_64`, `studio_64_iso8`, `heroic_128`, `heroic_128_iso8` and `quad_pet_64`.

`side_chibi_64_mvp` ships 33 actions and 19 VFX assets, and is hatless (`hats: {}`).

## Rig catalog

| Rig id | Profile | Layers | `rle-b64/1` bytes | Actions | Outfits | Weapons | Hats |
|---|---|---:|---:|---:|---|---|---|
| `side_chibi_64_mvp` | `side_chibi_64` | 695 | 761,561 | 33 | `adventurer_tunic`, `mage_robe` | `iron_sword`, `crystal_staff` | `{}` (none) |
| `cozy_48_pilot` | `cozy_48` | 101 | 72,031 | 1 | `cozy_tunic` | `cozy_blade` | `cozy_hat` |
| `studio_64_pilot` | `studio_64` | 101 | 117,328 | 1 | `xianxia_robe` | `jade_sword` | `jade_crown` |
| `cozy_48_iso8` | `cozy_48_iso8` | 167 | 118,018 | 1 | `cozy_tunic` | `cozy_blade` | `cozy_hat` |
| `studio_64_iso8` | `studio_64_iso8` | 167 | 182,116 | 1 | `xianxia_robe` | `jade_sword` | `jade_crown` |
| `chibi_32_iso8` | `chibi_32_iso8` | 167 | 88,519 | 1 | `urban_jacket` | `chibi_wand` | `chibi_beret` |
| `heroic_128_pilot` | `heroic_128` | 101 | 171,241 | 1 | `paladin_armor` | `paladin_greatsword` | `paladin_circlet` |
| `quad_pet_64_shiba` | `quad_pet_64` | 167 | 151,987 | 1 | `adventure_bandana` | `mini_pack` | `tiny_crown` |
| **Total** | | **1,666** | **1,662,801** | | | | |

`side_chibi_64_mvp` ships 33 actions + 19 VFX and hatless `hats: {}`. The Character Studio Viewer adds a `none` (Base only) outfit selector option in addition to each rig's outfits.

![Character Studio Viewer showing studio_64 across S, E, N and W directions](./docs/assets/studio64-directions.png)

![Technical attack/cast comparison across base-body and outfit layers](./docs/assets/cast-vs-attack.png)

## Compression

Rig bundles serialize indices with zero-dependency, synchronous `rle-b64/1` compact JSON. All 1,666 shipped layers use this format.

| Rig | `rle-b64/1` compact JSON bytes |
|---|---:|
| `side_chibi_64_mvp` | 761,561 |
| `cozy_48_pilot` | 72,031 |
| `studio_64_pilot` | 117,328 |
| `cozy_48_iso8` | 118,018 |
| `studio_64_iso8` | 182,116 |
| `chibi_32_iso8` | 88,519 |
| `heroic_128_pilot` | 171,241 |
| `quad_pet_64_shiba` | 151,987 |
| Total | 1,662,801 |

![Character Studio Viewer showing studio_64 with the Ember LUT and Xianxia equipment](./docs/assets/studio64-ember.png)

## Runtime adapter

`pxs-gen/render-canvas2d` exports `definePxsRig`, which registers the `<pxs-rig>` custom element over `pxs-gen/runtime`. The standalone eight-rig demo in `examples/rig-canvas2d/` mounts all eight shipped rigs across all ten profile direction mappings (`side2`, `topdown4`, `iso8` and `quad_iso8`) with `rle-b64/1` bundles.

The excerpt below uses the import map and bundle paths from `examples/rig-canvas2d/index.html`.

```html
<script type="importmap">
{
  "imports": {
    "pxs-gen/protocol": "../../dist/protocol/src/index.js",
    "pxs-gen/pixel": "../../dist/pixel/src/index.js",
    "pxs-gen/runtime": "../../dist/runtime/src/index.js",
    "pxs-gen/render-canvas2d": "../../dist/render-canvas2d/src/index.js"
  }
}
</script>
<pxs-rig id="stage" action="idle" direction="R" palette="original" scale="4"></pxs-rig>
<script type="module">
  import { definePxsRig } from 'pxs-gen/render-canvas2d';

  definePxsRig();
  const rigBundle = await (await fetch('../../packages/workspace/rigs/side_chibi_64_mvp/rig.json')).json();
  const stage = document.getElementById('stage');
  stage.rig = rigBundle;
</script>
```

`<pxs-rig>` maps `action`, `direction`, `outfit`, `weapon`, `hat`, `palette`, `scale`, `flip` and `paused` to attributes. Run `npm run build`, then start the demo from the repository root; see [examples/rig-canvas2d/](./examples/rig-canvas2d/index.html).

## Character Studio Viewer

The Character Studio Viewer ships with the CLI (`pxs-gen preview`, default port 4173, loopback `127.0.0.1`):

- Eight-rig switcher driven by `rigs-manifest.json`, with `side_chibi_64_mvp` as the default rig.
- Grouped Action Browser: actions are grouped by category, weapon family, combo and social group, driven by optional action `taxonomy` / `weaponClass` / `vfxRefs` metadata.
- Per-action direction modes: `side2` (`Flip L`), `topdown4` (`S`/`E`/`N`/`W`) and `iso8` (eight directions `S`/`SE`/`E`/`NE`/`N`/`NW`/`W`/`SW`).
- `Wardrobe | Palette | Slot Editor` tabs, with `?tab=palette` deep-linking the Palette tab.
- Wardrobe controls for weapon, outfit and headgear selection, plus the unified outer-outline toggle; outfit selection includes `none` (Base only).
- Palette LUT swatches over each rig's `original`, `ember`, `frost` and `forest` presets, with search filtering.
- Slot calibration with equipment selects (the Headgear picker is hidden when the active bundle is hatless, such as `side_chibi_64_mvp` with `hats: {}`), Active slot and Scope controls outside Advanced, and pivot, scale, slot-base and per-frame controls in the collapsed Advanced section.
- Read-only-by-default preview: `/api/slots` returns `403 VIEWER_SLOTS_READ_ONLY`; opt into validated `GET`/`PUT` persistence via `--slots-file <path>` on `127.0.0.1`.
- VFX gallery and per-action VFX binder over the 19 shipped VFX assets.

## CLI

| Command | Flags |
|---|---|
| `init <dir>` | `--template humanoid-64` |
| `validate <dir>` | `--strict` |
| `render <dir>` | `--action <id> --frame <n> --out <file>` |
| `build <dir>` | `--out <dir>` |
| `preview` | `--port <n>` (default 4173), `--dist <dir>`, `--slots-file <path>` |
| `simulate` | `--bundle` or `--workspace`, `--ticks`, `--action`, `--dt`, `--speed 0.25\|0.5\|1\|2`, `--facing e\|w`, `--hide-equipment`, `--seed`, `--strict` |
| `ref` | `--list-profiles`; `--action <file> [--profile <id>] [--dir <dir>] --out <dir>`; `--id <id> --profile <id> [--dir <dir>] --out <dir>` (see `ref` card emission contract below) |
| `extract` | `--input <file> --profile <id> [--layout <1x4\|2x4>] --out <dir> [--preserve-air-lift] [--auto-pitch] [--dir <dir>]` |
| `rig compile` | `--config <file> --out <file>` |
| `rig stats` | `<file>` |
| `rig transcode` | `<file> --codec <rle-b64/1\|raw-b64/1> --out <file>` |
| `export <dir\|bundle.json>` | `--out`, `--formats`, `--actions`, `--scale 1\|2\|4`, `--padding 0..16`, `--facing e\|w`, `--hide-equipment`, `--bg transparent\|#rrggbb`, `--extension`, `--slots-file`, `--outfit <id\|none>` |

`pxs-gen ref --list-profiles` lists all ten implemented `RIG_PROFILES` profiles but does not by itself promise card-emitter support. `ref --action <file>` resolves any `RIG_PROFILES` id (`--profile` defaults to `action.profile`) and calls `emitAction`, which supports every profile except `quad_pet_64` (`quad_iso8`): `1x4` profiles (`side_chibi_64`, `heroic_128`, `heroic_128_iso8`) require 4 keyframes and `2x4` profiles (`chibi_32`, `chibi_32_iso8`, `cozy_48`, `cozy_48_iso8`, `studio_64`, `studio_64_iso8`) require 8 keyframes. `ref --id <id>` accepts only `SIDE_CHIBI_64_ACTION_PRESETS` ids (side_chibi_64 presets only) and still requires `--profile <id>`. `--dir` defaults to the action's `direction` or `R` and accepts the profile's direction codes plus legacy `R`/`S`/`E`/`N`—so iso8 profiles accept `SE`/`NE`/`NW`/`SW` as well—while rejecting invalid codes. For `quad_pet_64` deterministic cards, use the NB3 submodule or workspace `composeActionCard`.

Export formats: `png`, `gif`, `frames`, `indexed`, `lut`, `aseprite`, `texturepacker`, `godot`, `manifest`, `zip`. Rig exports include `indexed` and `lut` by default; passing `zip` emits an archive. Aseprite, TexturePacker and Godot exports also emit PNG.

## Release packages

The release pipeline publishes two npm packages:

| Package | Contents |
|---|---|
| `pxs-gen` | Core subpaths `pxs-gen/protocol`, `pxs-gen/pixel`, `pxs-gen/runtime` and `pxs-gen/render-canvas2d`. |
| `@pxs-gen/cli` | `pxs-gen` CLI binary and the static Viewer assets. |

Workspace modules under `packages/` are internal build inputs; the release outputs are `pxs-gen` and `@pxs-gen/cli`.

## Roadmap (upcoming)

The following items are planned beyond the current release:

- Additional rig archetypes beyond the eight shipped rigs and ten shipped profiles.
- Further actions, outfits, gear and VFX beyond the shipped sets.

## Development

Requires Node.js `>=22.18.0`.

```bash
npm install
npm run typecheck
npm run build
npm test
```

- `npm run build` emits `dist/`; `npm run build:packages` stages `@pxs-gen/cli` under `dist-packages/cli` with compiled output and Viewer assets.
- `npm run release:publish` publishes `pxs-gen` and `@pxs-gen/cli` in lockstep via npm OIDC Trusted Publishing; `npm run release:bootstrap` handles initial local publishing.
- `node scripts/release-version.ts --bump patch --json` prints the next lockstep version as JSON; passing `--apply` writes the update.
- CI runs `npm run typecheck`, `npm run build` and `npm test`.
- `skills/nb3-pixel-character-craft` is a git submodule that provides CC0 mannequins and starters; the emitter and extractor are an MIT port. Core packages and the CLI build and run from the repository alone. Fetch the submodule with `git clone --recurse-submodules` or `git submodule update --init --recursive`.

## License

Dual license: code, tools, Viewer and documentation are MIT; original art assets, mannequins and sample sprites are CC0 1.0 Universal. See [LICENSE](./LICENSE).
