# pxs-gen/2.0 Protocol and Public Contract

This guide documents the shipped `pxs-gen/2.0` public contract: fixed 64×64 pixel characters on the immutable `humanoid-64` base, the locked `2.0.0` action library (`humanoid-64-actions@2.0.0`), 3-tone and 6-tone color ramps, semantic material symbols and part flags, per-layer action frames, the deterministic 10-pass compositor, typed action extensions, deterministic playback and rendering, the nine-command CLI, the eight-tool MCP server, the static browser Viewer studio with machine diagnostics, and the fidelity QA scripts.

The 2.0 contract is Pixel-only and fixed-size. Character bundles contain inline raster data and palette references; they never define rig geometry, sockets, anchors, default actions or clip arrays.

---

## 1. Fixed Contract

| Item | Value |
| :--- | :--- |
| Bundle schema | `pxs-gen/2.0` |
| Action extension schema | `pxs-action-ext/2.0` |
| Canvas | fixed `64×64` RGBA |
| Ground line | `groundY = 50` |
| Base | immutable `humanoid-64` (version `2`) |
| Action library | locked `actionLib: "2.0.0"` (`humanoid-64-actions@2.0.0`) |
| Body guide | 32×32 at origin `[16, 18]` |
| Standing height | 24 px |
| Preset actions | 28 (`PRESET_ACTION_IDS`) |
| Generic VFX ids | 14 (`GENERIC_VFX_IDS`) |
| Compositor passes | 10 (`COMPOSITOR_PASSES`) |
| Build artifact schema | `pxs-gen/build/2.0` |
| Spatial manifest schema | `pxs-gen/spatial-manifest/2.0` |

Constants and derived tables are exported from `pxs-gen/protocol`: `V2_SCHEMA_VERSION`, `V2_ACTION_EXTENSION_SCHEMA_VERSION`, `CANVAS_SIZE`, `GROUND_Y`, `BASE_ID`, `ACTION_LIB_VERSION`, `ACTION_LIB_ID`, `BODY_GUIDE_SIZE`, `BODY_GUIDE_ORIGIN`, `STANDING_HEIGHT`, `BODY_SLOTS`, `EQUIPMENT_SLOTS`, `LAYER_GROUPS`, `POSE_VARIANTS`, `PRESET_ACTION_IDS`, `GENERIC_VFX_IDS`, `SLOT_ANCHORS`, `COMPOSITOR_PASSES`, `HUMANOID_64_BASE`, `ACTION_LIBRARY`, `GENERIC_VFX_LIBRARY`, `REQUIRED_LAYER_POSES`, `createHumanoid64WhiteboxBundle` and `hashBytes`.

---

## 2. Delta Bundle

A character is one self-contained `character.json`:

```json
{
  "schemaVersion": "pxs-gen/2.0",
  "id": "knight",
  "base": "humanoid-64",
  "actionLib": "2.0.0",
  "palette": {
    "ramps": {
      "skin": ["#9c6d47", "#bb8a60", "#d9a679"],
      "primary": ["#1c2430", "#39465a", "#5c6b7d"]
    },
    "materials": { "metal": "primary" },
    "slotRamps": { "head": "skin", "torso": "primary", "legs": "primary", "helmet": "primary" },
    "outline": "classic_ink",
    "ink": "#181c28"
  },
  "parts": {
    "helmet": {
      "id": "knight-helm",
      "slot": "helmet",
      "raster": {
        "default": { "grid": ["..1111..", ".123321."], "anchor": [4, 1] }
      },
      "hidesHair": true,
      "symbols": { "2": "metal" }
    }
  },
  "equipment": { "helmet": "knight-helm" }
}
```

### Top-level fields

Closed field set: `schemaVersion`, `id`, `base`, `actionLib`, `palette`, `parts`, `equipment`, and optional `vfxParts`, `vfx`, `actionExtensions`. Unknown fields are rejected with `V2_FIELD_FORBIDDEN`.

- `id` must match `^[a-z0-9][a-z0-9_.-]{0,63}$`.
- `schemaVersion` must equal `pxs-gen/2.0`; `base` must equal `humanoid-64`; `actionLib` must equal `2.0.0`. Any other `actionLib` value, including the retired `1.0.0`, is rejected with `V2_ACTIONLIB_UNSUPPORTED`.
- Delta semantics: omitted body slots (`parts`), equipment parts, pose rasters and VFX fall back to the immutable `humanoid-64` base and the locked action library. Equipment is rendered only when `parts[slot]` has the same `id` referenced by `equipment[slot]`.
- The 2.0 frame contract is a clean cutover: there is no flat frame shape (`pose`/`dx`/`dy`/`flip` at frame level), no `hidesSlots`, and no 1-, 2-, 4-, 5-, 7- or 8-color ramp.
- The bundle must be acyclic JSON objects/arrays. The Viewer input loaders reject duplicate JSON keys; CLI/MCP and programmatic callers parse bundle JSON with standard `JSON.parse` semantics.

### Palette, ramps and materials

`palette` requires `ramps`, `slotRamps`, `outline`, `ink`; optional `materials`, `vfxRamps`.

- `ramps`: at most 16 user ramps with id matching `^[a-z0-9][a-z0-9_.-]{0,63}$`. Reserved base ramp names `body_primary`, `body_shadow`, `body_skin`, `body_skin_shadow`, `vfx` cannot be replaced. Each ramp is a tuple of exactly three or six `#rrggbb` colors (no alpha): length 3 is `[dark, mid, light]`; length 6 is `[outline, deep, dark, mid, light, highlight]`. Authored colors must have strictly increasing luma (`dark < mid < light`) or the ramp is rejected with `V2_PALETTE_INVALID`. Missing tones of a 3-tuple are derived deterministically from `dark`, `light` and `palette.ink`; 6-tuples are taken verbatim.
- `materials`: maps every non-primary material used by letter symbols to a ramp name. Allowed material names are `skin`, `hair`, `metal`, `wood`, `cloth`, `under`, `trim`, `accent`, `gem`, `glow`, `vfx` and `beta`; at most 12 entries. `primary` is implicit (the part slot's `slotRamps` entry, or the base `defaultSlotRamps` for omitted body slots) and declaring `materials.primary` is `V2_FIELD_FORBIDDEN`. A letter symbol used without a declared material name is `V2_PALETTE_INVALID`.
- `slotRamps`: maps character slots (`head`, `torso`, `bust`, `arms`, `legs` and equipment slots) to a ramp name from `ramps` or the base default ramps.
- `vfxRamps`: optional map from a `GENERIC_VFX_IDS` entry to a ramp name. A VFX part's primary material resolves in order: `palette.vfxRamps[vfxId]` → `palette.materials.vfx` → the base `defaultRamps.vfx`.
- `outline`: `classic_ink` or `sel_out_unified`.
- `ink`: ink/outline color in `#rrggbb` form.

### Slots, layers, anchors

Body slots (5): `head`, `torso`, `bust`, `arms`, `legs`.

Equipment slots (8): `hair`, `helmet`, `chest`, `arms_gear`, `legs_gear`, `cape`, `weapon`, `offhand`. Generic VFX use the `vfx` slot.

Layer groups (9): `cape`, `legs`, `torso`, `bust`, `head`, `arms`, `offhand`, `weapon`, `vfx`.

Compositor passes (10, fixed execution order): `cape`, `body_merged`, `legs_gear`, `chest`, `vfx`, `weapon`, `arms_merged`, `head_hair_merged`, `helmet`, `offhand`.

Frozen slot anchors (`SLOT_ANCHORS`, relative to the canvas center/ground): `cape [0,-12]`, `legs [0,-5]`, `torso [0,-10]`, `bust [0,-10]`, `arms [0,-10]`, `head [0,-15]`, `hair [0,-15]`, `helmet [0,-15]`, `chest [0,-10]`, `arms_gear [0,-10]`, `legs_gear [0,-5]`, `offhand [-6,-9]`, `weapon [6,-9]`, `vfx [6,-11]`.

### Poses, variant matrix and explicit-only fallback

Closed `PoseVariant` vocabulary (14): `default`, `idle_a`, `idle_b`, `walk_a`, `pass_a`, `walk_b`, `pass_b`, `windup`, `strike`, `follow`, `thrust`, `guard_low`, `upward`, `back_swing`.

Deterministic fallback chains:

| Requested | Fallback chain |
| :--- | :--- |
| `default` | `default` |
| `idle_a` | `idle_a` → `idle_b` → `default` |
| `idle_b` | `idle_b` → `idle_a` → `default` |
| `walk_a` | `walk_a` → `walk_b` → `default` |
| `pass_a` | `pass_a` → `walk_a` → `default` |
| `walk_b` | `walk_b` → `walk_a` → `default` |
| `pass_b` | `pass_b` → `walk_b` → `default` |
| `windup` | `windup` → `idle_a` → `default` |
| `strike` | `strike` → `follow` → `default` |
| `follow` | `follow` → `strike` → `default` |
| `thrust` | `thrust` → `strike` → `default` |
| `guard_low` | `guard_low` → `idle_a` → `default` |
| `upward` | `upward` → `windup` → `default` |
| `back_swing` | `back_swing` → `follow` → `default` |

Each part raster has a required `default` pose raster and optional `poses` entries limited to the 14 pose ids. Variant resolution is explicit-only: when a layer transform requests `variant !== 'default'`, each part of that layer resolves through the fallback chain, and a non-exact outcome emits one `V2_POSE_MISSING` warning. When `variant` is absent or `'default'`, the part uses `raster.default` and is never pose-checked, so no warning is emitted. `V2_POSE_MISSING` has no other producer.

`REQUIRED_LAYER_POSES` is derived once from `ACTION_LIBRARY` and is the single variant matrix for authoring: for each layer, the sorted distinct non-`default` variants requested on non-hidden frames. The layer variant whitelist keeps reachability at zero `POSE_MISSING`: `head` and `torso` never request a variant (so `hair`, `helmet` and `chest` need only `default`); `legs` is limited to `walk_a`, `pass_a`, `walk_b`, `pass_b`, `strike`; `arms` to `walk_a`, `walk_b`, `windup`, `strike`, `follow`, `thrust`, `guard_low`, `upward`; `bust` to `follow`, `walk_a`, `walk_b`, `strike`; `cape`, `offhand`, `weapon` and `vfx` may use any of the 14. Every supplied part must provide `raster.poses` for every member of `REQUIRED_LAYER_POSES[SLOT_LAYER[slot]]`; no broadcast-default substitute is implied.

---

## 3. Parts, Rasters and Multi-Material Symbols

A supplied part record allows only `id`, `slot`, `raster`, and optional `hidesHair`, `noOutline`, `attackOnly`, `vfxId`, `symbols`.

- `id`: `^[a-z0-9][a-z0-9_.-]{0,63}$`, unique across all character and VFX parts.
- `slot`: must equal the containing key (`parts` key or `vfxParts` key slot `vfx`).
- `raster`: `{ default: PoseRaster, poses?: Partial<Record<PoseVariant, PoseRaster>> }`; each `PoseRaster` is `{ grid: string[], anchor: [x, y] }`.
- Grids are rectangular arrays of strings using the closed 33-character symbol alphabet below. Each part may mix materials through letter symbols and `part.symbols` digit bindings; any character outside the alphabet is `V2_RASTER_INVALID`.
- Grid width/height limit: 32 px for most slots; 64 px for `vfx`, `cape`, `weapon` and `offhand` (and never above the 64×64 canvas).
- `anchor`: two integers with `0 <= x < grid width` and `0 <= y < grid height`.
- Every supplied part slot requires `palette.slotRamps[slot]` (or the VFX primary ramp resolution for `vfx`).

### Symbol vocabulary (33 characters)

| Symbol | Meaning |
| :--- | :--- |
| `.` and space | Transparent |
| `#` | Palette `ink`; never an outline source and never an AO target |
| `1` `2` `3` `4` `5` `6` | The part's primary material at tones `dark`, `mid`, `light`, `highlight`, `deep`, `outline` in that order |
| `s` / `S` | `skin` dark / light |
| `h` / `H` | `hair` dark / light |
| `m` / `M` | `metal` dark / light |
| `w` / `W` | `wood` dark / light |
| `c` / `C` | `cloth` dark / light |
| `u` / `U` | `under` dark / light |
| `t` / `T` | `trim` dark / light |
| `a` / `A` | `accent` dark / light |
| `g` / `G` | `gem` dark / light |
| `o` / `O` | `glow` dark / light |
| `v` / `V` | `vfx` dark / light |
| `b` / `B` | `beta` (secondary material) dark / light |

Lowercase letters select the material's `dark` tone and uppercase letters its `light` tone. A non-primary material's `mid` tone is reached by binding a digit to it with `part.symbols` (for example `"2": "skin"`).

### `part.symbols` and material bindings

- `part.symbols` rebinds digits `1`..`6` to another material for that part only; each value must be a declared material name or `'primary'`. Unknown keys or undeclared materials are `V2_RASTER_INVALID`.
- Letter symbols are never rebound; a part that needs a different material for a letter changes the letter.
- `primary` is implicit per slot (`palette.slotRamps[slot]`), never declared in `palette.materials`.

### Part flags and merge rules

| Flag | Declared on | Meaning | Merge rule |
| :--- | :--- | :--- | :--- |
| `hidesHair` | Helmet parts only (`V2_HIDE_INVALID` elsewhere) | Removes the `hair` part from the `head` layer | Replaces the retired `hidesSlots` field; no bundle-level override |
| `noOutline` | Any part; must be `true` on every `vfx` part (`V2_RASTER_INVALID`) | Cells neither generate outline nor receive AO | Part-level only |
| `attackOnly` | `weapon` parts only (`V2_FIELD_FORBIDDEN` elsewhere) | Rendered only when `isAttack && weaponVariant !== 'default'`; `isAttack` is preset tag `attack` or any extension | Part-level only |
| `squareBottomCorners` | Not a schema field | Compositor sets it on `legs` (pass 2) and `legs_gear` (pass 3) | Fixed by the pass table |

Merge rules: a bundle part fully replaces the base part of the same slot (raster, poses and flags); base body parts come from `HUMANOID_64_BASE.bodyParts`; a `vfxParts[id]` entry overrides the built-in `GENERIC_VFX_LIBRARY[id]` of the same id and must itself be `noOutline: true`.

`vfxId` is required on VFX parts and forbidden elsewhere; it must be one of the 14 generic VFX ids: `vfx_slash_after`, `vfx_slash_arc`, `vfx_heavy_smash`, `vfx_arrow_shot`, `vfx_cast_charge`, `vfx_cast_burst`, `vfx_punch_burst`, `vfx_lance_thrust`, `vfx_dual_cross`, `vfx_sprint_legs`, `vfx_sprint_wind`, `vfx_roll_ball`, `vfx_skid_dust`, `vfx_exhaust_sweat`.

Maps and limits:

- `parts`: at most 32 character parts; keys must be known body/equipment slots.
- `vfxParts`: at most 14 parts; key must equal `part.id`; each `vfxId` may be mapped once.
- `equipment`: each entry must resolve to a supplied `parts[slot]` part with equal `id` and `slot`.
- `vfx`: each `vfx[vfxId]` must resolve to a `vfxParts` entry whose `vfxId` matches; every supplied VFX part must be mapped.
- Combined `equipment` + `vfx` map entries: at most 64.

---

## 4. Preset Action Library (28 Actions)

`ACTION_LIBRARY` on `actionLib: "2.0.0"` exposes 28 immutable preset actions. Each action defines `id`, `name`, `loop`, `tags`, `vfx` and ordered frames `{ durationMs, layers }`, where `layers` maps layer groups to transforms `{ dx?, dy?, variant?, hidden?, partOverride? }`. Frame-level `pose`, `dx`, `dy` and `flip` are removed: whole-body motion is expressed by giving each body layer its own `dx`/`dy`, and facing is decided only by `compileV2Character` / `compileV2Bundle` options `{ facing: 'e' | 'w', hideEquipment?: boolean }`.

### Per-layer resolution (normative order)

For each action, frame and layer group `g` with transform `t = frame.layers[g]`:

1. **Hidden**: if `t?.hidden === true`, no part of `g` is placed for this frame and no pose check or warning is produced.
2. **Transform**: `dx = t?.dx ?? 0`, `dy = t?.dy ?? 0`, `variant = t?.variant ?? 'default'`. Bust inheritance: when `g === 'bust'` and `t` is absent, `dx`/`dy` come from `layers.torso`; `variant`, `hidden` and `partOverride` are never inherited.
3. **Parts of the layer**: effective parts in `BODY_SLOTS → EQUIPMENT_SLOTS → GENERIC_VFX_IDS` order whose `SLOT_LAYER[slot] === g` (`head`/`hair`/`helmet → head`; `torso`/`chest → torso`; `arms`/`arms_gear → arms`; `legs`/`legs_gear → legs`). `hideEquipment` drops every non-body part, including VFX.
4. **Pose resolution (explicit-only)**: when `variant !== 'default'`, each part resolves through `resolvePose(variant, partAvailability(part.raster))` with the fallback chains above. A non-exact result emits one `V2_POSE_MISSING` warning at `<sourcePath>/raster/poses/<variant>` with `{ slot, partId, requested, resolved, source }` where `source` is `'exact'` when used equals requested, `'part'` for bundle parts or `'base'` for base parts. `default` uses `raster.default` and is never checked.
5. **Flags**: `attackOnly` parts are skipped unless `isAttack && weaponVariant !== 'default'`. A helmet part with `hidesHair: true` removes the `hair` part from the `head` layer unless `hideEquipment`.
6. **VFX override**: the `vfx` layer renders only when `t.partOverride` is a non-empty string. Resolution order is `bundle.vfxParts[override]` (bundle-supplied or bundle override) → `GENERIC_VFX_LIBRARY[override]`; neither present is `V2_PART_UNRESOLVED` at `/frames/<i>/layers/vfx/partOverride`. A preset `partOverride` that is not a `GENERIC_VFX_IDS` member or not listed in that action's `vfx` array is `V2_ACTION_INVALID`. The resolved VFX part uses `SLOT_ANCHORS.vfx`, the `vfx` layer transform and its own raster/poses, and follows rule 4.
7. **Pose coverage**: `V2Character.poseCoverage[actionId]` lists only rule-4 outcomes (`requested`, `resolved`, `source`, `partIds`), sorted by `POSE_VARIANTS` index, then resolved index, then source.

### Library invariants (`validateLibrary`)

Violations throw `V2ValidationError` with code `V2_ACTION_INVALID`. L1: exactly the 28 preset ids in order, each action has 1..256 frames. L2: layer variant whitelist (`head`/`torso` none; `legs` subset `walk_a, pass_a, walk_b, pass_b, strike`; `arms` subset `walk_a, walk_b, windup, strike, follow, thrust, guard_low, upward`; `bust` subset `follow, walk_a, walk_b, strike`; `cape`, `offhand`, `weapon`, `vfx` any of 14). L3: every preset except `run` and `walk` has a recovery frame whose `legs` transform declares no variant or `'default'`. L4: `vfx.partOverride` must be listed in the action's `vfx` array and every one of the 14 generic VFX ids is declared and used at least once across the 28 presets. L5: every `attack` action requests a non-`default` `weapon.variant` on at least one frame. L6: `canonicalStringify(frames)` is unique per preset id.

### Choreography contract summary

| Group | Actions | Loop | Frames | Required choreography |
| :--- | :--- | :--- | ---: | :--- |
| Locomotion | `idle` | yes | 4 | Breathing bob: `torso/head/arms/bust/offhand dy` 0/+1 alternating; `weapon`/`cape` `walk_b` (`dy -1`) ↔ `walk_a` (`dy +1`); `legs default`. |
| | `walk` | yes | 4 | Bouncy cycle `L walk_a → pass_a → walk_b → pass_b`; frames 0/2 `A`/`bust walk_a/walk_b`; frames 1/3 body layers (`torso/head/arms/cape/weapon/offhand`) `dy -1` (absolute, including `cape dy -1`). |
| | `run` | yes | 4 | Forward lean: body/equipment layers `dx +2` (absolute); `L pass_a, walk_b, pass_b, walk_a`; frames 1/3 `dy -1`; `vfx` has only `partOverride`, alternating `vfx_sprint_legs`/`vfx_sprint_wind` (no `dx`). |
| | `walk_exhausted` | yes | 4 | `dy +1` droop; slow 160–200 ms frames; `A`/`bust walk_a` (frame 0) / `walk_b` (frame 2); `vfx_exhaust_sweat` on frames 2–3. |
| | `skid` | yes | 3 | Lean back body/equipment layers `dx -2`; `L pass_b/default/walk_a`; `vfx` has only `partOverride` (`vfx_skid_dust` on frames 0–1, absent on frame 2) with no `dx`. |
| | `jump` | no | 4 | Crouch (`dy +1`) → rise (`dy -6`, `arms upward`) → apex (`dy -6`, `arms upward`, `cape dy -6` absolute = relative 0 to torso) → land (`dy 0`, `legs strike`). |
| | `fall` | no | 2 | `dy +4`, `arms upward`; `cape dy +3` absolute (relative `-1` to torso). |
| | `roll` | no | 6 | Body layers `hidden` on frames 1–4; `vfx_roll_ball` with `vfx.variant` `walk_a/pass_a/walk_b/pass_b`; `dy +2` on frames 1–4; frames 0 and 5 crouch (`dy +1`, `arms guard_low`). |
| Reactions | `guard` | yes | 2 | `arms guard_low`; `weapon dx -1 dy -1`; `offhand dx +2`; frame 1 body bob `dy +1`; `legs default`. |
| | `parry_recoil` | no | 3 | `dx -1` knockback; `weapon back_swing → follow → default`; `arms guard_low → default`. |
| | `hit` | no | 3 | `dx +2` knockback; `arms guard_low` on frame 0; `bust follow` on frames 0–1. |
| | `death` | no | 4 | Progressive sink `dy 0, +2, +4, +6` (frames drift `dx -2, -3, -3, -5`); last frame `legs hidden` and `arms guard_low`; `helmet`/`weapon` keep `default`. |
| Combat | `attack`, `attack_unarmed` | no | 4 | `arms windup → strike → follow → default`; `legs strike` on the strike frame; `weapon back_swing → strike → follow → default`; `attack_unarmed` uses `vfx_punch_burst`. |
| | `attack_sword_1/2/3` | no | 4–5 | `weapon back_swing|windup → strike|thrust → follow|thrust → default`; `attack_sword_3` opens with `arms upward` and `dy -2`. |
| | `attack_heavy*` | no | 4–5 | Slow windup 160–220 ms; `dy +1` on impact; `attack_heavy_spin` strikes twice (`strike, follow, strike`). |
| | `attack_bow*` | no | 4 | Draw `arms guard_low|windup` → release `arms thrust` → `follow`; `weapon windup → thrust → thrust → default`; `vfx_arrow_shot` on the release frame. |
| | `attack_staff`, `attack_polearm` | no | 4 | `arms windup → thrust → follow → default`; `weapon windup → thrust → follow`, `dx +3` on the thrust frame. |
| | `attack_dual` | no | 5 | `weapon windup → strike → follow → strike → default`; `offhand windup → windup → strike → follow → default`; `vfx_dual_cross`. |

Frame timing stays inside `1..1000` ms; contact frames are the shortest and windups/recoveries the longest.

### Preset action table

| # | Id | Name | Loop | Frames | VFX |
|---:|---|---|---|---:|---|
| 1 | `idle` | Idle | yes | 4 | — |
| 2 | `walk` | Walk | yes | 4 | `vfx_sprint_legs`, `vfx_sprint_wind` |
| 3 | `run` | Run | yes | 4 | `vfx_sprint_legs`, `vfx_sprint_wind` |
| 4 | `walk_exhausted` | Walk Exhausted | yes | 4 | `vfx_exhaust_sweat` |
| 5 | `skid` | Skid | yes | 3 | `vfx_skid_dust` |
| 6 | `jump` | Jump | no | 4 | — |
| 7 | `fall` | Fall | no | 2 | — |
| 8 | `roll` | Roll | no | 6 | `vfx_roll_ball` |
| 9 | `guard` | Guard | yes | 2 | — |
| 10 | `parry_recoil` | Parry Recoil | no | 3 | — |
| 11 | `hit` | Hit | no | 3 | — |
| 12 | `death` | Death | no | 4 | — |
| 13 | `attack` | Attack | no | 4 | `vfx_slash_arc`, `vfx_slash_after` |
| 14 | `attack_unarmed` | Attack Unarmed | no | 4 | `vfx_punch_burst` |
| 15 | `attack_sword_1` | Attack Sword 1 | no | 4 | `vfx_slash_arc`, `vfx_slash_after` |
| 16 | `attack_sword_2` | Attack Sword 2 | no | 5 | `vfx_lance_thrust`, `vfx_slash_after` |
| 17 | `attack_sword_3` | Attack Sword 3 | no | 4 | `vfx_slash_arc`, `vfx_slash_after` |
| 18 | `attack_heavy` | Attack Heavy | no | 4 | `vfx_heavy_smash` |
| 19 | `attack_heavy_1` | Attack Heavy 1 | no | 4 | `vfx_heavy_smash` |
| 20 | `attack_heavy_2` | Attack Heavy 2 | no | 4 | `vfx_heavy_smash` |
| 21 | `attack_heavy_spin` | Attack Heavy Spin | no | 5 | `vfx_slash_arc`, `vfx_slash_after`, `vfx_heavy_smash` |
| 22 | `attack_bow` | Attack Bow | no | 4 | `vfx_arrow_shot` |
| 23 | `attack_bow_1` | Attack Bow 1 | no | 4 | `vfx_arrow_shot` |
| 24 | `attack_bow_2` | Attack Bow 2 | no | 4 | `vfx_arrow_shot` |
| 25 | `attack_bow_3` | Attack Bow 3 | no | 4 | `vfx_arrow_shot` |
| 26 | `attack_staff` | Attack Staff | no | 4 | `vfx_cast_charge`, `vfx_cast_burst` |
| 27 | `attack_polearm` | Attack Polearm | no | 4 | `vfx_lance_thrust` |
| 28 | `attack_dual` | Attack Dual | no | 5 | `vfx_dual_cross`, `vfx_slash_after` |

All 28 actions total 110 frames. Generic VFX render only when a frame's `vfx` transform supplies a `partOverride` that resolves to a bundle `vfxParts` entry or the built-in `GENERIC_VFX_LIBRARY`; see the resolution rule above.

---

## 5. Action Extensions (`pxs-action-ext/2.0`)

Bundles may attach up to 8 custom actions in `actionExtensions`. Each extension allows only `schemaVersion`, `id`, `name`, `loop`, `frames`, and optional `layers`.

- `schemaVersion`: `pxs-action-ext/2.0`.
- `id`: same id pattern; must not duplicate a preset id or an earlier extension id (`V2_ACTION_DUPLICATE`).
- `name`: string; `loop`: boolean.
- `frames`: non-empty array of at most 256 frames. Each frame allows only `durationMs` and `layers`:
  - `durationMs`: integer 1–1000.
  - `layers`: object mapping layer groups to transforms `{ dx?, dy?, variant?, hidden?, partOverride? }`; `dx` is an integer -20..9, `dy` is an integer -6..10, `variant` is one of the 14 closed pose variants, `hidden` is boolean and `partOverride` is legal only on the `vfx` layer with the id pattern `^[a-z0-9][a-z0-9_.-]{0,63}$`. Unknown transform keys are `V2_FIELD_FORBIDDEN`; unknown layers are `V2_LAYER_UNKNOWN`.
- `layers` (extension scope): optional array of distinct `LayerGroup` values; defaults to all 9 layer groups in compositor order. A frame transform on a layer outside this scope is `V2_LAYER_UNKNOWN`.

Extensions are validated by `validateActionExtension` and also when compiled/loaded; compiled action ordering is the 28 presets in constant order followed by extension ids sorted lexicographically. Extension frames use the same per-layer transform shape and explicit-only pose resolution as presets; the flat frame shape is rejected.

---

## 6. Validation and Diagnostics

`validateV2Bundle(input)` returns `{ ok, issues }` with sorted, deduplicated `V2Issue` entries `{ code, severity, path, message }` where `path` is a JSON Pointer. Issue codes:

`V2_SCHEMA_REQUIRED`, `V2_SCHEMA_UNSUPPORTED`, `V2_BASE_UNKNOWN`, `V2_ACTIONLIB_UNSUPPORTED`, `V2_FIELD_FORBIDDEN`, `V2_FIELD_MISSING`, `V2_ID_INVALID`, `V2_LIMIT_EXCEEDED`, `V2_SLOT_UNKNOWN`, `V2_PART_SLOT_MISMATCH`, `V2_PART_UNRESOLVED`, `V2_PART_DUPLICATE`, `V2_RASTER_INVALID`, `V2_ANCHOR_INVALID`, `V2_PALETTE_INVALID`, `V2_HIDE_INVALID`, `V2_VFX_UNKNOWN`, `V2_POSE_UNKNOWN`, `V2_ACTION_DUPLICATE`, `V2_ACTION_INVALID`, `V2_FRAME_INVALID`, `V2_LAYER_UNKNOWN`, `V2_POSE_MISSING`.

Key 2.0 validation rules: `actionLib` other than `2.0.0` is `V2_ACTIONLIB_UNSUPPORTED` at `/actionLib`; `durationMs` outside integer 1..1000 is `V2_FRAME_INVALID`; unknown or more than 9 layer keys is `V2_LAYER_UNKNOWN`; unknown transform keys are `V2_FIELD_FORBIDDEN`; out-of-range `dx`/`dy` or non-boolean `hidden` is `V2_FRAME_INVALID`; `partOverride` off the `vfx` layer is `V2_FRAME_INVALID` and a malformed id is `V2_ID_INVALID`; extension frame transforms outside the extension `layers` scope are `V2_LAYER_UNKNOWN`; `hidesHair` only on helmets/boolean is `V2_HIDE_INVALID`; `noOutline` missing/false on a `vfx` part is `V2_RASTER_INVALID`; `part.symbols` keys outside `1..6`, undeclared materials, symbols outside the 33-character alphabet or undeclared letter materials are `V2_RASTER_INVALID`/`V2_PALETTE_INVALID`; `materials.primary`, more than 12 materials, reserved ramp names or malformed ramp tuples/luma are `V2_FIELD_FORBIDDEN`/`V2_LIMIT_EXCEEDED`/`V2_PALETTE_INVALID`; preset `vfx.partOverride` not a `GENERIC_VFX_IDS` member or absent from that action's `vfx` list is `V2_ACTION_INVALID`.

`compileV2Bundle(bundle, options)` / `compileV2Character(bundle, options)` throw `V2ValidationError` when shape validation fails. Options are `{ facing?: 'e' | 'w', hideEquipment?: boolean }`. Compilation is deterministic and derives `contentHash` from the canonicalized bundle (with empty `vfxParts`/`vfx`/`actionExtensions` normalized), `facing` and `hideEquipment`.

`V2Character` exposes `contentHash`, `baseId`, `actionLib`, `canvas: 64`, `groundY: 50`, `frames` (per action `{ loop, frames }`), `diagnostics` and `poseCoverage`. Each `V2Frame` is `{ actionId, frameIndex, width: 64, height: 64, durationMs, rgba }`; per-frame pose summary fields (`requestedPose`, `resolvedPose`) are removed because poses resolve per layer. `BuildFrame` drops the same fields. `PoseCoverage` entries list only explicit non-`default` variant outcomes, sorted by requested pose index, resolved pose index then source.

The compositor uses the fixed 10-pass order `cape → body_merged → legs_gear → chest → vfx → weapon → arms_merged → head_hair_merged → helmet → offhand`. Each pass rasterizes into an isolated 64×64 layer, runs `inkSilhouette` on that pass only, then blits in pass order; later passes overwrite earlier cells including outline pixels. `body_merged` clips torso/bust cells below `legsTopY` and flags `legs` with `squareBottomCorners`; `legs_gear` is skipped when `legs` is hidden or absent; `vfx` skips the outline pass and `noOutline` cells never seed outline or receive AO; `attackOnly` weapons render only when `isAttack && weaponVariant !== 'default'`; `hidesHair` omits the hair part; `facing === 'w'` mirrors the final frame once after all passes and AO. `classic_ink` outlines in `palette.ink`; `sel_out_unified` uses the adjacent material's outline tone with fallback `palette.ink` and applies inner AO once on the final buffer.

Structural diagnostic codes (`StructuralDiagnostic` `{ code, severity, actionId, frameIndex, path, details }`):

| Code | Severity | Meaning |
| :--- | :--- | :--- |
| `POSE_MISSING` | warning | A part resolved an explicitly requested non-`default` variant through fallback instead of an exact raster. `V2_POSE_MISSING` is emitted only by explicit-variant resolution; `default` layers are never checked and no other code path emits it. |
| `ANCHOR_DRIFT` | error | A supplied body part default anchor differs by at least 2 px from the frozen base default anchor. |
| `EDGE_OVERFLOW` | error | A placed cell falls outside the 64×64 canvas (including cells recorded in `placed` but not written). |
| `LAYER_CLIPPING` | error | An equipment or VFX cell overlaps a protected joint (`shoulder_l`, `shoulder_r`, `hip_l`, `hip_r`) on a forbidden layer (`cape`, `weapon`, `offhand`, `vfx`) or on a conditional layer (`torso`, `arms`, `legs`) where the matching body slot does not cover that point. Protected-joint checks ignore `vfx` cells. |
| `DETACHED_LIMB` | error | A joint endpoint of the frozen joint adjacency graph lacks opaque pixels/neighbors, or connected joints are unreachable in the composed alpha; adjacency checks are skipped on frames whose body core layers are intentionally hidden or absent (for example `roll` body-hidden frames). |
| `EMPTY_FRAME` | error | A compiled frame contains no opaque pixels. |

Diagnostic translation uses the torso layer offset of the frame. `validateWorkspaceBundle(bundle, { strict })` runs shape validation and, with `strict: true`, adds compiled structural errors (excluding warnings).

---

## 7. Build Artifact and Spatial Manifest

### Build artifact (`pxs-gen/build/2.0`)

`writeBuild(workspace, outDir)` writes canonical `character.json` and `character.build.json`:

- `schema: "pxs-gen/build/2.0"`, `baseId`, `actionLib`, `contentHash`, `canvas: 64`, `groundY: 50`, `facing`, `hideEquipment`.
- `frames`: map of action id to `{ loop, frames }`; each frame stores `actionId`, `frameIndex`, `width: 64`, `height: 64`, `durationMs` and base64 RGBA bytes — the per-frame `requestedPose`/`resolvedPose` fields are gone.
- `diagnostics`: full structural diagnostics array.

`readBuild(path)` verifies the artifact shape, diagnostic codes and 64×64 base64 frame payloads; it validates the pose-field-free frame shape.

### Spatial manifest (`pxs-gen/spatial-manifest/2.0`)

`renderPreview` and CLI/MCP render return a manifest alongside the PNG. Each compiled frame is a logical 64×64 canvas; `mode: "single"` defaults to `scale: 4`, so the output PNG and manifest report `width: 256`, `height: 256` at default CLI/MCP settings (scale 4).

Common fields: `schema: "pxs-gen/spatial-manifest/2.0"`, `revision`, `mode`, `scale`, `width`, `height`, `canvas: 64`, `groundY: 50`, `cellWidth: 64`, `cellHeight: 64`, `facing`, `mirrored`, `frames`, `partAnchorPx`, `occupiedBBoxPx: { frame, parts }`.

**Single mode** (`mode: "single"`, used by CLI render and MCP `pxs_render`/`pxs_preview`):

- `actionId`, `frameIndex` and `elapsedMs` describe the rendered frame; `mirrored` is a boolean.
- In single mode the manifest always emits `frames: {}`. Geometry consumers must use `partAnchorPx` (per visible part id `{ x, y, cell: [col, row] }` in output pixels) and `occupiedBBoxPx` (`frame`: overall occupied `{ x0, y0, x1, y1 }` in output pixels or `null`; `parts`: per-part occupied bounds in output pixels).
- `partAnchorPx` and `occupiedBBoxPx` are scaled by `scale` relative to the single preview canvas origin.

**Inspect mode** (`mode: "inspect"`, workspace `renderPreview` API only; defaults to `scale: 1`):

- Contact sheet of all actions (rows sorted by action id; columns by frame index): `width = maxFrames * 64 * scale`, `height = actionIds.length * 64 * scale`; `actionId`, `frameIndex` and `elapsedMs` are `null`; `mirrored` is a boolean or `null` when frames mix flipped and unflipped sides.
- `frames` maps each action id to per-frame cell origins `{ x, y }` in logical 64×64 cell coordinates in frame index order (`x = frameIndex * 64`, `y = row * 64`; multiply by `scale` for output pixels).
- `partAnchorPx` keeps the first placed anchor per part; `occupiedBBoxPx.frame` is the sheet-wide occupied bounds in output pixels; `occupiedBBoxPx.parts` unions each part's occupied bounds across all rendered frame cells in output pixels.

---

## 8. Runtime and Rendering APIs

### `pxs-gen/runtime`

`createV2Playback(character)` returns `V2Runtime`:

- `actionIds`: presets present in the character in constant order, then extension ids sorted.
- `play(actionId)`, `stop()`, `setSpeed(0.25 | 0.5 | 1 | 2)`, `step(dtMs)`.
- `step` returns `V2PlaybackSample` `{ actionId, frameIndex, frameCount, elapsedMs, finished }`; looping actions wrap elapsed time, one-shot actions clamp to total duration and set `finished: true`. Playback is stateless beyond elapsed time and has no randomness.

### `pxs-gen/render-canvas2d`

- `drawFrame(ctx, frame, { x?, y? } = {})` writes a `V2Frame` into a minimal `PixelDrawingContext` (`createImageData`, `putImageData`, `clearRect`) — no DOM globals required.
- `drawFrameComposite(ctx, { baseFrame, currentFrame })` blends a half-alpha base frame with the current frame in a single 64×64 composite (used for Viewer onion-skin).
- `CharacterController({ character, scheduler?, onFrame?, speed? })` drives `createV2Playback` with `start`, `stop`, `setAction`, `setSpeed`, `frame`, `running`, `pendingFrames`.
- `definePxsCharacter()` registers the `<pxs-character>` custom element with a `character` property and observed `action` and `scale` attributes.

The four core packages are DOM-free at import time and have zero third-party runtime dependencies.

---

## 9. Core Package Exports (`pxs-gen`)

| Subpath | Exports |
| :--- | :--- |
| `pxs-gen/protocol` | `validateV2Bundle`, `validateActionExtension`, `resolvePose`, `resolveV2Bundle`, `HUMANOID_64_BASE`, `ACTION_LIBRARY`, `GENERIC_VFX_LIBRARY`, `REQUIRED_LAYER_POSES`, `createHumanoid64WhiteboxBundle`, `hashBytes`, protocol constants/types, `canonicalStringify`, `canonicalHash`, schema-version constants |
| `pxs-gen/pixel` | `compileV2Bundle`, `compileV2Character`, `composeV2Frame`, `diagnoseV2Character`, `resolveColorRamp`, `V2Character`, `V2Frame`, `V2ActionFrames`, `V2CompileOptions`, `V2LayerTransform`, `V2LayerTransforms`, `V2ScenePart`, `ComposedFrame`, `StructuralDiagnostic`, `PoseCoverage` |
| `pxs-gen/runtime` | `createV2Playback`, `V2Runtime`, `V2PlaybackSample` |
| `pxs-gen/render-canvas2d` | `drawFrame`, `drawFrameComposite`, `CharacterController`, `definePxsCharacter`, `PixelDrawingContext`, `ControllerOptions`, `FrameScheduler` |

---

## 10. CLI Contract (12 Commands)

Run `pxs-gen <command>` (or `node packages/cli/src/bin.ts <command>` in a checkout):

```text
pxs-gen init <dir> [--template humanoid-64]
pxs-gen validate <dir> [--strict]
pxs-gen render <dir> --action <id> --frame <n> --out <file>
pxs-gen build <dir> --out <dir>
pxs-gen checkpoint <dir> --message <text>
pxs-gen undo <dir>
pxs-gen preview [--port <n>] [--dist <dir>]
pxs-gen simulate --bundle <file> --ticks <n> --seed <n> [--strict]
pxs-gen simulate --workspace <dir> --ticks <n> [--action <id>] [--dt <ms>] [--speed 0.25|0.5|1|2] [--facing e|w] [--hide-equipment] [--strict]
pxs-gen export <dir|bundle.json> --out <dir> [--formats <list>] [--actions <list>] [--padding 0..16] [--facing e|w] [--hide-equipment] [--bg transparent|#rrggbb] [--extension <list>]
pxs-gen guide --subject character --out <dir> [--bg transparent|#rrggbb]
pxs-gen import <dir|bundle.json> --parts <slot>=<png>[,...] [--poses <slot>:<variant>=<png>[,...]] [--id <character-id>] [--ramp 3|6] [--bg transparent|#rrggbb] [--name-ramp <slot>=<name>[,...]] [--fit] [--out <file>] [--write]
pxs-gen slice <dir|bundle.json> --sheet <png> --id <action-id> --name <text> --frames <n> [--layout strip|grid] [--columns <n>] [--loop|--no-loop] [--duration <ms>] [--mask <png>] [--layer <group>=<png>[,...]] [--align 0..8] [--colors 4|8|16] [--pass 1|2|3] [--bg transparent|#rrggbb] [--out <file>] [--out-dir <dir>]
```

- `init`: creates a workspace in an empty/new directory from the single built-in template `humanoid-64` (bundle id `starter-humanoid`) with initial `checkpoint-1` named `init` at revision 1. Unknown templates return `TEMPLATE_UNKNOWN`; non-empty directories return `INIT_DIR_NOT_EMPTY`.
- `validate`: prints `{ ok, issues }`; exit 0 when clean, 3 on validation errors. `--strict` also reports compiled structural errors.
- `render`: renders one deterministic logical 64×64 action frame to `--out` PNG at the default scale 4 (256×256 pixels; the workspace `renderPreview` API accepts other scale values) and prints the `pxs-gen/spatial-manifest/2.0` manifest JSON.
- `build`: writes canonical `character.json` and `character.build.json` to `--out`.
- `checkpoint`: snapshots tracked `character.json` under a new id `checkpoint-<newRevision>` whose `revision` equals the bumped workspace revision (after `init` at revision 1 with `checkpoint-1`, the first explicit checkpoint creates revision 2 / `checkpoint-2`); existing checkpoint files are never overwritten (`CHECKPOINT_FAILED`). Prints `{ id, name, revision, files }`.
- `undo`: restores only the latest checkpoint as a new revision without modifying checkpoint metadata, and prints the mutation result. The CLI `undo <dir>` command accepts no checkpoint id; to restore a named checkpoint use MCP `pxs_undo { workspace, checkpointId }` or `CharacterWorkspace.undo(id)` through `@pxs-gen/workspace`.
- `simulate`: requires exactly one of `--bundle <file>` or `--workspace <dir>` and positive `--ticks`; prints `{ characterId, contentHash, actionId, ticks, dtMs, speed, facing, samples, transitions }`. `--dt` defaults to 16 ms, `--speed` to `1`, `--facing` to `e`, `--action` to `idle`. `--seed` accepts a finite number; playback is deterministic and consumes no randomness. `--strict` validates with compiler diagnostics before simulating.
- `preview`: serves the static Viewer page on loopback (`http://127.0.0.1:<port>/`, default port 4173) and shuts down cleanly on SIGINT/SIGTERM. `--dist` overrides the built vendor directory.
- `export`: writes deterministic PNG spritesheets, GIFs, frame sequences, Aseprite/TexturePacker JSON, a Godot `SpriteFrames` scene and a `pxs-gen/export-manifest/1` manifest based on the selected formats, plus a Viewer-ready ZIP when `zip` is included (optional, not in the defaults); scale accepts `1`, `2` or `4`, padding `0..16`, facing `e|w`, background `transparent` or `#rrggbb`. Stdout is `canonicalStringify(manifest)` plus newline; the output directory must be empty or absent.
- `guide`: writes the three deterministic reference PNGs (`character-whitebox.png`, `character-slot-regions.png`, `character-anchor-grid.png`) plus `prompt-template.md` and `prompt-template.json` (`pxs-gen/prompt-template/1`) to `--out`; defaults are subject `character`, background `transparent` and scale `4` (integer `1..8`). Stdout is `canonicalStringify({ out, files, schema })`.
- `import`: converts reference PNGs into a delta-only bundle on the positional target's own base (`<dir>/character.json` for a workspace directory, or the given `bundle.json`; `fixtures/starter-humanoid/character.json` is only an explicit example target inside a repo checkout, not a default) using `--parts`, optional `--poses`, `--id`, `--ramp 3|6`, `--bg`, `--name-ramp`, `--fit`, `--out` or `--write`; without `--out` or `--write` it is a dry run. `--id` defaults to `<base-id>-variant` and must be at most 54 characters (derived part and ramp ids use the longest `arms_gear-`/`arms_gear_` prefix budget; longer ids fail `IMPORT_INPUT_INVALID` before conversion). Stdout is `canonicalStringify({ ok, diagnostics, parts, written? })`; exit `0` when `ok`, `3` when diagnostics block import, `1` on usage and `2` on input errors.
- `slice`: decomposes an action spritesheet into a validating `pxs-action-ext/2.0` extension (`--out`) or writes a `pxs-action-ext-proposal/1` PR draft under `--out-dir` (default `./pxs-action-proposals/<action-id>/`); exit `0` closed-pose extension emitted, `3` proposal required or sheet unusable, `1` usage and `2` input errors (`SHEET_INVALID`, `INPUT_INVALID`, `OUTPUT_PATH_REFUSED`). Stdout is `canonicalStringify({ ok, manualRedrawShare, diagnostics, perFrame, output? })`.

Canonical example invocations after `npm install -g @pxs-gen/cli` (or `npx -y @pxs-gen/cli`):

```bash
pxs-gen init ./my-hero --template humanoid-64
pxs-gen validate ./my-hero
pxs-gen simulate --workspace ./my-hero --ticks 120 --action idle
pxs-gen render ./my-hero --action idle --frame 0 --out ./preview.png
pxs-gen build ./my-hero --out ./dist/my-hero
pxs-gen checkpoint ./my-hero --message before-edit
pxs-gen undo ./my-hero
pxs-gen preview --port 4173
pxs-gen export ./my-hero --out ./dist/my-hero-export
pxs-gen guide --out ./guides
pxs-gen import ./my-hero --parts hair=./hair.png --out ./hair-delta.json
pxs-gen slice ./my-hero --sheet ./wave.png --id wave --name Wave --frames 4 --out ./wave.json
```

Exit codes: `0` success; `1` usage error; `2` malformed input/workspace; `3` validation failure; `4` other workspace errors. Unknown commands or flags return a usage error.

---

## 11. MCP Contract (8 Tools)

`@pxs-gen/mcp` exposes exactly eight tools over stdio JSON-RPC. Every tool requires an absolute `workspace` path and rejects unknown fields.

| Tool | Arguments | Behavior |
| :--- | :--- | :--- |
| `pxs_init` | `workspace`, optional `template` (default `humanoid-64`) | Create a workspace from `humanoid-64`; returns path, template, revision, checkpoints. |
| `pxs_validate` | `workspace`, optional `strict` boolean | Return `{ ok, issues }`; strict includes compiled structural errors. |
| `pxs_render` | `workspace`, `action`, `frame` (non-negative integer), `out` | Render one frame PNG to `out` (relative to workspace or absolute) and return `{ manifest, pngPath }`. |
| `pxs_build` | `workspace`, `out` | Write canonical source and `pxs-gen/build/2.0` artifact; returns `{ source, build }`. |
| `pxs_checkpoint` | `workspace`, `message` | Snapshot `character.json`; returns checkpoint metadata. |
| `pxs_undo` | `workspace`, optional `checkpointId` | Restore latest or named checkpoint as a new revision. |
| `pxs_preview` | `workspace`, optional `action` (default `idle`), optional `frame` (default `0`) | Read-only frame preview; writes no files. A standalone directory containing only `character.json` previews at revision 1 and does not create `.pxs-gen`; otherwise it reads revision metadata, checks the pending commit journal, and returns `{ width, height, manifest, pngBase64 }`; a pending commit journal returns `RECOVERY_REQUIRED` without recovering. |
| `pxs_export` | `workspace`, `out`, optional `formats`, `actions`, `scale` (`1|2|4`), `padding` (`0..16`), `facing` (`e|w`), `hideEquipment`, `background` (`transparent|#rrggbb`), `extensions` (comma-separated absolute paths) | Write the selected deterministic export outputs to `out` and return the `pxs-gen/export-manifest/1` manifest. |

`pxs_preview` is strictly read-only: it writes no files and operates on a directory containing `character.json` (with or without existing `.pxs-gen` state). For a standalone directory containing only `character.json`, it uses revision 1 and does not create `.pxs-gen`; when `.pxs-gen/revision.json` exists, it reads revision metadata (and reports that revision) and checks the pending commit journal. If a pending commit journal exists it fails with `RECOVERY_REQUIRED` and leaves the journal untouched without recovering; open the workspace with a mutating CLI/MCP workspace command (for example `pxs-gen validate` or `pxs_validate`) to recover. `pxs_preview` does not start a web server; the static browser Viewer is launched only with `pxs-gen preview`.

---

## Export formats

`pxs-gen export` (CLI) and `pxs_export` (MCP) write deterministic outputs under `<out>/` for the selected actions. A positional ending in `.json` is read as a bundle file without touching `.pxs-gen`; any other positional is opened as a workspace. Extension actions merge after presets in sorted id order, and every file is produced through one pure pipeline. ZIP is optional and is only written when `zip` is included (for example `--formats zip,manifest`); MCP `extensions` entries must be absolute file paths. Metadata formats (`aseprite`, `texturepacker`, `godot`) reference the sheet image, so requesting any of them without `png` automatically includes the PNG spritesheet; `manifest`, `gif`, `frames` and `zip` may still be requested without `png`.

1. **PNG spritesheet** (`png`): one action produces a strip `<bundleId>-<action>.png` (`1 x frames`); two or more actions produce a grid `<bundleId>.png` (rows = actions in export order, columns = frame index, ragged cells empty background). Cells are `64 * scale` pixels separated by `padding` pixels, and `encodePng` writes RGBA8.
2. **Animated GIF** (`gif`): one `<bundleId>-<action>.gif` per action, `(64*scale) x (64*scale)`, frames scaled by nearest-neighbor integer replication, `delayMs = frame.durationMs`, `loop` is `infinite` when the action loops, otherwise `once`; `transparent` when the background is `transparent` (index `0` reserved, graphic control packed byte `0x09` = transparent + disposal `2` so old-position pixels clear), with literal background pixels otherwise.
3. **Per-frame PNG sequence** (`frames`): `<out>/<action>/<index>.png` with `index` zero-padded to 3 digits (`000`, `001`, ...), each `(64*scale)` square with the same background rule.
4. **Aseprite JSON** (`aseprite`): `<bundleId>.aseprite.json`, hash format:

```json
{ "frames": { "<action>/<index>.png": { "frame": { "x": 0, "y": 0, "w": 64, "h": 64 },
    "rotated": false, "trimmed": false, "spriteSourceSize": { "x": 0, "y": 0, "w": 64, "h": 64 },
    "sourceSize": { "w": 64, "h": 64 }, "duration": 140 } },
  "meta": { "image": "<sheet file name>", "format": "RGBA8888", "size": { "w": 256, "h": 64 },
    "scale": "1", "frameTags": [ { "name": "<action>", "from": 0, "to": 3, "direction": "forward", "repeat": "infinite" } ] } }
```

   Frame keys follow the per-frame file paths; `frame` rectangles are pixel rectangles in the sheet image in sheet coordinates (scaled); `from`/`to` are zero-based indices into the actual written `frames` list in export order (cumulative frame count, so ragged empty grid cells never consume an index); `repeat` is `infinite` when the action loops, otherwise `1`. Frames are listed in export order.

5. **TexturePacker/Phaser JSON** (`texturepacker`): `<bundleId>.texturepacker.json` = the Aseprite document plus `"animations": { "<action>": ["<action>/000.png", ...] }` and without `frameTags`; `meta.image`, `meta.size`, `meta.scale` identical.
6. **`pxs-gen/export-manifest/1`** (`manifest`): `<bundleId>.export.json`, written with `canonicalStringify`:

```json
{ "schema": "pxs-gen/export-manifest/1", "bundleId": "knight", "contentHash": "<compile contentHash>",
  "base": "humanoid-64", "actionLib": "2.0.0", "canvas": 64, "groundY": 50,
  "options": { "facing": "e", "hideEquipment": false, "scale": 1, "padding": 0, "background": "transparent",
    "actions": ["idle"], "extensions": [] },
  "sheet": { "file": "knight-idle.png", "layout": "strip", "width": 256, "height": 64 },
  "actions": [ { "id": "idle", "source": "preset", "loop": true,
    "frames": [ { "index": 0, "file": "idle/000.png", "durationMs": 300, "rect": { "x": 0, "y": 0, "w": 64, "h": 64 } } ] } ],
  "files": [ { "path": "idle/000.png", "bytes": 123, "sha256": "<hex>" } ] }
```

   `options.actions` is the effective action id list (after filtering); `options.extensions` lists file-extension ids only; `files` covers every written file except the manifest itself and the ZIP, sorted by `path`; `sheet` is `null` when `png` is not exported (requesting `aseprite`, `texturepacker` or `godot` includes the PNG sheet automatically, so `sheet` is then non-null and the sheet appears in `files`); `source` is `preset` or `extension`.

7. **Godot `SpriteFrames`** (`godot`): `<bundleId>.godot.tres`, UTF-8, LF newlines, `load_steps = 1 + frameCount + 1`:

```text
[gd_resource type="SpriteFrames" load_steps=6 format=3]

[ext_resource type="Texture2D" path="res://knight.png" id="1_sheet"]

[sub_resource type="AtlasTexture" id="AtlasTexture_idle_0"]
atlas = ExtResource("1_sheet")
region = Rect2(0, 0, 64, 64)

[resource]
animations = [{
"frames": [{
"duration": 300.0,
"texture": SubResource("AtlasTexture_idle_0")
}],
"loop": true,
"name": &"idle",
"speed": 1000.0
}]
```

   One `sub_resource` per frame in export order (`AtlasTexture_<action>_<index>`), `region` = the sheet rectangle, `duration` = `durationMs` written with one decimal, `speed` fixed `1000.0` so a frame lasts exactly `durationMs` milliseconds, `loop` from the action. `format = 3` (Godot 4).

8. **Viewer-ready ZIP** (`zip`): `<bundleId>.zip`, entries in this fixed order: `character.json` (the canonical source bundle, without file extensions), `extensions/<id>.json` for each file extension (canonical JSON, id-sorted), `export/manifest.json` (the manifest bytes, only when `manifest` is also exported). No directory entries. Writer: `packages/workspace/src/zip.ts` `encodeZip(entries: readonly { name: string; data: Uint8Array }[]): Uint8Array` — method `0` (stored), version needed `20`, general purpose flags `0`, DOS date/time `0x0021`/`0x0000` (1980-01-01 00:00:00), CRC-32 and sizes in both headers, no extra fields, no comments, ASCII names. The writer computes the full archive size including entry names, headers and EOCD before allocating or returning; archives exceeding `16 MiB` compressed or `64 MiB` expanded (the Viewer loader limits) throw `WorkspaceError('ZIP_TOO_LARGE', ...)` and no file is written. Viewer drop takes this ZIP or a source workspace directory containing `character.json` (a PNG-only export directory is not a character input).

---

## Guides and prompt templates

`pxs-gen guide --subject character --out <dir> [--bg transparent|#rrggbb]` derives all guide images and prompt text from `createHumanoid64WhiteboxBundle()`, `HUMANOID_64_BASE`, `SLOT_ANCHORS`, `BODY_GUIDE_SIZE`/`BODY_GUIDE_ORIGIN`, `GROUND_Y`, `REQUIRED_LAYER_POSES` and `SLOT_REGIONS`; no static guide assets are shipped. Defaults are subject `character`, background `transparent` and scale `4` (the scale option accepts `1..8`).

The command writes three PNGs and a prompt template:

1. `character-whitebox.png` — the whitebox base rendered at `idle` frame `0` (`64 * scale` square).
2. `character-slot-regions.png` — the whitebox dimmed to 50 %, each `SLOT_REGIONS` rectangle outlined in a distinct original color with the slot id drawn in a built-in 5x7 pixel font, and anchor crosses.
3. `character-anchor-grid.png` — the whitebox plus the 1-px cell grid, the `groundY = 50` line, the 32x32 body guide box at `[16, 18]` and `SLOT_ANCHORS` crosses.
4. `prompt-template.md` and `prompt-template.json` — the readable prompt and its canonical JSON object `{ "schema": "pxs-gen/prompt-template/1", "subject": "character", "text": "<markdown>" }`.

The prompt template uses a fixed structure with original text and no provider names: `Goal` (64x64 `pxs-gen/2.0` variant on `humanoid-64`), `Canvas and background` (64x64, `groundY 50`, transparent or solid key background, nearest-neighbor hard edges, no anti-aliasing), `Proportions` (3/4 right-facing chibi, body guide 32x32 at `[16, 18]`, standing height 24), `Slot regions` (the `SLOT_REGIONS` table), `Palette rules` (3-tone or 6-tone ramps with strictly increasing luma; one dominant ramp per slot; no gradients, no alpha), `Pose-variant matrix` (`REQUIRED_LAYER_POSES` per layer and the slots that can be supplied with `default` only), `Negative constraints` and `Output checklist`. Image generation happens outside core tools.

---

## PNG import

`pxs-gen import <dir|bundle.json> --parts <slot>=<png>[,...] [--poses <slot>:<variant>=<png>[,...]] [--id <character-id>] [--ramp 3|6] [--bg transparent|#rrggbb] [--name-ramp <slot>=<name>[,...]] [--fit] [--out <file>] [--write]` converts reference PNGs into a delta-only `pxs-gen/2.0` bundle.

- Inputs: one PNG per equipment slot via `--parts`, plus optional per-pose PNGs via `--poses <slot>:<variant>=<png>[,...]`. Each PNG is `64x64` or an integer multiple (`128`, `192` or `256`); larger images are rejected with `PNG_INVALID`.
- Background: `--bg transparent` (default) treats `alpha < 128` as background; `--bg #rrggbb` treats pixels within RGB Euclidean distance `<= 48` of the key color as background. With a key background, foreground pixels within distance `<= 96` of the key are removed as key-fringe suppression (two passes) before quantization; 4-connected foreground components with area `< 4` pixels are removed as speckles for both background modes.
- Deterministic pipeline per image: majority-vote downscale to 64x64 (ties resolve to the top-left sample), foreground cleanup, fixed-seed 16-color median-cut quantization, fit or alignment, slot crop, bounds extended as needed to include the slot anchor, and palette mapping. With `--fit` (`ImportOptions.fit`, default `false`), body-worn equipment slots (`hair`, `helmet`, `chest`, `arms_gear`, `legs_gear`) use the deterministic silhouette fit: 4-connected components with height `<= 2` px are discarded, the remaining silhouette is nearest-neighbor scaled to height `24` px (width proportional) using pixel-center sampling `src = min(srcLen - 1, floor((dst + 0.5) * srcLen / dstLen))` on both axes (an axis of target length `1` samples `floor((srcLen - 1) / 2)`), centered at `x = 32`, rested on bottom row `y = 49` (`groundY = 50`), and the `±2 px` alignment is skipped with no `IMPORT_DRIFT`. The remaining body-worn equipment slots (`weapon`, `offhand`, `cape`) keep the `±2 px` alignment even when `--fit` is true: alignment searches `dx, dy in [-2, 2]` maximizing IoU against `SLOT_REGIONS[slot]` (pose images align against the slot's `default` mask; a non-zero best shift reports `IMPORT_DRIFT`).
- Slot crop keeps only pixels inside `SLOT_REGIONS[slot]`; outside pixels count as `IMPORT_OVERFLOW` and are dropped. Overlap priority is `helmet`, `hair`, `chest`, `arms_gear`, `legs_gear`, `weapon`, `offhand`, `cape`, except inside the torso band (`y >= 34`, `x 26..37`) where `chest` owns pixels ahead of `helmet` and `hair`. When the supplied slot is `hair`, the face/eyes window (`x 29..36`, `y 30..34` inclusive) is cleared to background before bounds and palette mapping by default (`ImportOptions.preserveFace`, default `true`; `false` keeps those pixels). After ownership, the base rig's `protectedJoints` pixels (`[29,32]`, `[35,32]`, `[30,42]`, `[34,42]`) inside the slot region are cleared from every equipment crop (after out-of-region pixels are counted as `IMPORT_OVERFLOW`, and before bounds and palette mapping) so imported equipment never triggers `LAYER_CLIPPING`. An empty crop reports `IMPORT_EMPTY`.
- Palette mapping builds the ramp from the slot's dominant hue cluster: any color with `luma < 40` buckets into the dark/neutral bucket first regardless of saturation; otherwise saturated colors (`S >= 0.25`) bucket into twelve 30-degree hue sectors and remaining colors into the dark/neutral bucket. The largest pixel weight wins (ties by bucket index), and a dark-pixel majority (`luma < 40`, `> 50 %` of foreground pixels) selects and keeps the dark/neutral bucket. When the dark/neutral bucket is not chosen, dark outline pixels (`luma < 40`, including saturated same-hue ink) and skin-like outliers (`hue 15..50`, `S 0.25..0.75`, `luma > 120`) outside the chosen bucket are excluded. The `--ramp 3|6` ramp is taken from strictly increasing luma tiers at pixel-weighted quantiles of the remaining colors, with each weighted rank bounded by the previous pick and the last feasible tier (so skewed weights cannot skip or reject eligible tiers); fewer than `ramp` distinct luma tiers on the default image report `IMPORT_UNMAPPED` and skip the slot (no color is duplicated or synthesized). Supplied pose images map through that default slot ramp (`mapped.picked`) and may use any subset of its tones; poses have no independent ramp-eligibility check and never report `IMPORT_UNMAPPED` themselves.
- `SLOT_REGIONS` are inclusive canvas rectangles fixed for the closed equipment vocabulary:

| Slot | Region (inclusive x, y) |
| --- | --- |
| `helmet` | `20..44, 12..39` |
| `hair` | `21..43, 14..39` |
| `chest` | `23..40, 32..42` |
| `arms_gear` | `18..46, 36..45` |
| `legs_gear` | `23..40, 41..49` |
| `weapon` | `40..63, 12..49` |
| `offhand` | `0..21, 22..48` |
| `cape` | `8..25, 24..49` |

- Delta-only output: the bundle is a copy of the positional target's own base (`<dir>/character.json` for a workspace directory or the given `bundle.json`; `fixtures/starter-humanoid/character.json` is only an explicit example target inside a repo checkout, not a default) with `id` set to `--id` (default `<base-id>-variant`; at most 54 characters so derived part and ramp ids fit, longer ids fail `IMPORT_INPUT_INVALID` before conversion), and only the converted equipment slots written into `parts`, `equipment`, `palette.ramps` and `palette.slotRamps` (`<slot>_<characterId>` unless `--name-ramp` sets it). Emitted `helmet` parts carry `hidesHair: true` by default (`ImportOptions.hidesHair`, default `true`; `false` omits the flag). Body slots, `schemaVersion`, `base`, `actionLib`, `vfxParts`, `vfx`, `actionExtensions` and every body slot stay unchanged. Body slots in `--parts` report `SLOT_NOT_ALLOWED` and `ok: false`.
- Pose coverage is explicit-only: every supplied slot must provide every variant in `REQUIRED_LAYER_POSES` for its layer via `--poses` (for example `hair`, `helmet` and `chest` need only `default`; `cape` also needs `walk_a`, `walk_b`; `weapon` also needs `back_swing`, `follow`, `strike`, `thrust`, `upward`, `walk_a`, `walk_b`, `windup`). Missing variants report `POSE_COVERAGE_REQUIRED` and `ok: false`; no pose is derived, mirrored or copied from `default`. Pose grids map through the slot's default ramp (`mapped.picked`), so a pose may use a subset of the slot's ramp tones without an independent eligibility rejection.
- `ok` is true only when the only diagnostics are `IMPORT_DRIFT`/`IMPORT_OVERFLOW` warnings and at least one slot was emitted. `--out <file>` writes the canonical delta bundle JSON; `--write` checkpoints `before-import` and writes `<dir>/character.json` through the workspace transaction; with neither flag the command is a dry run. Stdout is `canonicalStringify({ ok, diagnostics, parts, written? })`; exit `0` when `ok`, `3` when `!ok`, `1` for usage errors and `2` for input errors.

---

## Action slicing

`pxs-gen guide --subject action --id <action-id> --name <text> --frames <n> --out <dir> [--loop] [--masks|--no-masks] [--bg transparent|#rrggbb]` writes `action-<id>-grid.png` (`frames * 256` × `256`, one whitebox `idle` frame 0 per cell with `SLOT_ANCHORS` crosses, cell borders and the ground line), `action-<id>-masks.png` (base `LayerGroup` silhouettes filled with the layer color key plus a legend row; emitted by default, `--no-masks` opts out) and a `pxs-gen/prompt-template/1` prompt that always includes the `Layer color key` section and asks for a color-coded mask sheet in its checklist as optional guidance for exact layer ownership; the `--mask` slice input itself is optional and the raw sprite sheet remains the documented default input contract. `slice` decomposes a matching raw spritesheet into a `pxs-action-ext/2.0` extension.

Input contracts for `pxs-gen slice <dir|bundle.json> --sheet <png> --id <action-id> --name <text> --frames <n> [--layout strip|grid] [--columns <n>] [--loop|--no-loop] [--duration <ms>] [--mask <png>] [--layer <group>=<png>[,...]] [--align 0..8] [--colors 4|8|16] [--pass 1|2|3] [--bg transparent|#rrggbb] [--out <file>] [--out-dir <dir>]`:

- Sprite sheet: width and height are multiples of `64` with the same scale `k` (`k x (frames * 64)` strip; `k x (rows * 64)` by `k x (columns * 64)` grid, read row-major). Defaults: `--layout strip`, `--columns <frames>`, `--loop`, `--duration 140`, `--align 2`, `--colors 16`.
- Color-mask input (`--mask`, optional; recommended when raw matching yields open-pose proposals or exact layer ownership is needed): a PNG with the same pixel dimensions as the sheet. Each pixel is assigned to the nearest layer key color within RGB distance `<= 48`; opaque pixels farther than `48` from every key report `MASK_AMBIGUOUS` and are background; `transparent` or `#000000` is background. Fixed keys: `cape #aa00ff`, `legs #ffff00`, `torso #00ffff`, `bust #ff00ff`, `head #ff8800`, `arms #00ff00`, `offhand #0000ff`, `weapon #ff0000`, `vfx #ffffff`.
- Layered input (`--layer <group>=<png>[,...]`): one sheet per `LayerGroup` with the same geometry as the sprite sheet; non-background pixels belong to that layer. Sprite and layered backgrounds follow `--bg` (`transparent` default, or `#rrggbb` with distance `<= 48`).

The refreshed cheapest falsifier on a real 4-frame AI-generated `wave` sheet with the final solver recorded minimum `manualRedrawShare` `0.4692` across passes 1–3 (`<= 0.5`; prior figure `0.5184210526315789 > 0.5`), so the raw sprite sheet (`--sheet`) is the documented default input contract; `--mask` color-coded mask input and `--layer` layered inputs are optional and recommended when raw matching yields `POSE_OUTSIDE_CLOSED_SET` proposals or exact layer ownership is needed. Raw multi-layer full-character sheets may emit proposals when a layer's silhouette is small relative to its remaining prior-support target. Each frame is downscaled to 64x64 by majority vote, aligned so the lowest foreground row lands on `y = 49` and the horizontal center on `x = 32` (`SLICE_DRIFT`), checked for border contact (`SLICE_OVERFLOW`) and emptiness (`SLICE_EMPTY`), and matched per layer against the closed 14 `PoseVariant` vocabulary and `LAYER_VARIANT_WHITELIST` within `dx`/`dy` bounds. Frame RGB is deterministically median-cut quantized to the selected `--colors` budget (`4`, `8` or `16`) for matching and color tie-breaking. Raw greedy ownership follows the step-3 order `cape, legs, torso, bust, head, arms, offhand, weapon, vfx`; each raw layer target `L = remaining ∩ priorSupport` (spatial union of that layer's allowed candidate silhouettes swept over the bounded alignment/transform offsets) is scored with harmonic `F1 = 2P / (|S| + |L|)` where `P = |S ∩ L|`; the coverage union includes every in-bounds pixel of each selected silhouette while ownership claims only `S ∩ L`, and final residuals are computed once from union coverage versus the aligned sprite foreground (`unexplained` = sprite pixels not covered, `missing` = covered pixels outside the sprite). A layer/frame with at least `16` pixels and best F1 `< 0.5` reports `POSE_OUTSIDE_CLOSED_SET`. `manualRedrawShare = sum(unexplained + missing) / sum(target)`. Pass `1` uses `--align`/`--colors`; pass `2` forces align `4`; pass `3` forces align `8` and colors `8`.

Closed-pose output at `--out <file>` is `{ schemaVersion: 'pxs-action-ext/2.0', id, name, loop, frames: [{ durationMs, layers: { <group>: { variant?, dx?, dy?, hidden? } } }], layers }` with default-valued fields omitted, passing `validateActionExtension(ext, { presetIds: PRESET_ACTION_IDS })`; exit codes are `0` extension emitted, `3` proposal required or sheet unusable, `1` usage and `2` input errors (`SHEET_INVALID`, `INPUT_INVALID`, `OUTPUT_PATH_REFUSED`).

Open-pose output is a `pxs-action-ext-proposal/1` PR-contribution draft, never a `pxs-action-ext/2.0` document:

```json
{ "schema": "pxs-action-ext-proposal/1", "actionId": "wave", "name": "Wave", "frameCount": 4, "loop": false,
  "durationMs": 140, "basedOnBundle": "starter-humanoid",
  "openPoses": [ { "layer": "arms", "frames": [1, 2], "samplePrefix": "open-poses/arms" } ],
  "frames": [ { "durationMs": 140, "layers": { "arms": { "variant": "arms_open_1", "dx": 0, "dy": -2 } } } ],
  "requiredChanges": [ "packages/protocol/src/v2/constants.ts POSE_VARIANTS", "packages/protocol/src/v2/poses.ts REQUIRED_LAYER_POSES",
    "packages/protocol/src/v2/validate.ts LAYER_VARIANT_WHITELIST", "packages/protocol/src/v2/base.ts part poses",
    "packages/protocol/src/v2/actions.ts", "docs/protocol-v2.md", "scripts/verify-v2-docs.ts POSE_VARIANTS" ] }
```

- `frameCount` carries the frame count and `frames` carries the per-frame layer array (the prose example above keeps both facts without duplicate JSON keys).
- Open-pose frames use placeholder variant ids `<layer>_open_<k>` (`k` = occurrence order per layer); `validateActionExtension` rejects the proposal on those placeholder variant ids only, so it can never be attached as an extension.
- `--out-dir <dir>` defaults to `./pxs-action-proposals/<action-id>/` under the cwd and writes `<action-id>.proposal.json`, `open-poses/<layer>-<frame>.png` (64x64 RGBA of that layer's pixels) and `README.md` (PR title, motion brief, open-pose table with image links, `requiredChanges` list and the note that `actionLib: "2.0.0"` changes only through this reviewed PR). `--out-dir` inside `packages/` or `fixtures/` is refused with `OUTPUT_PATH_REFUSED`. Slicing never writes `packages/**`, `fixtures/**`, workspace `character.json` or `.pxs-gen`.
- Output guards resolve real destination paths and repository roots independently of cwd: destinations inside `packages/**` or `fixtures/**`, any `.pxs-gen` path segment, input-bundle aliases, symlinked targets resolving into protected files, and `--out-dir .` are refused with `OUTPUT_PATH_REFUSED`; an unknown `--layer` group is an exit `2` `INPUT_INVALID` input error. Proposal `README.md` starts with the generated marker `<!-- pxs-action-proposal -->` and re-runs into a prior proposal directory are allowed only when existing proposal artifacts match that marker or schema `pxs-action-ext-proposal/1`; closed `--out` overwrites only an existing prior slice `pxs-action-ext/2.0` or proposal JSON, never unrelated files.

---

## 12. Viewer Contract

`pxs-gen preview [--port <n>] [--dist <dir>]` serves the static Viewer from the CLI package. The server binds loopback only, serves only static GET/HEAD files (`/`, `/assets/*`, `/vendor/{protocol,pixel,runtime,render-canvas2d}/*`, and `/favicon.ico` answered `204 No Content`), rejects cross-site origins/hosts, and exposes no workspace, upload or token API. Character data stays in the browser.

### Built-in showcase and drop workflow

1. Start `pxs-gen preview` and open the printed loopback URL. The Viewer loads `SHOWCASE_ENTRIES[0]` (`humanoid-64`, label `Whitebox`) with `source: 'showcase'`, plays `idle` immediately and reports `#status` `Loaded`.
2. Use the Showcase switcher to load any built-in entry the same way: `humanoid-64` (Whitebox), `starter-humanoid` (Starter), `knight`, `mage`, `rogue`, `engineer` and `archer`. Pending extensions stay attached.
3. Drop or choose a character input to replace the showcase entry (`source: 'file' | 'folder' | 'zip'`):
   - a `pxs-gen/2.0` JSON file (`character.json`/`bundle.json` or any `.json` bundle),
   - a folder containing `character.json` or `bundle.json`, or
   - a ZIP archive with `character.json` or `bundle.json` at its root (16 MiB compressed and 64 MiB expanded limits; duplicate root bundle files are rejected).
4. Optionally add `pxs-action-ext/2.0` action extension JSON files, up to 8 per load; extensions can be queued before loading the character or merged after. Invalid character or extension drops show a plain-language toast for 4 seconds (`That file isn't a pxs-gen/2.0 character. Drop a character JSON, folder or ZIP.` / `That extension couldn't be loaded. The current character is unchanged.`), keep the previous character loaded, and route details only to the diagnostics channel. Files are never uploaded.

### Viewer controls

- **Stage** — one 64×64 stage canvas scaled by zoom with `image-rendering: pixelated`; Zoom selector `4x`, `6x`, `8x`; Facing selector `Right` (`e`) and `Left` (`w`, mirrored recompile).
- **Action Deck** — grouped under `Locomotion`, `Combat`, `Reactions` and `Extensions` (non-preset ids sorted); all 28 presets in constant order plus validated extension actions. Selected actions set `aria-pressed`; Play/Pause toggle, Step, Restart and Speed `0.25x`, `0.5x`, `1x`, `2x`.
- **Whitebox compare** — `Off`, `Onion-skin` (`onion-skin`, half-alpha base composite), `Side-by-side` (`side-by-side`, two 64×64 frames).
- **Guides** — `Grid` (8 px strong lines), `Ground` (horizontal line at `y = 50`), `Body` (32×32 body guide at `[16, 18]`).
- **Slot try-on** — one checkbox per body slot (5), equipment slot (8) and `vfx` (1), 14 toggles total, plus a `Whitebox` toggle for `hideEquipment`; a slot not supplied by the loaded bundle renders `disabled` with `title="Not present on this character"`; toggling recompiles the displayed character.
- **No table walls** — the human UI does not display `V2_*` codes, `POSE_MISSING`, JSON Pointers, stack traces, pose-coverage tables, an overflow guide, or a QA panel; machine details live in the diagnostics channel below.

### Machine diagnostics channel

Both channels are republished after every load, extension attach and slot toggle and contain identical canonical JSON:

- `window.__PXS_VIEWER_DIAGNOSTICS__` is a deep-frozen object.
- The hidden `<script id="pxs-viewer-diagnostics" type="application/json">` last body child's text is `canonicalStringify(report)`.

The report schema is `pxs-gen/viewer-diagnostics/1` with fields `schema`, `bundleId`, `contentHash`, `actionLib`, `source` (`showcase | file | folder | zip | null`), `extensions`, `actionCount` (compiled presets plus extensions), `frameCount`, `brokenActions`, `errorCount`, `warningCount`, `poseMissingCount`, `overflowCount`, `loadMs`, and `perAction` mapping each action id to `{ frameCount, uniqueFrameHashes, errors, warnings, codes }`. `uniqueFrameHashes` counts distinct `hashBytes(frame.rgba)` hashes; counts and `codes` follow the fidelity QA report below.

### Fidelity QA scripts

- `node scripts/qa-fidelity.ts --bundle <whitebox | file.json | dir> [--bundle ...] [--facing e|w] [--out <dir>] [--json <file>] [--sheets id,id,...] [--gifs id,id,...] [--strict]` compiles one or more bundles (including the `whitebox` alias backed by `createHumanoid64WhiteboxBundle()`) and emits a canonical `pxs-gen/qa/1` report with per-bundle `contentHash`, `actionLib`, `actionCount`, `frameCount`, `brokenActions`, `errorCount`, `warningCount`, `poseMissingCount`, `overflowCount` and `perAction` counts. With `--out`, it writes deterministic `contact-sheet-<bundleId>-<action>.png` and `<bundleId>-<action>.gif` files for `--sheets`/`--gifs`. `--strict` exits `1` when any bundle has errors, `POSE_MISSING`, overflow or fewer than 2 unique frame hashes on any of the 28 preset actions; usage/input errors exit `2`; otherwise exit `0`.
- `node scripts/qa-viewer.ts --dist packages/viewer/dist --out <dir> [--chrome <path>] [--port <n>] [--showcase-only] [--character <file>] [--extension <file>]` starts the loopback static server and drives a headless Chrome session through the showcase switcher, zoom, facing, compare, guides, slot toggle, invalid-drop toast, extension load and bad-extension toast scenarios. It writes `console-network.json` (`consoleErrors`, `pageErrors`, `httpErrors`), `viewer-diagnostics.json` (`window`, `script`, `equal` comparing both channels), UI screenshots and action-frame captures, and exits `0` only when console/page/network errors are empty, diagnostics channels are equal and the page stays within the scroll-height gate. Optional `--showcase-only` runs only the showcase-switcher scenarios over the six non-Whitebox entries, writes `ui-<bundleId>.png` screenshots instead of the full UI/action-frame set, and records the diagnostics report of the final switched entry. Optional `--character <file>` and `--extension <file>` replace the default `fixtures/starter-humanoid/character.json` and `packages/viewer/test/fixtures/wave.json` inputs; the starter-id check reads `id` from the given character file and the final diagnostics snapshot records that character plus the given extension.

---

## 13. Verified Example Bundles

Six original MIT-licensed delta bundles ship with `actionLib: "2.0.0"`: the starter fixture and five example characters.

| Character | Bundle | Showcase |
| :--- | :--- | :--- |
| Starter | `fixtures/starter-humanoid/character.json` | `docs/assets/showcase-starter-humanoid.png`, `docs/assets/showcase-starter-humanoid-idle.gif` |
| Knight | `examples/characters/knight/character.json` | `docs/assets/showcase-knight.png`, `docs/assets/showcase-knight-idle.gif` |
| Mage | `examples/characters/mage/character.json` | `docs/assets/showcase-mage.png`, `docs/assets/showcase-mage-idle.gif` |
| Rogue | `examples/characters/rogue/character.json` | `docs/assets/showcase-rogue.png`, `docs/assets/showcase-rogue-idle.gif` |
| Engineer | `examples/characters/engineer/character.json` | `docs/assets/showcase-engineer.png`, `docs/assets/showcase-engineer-idle.gif` |
| Archer | `examples/characters/archer/character.json` | `docs/assets/showcase-archer.png`, `docs/assets/showcase-archer-idle.gif` |

All six bundles were checked with the batch fidelity gate (`node scripts/qa-fidelity.ts --strict` over the six `--bundle` paths) against `pxs-gen/qa/1`:

| Character | Content hash | Actions | Frames | Errors | Warnings | POSE_MISSING | Overflow | Min unique frame hashes |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Starter | `1699de43194a3311` | 28 | 110 | 0 | 0 | 0 | 0 | 2 |
| Knight | `acfb858419f8b9b9` | 28 | 110 | 0 | 0 | 0 | 0 | 2 |
| Mage | `4f001270c5d2552c` | 28 | 110 | 0 | 0 | 0 | 0 | 2 |
| Rogue | `3878332bf2923a6b` | 28 | 110 | 0 | 0 | 0 | 0 | 2 |
| Engineer | `27825a85f2fc4f06` | 28 | 110 | 0 | 0 | 0 | 0 | 2 |
| Archer | `7c7fe7efe0ac05cc` | 28 | 110 | 0 | 0 | 0 | 0 | 2 |

Each bundle provides all five body parts, per-part pose rasters matching `REQUIRED_LAYER_POSES`, 3-tone or 6-tone ramps with declared `materials` and symbol bindings, its own `LICENSE-MANIFEST.json` (`pxs-gen/license-manifest/1`, `sourceKind: "original"`, `license: "MIT"`, SHA-256 of `character.json`; the starter keeps its `source: "fresh"` wording), and compiles all 28 preset actions deterministically with pairwise-distinct idle frame 0 hashes across the six bundles (asserted by `examples/characters/archetypes.test.ts`). Showcase images are regenerated deterministically from these bundles with `compileV2Character` + `drawFrame` by `node scripts/render-v2-showcase.ts --all --out docs/assets`; the six-character hero is `1536×320`, and `docs/assets/showcase-provenance.json` records `characters[]` bundle/PNG/GIF paths, SHA-256 hashes, frame counts, canvas dimensions and the hero digest.

Related guides: [README](../README.md), [Releasing](./releasing.md), [Agent Skill](../skills/pxs-character-gen/SKILL.md), [Action Skill](../skills/pxs-action-create/SKILL.md).
