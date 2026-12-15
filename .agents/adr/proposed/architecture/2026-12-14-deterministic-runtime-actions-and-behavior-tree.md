# ADR: Deterministic runtime, action routing, and behavior tree contracts

Status: proposed — Slice C runtime, compiled bank and Canvas2D adapter/packaging are implemented; behavior tree remains Slice D/proposed
Date: 2026-12-14

## Problem

Legacy animation advances at most one frame per tick and reads wall-clock time; action FSM, combo logic and AI live in application files. Implicit weapon naming and module-global configuration make isolated deterministic execution difficult.

## Proposal

Create a zero-DOM, instance-isolated runtime with fixed-step simulation and a separate presentation clock. Keep ActionSpec lean and route actions explicitly through equipped overrides, action maps and asset actions. Formalize sensor, intent and blackboard contracts for behavior trees. Provide Baked and Live paths over one compiled-bank interface and a plugin registry for gameplay and vocabularies.

## Alternatives considered

- Keep FSM and AI in host apps: rejected because every integration would reimplement frame-accurate behavior.
- Embed combat tuning in ActionSpec: rejected because non-combat characters should not carry gameplay balance fields.
- Support only live compilation: rejected because static rosters need zero-compile baked playback.

## Acceptance criteria

- Identical seeds and sensor logs produce identical state/event hashes across render rates and stalls.
- Concurrent runtimes share no RNG, cache or plugin state.
- Baked and Live paths produce identical frames/events.
- Headless BT fixtures complete play_action intents without duplicate triggers or guessed delays.

## Risks

Live character caches are bounded per instance by `maxEntries`, and browser frame accumulators are capped per advance call by `maxSubsteps` with leftover time preserved. Behavior-tree execution, behavior-tree fixtures and their acceptance evidence remain Slice D work.
