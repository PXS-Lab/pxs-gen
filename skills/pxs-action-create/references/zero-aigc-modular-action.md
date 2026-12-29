# Zero-AIGC modular action authoring

Use this guide to author a custom animation for a Zero-AIGC `64×64` modular character and compile it with `pxs-gen modular compile` without calling any image-generation model. For custom `PartSpec` ASCII grids, symbol maps, palettes, and layer anchors, open `../../pxs-create/references/zero-aigc-modular-pipeline.md`.

Command prefix: `pxs-gen` means `npx -y @pxs-gen/cli`, plain `pxs-gen` when installed globally, or `node packages/cli/src/bin.ts` inside a checkout. Run every command from the project root.

## Choose Track B vs Track A

| Track | Use it when | Input | Compiler |
| --- | --- | --- | --- |
| **Track B (Zero-AIGC modular)** | You are authoring keyframes for a declarative `64×64` modular recipe with no image generation. | `ModularAnimationSpec` inside `RecipeBundleInput.animations` | `pxs-gen modular compile` (recompiles the full recipe locally) |
| **Track A (AIGC-Native `pxs-action/1`)** | You are adding a sheet-backed action to an AIGC-generated rig or patching an existing bundle via `--base`. | `pxs-action/1` JSON, reference card, and generated raw sheet | `pxs-gen ref --action`, `pxs-gen extract`, and `pxs-gen rig pack` or `pxs-gen rig compile` |

## Step 1. Check the 28 built-in modular animations

Run `pxs-gen modular list [--assets-dir <dir>]` before authoring a new animation. Reuse a built-in ID when it fits:

`attack`, `attack_bow`, `attack_bow_1`, `attack_bow_2`, `attack_bow_3`, `attack_dual`, `attack_heavy`, `attack_heavy_1`, `attack_heavy_2`, `attack_heavy_spin`, `attack_polearm`, `attack_staff`, `attack_sword_1`, `attack_sword_2`, `attack_sword_3`, `attack_unarmed`, `death`, `fall`, `guard`, `hit`, `idle`, `jump`, `parry_recoil`, `roll`, `run`, `skid`, `walk`, `walk_exhausted`.

`packages/pipeline/modular-assets/animations/attack.json` and `roll.json` show multi-frame timing and VFX-only frame patterns. For the full built-in library inventory (recipes, body parts, palettes, and anchors), see `../../pxs-create/references/zero-aigc-modular-pipeline.md`.

## Step 2. Author `ModularAnimationSpec`

Each custom animation conforms to `ModularAnimationSpec` (`packages/pipeline/src/modular/types.ts`):

| Field | Type | Notes |
| --- | --- | --- |
| `id` | `string` | Action ID referenced by `recipe.animations` and the output bundle's `actions`. |
| `uid` | `string` (optional) | Optional authoring identifier (for example `AN-099`). |
| `name` | `string` | Human-readable animation label. |
| `loop` | `boolean` | Set `true` for looping cycles and `false` for one-shots. |
| `frames` | `KeyframeSpec[]` | Ordered frames. Each frame has `{ durationMs: number, layers: Partial<Record<LayerGroupId, LayerFrameTransform>> }`. |

### `LayerGroupId` values (9)

`cape`, `legs`, `torso`, `bust`, `head`, `arms`, `offhand`, `weapon`, `vfx`.

### `LayerFrameTransform` fields

| Field | Type | Notes |
| --- | --- | --- |
| `dx` | `number` (optional) | Horizontal pixel offset scaled by `recipe.animationMotionScale` (`1` for `standard`, `1.5` for `large`). |
| `dy` | `number` (optional) | Vertical pixel offset scaled by `recipe.animationMotionScale`. |
| `variant` | `PoseVariant` (optional) | Selects a pose grid variant on the part, falling back to `default` when absent. |
| `partOverride` | `string \| null` (optional) | Swaps the rendered part for this frame, or hides the slot when `null`. |
| `hidden` | `boolean` (optional) | Omits the layer for this frame when `true`. |

### Engine rules (`packages/pipeline/src/modular/renderer.ts`)

- `partOverride` is supported on `legs` (for example `vfx_sprint_legs`; overriding `legs` also suppresses `legs_gear` for that frame), `weapon`, `offhand`, and `vfx` (required for the `vfx` layer to draw).
- Omitting `bust` in a frame makes `bust` inherit `torso`'s `dx`, `dy`, `variant`, and `hidden`.
- Parts with `category: 'vfx'` automatically set `noOutline: true` regardless of the part JSON. They render with the `weapon` slot palette override when set, otherwise with the recipe palette.

### `PoseVariant` values (14)

`default`, `idle_a`, `idle_b`, `walk_a`, `pass_a`, `walk_b`, `pass_b`, `windup`, `strike`, `follow`, `thrust`, `guard_low`, `upward`, `back_swing`.

### Built-in modular VFX part IDs (14)

`vfx_arrow_shot`, `vfx_cast_burst`, `vfx_cast_charge`, `vfx_dual_cross`, `vfx_exhaust_sweat`, `vfx_heavy_smash`, `vfx_lance_thrust`, `vfx_punch_burst`, `vfx_roll_ball`, `vfx_skid_dust`, `vfx_slash_after`, `vfx_slash_arc`, `vfx_sprint_legs`, `vfx_sprint_wind`.

## Step 3. Package and compile

Wrap the recipe and custom animation in a `RecipeBundleInput` JSON file (`{ recipe, animations: { <actionId>: ModularAnimationSpec }, parts?, palettes? }`) under `./.pxs-gen/<char-id>/recipe-bundle.json`, then compile:

```bash
pxs-gen modular compile --recipe ./.pxs-gen/<char-id>/recipe-bundle.json --out ./.pxs-gen/<char-id>/<char-id>.pxsrig
```

Compilation semantics (`packages/pipeline/src/modular/bridge.ts` and `renderer.ts`):

- `frameDurationMs` in the compiled `.pxsrig` is the rounded average of `frames[].durationMs`, with a minimum of `16`.
- `weaponSocket` resolves from `SIDE_CHIBI_64_ACTION_PRESETS[anim.id]?.weaponSocket ?? (anim.id.startsWith('attack') ? 'hand_R' : 'weapon_float')`.
- `guard` and `parry_recoil` are auto-appended when `recipe.animations` includes `attack` or `hit` and those animations exist in the registry; `attack_<weaponClass>_*` combo animations are also auto-appended when `recipe.animations` includes `attack` and matching animations exist for the equipped weapon class.
- `--outfit-id` defaults to `modular_outfit` when any `equipment` slot is set (unless `--hide-equipment` is passed). Passing `--outfit-id none` disables outfit wrapping, and `--outfit-label` defaults to `recipe.name` when an outfit ID is active.
- `modular compile` recompiles the full recipe locally rather than patching an existing AIGC `.pxsrig` with `rig pack --base`.

## Step 4. Complete example (`attack_double_slash`)

This `RecipeBundleInput` extends `base_female` with a 4-frame `attack_double_slash` animation that uses `windup`, `strike`, and `follow` poses and draws `vfx_dual_cross` on the `vfx` layer. Save it to `./.pxs-gen/double_slash_hero/recipe-bundle.json` and run `pxs-gen modular compile --recipe ./.pxs-gen/double_slash_hero/recipe-bundle.json --out ./.pxs-gen/double_slash_hero/double_slash_hero.pxsrig`.

```json
{
  "recipe": {
    "id": "double_slash_hero",
    "name": "Double Slash Hero",
    "paletteId": "crimson_valkyrie",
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
    "equipment": {},
    "animations": ["idle", "attack", "attack_double_slash"]
  },
  "animations": {
    "attack_double_slash": {
      "id": "attack_double_slash",
      "uid": "AN-099",
      "name": "Double Slash",
      "loop": false,
      "frames": [
        {
          "durationMs": 90,
          "layers": {
            "legs": { "dx": -1, "variant": "default" },
            "torso": { "dx": -1, "dy": 0 },
            "head": { "dx": -1, "dy": 0 },
            "arms": { "dx": -1, "dy": 0, "variant": "windup" },
            "weapon": { "dx": -1, "dy": -3, "variant": "windup" },
            "offhand": { "dx": -1, "dy": 0 },
            "cape": { "dx": -1, "variant": "walk_a" }
          }
        },
        {
          "durationMs": 70,
          "layers": {
            "legs": { "dx": 2, "variant": "strike" },
            "torso": { "dx": 2, "dy": 0 },
            "head": { "dx": 2, "dy": 0 },
            "arms": { "dx": 2, "dy": 0, "variant": "strike" },
            "weapon": { "dx": 2, "dy": -1, "variant": "strike" },
            "offhand": { "dx": 1, "dy": 0 },
            "cape": { "dx": 1, "variant": "strike" },
            "vfx": { "dx": 4, "dy": -2, "partOverride": "vfx_dual_cross" }
          }
        },
        {
          "durationMs": 90,
          "layers": {
            "legs": { "dx": 2, "variant": "strike" },
            "torso": { "dx": 2, "dy": 1 },
            "head": { "dx": 2, "dy": 1 },
            "arms": { "dx": 2, "dy": 1, "variant": "follow" },
            "weapon": { "dx": 2, "dy": 0, "variant": "follow" },
            "offhand": { "dx": 0, "dy": 1 },
            "cape": { "dx": 1, "dy": 1, "variant": "strike" },
            "vfx": { "dx": 6, "dy": -1, "partOverride": "vfx_dual_cross" }
          }
        },
        {
          "durationMs": 120,
          "layers": {
            "legs": { "dx": 0, "variant": "default" },
            "torso": { "dx": 0, "dy": 0 },
            "head": { "dx": 0, "dy": 0 },
            "arms": { "dx": 0, "dy": 0, "variant": "default" },
            "weapon": { "dx": 0, "dy": 0, "variant": "default" },
            "offhand": { "dx": 0, "dy": 0 },
            "cape": { "dx": 0, "variant": "default" }
          }
        }
      ]
    }
  }
}
```

Note that `bust` is omitted on every frame so it inherits `torso`'s `dx`, `dy`, `variant`, and `hidden` state.

## Step 5. Inspect and preview

1. Inspect the compiled bundle:

   ```bash
   pxs-gen rig inspect ./.pxs-gen/double_slash_hero/double_slash_hero.pxsrig
   ```

   Confirm `actions` contains `idle`, `attack`, `attack_double_slash`, `guard`, and `parry_recoil`, and that `codecs` includes `rle-b64/1`.
2. Preview in PXS Studio (AGY Desktop App): call `pxs_preview_rig` for an inline card or `pxs_open_studio` for the full workbench with **Interactive Play Mode** (`P` or stage HUD) and **Export PNG & GIF** (transparent animated `GIF89a`).
3. CLI fallback: run `pxs-gen preview --bundle ./.pxs-gen/double_slash_hero/double_slash_hero.pxsrig --out-html ./.pxs-gen/double_slash_hero/preview.html` for a self-contained HTML preview.

## References

- Custom `PartSpec` ASCII grids, symbol maps, palettes, and layer anchors: `../../pxs-create/references/zero-aigc-modular-pipeline.md`.
- Action authoring entry: `../SKILL.md`.
- Built-in animation examples: `packages/pipeline/modular-assets/animations/attack.json`, `packages/pipeline/modular-assets/animations/roll.json`.
- Engine source: `packages/pipeline/src/modular/types.ts`, `packages/pipeline/src/modular/renderer.ts`, `packages/pipeline/src/modular/bridge.ts`.
