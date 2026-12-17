# Architecture: tool-guarded character skill, strict validation and starter pack

## Scope

This page describes the `starter-humanoid` fixture pack and its license manifest, the `pxs-gen init --template` flow, `skills/pxs-character-gen`, and the runnable standalone build proof. Workspace kernel and tool adapters are described in [character-workspace-and-tools.md](character-workspace-and-tools.md); protocol rules are described in [character-protocol.md](character-protocol.md).

## Current state

Strict workspace validation uses `@pxs-gen/workspace` (`validateWorkspaceBundle`) over protocol `validateV2Bundle`:

- `pxs-gen validate --workspace <dir>` prints `{ ok, issues }` as canonical JSON on stdout and exits 0 when clean or 3 when any error is present. `validateWorkspaceBundle` preserves issue `code` (`V2_*`), `severity`, `path` and `message`.
- `starter-humanoid` is the only built-in template and the only fixture pack:

```text
fixtures/starter-humanoid/character.json          self-contained pxs-gen/2.0 bundle (head/torso/bust/arms/legs parts, palette, equipment)
fixtures/starter-humanoid/LICENSE-MANIFEST.json   fresh MIT provenance manifest for character.json
```

- `LICENSE-MANIFEST.json` (`schema: 'pxs-gen/license-manifest/1'`, `packId: 'starter-humanoid'`, `license: 'MIT'`, `provenance: 'fresh'`, `attestation`, `files[]`) lists `character.json` with a matching `sha256`, `source: 'fresh'` and `license: 'MIT'`. No pack, skill or example file contains PixelAlchemist paths, named-IP content or third-party images.
- `pxs-gen init --template starter-humanoid <dir>` (also accepted as `<dir> --template starter-humanoid`) copies only `character.json` into workspace layout through `CharacterWorkspace.create`, writing revision `1` and checkpoint `checkpoint-1` named `init`; unknown templates throw `TEMPLATE_UNKNOWN` and non-empty targets `INIT_DIR_NOT_EMPTY` with exit code 2, without creating or modifying the target.
- `packages/cli/test/init.test.ts`, `packages/workspace/test/templates.test.ts` and `test/starter-standalone.test.ts` verify the single template registry, init output, fixture manifest completeness/sha256/provenance, `validateV2Bundle` with zero issues, and compilation/playback through `compileV2Character` and `createV2Playback`.

`skills/pxs-character-gen/SKILL.md` declares `name: pxs-character-gen` and a trigger-oriented description, with Steps 1–6 using only `starter-humanoid`, the eight shipped CLI commands (`init`, `validate`, `simulate`, `render`, `build`, `checkpoint`, `undo`, `preview`) and the seven shipped MCP tools (`pxs_init`, `pxs_validate`, `pxs_render`, `pxs_build`, `pxs_checkpoint`, `pxs_undo`, `pxs_preview`):

1. Initialize — `pxs-gen init --template starter-humanoid <dir>`; gate: exit 0 and JSON reports `revision: 1` and a checkpoint `{ id: "checkpoint-1", name: "init" }`.
2. Author — edit the `pxs-gen/2.0` bundle (`character.json`) or use the `@pxs-gen/workspace` kernel API.
3. Validate — `pxs-gen validate --workspace <dir>`; gate: exit 0 with `{ ok: true, issues: [] }`.
4. Simulate — `pxs-gen simulate --workspace <dir> --action idle --ticks 300`; gate: exit 0 with `samples.length === ticks` and deterministic repeated output.
5. Render and build — `pxs-gen render --workspace <dir> --mode single|inspect --out <png>` and `pxs-gen build --workspace <dir> --out <dir>/dist`; gates: PNG + `pxs-gen/spatial-manifest/2.0` manifest, and canonical `character.json` + `character.build.json` (`pxs-gen/build/2.0`).
6. Checkpoint, undo and preview — `pxs-gen checkpoint`, `pxs-gen undo`, `pxs-gen preview --port <n>`; gates: checkpoint id, restored revision, and loopback static preview URL.

Standalone runnable proof:

- `examples/starter-humanoid/index.html` uses an import map pointing at `../../dist/{protocol,pixel,runtime,render-canvas2d}/src/index.js`, fetches `../../dist/character.json`, loads `./main.js`, and contains no `http://`/`https://` URL.
- `examples/starter-humanoid/main.js` exports `mountStarter({ canvas, scheduler, bundle })` returning `{ controller, character, framesDrawn, lastSample }`, builds a `V2Character` via `compileV2Character`, drives `CharacterController`, and also runs as a script with `--bundle <file> --ticks <n>` on a stub canvas.
- `test/starter-standalone.test.ts` builds the package into an isolated temp package directory (copying `package.json`/`LICENSE`/`README.md`, producing temp `dist/`, symlinking `node_modules/pxs-gen` to it) so it never reads or mutates repository `dist/`; it runs `init`/`build` through the CLI, mounts the example on a recording stub canvas, draws 300 frames with one `putImageData` per frame, and matches deterministic v2 playback.
- `scripts/build-package.ts` defaults to repository `dist/` but accepts an optional absolute `PXS_GEN_DIST_DIR` override ending in `dist`; unsafe overrides (filesystem root, repository root, ancestors of repository root, basename not `dist`) are rejected before any recursive deletion.

## Invariants

- The starter pack, manifest and scanned example directories remain 100% fresh MIT content; no PixelAlchemist asset, named-IP asset or third-party image is copied or referenced.
- Validation codes stay stable (`V2_*`; warnings vs errors as defined by `validateV2Bundle`) and never mutate frozen protocol semantics.
- Skill steps bind to executable gates with the exact commands above; a failed gate stops progression; the init gate uses real checkpoint evidence, not a parameter echo.
- The standalone proof must not depend on shared `dist/` state during parallel test runs; isolated temp builds preserve default build behavior and guard destructive override paths.

## Where it lives

- Validation: `packages/workspace/src/validate.ts`, `packages/protocol/src/v2/validate.ts`, `packages/cli/src/workspace-commands.ts`
- Pack and manifest: `fixtures/starter-humanoid/`
- Init template: `packages/cli/src/init.ts`, `packages/workspace/src/templates.ts`, `packages/workspace/src/workspace.ts` (`CharacterWorkspace.create`)
- Skill: `skills/pxs-character-gen/SKILL.md`
- Standalone example/proof: `examples/starter-humanoid/`, `test/starter-standalone.test.ts`, `scripts/build-package.ts`, `test/build-package.test.ts`
- Workflow/pack tests: `packages/cli/test/skill-workflow.test.ts`, `packages/cli/test/init.test.ts`, `packages/cli/test/workspace.test.ts`, `packages/workspace/test/templates.test.ts`, `packages/workspace/test/validate.test.ts`
- Decision rationale: `.agents/adr/implemented/architecture/2026-12-14-agent-control-plane-lightweight-viewer-and-skill-gates.md`

## Change obligations

A change to validation codes/thresholds, pack layout, manifest schema, init template behavior, skill gate commands/order or standalone proof/build script must update the corresponding tests, the manifest hashes, this page and the ADR. Any new starter asset requires fresh MIT provenance and a matching manifest entry with sha256 in the same change.
