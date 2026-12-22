# pxs-gen

<p align="center">
  <a href="./README.zh-CN.md">简体中文</a> | <strong>English</strong>
</p>

![Character Studio Viewer switcher showing three shipped rigs (side_chibi_64, cozy_48 and studio_64) in an earlier capture](./docs/assets/hero-3-rigs.png)

Pixel-art character rigs on a Live2D-style, source-preserving `Z0–Z8` layered pipeline (`NB3-Rig`), with a deterministic runtime, Canvas 2D adapter, CLI, exporter and Character Studio Viewer. Eight rigs ship across ten profiles.

## Shipped pipeline

`NB3-Rig` compiles layered pixel art through a source-preserving `Z0–Z8` pipeline. Each rig keeps its indexed layers and its outfit, weapon, hat and LUT slots separate, so equipment, palette, direction and action changes composite at runtime. The shipped `rigs-manifest.json` registers eight rigs: `side_chibi_64_mvp` (default), `cozy_48_pilot`, `studio_64_pilot`, `cozy_48_iso8`, `studio_64_iso8`, `chibi_32_iso8`, `heroic_128_pilot` and `quad_pet_64_shiba`.

Ten `RIG_PROFILES` profiles ship: `side_chibi_64`, `chibi_32`, `chibi_32_iso8`, `cozy_48`, `cozy_48_iso8`, `studio_64`, `studio_64_iso8`, `heroic_128`, `heroic_128_iso8` and `quad_pet_64`.

`side_chibi_64_mvp` ships 33 actions and 19 VFX assets, and is hatless (`hats: {}`). Its `weapons` map holds 11 weapons covering `sword`, `staff`, `dual`, `heavy`, `bow`, `polearm`, `rapier`, `scythe`, `whip` and `lantern`, plus the floating `spirit_grimoire` (`weaponClass: 'any'`, `grip: 'float'`), and all 21 of its combat actions carry explicit `taxonomy.requirements`.

## Rig catalog

| Rig id | Profile | Layers | `rle-b64/1` bytes | Actions | Outfits | Weapons | Hats |
|---|---|---:|---:|---:|---|---|---|
| `side_chibi_64_mvp` | `side_chibi_64` | 704 | 782,465 | 33 | `adventurer_tunic`, `mage_robe` | `iron_sword`, `crystal_staff`, `twin_dagger`, `knight_greatsword`, `hunter_bow`, `steel_halberd`, `silver_rapier`, `crescent_scythe`, `silver_whip`, `soul_lantern`, `spirit_grimoire` | `{}` (none) |
| `cozy_48_pilot` | `cozy_48` | 101 | 72,031 | 1 | `cozy_tunic` | `cozy_blade` | `cozy_hat` |
| `studio_64_pilot` | `studio_64` | 101 | 117,328 | 1 | `xianxia_robe` | `jade_sword` | `jade_crown` |
| `cozy_48_iso8` | `cozy_48_iso8` | 167 | 118,018 | 1 | `cozy_tunic` | `cozy_blade` | `cozy_hat` |
| `studio_64_iso8` | `studio_64_iso8` | 167 | 182,116 | 1 | `xianxia_robe` | `jade_sword` | `jade_crown` |
| `chibi_32_iso8` | `chibi_32_iso8` | 167 | 88,519 | 1 | `urban_jacket` | `chibi_wand` | `chibi_beret` |
| `heroic_128_pilot` | `heroic_128` | 125 | 255,627 | 1 | `paladin_armor`, `paladin_helm_armor` | `paladin_greatsword` | `paladin_circlet` |
| `quad_pet_64_shiba` | `quad_pet_64` | 168 | 149,300 | 1 | `adventure_bandana` | `mini_pack`, `spirit_bell` | `tiny_crown` |
| **Total** | | **1,700** | **1,765,404** | | | | |

The Character Studio Viewer adds a `none` (Base only) outfit selector option in addition to each rig's outfits. In `quad_pet_64_shiba`, `mini_pack` is a back-mounted item on socket `back` and `spirit_bell` is a floating item on socket `weapon_float`; both live in the bundle's `weapons` map. In `heroic_128_pilot`, `paladin_helm_armor` sets `coverage: 'full_head'`, `headOcclude: 'full'` and `suppressesHeadgear: true`: its outfit layer is not clipped at `neckY`, it hides hair, and it suppresses headwear such as `paladin_circlet` without clearing the selected headgear. Shipped headgear uses `hairMode` `'hat'` or `'accessory'` only; the deprecated `'helmet'` mode stays decodable for legacy bundles and slot overrides but has no button in the Slot Editor.

Three shipped bundles declare an explicit `slotSchema` (`sockets`, `equipmentSlots`, `primaryWeaponSlot`, `supportsSwappableHead`): `side_chibi_64_mvp` and `heroic_128_pilot` declare five humanoid sockets (`hand_R`, `hand_L`, `weapon_float`, `back`, `head_top`) with equipment slots `hand_R` (Main Hand), `hand_L` (Off Hand), `weapon_float` (Float Weapon), `headgear` (`head_top`) and `back`, while `quad_pet_64_shiba` declares three handless sockets (`weapon_float`, `back`, `head_top`) with equipment slots `weapon_float`, `back` and `headgear` and `primaryWeaponSlot: 'weapon_float'`. The other five shipped bundles omit `slotSchema` and resolve through `resolveSlotSchema` to a five-socket humanoid fallback. Equipped slots render simultaneously at their socket poses, so `hand_R`, `hand_L` and `weapon_float` can hold and draw three items at once. Assigning a `2h` weapon to `hand_R` vacates equipment slots marked `reservedByTwoHand` (`hand_L`) without clearing `weapon_float`; assigning a `2h` item to `hand_L`, or assigning any `hand_L` item while `hand_R` holds a `2h` weapon, clears `hand_R`.

![Character Studio Viewer showing studio_64 across S, E, N and W directions](./docs/assets/studio64-directions.png)

![Technical attack/cast comparison across base-body and outfit layers](./docs/assets/cast-vs-attack.png)

## Compression

Rig bundles serialize indices with zero-dependency, synchronous `rle-b64/1` compact JSON. All 1,700 shipped layers across the eight bundles use this format. The byte column in the catalog table reports each `rig.json` file size from `rig stats` (`bytes`), totaling 1,765,404 bytes.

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

`<pxs-rig>` maps `action`, `direction`, `outfit`, `weapon`, `hat`, `main-hand`, `off-hand`, `float-weapon`, `back`, `palette`, `scale`, `flip`, `paused` and `show-vfx` to attributes. The additive `main-hand`, `off-hand`, `float-weapon` and `back` attributes call `RigPlayer.setMainHand`, `setOffHand`, `setFloatWeapon` and `setBack`; absent additive slot attributes are skipped during initialization so `weapon` and `hat` still apply. `weapon` calls `setWeapon` on `slotSchema.primaryWeaponSlot` (and opts into legacy carry resolution on `hand_R`), `hat` calls `setHat` on `headgear`, and `RigPlayer` also provides `setSlot` and `getSlots`, while `pxs-gen/runtime` exports `resolveSlotSchema(bundle)` and `evaluateActionAvailability(bundle, loadout)`. Run `npm run build`, then start the demo from the repository root; see [examples/rig-canvas2d/](./examples/rig-canvas2d/index.html).

## Character Studio Viewer

The Character Studio Viewer ships with the CLI (`pxs-gen preview`, default port 4173, loopback `127.0.0.1`):

- Eight-rig switcher driven by `rigs-manifest.json`, with `side_chibi_64_mvp` as the default rig.
- Grouped Action Browser: one primary button per non-empty taxonomy category (`locomotion`, `combat`, `defense`, `reaction`, `social`), with social groups folded and combat organized into weapon families and combo folds driven by `taxonomy` / `weaponClass` metadata.
- Slot-driven DNF unlocking and Combat Loadout Bar: the active `combat` category opens with `#combat-loadout-bar` (`Hand R`, `Hand L` and `Float` selects for slots in `slotSchema.equipmentSlots`, synced with Wardrobe). Combat actions evaluate `taxonomy.requirements` (or inferred requirements) against the current loadout; the default `.action-tree` lists only unlocked combat actions with slot badges (`R`, `R+L`, `Float`, `Unarmed`), and a collapsed `<details id="locked-actions-drawer">` (`Show locked actions (N)`) lists locked actions with their missing-requirement reason. When a loadout change locks the playing combat action, the Viewer selects the first unlocked combat action (falling back to unlocked `attack_unarmed` or `idle`). A `2h` weapon in `hand_R` disables the Off Hand item cards in Wardrobe and shows the note (`Locked by two-handed weapon in Main Hand (R)`).
- Per-action direction modes: `side2` (`Flip L`), `topdown4` (`S`/`E`/`N`/`W`) and `iso8` (including `quad_iso8`, eight directions `S`/`SE`/`E`/`NE`/`N`/`NW`/`W`/`SW`).
- `Wardrobe | Palette | Slot Editor` tabs, with `?tab=palette` and `?tab=slots` deep-linking the Palette and Slot Editor tabs.
- Dynamic Wardrobe slot groups derived from `slotSchema.equipmentSlots` and `compatibleSlots` (`Main Hand (R)`, `Off Hand (L)`, `Float Weapon`, `Back`, `Headgear`), plus `Outfit` selection (`none` Base only plus each outfit) and the unified outer-outline toggle. Headgear is hidden when `hats` is empty (`hats: {}`); under a `full_head` outfit, `#wardrobe-headgear-suppression` and `#editor-headgear-suppression` display `Suppressed by helmeted outfit` while the headgear selection is preserved. On `quad_pet_64_shiba`, the `Sockets` header stat (`#stat-sockets`) reads `3` and `Back` holds `mini_pack`.
- Palette LUT swatches over each rig's `original`, `ember`, `frost` and `forest` presets, with search filtering.
- Slot calibration with equipment selects for visible slots (the Main Hand and Headgear pickers are hidden when their slots or items are unavailable, and Headgear is hidden on hatless bundles), Active slot choices built from `equipmentSlots` (plus `Hair top` only when the schema has `hand_R` or `hand_L` sockets, so handless quadrupeds omit `hand_R`, `hand_L` and `hair_top`), a hair-occlusion selector with `Hat` and `Accessory` buttons only, a carry-mode selector only on schemas with `hand_R`, Active slot and Scope controls outside Advanced, and pivot, scale, slot-base and per-frame controls in the collapsed Advanced section.
- URL query synchronization covers `rig`, `action`, `weapon`, `mainHand`, `offHand`, `floatWeapon`, `backItem`, `hat`, `outfit`, `palette`, `zoom`, `outline`, `flip`, `dir`, `crosshair`, `bangs`, `back`, `top`, `tab`, `slot`, `target` and `scope`: `mainHand`, `offHand`, `floatWeapon` and `backItem` address the four equipment slots directly, `weapon` opts into legacy carry on `primaryWeaponSlot` (`mainHand` takes precedence over `weapon` on read), and `back=0` still toggles `hair_back` visibility rather than the `back` slot.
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
