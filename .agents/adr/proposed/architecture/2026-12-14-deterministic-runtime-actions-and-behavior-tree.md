# ADR: Deterministic runtime, action routing, and behavior tree contracts

Status: proposed — specifies the headless simulation runtime, action state machine, and behavior tree contracts before implementation
Date: 2026-12-14

## Problem

In `PixelAlchemist`, character animation playback in `packages/engine` is a thin frame clock (`advanceActorAnimation`) that advances at most one frame per tick and reads `Date.now()` inside `ActorVisual.sync`, while action FSM logic, combo chains, hit-frame tracking, and imperative AI live inside app-specific files (`extractionEngine.ts`, `combatProfiles.ts`, `enemyAi.ts`, `bossAi.ts`). Meanwhile, `packages/game-alchemy` relies on module-global mutable config singletons, and `compileCharacter` performs implicit `attack_<weaponClass>_*` convention fan-out. Without extracting a clean, deterministic, configuration-driven runtime and formalizing action/BT contracts, third-party integrations cannot safely run multiple isolated characters, replay events deterministically, or author portable AI behaviors.

## Proposal

Design `pxs-gen/runtime` as a zero-DOM, instance-isolated, deterministic character runtime with explicit action routing, behavior tree contracts, and dual compiled-asset loading paths:

1. **Instance isolation and deterministic stepping**: `createRuntime({ backend, seed, now })` encapsulates its own PRNG, plugin registry, cache, and configuration—eliminating all module-level singletons. Simulation advances via `character.step(fixedDtMs, sensorSnapshot?)` in four ordered phases: `(1) Capture Sensors -> (2) Tick Behavior Tree -> (3) Consume Intents & Advance ActionController -> (4) Produce Immutable RenderSnapshot`. Reentrant intents emitted inside event listeners queue for the next step. Frame advancement uses an elapsed-time `while` loop that emits ordered, deduplicated events (`event.id`), while presentation effects (hit-flash, breathing, shake) read a separate presentation clock.
2. **Lean `ActionSpec` and DAG routing**: Remove combat tuning (damage, stamina, guard windows, hold-to-spin) from the core protocol and place gameplay execution in optional plugins (`runtime.use(combatPlugin)` via `registerActionHandler`). `ActionSpec` defines `priority`, symmetric `canInterrupt` / `interruptibleBy` rules, derived `durationMs` (plus `maxDurationMs` for auto-ending loops), multi-branch `combo` input windows (`windowStartMs`, `windowEndMs`, `branches`), `events`, and `volumes`. Logical action resolution follows one deterministic precedence chain (`equipped part actionOverrides` by slot priority -> `character.actionMap` -> `assets.actions`) checked as an acyclic DAG; core forbids implicit `attack_<weaponClass>_*` naming fan-out (confined strictly to the `PixelAlchemist` migration adapter with warnings).
3. **Formal Behavior Tree contracts**: Replace ad-hoc delays with three typed contracts:
   - `WorldSensorSnapshot` — read-only host perception input in Rig-Local units with timestamp/TTL.
   - `IntentEnvelope` — structured intents (`play_action`, `move_to`, `face`, `equip`, `wait`, `set_bb`, `emit`) returning `RUNNING | SUCCESS | FAILURE`. `play_action` with `waitForCompletion: true` latches a single action instance until completion or interruption, and `wait` consumes simulation time rather than wall-clock time.
   - `Blackboard` — scoped (`persistent` vs `episode`) serializable key-value state, alongside explicit `parallel.policy` (`require_all` | `require_one`), `cooldown`, and `timeout` semantics.
4. **Dual Baked / Live modes over `CompiledCharacterBank`**: Support first-class **Baked Mode** (pre-baked spritesheet + metadata loaded with zero runtime pixel composition, directly replacing standalone `paperdoll.js` setups) and **Live Mode** (runtime compilation keyed by a canonical multi-factor `compileHash` with a bounded LRU cache invalidated accurately on slot/part/palette/style/facing changes).
5. **First-class plugin extensibility**: `runtime.use(plugin)` exposes `registerRig`, `registerSlot`, `registerAction`, `registerActionHandler`, `registerBTNode`, `registerRenderStyle`, and `registerExtensionValidator`, with vocabulary checks distinguishing `valid_builtin`, `valid_registered`, and `unknown_preserved`.

## Alternatives considered

- **Keep action FSM and AI in host applications**: Rejected because every third-party consumer would have to reimplement frame-accurate event emission, combo buffering, and autonomous behaviors.
- **Embed full weapon combat and hold-to-spin rules in `ActionSpec`**: Rejected because combat balance fields pollute non-combat character uses (desktop pets, UI mascots, dialogue NPCs); plugin-based action handlers keep the core lean while remaining extensible.
- **Support only live runtime compilation**: Rejected because marketing pages and high-density scenes need zero-compile pre-baked sprite banks with identical runtime playback semantics.

## Acceptance criteria

- Identical `seed` and `sensorSnapshot` logs produce identical state and event hashes across variable render rates and after simulated frame stalls, with two concurrent `Runtime` instances showing zero shared RNG, cache, or plugin leakage.
- Baked and Live loading modes produce identical output frame hashes and identical ordered `ActionEvent` sequences for the same `CharacterBundle`.
- Headless BT fixtures demonstrate `play_action` (`waitForCompletion: true`) completing once per intent without duplicate re-triggers or hardcoded millisecond guesses.

## Risks

- **Cache thrashing under frequent live customization**: Dynamic equip/color changes could exhaust memory if unbounded. Mitigation: enforce configurable `maxEntries` / `maxBytes` LRU limits on `CompiledCharacterBank` and document Baked Mode for static rosters.
- **Simulation clock vs browser frame drops**: A huge `dt` after tab-switching could cause a long catch-up spiral. Mitigation: cap browser fixed-step accumulators with `maxSubSteps` (`4` by default).
