# Architecture: behavior tree runner and headless simulator

## Scope

This page describes `BehaviorTreeRunner`, its scoped `Blackboard`, vocabulary validation, the headless `simulateBehaviorTree` API and the `pxs-gen simulate` command implemented on top of the deterministic runtime. Runtime tick/action semantics are described in [deterministic-runtime.md](deterministic-runtime.md); the protocol schema is described in [character-protocol.md](character-protocol.md).

## Current state

`@pxs-gen/runtime` exports behavior-tree types and runtime classes alongside `Runtime`:

- A behavior-tree document is a separate JSON value `BehaviorTreeSpec` (`schema: 'pxs-gen/bt/1'`, unique node ids) passed to the runner; `CharacterBundle` is unchanged. Structural faults (schema, duplicate ids, empty composites, wrong decorator child count, non-positive durations, missing params, depth above 64, more than 4096 nodes) throw `BtError('BT_TREE_INVALID')` with a path.
- Vocabulary verdicts classify built-in node/action/event names as `valid_builtin`, plugin-declared action ids as `valid_registered`, and everything else as `unknown_preserved`. Unknown vocabulary is a warning in lenient mode and an error in strict mode.
- Leaves: `play_action` stages an envelope; with `waitForCompletion: true` it returns `RUNNING` while queued or bound, resolves `SUCCESS` once on `action_end` of the bound instance, `FAILURE` on `action_interrupted`, refusal or cancel, and never re-triggers while queued or bound. Without the flag each leaf entry stages one envelope, returns `SUCCESS`, is never bound, and relies on `cooldown` as rate limiter. `move_to` stages a host-handled envelope without requesting it; `face` and `equip` stage and immediately request their envelopes during evaluation; `set_bb` writes the blackboard directly and `emit` records a trace `emit` event without an envelope; `wait` uses `simTimeMs`; `check` compares sensor or blackboard values (`lt lte gt gte eq ne exists`).
- Composites `sequence` and `selector` carry running-index memory; `parallel` requires a `policy` (`require_all` or `require_one`) and cancels still-running children when terminal. Decorators `cooldown` and `timeout` use `simTimeMs`; `timeout` cancels its child's staged envelope or bound instance and returns `FAILURE` once.
- Tick order: validate snapshot tick/time; request staged envelopes through `runtime.request()`; call `runtime.step(fixedDtMs)` and `drainEvents()`; bind only `waitForCompletion: true` envelopes to the started instance (rejections and non-started actions trace `intent_rejected`); resolve bound leaves from `action_end`/`action_interrupted`; evaluate the root (staging new envelopes for the next tick, with `face` and `equip` requesting theirs immediately during evaluation); append ordered trace records with monotonic `seq` and `traceHash`.
- `Blackboard` separates `persistent` and `episode` scopes with JSON-only values, plain-copy snapshots and `resetEpisode()`. Each runner owns one mulberry32 RNG seeded from its seed; `random()` is allowed only while `tick()` runs; no state is module-level.
- `simulateBehaviorTree` constructs a `Runtime` and runner, feeds `sensorLog` entries (or the last/empty snapshot), collects ordered trace/events and reports `stats { playActionIntents, duplicateTriggers, rejectedIntents }`. `duplicateTriggers` counts only `waitForCompletion: true` envelopes staged while the same leaf already had a staged or bound intent and is zero by construction; fire-and-forget re-entries are excluded.
- `pxs-gen simulate --bundle <file> --tree <file> --ticks <n> --seed <n> [--fixed-dt <ms>] [--sensors <file>] [--strict]` prints `canonicalStringify(result)` plus one newline and exits 0/1/2/3 for success/usage/invalid input/unknown strict vocabulary, with `{ code, message, details }` on stderr for errors.

## Invariants

- Behavior trees are separate documents; no field is added to the frozen `CharacterBundle` schema.
- The runner is the only caller of `runtime.step()` and `runtime.drainEvents()` on its attached runtime; one `tick()` is one fixed tick and presentation schedules cannot change trace/state/event hashes.
- Simulation code contains no DOM, wall-clock, `Date`, `performance`, `Math.random`, timer or module-level mutable state.
- `waitForCompletion: true` `play_action` triggers at most once per intent instance; fire-and-forget leaves are never bound and never counted as duplicate triggers.
- Different runner instances share no RNG, blackboard, node state or trace.

## Where it lives

- Types, validation, blackboard, nodes and runner: `packages/runtime/src/bt/` (`types.ts`, `validate.ts`, `blackboard.ts`, `nodes.ts`, `runner.ts`, `index.ts`)
- Simulator: `packages/runtime/src/simulate.ts`
- Minimal CLI command: `packages/cli/src/cli.ts`, `packages/cli/src/simulate.ts`, `packages/cli/src/bin.ts`
- Tests: `packages/runtime/test/bt-runner.test.ts`, `bt-blackboard.test.ts`, `bt-vocabulary.test.ts`, `simulate.test.ts`, `packages/cli/test/simulate.test.ts`, `fixtures/behavior-tree.ts`
- Decision rationale: `.agents/adr/implemented/architecture/2026-12-14-deterministic-runtime-actions-and-behavior-tree.md`

## Change obligations

A change to node vocabulary, tick order, binding/cancel semantics, blackboard scoping, RNG rules, trace records, simulator statistics or `simulate` flags/output must update the runtime and CLI tests, `specs` references, this page and the ADR. Adding new intent types or stop primitives must preserve the once-per-intent and determinism invariants and update the falsification fixtures.
