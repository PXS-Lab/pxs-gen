# Zero-AIGC modular 64×64 pipeline

Use this declarative local compiler when creating a **Zero-AIGC 64×64 pixel character** from structured recipes, ASCII pixel parts, animations, and palettes without calling any image-generation model. An LLM can author the recipe JSON, custom equipment grids, and palette ramps directly, then compile them into a standard UTF-8 `.pxsrig` (`pxs-rig-character/1`) bundle.

## 1. Track B1 (`modular`) vs Track B2 (`base-dress`)

Both Zero-AIGC tracks skip generative image models and emit the same portable `.pxsrig` bundle format used by PXS Studio and `pxs-use`.

| Track | Use it when | Input | Output |
| --- | --- | --- | --- |
| **Track B1 (`modular`)** | You want a deterministic 64×64 character built from declarative JSON recipes, custom ASCII parts, weapon classes, or custom palettes. | Built-in recipe ID (`base_female`, `base_male`) or a `RecipeBundleInput` JSON file | `pxs-rig-character/1` bundle (`rle-b64/1`) compiled by `pxs-gen modular compile` |
| **Track B2 (`base-dress`)** | You want a non-destructive outfit layered directly onto an existing shipped bare base rig (`side_chibi_64_mvp` 14 actions / 56 frames) while keeping face, eyes, stance, and timing untouched. | Shipped base rig plus pixel-craft overlay scripts (`references/base-body-dress-pipeline.md` + `packages/pipeline/src/modular/pixel-craft.ts`) | `.pxsrig` bundle with a named `composition: 'complete'` outfit and toggleable bare base `strip` |

## 2. Exact CLI contract

Command prefix `pxs-gen` means `npx -y @pxs-gen/cli`, plain `pxs-gen` when installed globally, or `node packages/cli/src/bin.ts` inside a checkout.

### List modular assets

```bash
pxs-gen modular list [--assets-dir <dir>]
```

- `--assets-dir <dir>` overlays custom JSON assets from `<dir>/{palettes,animations,recipes,parts/body,parts/equipment,parts/vfx}` onto the built-in library.
- Stdout returns JSON: `{ pipeline: "modular-64", recipes, animations, palettes, parts: { body, equipment, vfx } }`. Each recipe entry contains `{ id, name, cell, groundY, paletteId, animations }`.

### Compile a modular character

```bash
pxs-gen modular compile --recipe <id|path.json> [--assets-dir <dir>] [--id <charId>] [--palette <id>] [--actions <a,b,c>] [--outfit-id <id>] [--outfit-label <label>] [--hide-equipment] --out <file.pxsrig>
```

| Flag | Default | Purpose |
| --- | --- | --- |
| `--recipe <id\|path.json>` | Required | Built-in recipe ID (`base_female`, `base_male`) or path to a `CharacterRecipe` / `RecipeBundleInput` JSON file. |
| `--assets-dir <dir>` | Built-in only | Optional external asset directory merged over the built-in database. |
| `--id <charId>` | Recipe ID | Overrides the output bundle `id`. |
| `--palette <id>` | Recipe palette | Overrides `recipe.paletteId` (must exist in the merged palette registry). |
| `--actions <a,b,c>` | Recipe animations | Comma-separated animation ID filter. |
| `--outfit-id <id>` | Auto: `modular_outfit` when any `equipment` slot is set (unless `--hide-equipment`); `none` disables | Registers the compiled sprites under a named outfit ID and sets `defaultOutfit`. |
| `--outfit-label <label>` | `recipe.name` (when `outfitId` is set) | Display label for `--outfit-id`. |
| `--hide-equipment` | `false` | Omits equipment layers during compilation. |
| `--out <file.pxsrig>` | Required | Output `.pxsrig` path. Parent directories are created automatically. |

- Writes canonical UTF-8 `pxs-rig-character/1` JSON with `rle-b64/1` payloads.
- Stdout returns: `{ pipeline: "modular-64", id, profile, out, bytes, actions, directions, paletteId, defaultOutfit, maxLeakPct, floatingFootAlerts }`.
- Errors write `{ code, message, details }` JSON to stderr (`1` for `USAGE`, `2` for `INPUT_INVALID`).

## 3. Built-in library inventory

Exact contents shipped under `packages/pipeline/modular-assets/`:

- **2 recipes:**
  - `base_female` (default palette `crimson_valkyrie`, `cellWidth: 64`, `cellHeight: 64`, `groundY: 50`, body uses `body_head_female`, `body_torso_female`, `body_bust_female`, `body_arms_human`, `body_legs_human`).
  - `base_male` (default palette `dungeon_knight`, `cellWidth: 64`, `cellHeight: 64`, `groundY: 50`, body uses `body_head_human`, `body_torso_male`, `body_arms_human`, `body_legs_human`).
  - Each built-in recipe lists **11** animations: `idle`, `walk`, `run`, `walk_exhausted`, `skid`, `attack`, `jump`, `roll`, `fall`, `hit`, `death`.
  - Each built-in recipe compiles to **13** actions: `guard` and `parry_recoil` are auto-appended when `recipe.animations` includes `attack` or `hit`. When `recipe.animations` includes `attack`, combo animations matching `attack_<weaponClass>_*` for the equipped weapon class are also auto-appended if present in the registry.
- **28 built-in animations:** `attack`, `attack_bow`, `attack_bow_1`, `attack_bow_2`, `attack_bow_3`, `attack_dual`, `attack_heavy`, `attack_heavy_1`, `attack_heavy_2`, `attack_heavy_spin`, `attack_polearm`, `attack_staff`, `attack_sword_1`, `attack_sword_2`, `attack_sword_3`, `attack_unarmed`, `death`, `fall`, `guard`, `hit`, `idle`, `jump`, `parry_recoil`, `roll`, `run`, `skid`, `walk`, `walk_exhausted`.
- **7 body parts:** `body_head_female`, `body_head_human`, `body_torso_female`, `body_torso_male`, `body_bust_female`, `body_arms_human`, `body_legs_human`.
- **0 built-in equipment parts:** author custom equipment parts inside `RecipeBundleInput.parts` (or supply them through `--assets-dir`).
- **14 VFX parts:** `vfx_arrow_shot`, `vfx_cast_burst`, `vfx_cast_charge`, `vfx_dual_cross`, `vfx_exhaust_sweat`, `vfx_heavy_smash`, `vfx_lance_thrust`, `vfx_punch_burst`, `vfx_roll_ball`, `vfx_skid_dust`, `vfx_slash_after`, `vfx_slash_arc`, `vfx_sprint_legs`, `vfx_sprint_wind`.
- **2 palettes:** `crimson_valkyrie`, `dungeon_knight`.

## 4. Custom `RecipeBundleInput` JSON contract

Save custom character specs under `./.pxs-gen/<char-id>/recipe-bundle.json` (keep scratch files out of `~/.gemini/config/plugins/` and `/tmp`), then pass `--recipe ./.pxs-gen/<char-id>/recipe-bundle.json`.

A bundle file wraps a recipe with optional custom registries merged on top of the built-in database:

```ts
interface RecipeBundleInput {
  recipe: CharacterRecipe;
  palettes?: Record<string, PaletteSpec>;
  parts?: Record<string, PartSpec>;
  animations?: Record<string, ModularAnimationSpec>;
}
```

### `CharacterRecipe`

| Field | Type | Notes |
| --- | --- | --- |
| `id` | `string` | Unique character ID. |
| `name` | `string` | Display name. |
| `paletteId` | `string` | Must exist in built-in palettes or `palettes`. |
| `cellWidth` | `number` | Standard value: `64`. |
| `cellHeight` | `number` | Standard value: `64`. |
| `groundY` | `number` | Foot baseline row. Standard value: `50`. |
| `rigProfile?` | `'standard' \| 'large'` | Selects `STANDARD_LAYER_ANCHORS` (default) or `LARGE_LAYER_ANCHORS`. |
| `outlineStyle?` | `'classic_ink' \| 'sel_out_unified' \| 'sticker_unified'` | Optional outline rendering pass. |
| `animationMotionScale?` | `number` | Optional motion amplitude multiplier. |
| `layerAnchors?` | `Partial<Record<LayerGroupId, Point2D>>` | Per-layer `{ x, y }` overrides. |
| `slotPaletteOverrides?` | `Partial<Record<EquipSlotId, Partial<Record<string, ColorRamp>>>>` | Per-equipment-slot color ramp overrides. |
| `body` | `{ head, torso, bust?, arms, legs }` | Part IDs for base body layers (`bust` is optional or `null`). |
| `equipment` | `Partial<Record<EquipSlotId, string \| null>>` | Keys: `hair`, `helmet`, `chest`, `arms_gear`, `legs_gear`, `cape`, `weapon`, `offhand`. |
| `animations` | `string[]` | Animation IDs to compile (`guard` and `parry_recoil` auto-append with `attack` or `hit`). |

### `PartSpec`

| Field | Type | Notes |
| --- | --- | --- |
| `id` | `string` | Unique part ID. |
| `name` | `string` | Display name. |
| `category` | `PartCategory` | One of `body_head`, `body_torso`, `body_bust`, `body_arms`, `body_legs`, `equip_hair`, `equip_helmet`, `equip_chest`, `equip_arms_gear`, `equip_legs_gear`, `equip_cape`, `equip_weapon`, `equip_offhand`, `vfx`. |
| `role` | `'body' \| 'equipment' \| 'vfx'` | Layer role. |
| `anchor` | `{ x: number; y: number }` | Local pivot pixel aligned to the layer anchor. |
| `grid` | `string[]` | Default ASCII pixel rows using `createDefaultSymbolMap` or `symbols`. |
| `variants?` | `Partial<Record<PoseVariant, { anchor?: Point2D; grid: string[] }>>` | Optional pose overrides. All 14 `PoseVariant` keys: `default`, `idle_a`, `idle_b`, `walk_a`, `pass_a`, `walk_b`, `pass_b`, `windup`, `strike`, `follow`, `thrust`, `guard_low`, `upward`, `back_swing`. |
| `symbols?` | `SymbolMapping` | Optional custom symbol overrides merged over `createDefaultSymbolMap(category)`. |
| `noOutline?` | `boolean` | Skips outer outline pass (always true for `vfx`). |
| `hidesHair?` | `boolean` | Hides the `hair` slot (use on full helmets). |
| `attackOnly?` | `boolean` | Renders only during attack animations. |
| `weaponClass?` | `'unarmed' \| 'sword' \| 'heavy' \| 'bow' \| 'staff' \| 'polearm' \| 'dual'` | Enables auto-appending `attack_<weaponClass>_*` combos when `attack` is compiled. |
| `animationOverrides?` | `Partial<Record<string, string>>` | Maps base animation IDs to replacement animation IDs. |

### `PaletteSpec`

| Field | Type | Notes |
| --- | --- | --- |
| `id` | `string` | Unique palette ID. |
| `name` | `string` | Display name. |
| `ink` | `[number, number, number, number]` | Global RGBA ink color. |
| `stylePreset?` | `'sunlit_craft' \| 'retro_dungeon' \| 'vintage_ink'` | Optional shading style preset. |
| `slots` | `Record<string, ColorRamp>` | Standard slots: `skin`, `hair`, `undercloth`, `armor`, `trim`, `cloth`, `boots`, `metal`, `wood`, `accent`, `vfx`, `grass`. Each `ColorRamp` requires `dark`, `mid`, `light` RGBA tuples and accepts optional `outline`, `deep`, `highlight`. |

## 5. Default ASCII symbol map (`createDefaultSymbolMap`)

Every `PartSpec.grid` row maps characters to ink or shaded palette slots (`shade` `1` = `dark`, `2` = `mid`, `3` = `light`). Unknown characters throw an error during parsing.

| Symbol | Mapping | Primary / secondary slot by category |
| --- | --- | --- |
| `.` or space | Transparent | Always empty |
| `#` | `ink` | Global `palette.ink` |
| `1` / `2` / `3` | `primary` slot (`dark` / `mid` / `light`) | `body_head`: `skin`; `body_torso`: `undercloth`; `body_bust`/`body_arms`/`body_legs`: `skin`; `equip_hair`: `hair`; `equip_helmet`/`equip_chest`/`equip_arms_gear`: `armor`; `equip_legs_gear`: `boots`; `equip_cape`: `cloth`; `equip_weapon`: `metal`; `equip_offhand`: `wood`; `vfx`: `vfx` |
| `a` / `b` / `c` | `secondary` slot (`dark` / `mid` / `light`) | `body_head`: `hair`; `body_torso`: `undercloth`; `body_bust`: `skin`; `body_arms`/`body_legs`: `undercloth`; `equip_hair`: `accent`; `equip_helmet`/`equip_chest`/`equip_arms_gear`/`equip_legs_gear`/`equip_cape`/`equip_weapon`/`equip_offhand`: `trim`; `vfx`: `vfx` |
| `s` / `S` / `w` | `skin` (`dark` / `mid` / `light`) | Fixed |
| `e` | `ink` | Fixed (eyes) |
| `E` | `accent` (`light`) | Fixed (eye glow / bright accent) |
| `f` / `F` / `g` | `hair` (`dark` / `mid` / `light`) | Fixed |
| `r` / `R` / `Y` | `accent` (`dark` / `mid` / `light`) | Fixed |
| `m` / `M` / `W` | `metal` (`dark` / `mid` / `light`) | Fixed |
| `h` / `H` / `K` | `wood` (`dark` / `mid` / `light`) | Fixed |
| `l` / `L` / `p` | `cloth` (`dark` / `mid` / `light`) | Fixed |
| `u` / `U` | `undercloth` (`dark` / `mid`) | Fixed |
| `v` / `V` / `Z` | `vfx` (`dark` / `mid` / `light`) | Fixed |

## 6. Layer anchor tables

Default offsets relative to the cell center and `groundY`, defined in `packages/pipeline/src/modular/renderer.ts`:

| `LayerGroupId` | `STANDARD_LAYER_ANCHORS` (`rigProfile: 'standard'`) | `LARGE_LAYER_ANCHORS` (`rigProfile: 'large'`) |
| --- | --- | --- |
| `cape` | `{ x: 0, y: -12 }` | `{ x: -1, y: -22 }` |
| `legs` | `{ x: 0, y: -5 }` | `{ x: 0, y: -10 }` |
| `torso` | `{ x: 0, y: -10 }` | `{ x: 0, y: -20 }` |
| `bust` | `{ x: 0, y: -10 }` | `{ x: 0, y: -20 }` |
| `arms` | `{ x: 0, y: -10 }` | `{ x: 0, y: -20 }` |
| `head` | `{ x: 0, y: -15 }` | `{ x: 0, y: -29 }` |
| `offhand` | `{ x: -6, y: -9 }` | `{ x: -8, y: -14 }` |
| `weapon` | `{ x: 6, y: -9 }` | `{ x: 7, y: -13 }` |
| `vfx` | `{ x: 6, y: -11 }` | `{ x: 9, y: -18 }` |

Note the built-in base body anchors when aligning custom hair or armor:
- `body_head_female`: 12×10 grid, `anchor: { x: 6, y: 7 }`, eyes sit on rows 5 to 6.
- `body_torso_female`: 12×7 grid, `anchor: { x: 6, y: 2 }`.

## 7. Ready-to-compile custom `RecipeBundleInput` example

This example extends `base_female` with a custom `equip_hair` part, a custom `equip_chest` tunic, and a custom `PaletteSpec` (`azure_scout`). Save it to `./.pxs-gen/azure_scout/recipe-bundle.json`.

```json
{
  "recipe": {
    "id": "azure_scout",
    "name": "Azure Scout",
    "paletteId": "azure_scout",
    "cellWidth": 64,
    "cellHeight": 64,
    "groundY": 50,
    "body": {
      "head": "body_head_female",
      "torso": "body_torso_female",
      "bust": "body_bust_female",
      "arms": "body_arms_human",
      "legs": "body_legs_human"
    },
    "equipment": {
      "hair": "hair_scout_bob",
      "chest": "chest_scout_tunic"
    },
    "animations": [
      "idle",
      "walk",
      "run",
      "walk_exhausted",
      "skid",
      "attack",
      "jump",
      "roll",
      "fall",
      "hit",
      "death"
    ]
  },
  "palettes": {
    "azure_scout": {
      "id": "azure_scout",
      "name": "Azure Scout",
      "ink": [26, 30, 48, 255],
      "slots": {
        "skin": { "dark": [210, 144, 114, 255], "mid": [248, 198, 162, 255], "light": [255, 228, 202, 255] },
        "hair": { "dark": [34, 62, 116, 255], "mid": [56, 102, 178, 255], "light": [122, 176, 238, 255] },
        "undercloth": { "dark": [42, 46, 68, 255], "mid": [68, 76, 106, 255], "light": [104, 114, 148, 255] },
        "armor": { "dark": [48, 86, 118, 255], "mid": [74, 128, 168, 255], "light": [132, 192, 224, 255] },
        "trim": { "dark": [168, 124, 52, 255], "mid": [228, 180, 82, 255], "light": [255, 232, 148, 255] },
        "cloth": { "dark": [42, 74, 112, 255], "mid": [66, 112, 162, 255], "light": [116, 164, 212, 255] },
        "boots": { "dark": [56, 42, 36, 255], "mid": [92, 68, 56, 255], "light": [132, 102, 84, 255] },
        "metal": { "dark": [112, 124, 142, 255], "mid": [178, 192, 212, 255], "light": [238, 246, 255, 255] },
        "wood": { "dark": [92, 54, 36, 255], "mid": [138, 84, 54, 255], "light": [182, 122, 82, 255] },
        "accent": { "dark": [178, 92, 46, 255], "mid": [238, 142, 76, 255], "light": [255, 212, 152, 255] },
        "vfx": { "dark": [68, 148, 216, 255], "mid": [146, 212, 255, 255], "light": [236, 250, 255, 255] },
        "grass": { "dark": [68, 108, 56, 255], "mid": [78, 122, 63, 255], "light": [96, 140, 72, 255] }
      }
    }
  },
  "parts": {
    "hair_scout_bob": {
      "id": "hair_scout_bob",
      "name": "Scout Bob Hair",
      "category": "equip_hair",
      "role": "equipment",
      "anchor": { "x": 6, "y": 7 },
      "grid": [
        "...123321...",
        "..12333321..",
        ".1222332221.",
        ".1222ab2221.",
        ".1121..1211.",
        ".11......11.",
        ".11......11.",
        "..1......1..",
        "............",
        "............"
      ]
    },
    "chest_scout_tunic": {
      "id": "chest_scout_tunic",
      "name": "Scout Tunic",
      "category": "equip_chest",
      "role": "equipment",
      "anchor": { "x": 6, "y": 2 },
      "grid": [
        "..12333321..",
        "..122ab221..",
        "..12222221..",
        "..122bb221..",
        "...122221...",
        "...1abc11...",
        "..111..111.."
      ]
    }
  }
}
```

Compile, preview, and hand off to integration:

1. Compile inside the isolated workspace folder:

   ```bash
   npx -y @pxs-gen/cli modular compile --recipe ./.pxs-gen/azure_scout/recipe-bundle.json --out ./.pxs-gen/azure_scout/azure_scout.pxsrig
   ```

   Expect `actions` to include 13 compiled actions (`guard` and `parry_recoil` auto-appended), `maxLeakPct: 0`, and `floatingFootAlerts: 0`.
2. Preview in PXS Studio:
   - Preferred in the AGY Desktop App: call `pxs_preview_rig` on `./.pxs-gen/azure_scout/azure_scout.pxsrig`, or `pxs_open_studio` for the Spatial Canvas Workbench.
   - CLI fallback: `npx -y @pxs-gen/cli preview --bundle ./.pxs-gen/azure_scout/azure_scout.pxsrig` (loopback server) or `--out-html ./.pxs-gen/azure_scout/preview.html` (portless single file).
3. Copy the verified `.pxsrig` file into your app's static directory (for example `public/rigs/azure_scout/azure_scout.pxsrig`) and hand off integration to `../pxs-use/SKILL.md`.
