# Architecture: deterministic runtime and Canvas2D presentation

## Scope

This page describes the implemented fixed-step simulation runtime, its action/event/hash primitives, the Canvas2D renderer and lifecycle controller, and the published core package topology. Compiled character banks are described separately in [character-bank.md](character-bank.md); behavior-tree execution and the headless simulator are described in [behavior-tree-and-simulator.md](behavior-tree-and-simulator.md).

## Current state

`@pxs-gen/runtime` provides `Runtime` over an explicit `CharacterBundle`, seed, positive integer `fixedDtMs`, optional `maxSubsteps` (default 8) and `defaultActionId`, and optional instance-local plugins.

- `Runtime.step(fixedDtMs)` accepts only the configured step and executes one atomic tick; `advance(deltaMs)` accumulates explicit time, calls the same fixed step while at least one step is available up to `maxSubsteps`, and reports `{ ticks, pendingMs }` without dropping leftover time.
- Tick order is: increment tick and simulation time; take one FIFO batch of pending intents; apply intents in order against effective equipment/facing and the current action; advance the active instance; emit crossed authored events; emit `action_end` and optional `defaultActionId` transition at the timeline end; call plugin `onTick`, then `onEvent` in event ordinal order.
- Intents are `action`, `equip`, `unequip` and `facing`. Shape, vocabulary, slot, facing, duplicate-plugin and route-cycle errors throw as `RuntimeError` codes at `request()` or construction; time-dependent `INTERRUPT_DENIED` and apply-time `UNKNOWN_ACTION` are returned in `StepResult.rejected`. Identical consecutive requests coalesce and a later duplicate moves to the end of the queue.
- Action transitions use symmetric `canInterrupt` (incoming) and `interruptibleBy` (outgoing) rules, half-open combo windows (`windowStartMs <= elapsed < windowEndMs`), and a locked `ActionTimeline` resolved once per action instance with the facing at start.
- Authored events fire once per instance: start events with `atMs <= 0` at transition, then crossed events with `prev < atMs <= elapsedMs` up to `endMs`. Interrupted instances emit no further events; `atMs == durationMs` fires before `action_end`.
- `sample()` is read-only and maps current facing and elapsed time through protocol `sampleClipState`; it never touches the RNG. `random()` is permitted only inside a tick (`RNG_OUTSIDE_TICK` otherwise). Mulberry32 state, equipment, queue keys, timeline and ticks contribute to `stateHash`; emitted events contribute incrementally to `eventHash` independent of `drainEvents()`.
- Plugin vocabulary validates `slots`, `actions` and `styles` against protocol identifiers, other plugins and bundle vocabulary. Custom action intents emit one `custom_action` event to the owning plugin; `styles` is validated only. Plugins receive `request`, `random` and `snapshot` through `PluginContext`.
- Protocol `hash.ts` supplies canonical JSON-style serialization and the 16-hex-char two-lane digest; protocol `timeline.ts` supplies `resolveActionTimeline` and `sampleActionElapsed`. Runtime depends only on `@pxs-gen/protocol`; pixel never imports runtime.

`@pxs-gen/render-canvas2d` provides:

- `drawFrame(ctx, frame, options)` copies `frame.rgba` into one created ImageData and calls `putImageData` once, without mutating or retaining the frame.
- `CharacterController` owns at most one animation-frame handle via an injected scheduler or lazily read global scheduler, advances the runtime by timestamp delta, samples, resolves the variant with the runtime facing, calls `onFrame`, and reschedules only after a successful frame. `start`/`stop` are idempotent.
- `definePxsCharacter()` guards and registers the `pxs-character` custom element on first call, keeping all DOM evaluation inside the call. The element owns one controller per connected bundle, stops it on disconnect, maps `action`/`facing` attributes to runtime intents and `scale` to CSS pixel scaling.

Package and tooling state:

- Workspaces keep source exports under `packages/<name>`: `@pxs-gen/protocol`, `@pxs-gen/pixel`, `@pxs-gen/runtime`, `@pxs-gen/render-canvas2d`.
- Root `package.json` is `pxs-gen`, private, dependency-free at runtime, packed with `files: ["dist"]` and exports `./protocol`, `./pixel`, `./runtime`, `./render-canvas2d` as compiled ESM plus declarations; there is no `"."` export.
- `scripts/build-package.ts` emits the four source trees via `tsconfig.build.json` and rewrites workspace specifiers to `pxs-gen/<name>` and relative `.ts` imports to `.js`.
- `scripts/verify-external-consumer.ts` packs the tarball, installs it in a temporary project, runs strict `NodeNext` typechecking of all four subpaths, imports them in Node without DOM globals, and rejects forbidden graph entries.
- Framework examples live in `examples/react` and `examples/vue` as non-workspace projects linked through `file:../..`; they are not package dependencies.
- Optional extension packages `@pxs-gen/voxel`, `@pxs-gen/render-pixi` and `@pxs-gen/matter` remain separate workspaces outside this core package graph; see [optional-extension-packages.md](optional-extension-packages.md).

## Invariants

- Simulation advances only through explicit time; ticks are atomic and presentation sampling never consumes RNG.
- Product code has no DOM access except inside browser-called functions of `pxs-gen/render-canvas2d`; module top-level evaluation is SSR-safe in Node.
- Runtime instances share no RNG, queue, equipment, plugin registry or cache state.
- `packages/runtime/src` imports only `@pxs-gen/protocol`; the renderer imports protocol, pixel and runtime; dependency direction is protocol ← runtime, protocol ← pixel, and protocol + pixel + runtime ← render-canvas2d.
- Equality of `(stateHash, eventHash)` at equal `tick` defines deterministic replay; pending queue contents and ordered keys are part of `stateHash`.
- Validation errors for static input throw before a tick; only time-dependent interrupt and apply-time action resolution outcomes are reported in `StepResult.rejected`.
- Published `dist/` artifacts contain no `@pxs-gen/` specifiers, no `.ts` import extensions, and no CLI, MCP, Pixi, Three, migration or voxel-fixture graph entries; `import('pxs-gen')` fails.
- The element registration path uses no ResizeObserver or IntersectionObserver.

## Where it lives

- Runtime: `packages/runtime/src/` (`runtime.ts`, `actions.ts`, `clock.ts`, `events.ts`, `plugins.ts`, `rng.ts`, `slots.ts`, `index.ts`)
- Protocol primitives: `packages/protocol/src/hash.ts`, `packages/protocol/src/timeline.ts`
- Canvas2D adapter: `packages/render-canvas2d/src/` (`renderer.ts`, `controller.ts`, `element.ts`, `index.ts`)
- Package build and external proof: `scripts/build-package.ts`, `scripts/verify-external-consumer.ts`, `tsconfig.build.json`, root `package.json`
- Runtime tests: `packages/runtime/test/` (`runtime.test.ts`, `actions.test.ts`, `primitives.test.ts`, `boundary.test.ts`, `ssr-import.test.ts`)
- Renderer and package tests: `packages/render-canvas2d/test/`, `test/headless-imports.test.ts`, `test/no-chemistry.test.ts`, `test/package-exports.test.ts`
- Examples: `examples/react/`, `examples/vue/`
- Commands: `npm run typecheck`, `npm run build`, `npm run verify:package`, `npm run test:examples`, and workspace `npm test --workspace @pxs-gen/runtime` / `npm test --workspace @pxs-gen/render-canvas2d`
- Decision rationale: `.agents/adr/implemented/architecture/2026-12-14-deterministic-runtime-actions-and-behavior-tree.md`, `.agents/adr/implemented/architecture/2026-12-14-single-core-npm-package-and-subpath-topology.md`

## Change obligations

A change to tick order, intent shapes, interrupt/combo/event semantics, RNG or hash inputs, plugin vocabulary, controller ownership, element registration, package exports or build rewriting must update the runtime/renderer tests, the protocol hash/timeline tests where affected, this page, and the relevant ADR. Any new subpath or dependency edge must extend the boundary, SSR and packed-consumer tests in the same change. Behavior-tree work must add its own spec and evidence without weakening these runtime invariants.
