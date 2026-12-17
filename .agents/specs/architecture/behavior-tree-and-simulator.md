# Architecture: deterministic playback runner and simulator

## Scope

The previous-generation behavior-tree runner and headless simulator were removed in `pxs-gen/2.0`. This page records the current deterministic playback runtime (`createV2Playback`) and the `pxs-gen simulate` CLI command implemented on top of it. The protocol schema is described in [character-protocol.md](character-protocol.md); the compiler and Canvas 2D presentation are described in [character-bank.md](character-bank.md) and [deterministic-runtime.md](deterministic-runtime.md).

## Current state

`@pxs-gen/runtime` exports `createV2Playback(character: V2Character): V2Runtime`:

- `V2Runtime` exposes `actionIds` (preset actions present in the character in preset order, then any extra actions sorted), `play(actionId)`, `stop()`, `step(dtMs)`, and `setSpeed(0.25 | 0.5 | 1 | 2)`. Playing an unknown action throws.
- `step(dtMs)` advances elapsed time by `dtMs * speed` and returns a `V2PlaybackSample { actionId, frameIndex, frameCount, elapsedMs, finished }`. Looping actions wrap elapsed time; non-looping actions clamp at total duration and report `finished: true`. Frame selection walks the action's frame durations deterministically.
- Runtime state is instance-local; there is no module-level mutable state, RNG, wall clock, DOM or timer usage. Repeated calls with identical inputs produce identical samples.

`pxs-gen simulate --workspace <dir> --ticks <n> [--action <id>] [--dt <ms>] [--speed 0.25|0.5|1|2] [--facing e|w] [--hide-equipment]`:

- Opens the workspace, validates the `pxs-gen/2.0` bundle (exit 3 with `VALIDATION_FAILED` when invalid), compiles it via `compileV2Character` with the requested facing and equipment visibility, and defaults to action `idle`, `dtMs: 16`, `speed: 1`, `facing: 'e'`.
- Prints canonical JSON `{ characterId, contentHash, actionId, ticks, dtMs, speed, facing, samples, transitions }` plus a newline, where `transitions` records tick entries when `frameIndex` or `finished` changes.
- Exits 0 on success, 1 for usage errors, 2 for invalid input (including unknown action), and accepts neither `--dry-run` nor `--expected-revision`.

## Invariants

- Playback is deterministic and depends only on the compiled character, action id, tick count, delta time, speed, facing and hide-equipment option.
- `simulate` never writes workspace files or changes the workspace revision.
- Runtime imports only `@pxs-gen/protocol`; the CLI adapter stays outside the core package graph.
- `samples` length equals `ticks`; equivalent invocations yield byte-identical canonical JSON.

## Where it lives

- Runtime: `packages/runtime/src/v2.ts`, `packages/runtime/src/index.ts`
- CLI command: `packages/cli/src/simulate.ts`, `packages/cli/src/cli.ts`, `packages/cli/src/bin.ts`
- Tests: `packages/runtime/test/v2.test.ts`, `packages/runtime/test/boundary.test.ts`, `packages/runtime/test/ssr-import.test.ts`, `packages/cli/test/simulate.test.ts`, `packages/cli/test/skill-workflow.test.ts`

## Change obligations

A change to playback timing, sampling, speed handling, simulator flags or JSON output must update the runtime and CLI tests, this page and the skill workflow examples.
