---
name: pxs-action-create
description: Use when authoring custom pxs-action-ext/2.0 action extensions for a pxs-gen/2.0 character bundle and validating, rendering, simulating or exporting them with the pxs-gen CLI.
---

# pxs-action-create

## Load Order

Use this skill for custom actions on a validated `pxs-gen/2.0` bundle with locked base `humanoid-64` and `actionLib: "2.0.0"`. Actions are the 28 immutable preset definitions plus optional `actionExtensions` entries (`pxs-action-ext/2.0`). The CLI validates, renders, simulates, previews and exports bundle content; it does not generate art or convert external image sheets. Run `pxs-gen` (or `node packages/cli/src/bin.ts` in a checkout). For base character workflow use `../pxs-character-gen/SKILL.md`; for export use `../pxs-character-export/SKILL.md`.

## Extension Shape

Each extension object contains:

- `schemaVersion`: `pxs-action-ext/2.0`
- `id`: unique action id that does not collide with the 28 presets or another extension
- `name`: display name
- `loop`: boolean
- `frames`: non-empty array of `{ durationMs, layers }`
- optional `layers`: layer groups declared by the extension

`layers` maps `LayerGroup` names (`cape`, `legs`, `torso`, `bust`, `head`, `arms`, `offhand`, `weapon`, `vfx`) to `{ dx?, dy?, variant?, hidden?, partOverride? }`. `variant` uses the 14 closed pose variants (`default`, `idle_a`, `idle_b`, `walk_a`, `pass_a`, `walk_b`, `pass_b`, `windup`, `strike`, `follow`, `thrust`, `guard_low`, `upward`, `back_swing`). Missing poses resolve through deterministic fallback and may emit diagnostics.

Place extension objects in `character.json` under `actionExtensions`, or in standalone JSON files supplied to `export --extension`.

## Workflow

1. Start from a validated workspace or bundle and add complete extension objects to `actionExtensions` (or standalone extension files).
2. Validate with `pxs-gen validate <dir> --strict`; resolve all `issues` until the result is `{ "ok": true, "issues": [] }`.
3. Inspect via `pxs-gen preview --port 4173 --dist packages/viewer/dist` by dropping the bundle into the Viewer, or render a frame with `pxs-gen render <dir> --action <id> --frame 0 --out frame.png`.
4. Simulate extension playback with `pxs-gen simulate --workspace <dir> --ticks <n> --action <id> [--dt <ms>] [--speed 0.25|0.5|1|2]`; extension actions follow the preset list in sorted id order.
5. Export with `pxs-gen export <dir> --out <dir> --actions <id> [--extension <files>] --formats png,gif,manifest`.

Exit codes: `0` success, `1` usage, `2` input error, `3` validation failure, `4` internal error. Errors print canonical JSON `{ code, message, details }` to stderr.

## Evidence

Retain validation output, exit codes, rendered spatial manifest, simulation `samples`/`transitions` and the export manifest (`files[].path`, `bytes`, `sha256`).
