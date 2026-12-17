# ADR: Deterministic runtime, action routing, and behavior tree contracts

Status: implemented — the zero-DOM runtime, explicit action routing, compiled character banks, Canvas2D adapter and behavior-tree runner/simulator are implemented and verified
Date: 2026-12-14
Archived: 2026-12-17 — superseded by pixel-only fixed 64x64 humanoid convergence
Superseded-by: .agents/adr/implemented/architecture/2026-12-17-pixel-only-fixed-64x64-humanoid-convergence.md

## Problem

Legacy animation advances at most one frame per tick and reads wall-clock time; action FSM, combo logic and AI live in application files. Implicit weapon naming and module-global configuration make isolated deterministic execution difficult.

## Decision

The repository runs a zero-DOM, instance-isolated runtime with fixed-step simulation and a separate presentation clock. Simulation advances only through explicit fixed ticks; presentation sampling is read-only and never consumes the RNG. Action routing is explicit through equipped part overrides, `actionMap`, then declared actions, with no implicit weapon-name fan-out. Baked and Live banks implement one `CompiledCharacterBank` interface and produce identical frames and timelines for equal content.

Behavior trees are separate JSON documents (`pxs-gen/bt/1`) passed to `BehaviorTreeRunner`, not fields on the frozen `CharacterBundle`. A runner owns its runtime's fixed clock and event drain, stages `IntentEnvelope`s during evaluation (`play_action` envelopes request on the next tick, `face`/`equip` request immediately during evaluation, and `move_to` stages a host-handled envelope without requesting it; `set_bb` and `emit` produce no envelope), and resolves `waitForCompletion: true` `play_action` leaves once from `action_end`, `action_interrupted`, refusal or cancel. Fire-and-forget `play_action` leaves stage one envelope per leaf entry, are never bound to a runtime instance, and rely on `cooldown` for rate limiting. `WorldSensorSnapshot` supplies read-only sensors each tick; `Blackboard` separates persistent and episode scopes; RNG is mulberry32 per instance. `pxs-gen simulate` emits one canonical JSON trace document.

## Alternatives considered

- Keep FSM and AI in host apps: rejected because every integration would reimplement frame-accurate behavior.
- Embed combat tuning in ActionSpec: rejected because non-combat characters should not carry gameplay balance fields.
- Support only live compilation: rejected because static rosters need zero-compile baked playback.
- Put behavior-tree fields on `CharacterBundle`: rejected because the `pxs-gen/1.0` schema is frozen and trees are opt-in per character.

## Consequences

- A host attached to a `BehaviorTreeRunner` never calls `runtime.step()` or `drainEvents()` itself; the runner owns both.
- The tree evaluates every fixed tick; a separate BT tick cadence is not implemented.
- Cancelling a bound `play_action` forgets the binding and reports failure while the runtime action keeps playing, because the runtime has no stop primitive.
- Live character caches are bounded per instance by `maxEntries`; browser frame accumulators are capped per call by `maxSubsteps` with leftover time preserved.
- Unknown intent, action or event vocabulary is preserved as a warning in lenient mode and rejected in strict mode; only built-in or plugin-registered vocabulary executes.
