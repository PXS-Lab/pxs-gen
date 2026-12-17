# pxs-gen/2.0 Protocol and Public Contract

This guide documents the shipped `pxs-gen/2.0` public contract: fixed 64×64 pixel characters on the immutable `humanoid-64` base, the locked `2.0.0` action library, delta-only bundles, typed action extensions, deterministic compilation, playback, rendering, the eight-command CLI, the seven-tool MCP server, and the static browser Viewer.

The 2.0 contract is Pixel-only and fixed-size. Character bundles contain inline raster data and palette references; they never define rig geometry, sockets, anchors, default actions or clip arrays.

---

## 1. Fixed Contract

| Item | Value |
| :--- | :--- |
| Bundle schema | `pxs-gen/2.0` |
| Action extension schema | `pxs-action-ext/2.0` |
| Canvas | fixed `64×64` RGBA |
| Ground line | `groundY = 50` |
| Base | immutable `humanoid-64` (version `1`) |
| Action library | locked `actionLib: "2.0.0"` (`humanoid-64-actions@2.0.0`) |
| Body guide | 32×32 at origin `[16, 18]` |
| Standing height | 24 px |
| Preset actions | 28 (`PRESET_ACTION_IDS`) |
| Build artifact schema | `pxs-gen/build/2.0` |
| Spatial manifest schema | `pxs-gen/spatial-manifest/2.0` |

Constants are exported from `pxs-gen/protocol`: `V2_SCHEMA_VERSION`, `V2_ACTION_EXTENSION_SCHEMA_VERSION`, `CANVAS_SIZE`, `GROUND_Y`, `BASE_ID`, `ACTION_LIB_VERSION`, `ACTION_LIB_ID`, `BODY_GUIDE_SIZE`, `BODY_GUIDE_ORIGIN`, `BODY_SLOTS`, `EQUIPMENT_SLOTS`, `LAYER_GROUPS`, `POSE_VARIANTS`, `PRESET_ACTION_IDS`, `GENERIC_VFX_IDS`, `SLOT_ANCHORS`, `COMPOSITOR_PASSES`, `HUMANOID_64_BASE`, `ACTION_LIBRARY`.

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
    "slotRamps": { "head": "skin", "torso": "primary", "legs": "primary", "helmet": "primary" },
    "outline": "classic_ink",
    "ink": "#181c28"
  },
  "parts": {
    "helmet": {
      "id": "knight-helm",
      "slot": "helmet",
      "raster": {
        "default": { "grid": ["..3333..", ".311113."], "anchor": [4, 1] }
      }
    }
  },
  "equipment": { "helmet": "knight-helm" }
}
```

### Top-level fields

Closed field set: `schemaVersion`, `id`, `base`, `actionLib`, `palette`, `parts`, `equipment`, and optional `vfxParts`, `vfx`, `actionExtensions`. Unknown fields are rejected with `V2_FIELD_FORBIDDEN`.

- `id` must match `^[a-z0-9][a-z0-9_.-]{0,63}$`.
- `schemaVersion` must equal `pxs-gen/2.0`; `base` must equal `humanoid-64`; `actionLib` must equal `2.0.0`.
- Delta semantics: omitted body slots (`parts`), equipment parts, pose rasters and VFX fall back to the immutable `humanoid-64` base and the locked action library. Equipment is rendered only when `parts[slot]` has the same `id` referenced by `equipment[slot]`.
- The bundle must be acyclic JSON objects/arrays. The Viewer input loaders reject duplicate JSON keys; CLI/MCP and programmatic callers parse bundle JSON with standard `JSON.parse` semantics.

### Palette

`palette` requires `ramps`, `slotRamps`, `outline`, `ink`; optional `vfxRamps`.

- `ramps`: at most 16 user ramps with id matching `^[a-z0-9][a-z0-9_.-]{0,63}$`. Reserved base ramp names `body_primary`, `body_shadow`, `body_skin`, `body_skin_shadow` cannot be replaced. Each ramp holds 1–8 colors in `#rrggbb` form (no alpha).
- `slotRamps`: maps character slots (`head`, `torso`, `bust`, `arms`, `legs` and equipment slots) to a ramp name from `ramps` or the base default ramps.
- `vfxRamps`: maps a `GENERIC_VFX_IDS` entry to a ramp name; required for every supplied VFX part.
- `outline`: `classic_ink` or `sel_out_unified`.
- `ink`: outline color in `#rrggbb` form.

### Slots, layers, anchors

Body slots (5): `head`, `torso`, `bust`, `arms`, `legs`.

Equipment slots (8): `hair`, `helmet`, `chest`, `arms_gear`, `legs_gear`, `cape`, `weapon`, `offhand`. VFX parts use the `vfx` slot.

Layer groups (9): `cape`, `legs`, `torso`, `bust`, `head`, `arms`, `offhand`, `weapon`, `vfx`.

Compositor passes (10, back to front): `cape`, `body_merged`, `legs_gear`, `chest`, `vfx`, `weapon`, `arms_merged`, `head_hair_merged`, `helmet`, `offhand`.

Frozen slot anchors (`SLOT_ANCHORS`, relative to the canvas center/ground): `cape [0,-12]`, `legs [0,-5]`, `torso [0,-10]`, `bust [0,-10]`, `arms [0,-10]`, `head [0,-15]`, `hair [0,-15]`, `helmet [0,-15]`, `chest [0,-10]`, `arms_gear [0,-10]`, `legs_gear [0,-5]`, `offhand [-6,-9]`, `weapon [6,-9]`, `vfx [6,-11]`.

### Poses and fallback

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

Each part raster has a required `default` pose raster and optional `poses` entries limited to the 14 pose ids. Unsupplied poses fall back within the part, then to the base part, then to the locked action library.

---

## 3. Parts and Rasters

A supplied part record allows only `id`, `slot`, `raster`, and optional `hidesSlots`, `attackOnly`, `vfxId`.

- `id`: `^[a-z0-9][a-z0-9_.-]{0,63}$`, unique across all character and VFX parts.
- `slot`: must equal the containing key (`parts` key or `vfxParts` key slot `vfx`).
- `raster`: `{ default: PoseRaster, poses?: Partial<Record<PoseVariant, PoseRaster>> }`; each `PoseRaster` is `{ grid: string[], anchor: [x, y] }`.
- `grid` is a rectangular array of strings using `.` or space for transparent pixels and digits `1`–`8` for palette ramp indices. Each symbol must not exceed the mapped ramp length.
- Grid width/height limit: 32 px for most slots; 64 px for `vfx`, `cape`, `weapon` and `offhand` (and never above the 64×64 canvas).
- `anchor`: two integers with `0 <= x < grid width` and `0 <= y < grid height`.
- Every supplied part slot requires `palette.slotRamps[slot]` (or `palette.vfxRamps[vfxId]` for VFX).
- `hidesSlots` is allowed only on `helmet`; the only supported entry is `"hair"`.
- `attackOnly` is a boolean allowed only on `weapon`; attack-only parts render only in attack-tagged preset actions and in custom action extensions.
- `vfxId` is required on VFX parts and forbidden elsewhere; it must be one of the 14 generic VFX ids: `vfx_slash_after`, `vfx_slash_arc`, `vfx_heavy_smash`, `vfx_arrow_shot`, `vfx_cast_charge`, `vfx_cast_burst`, `vfx_punch_burst`, `vfx_lance_thrust`, `vfx_dual_cross`, `vfx_sprint_legs`, `vfx_sprint_wind`, `vfx_roll_ball`, `vfx_skid_dust`, `vfx_exhaust_sweat`.

Maps and limits:

- `parts`: at most 32 character parts; keys must be known body/equipment slots.
- `vfxParts`: at most 14 parts; key must equal `part.id`; each `vfxId` may be mapped once.
- `equipment`: each entry must resolve to a supplied `parts[slot]` part with equal `id` and `slot`.
- `vfx`: each `vfx[vfxId]` must resolve to a `vfxParts` entry whose `vfxId` matches; every supplied VFX part must be mapped.
- Combined `equipment` + `vfx` map entries: at most 64.

---

## 4. Preset Action Library (28 Actions)

`ACTION_LIBRARY` on `actionLib: "2.0.0"` exposes 28 immutable preset actions. Each action defines `id`, `name`, `loop`, `tags`, `vfx`, and ordered frames `{ durationMs, layers }`, where `layers` maps layer groups to transforms `{ dx?, dy?, variant?, hidden?, partOverride? }`.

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

VFX parts attached through `vfxParts`/`vfx` render only for the preset actions whose `vfx` list names that generic VFX id. Custom action extensions render every mapped VFX part they reference through their `layers` selection.

---

## 5. Action Extensions (`pxs-action-ext/2.0`)

Bundles may attach up to 8 custom actions in `actionExtensions`. Each extension allows only `schemaVersion`, `id`, `name`, `loop`, `frames`, and optional `layers`.

- `schemaVersion`: `pxs-action-ext/2.0`.
- `id`: same id pattern; must not duplicate a preset id or an earlier extension id (`V2_ACTION_DUPLICATE`).
- `name`: string; `loop`: boolean.
- `frames`: non-empty array of at most 256 frames. Each frame allows only `durationMs` and `layers`:
  - `durationMs`: integer 1–1000.
  - `layers`: object mapping layer groups to transforms `{ dx?, dy?, variant?, hidden?, partOverride? }`; `dx` is an integer -20..9, `dy` is an integer -6..10, `variant` is one of the 14 closed pose variants, and `partOverride` is legal only on the `vfx` layer.
- `layers`: optional array of distinct `LayerGroup` values; defaults to all 9 layer groups in compositor order.

Extensions are validated by `validateActionExtension` and also when compiled/loaded; compiled action ordering is the 28 presets in constant order followed by extension ids sorted lexicographically.

---

## 6. Validation and Diagnostics

`validateV2Bundle(input)` returns `{ ok, issues }` with sorted, deduplicated `V2Issue` entries `{ code, severity, path, message }` where `path` is a JSON Pointer. Issue codes:

`V2_SCHEMA_REQUIRED`, `V2_SCHEMA_UNSUPPORTED`, `V2_BASE_UNKNOWN`, `V2_ACTIONLIB_UNSUPPORTED`, `V2_FIELD_FORBIDDEN`, `V2_FIELD_MISSING`, `V2_ID_INVALID`, `V2_LIMIT_EXCEEDED`, `V2_SLOT_UNKNOWN`, `V2_PART_SLOT_MISMATCH`, `V2_PART_UNRESOLVED`, `V2_PART_DUPLICATE`, `V2_RASTER_INVALID`, `V2_ANCHOR_INVALID`, `V2_PALETTE_INVALID`, `V2_HIDE_INVALID`, `V2_VFX_UNKNOWN`, `V2_POSE_UNKNOWN`, `V2_ACTION_DUPLICATE`, `V2_ACTION_INVALID`, `V2_FRAME_INVALID`, `V2_LAYER_UNKNOWN`, `V2_POSE_MISSING`.

`compileV2Bundle(bundle, options)` / `compileV2Character(bundle, options)` throw `V2ValidationError` when shape validation fails. Options are `{ facing?: 'e' | 'w', hideEquipment?: boolean }`. Compilation is deterministic and derives `contentHash` from the canonicalized bundle (with empty `vfxParts`/`vfx`/`actionExtensions` normalized), `facing` and `hideEquipment`.

`V2Character` exposes `contentHash`, `baseId`, `actionLib`, `canvas: 64`, `groundY: 50`, `frames` (per action `{ loop, frames }`), `diagnostics` and `poseCoverage`. Each `V2Frame` is `{ actionId, frameIndex, width: 64, height: 64, durationMs, rgba }`.

Structural diagnostic codes (`StructuralDiagnostic` `{ code, severity, actionId, frameIndex, path, details }`):

| Code | Severity | Meaning |
| :--- | :--- | :--- |
| `POSE_MISSING` | warning | A part resolved a requested pose through fallback instead of an exact raster. |
| `ANCHOR_DRIFT` | error | A supplied body part default anchor differs by at least 2 px from the frozen base anchor. |
| `EDGE_OVERFLOW` | error | A composed raster cell falls outside the 64×64 canvas. |
| `LAYER_CLIPPING` | error | An equipment/VFX cell overlaps a protected joint (`shoulder_l`, `shoulder_r`, `hip_l`, `hip_r`) on a forbidden layer (`cape`, `weapon`, `offhand`, `vfx`) or on a conditional layer (`torso`, `arms`, `legs`) where the matching body slot does not cover that point. |
| `DETACHED_LIMB` | error | A joint endpoint of the frozen joint adjacency graph lacks opaque pixels/neighbors, or connected joints are unreachable in the composed alpha. |
| `EMPTY_FRAME` | error | A compiled frame contains no opaque pixels. |

`validateWorkspaceBundle(bundle, { strict })` runs shape validation and, with `strict: true`, adds compiled structural errors (excluding warnings).

---

## 7. Build Artifact and Spatial Manifest

### Build artifact (`pxs-gen/build/2.0`)

`writeBuild(workspace, outDir)` writes canonical `character.json` and `character.build.json`:

- `schema: "pxs-gen/build/2.0"`, `baseId`, `actionLib`, `contentHash`, `canvas: 64`, `groundY: 50`, `facing`, `hideEquipment`.
- `frames`: map of action id to `{ loop, frames }`; each frame stores `actionId`, `frameIndex`, `width: 64`, `height: 64`, `durationMs`, and base64 RGBA bytes.
- `diagnostics`: full structural diagnostics array.

`readBuild(path)` verifies the artifact shape, diagnostic codes and 64×64 base64 frame payloads.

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
| `pxs-gen/protocol` | `validateV2Bundle`, `validateActionExtension`, `resolvePose`, `resolveV2Bundle`, `HUMANOID_64_BASE`, `ACTION_LIBRARY`, protocol constants/types, `canonicalStringify`, `canonicalHash`, schema-version constants |
| `pxs-gen/pixel` | `compileV2Bundle`, `compileV2Character`, `diagnoseV2Character`, `V2Character`, `V2Frame`, `V2ActionFrames`, `V2CompileOptions`, `StructuralDiagnostic`, `PoseCoverage` |
| `pxs-gen/runtime` | `createV2Playback`, `V2Runtime`, `V2PlaybackSample` |
| `pxs-gen/render-canvas2d` | `drawFrame`, `drawFrameComposite`, `CharacterController`, `definePxsCharacter`, `PixelDrawingContext`, `ControllerOptions`, `FrameScheduler` |

---

## 10. CLI Contract (8 Commands)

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
```

- `init`: creates a workspace in an empty/new directory from the single built-in template `humanoid-64` (bundle id `starter-humanoid`) with initial `checkpoint-1` named `init` at revision 1. Unknown templates return `TEMPLATE_UNKNOWN`; non-empty directories return `INIT_DIR_NOT_EMPTY`.
- `validate`: prints `{ ok, issues }`; exit 0 when clean, 3 on validation errors. `--strict` also reports compiled structural errors.
- `render`: renders one deterministic logical 64×64 action frame to `--out` PNG at the default scale 4 (256×256 pixels; the workspace `renderPreview` API accepts other scale values) and prints the `pxs-gen/spatial-manifest/2.0` manifest JSON.
- `build`: writes canonical `character.json` and `character.build.json` to `--out`.
- `checkpoint`: snapshots tracked `character.json` under a new id `checkpoint-<newRevision>` whose `revision` equals the bumped workspace revision (after `init` at revision 1 with `checkpoint-1`, the first explicit checkpoint creates revision 2 / `checkpoint-2`); existing checkpoint files are never overwritten (`CHECKPOINT_FAILED`). Prints `{ id, name, revision, files }`.
- `undo`: restores only the latest checkpoint as a new revision without modifying checkpoint metadata, and prints the mutation result. The CLI `undo <dir>` command accepts no checkpoint id; to restore a named checkpoint use MCP `pxs_undo { workspace, checkpointId }` or `CharacterWorkspace.undo(id)` through `@pxs-gen/workspace`.
- `simulate`: requires exactly one of `--bundle <file>` or `--workspace <dir>` and positive `--ticks`; prints `{ characterId, contentHash, actionId, ticks, dtMs, speed, facing, samples, transitions }`. `--dt` defaults to 16 ms, `--speed` to `1`, `--facing` to `e`, `--action` to `idle`. `--seed` accepts a finite number; playback is deterministic and consumes no randomness. `--strict` validates with compiler diagnostics before simulating.
- `preview`: serves the static Viewer page on loopback (`http://127.0.0.1:<port>/`, default port 4173) and shuts down cleanly on SIGINT/SIGTERM. `--dist` overrides the built vendor directory.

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
```

Exit codes: `0` success; `1` usage error; `2` malformed input/workspace; `3` validation failure; `4` other workspace errors. Unknown commands or flags return a usage error.

---

## 11. MCP Contract (7 Tools)

`@pxs-gen/mcp` exposes exactly seven tools over stdio JSON-RPC. Every tool requires an absolute `workspace` path and rejects unknown fields.

| Tool | Arguments | Behavior |
| :--- | :--- | :--- |
| `pxs_init` | `workspace`, optional `template` (default `humanoid-64`) | Create a workspace from `humanoid-64`; returns path, template, revision, checkpoints. |
| `pxs_validate` | `workspace`, optional `strict` boolean | Return `{ ok, issues }`; strict includes compiled structural errors. |
| `pxs_render` | `workspace`, `action`, `frame` (non-negative integer), `out` | Render one frame PNG to `out` (relative to workspace or absolute) and return `{ manifest, pngPath }`. |
| `pxs_build` | `workspace`, `out` | Write canonical source and `pxs-gen/build/2.0` artifact; returns `{ source, build }`. |
| `pxs_checkpoint` | `workspace`, `message` | Snapshot `character.json`; returns checkpoint metadata. |
| `pxs_undo` | `workspace`, optional `checkpointId` | Restore latest or named checkpoint as a new revision. |
| `pxs_preview` | `workspace`, optional `action` (default `idle`), optional `frame` (default `0`) | Read-only frame preview; writes no files. A standalone directory containing only `character.json` previews at revision 1 and does not create `.pxs-gen`; otherwise it reads revision metadata, checks the pending commit journal, and returns `{ width, height, manifest, pngBase64 }`; a pending commit journal returns `RECOVERY_REQUIRED` without recovering. |

`pxs_preview` is strictly read-only: it writes no files and operates on a directory containing `character.json` (with or without existing `.pxs-gen` state). For a standalone directory containing only `character.json`, it uses revision 1 and does not create `.pxs-gen`; when `.pxs-gen/revision.json` exists, it reads revision metadata (and reports that revision) and checks the pending commit journal. If a pending commit journal exists it fails with `RECOVERY_REQUIRED` and leaves the journal untouched without recovering; open the workspace with a mutating CLI/MCP workspace command (for example `pxs-gen validate` or `pxs_validate`) to recover. `pxs_preview` does not start a web server; the static browser Viewer is launched only with `pxs-gen preview`.

---

## 12. Viewer Contract

`pxs-gen preview [--port <n>] [--dist <dir>]` serves the static Viewer from the CLI package. The server binds loopback only, serves only static GET/HEAD files (`/`, `/assets/*`, `/vendor/{protocol,pixel,runtime,render-canvas2d}/*`), rejects cross-site origins/hosts, and exposes no workspace, upload or token API. Character data stays in the browser.

### Drop and CLI workflow

1. Start `pxs-gen preview` and open the printed loopback URL.
2. Drop or choose a character input:
   - a `pxs-gen/2.0` JSON file (`character.json`/`bundle.json` or any `.json` file containing the bundle),
   - a folder containing `character.json` or `bundle.json`, or
   - a ZIP archive with `character.json` or `bundle.json` at its root (16 MiB compressed and 64 MiB expanded limits; duplicate root bundle files are rejected).
3. Optionally add action extension JSON files (`pxs-action-ext/2.0`), up to 8 per load; extensions can be queued before loading the character or merged after.
4. Invalid bundles/extensions show validation errors and diagnostics in the page; files are never uploaded.

### Viewer controls and diagnostics

- Action Deck: all 28 presets in constant order plus validated extension actions sorted by id.
- Play/Pause, Step, Restart, speed selector (`0.25x`, `0.5x`, `1x`, `2x`).
- Whitebox comparison selector: `Off`, `onion-skin` (half-alpha base composite), `side-by-side` (two 64×64 frames).
- Guides: `Grid`, `Body guide` (32×32 at `[16,18]`), and `Overflow` (marks out-of-canvas cells with a persistent badge).
- Slot try-on toggles for body slots (5), equipment slots (8), and VFX (1) — 14 toggles total; toggling recompiles the displayed character.
- `Run auto-cycle` executes every action frame in the deck and fills the QA report (`ok`, per-action frame checks and broken flags).
- Diagnostics table lists every structural diagnostic with code, action, frame and JSON Pointer; Pose coverage lists requested/resolved poses, fallback source and part ids.

---

## 13. Verified Example Bundles

Five original MIT-licensed archetype delta bundles ship in `examples/characters/`:

| Archetype | Bundle | Showcase |
| :--- | :--- | :--- |
| Knight | `examples/characters/knight/character.json` | `docs/assets/showcase-knight.png`, `docs/assets/showcase-knight-idle.gif` |
| Mage | `examples/characters/mage/character.json` | `docs/assets/showcase-mage.png`, `docs/assets/showcase-mage-idle.gif` |
| Rogue | `examples/characters/rogue/character.json` | `docs/assets/showcase-rogue.png`, `docs/assets/showcase-rogue-idle.gif` |
| Engineer | `examples/characters/engineer/character.json` | `docs/assets/showcase-engineer.png`, `docs/assets/showcase-engineer-idle.gif` |
| Archer | `examples/characters/archer/character.json` | `docs/assets/showcase-archer.png`, `docs/assets/showcase-archer-idle.gif` |

Each bundle validates with `actionLib: "2.0.0"`, compiles all 28 preset actions deterministically, carries its own `LICENSE-MANIFEST.json`, and was verified in the accepted Viewer with `0/28` structural breaks, zero overflow frames, first-drop pass, and independent neutral-palette blind distinctness mean `4.9/5` (10/10 pairwise scores at least 4, minimum pair 4). Showcase images are regenerated deterministically from these bundles with `compileV2Character` + `drawFrame`; see `docs/assets/showcase-provenance.json` for bundle and asset SHA-256 hashes.

Related guides: [README](../README.md), [Releasing](./releasing.md), [Agent Skill](../skills/pxs-character-gen/SKILL.md).
