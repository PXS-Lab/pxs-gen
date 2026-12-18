---
name: pxs-character-gen
description: Use when creating, editing, validating, rendering, building, simulating or previewing a pxs-gen/2.0 delta-only 64x64 pixel humanoid character bundle with the pxs-gen CLI.
---

# pxs-character-gen

## Load Order

Use this skill for a `pxs-gen/2.0` character workflow on the locked `humanoid-64` base and `actionLib: "2.0.0"`. Run the CLI as `pxs-gen` (or `node packages/cli/src/bin.ts` in a checkout). Only the seven commands listed below are supported; other commands exit `1` with `USAGE`.

## Bundle Contract

- A workspace is one directory containing canonical `<dir>/character.json`.
- `schemaVersion` is `pxs-gen/2.0`, `base` is `humanoid-64`, `actionLib` is `2.0.0`, canvas is `64x64`, and `groundY` is `50`.
- Deltas carry `palette`, `parts`, `equipment`, optional `vfx`/`vfxParts`, and optional `actionExtensions` (`pxs-action-ext/2.0`). Rig geometry, anchors and the 28 preset actions are immutable.
- Validated starter data lives at `fixtures/starter-humanoid/character.json`; larger examples live under `examples/characters/`.

## Workflow

1. Initialize: `pxs-gen init <dir> --template humanoid-64`. Writes `character.json` and `.pxs-gen/revision.json` with revision `1`.
2. Author: edit `character.json` as canonical JSON deltas from the frozen base.
3. Validate: `pxs-gen validate <dir>` (shape) or `--strict` (shape plus compilation). Prints `{ "ok": ..., "issues": [...] }`; exit `0` or `3`.
4. Render one frame: `pxs-gen render <dir> --action <id> --frame <n> --out <file>`. Writes a 4x PNG and prints `pxs-gen/spatial-manifest/2.0`.
5. Build: `pxs-gen build <dir> --out <dir>`. Writes canonical source and deterministic `character.build.json`.
6. Simulate: `pxs-gen simulate --workspace <dir> --ticks <n> [--action <id>] [--dt <ms>] [--speed 0.25|0.5|1|2] [--facing e|w] [--hide-equipment]`, or `--bundle <file> --ticks <n> --seed <n> [--strict]`. Playback lists preset actions first, then extension ids sorted lexicographically.
7. Preview: `pxs-gen preview --port 4173 --dist packages/viewer/dist` serves the static Viewer over loopback. Drop a `character.json` bundle (or folder/ZIP bundle) into the page.
8. Export: see `../pxs-character-export/SKILL.md`.

## Command Surface

```
pxs-gen init <dir> [--template humanoid-64]
pxs-gen validate <dir> [--strict]
pxs-gen render <dir> --action <id> --frame <n> --out <file>
pxs-gen build <dir> --out <dir>
pxs-gen preview [--port <n>] [--dist <dir>]
pxs-gen simulate --bundle <file> --ticks <n> --seed <n> [--strict]
pxs-gen simulate --workspace <dir> --ticks <n> [--action <id>] [--dt <ms>] [--speed 0.25|0.5|1|2] [--facing e|w] [--hide-equipment]
pxs-gen export <dir|bundle.json> --out <dir> [--formats <list>] [--actions <list>] [--scale 1|2|4] [--padding 0..16] [--facing e|w] [--hide-equipment] [--bg transparent|#rrggbb] [--extension <list>]
```

Exit codes: `0` success, `1` usage, `2` input error, `3` validation failure, `4` internal error. Errors print canonical JSON `{ code, message, details }` to stderr.

## Evidence

Retain each command's exit code, stdout JSON (`validate` issues, `render` spatial manifest, simulation samples/transitions) and written artifacts. In the Viewer, confirm the loaded character and diagnostics after each load.

## References

- Starter fixture: `fixtures/starter-humanoid/character.json`
- Examples: `examples/characters/`, `examples/starter-humanoid/`, `examples/react/`, `examples/vue/`
- Export skill: `../pxs-character-export/SKILL.md`
- Action extension skill: `../pxs-action-create/SKILL.md`
