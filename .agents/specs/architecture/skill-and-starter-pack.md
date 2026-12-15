# Architecture: tool-guarded character skill, strict validation and starter pack

## Scope

This page describes the strict validation codes added for character sources, the fresh MIT `starter-humanoid` fixture pack and its license manifest, the `pxs-gen init --template` flow, `skills/pxs-character-gen` and the runnable standalone build proof. Workspace kernel and tool adapters are described in [character-workspace-and-tools.md](character-workspace-and-tools.md).

## Current state

Strict source validation lives in `@pxs-gen/workspace` (`validateWorkspaceBundle`, `CharacterWorkspace.validate`):

- `RAGGED_ROW` (`error`) relabels each frozen `GRID_RECT` grid issue with the first mismatched row index; grids are never padded or auto-fixed, and malformed non-string grids keep their frozen `GRID_RECT` issues without additive checks.
- `UNKNOWN_SYMBOL` (`error`) reports every non-`.`/non-space grid cell whose symbol is not declared in the representation's `symbols`, with `row`, `col`, `symbol` and a `grid[row][col]` path.
- `POSE_DRIFT` (warning in both lenient and strict modes) compares each part variant against its base grid for `size` (row/column count mismatch), `anchor` (effective anchor differs), `bbox` (occupied-cell Jaccard overlap below 0.5 relative to the anchor) and `palette` (variant uses a symbol absent from the base grid), carrying measured `details`.
- Unknown extension namespaces keep the frozen `unknown_preserved` behavior (lenient warning, strict error). `CharacterWorkspace.validate` also reports behavior-tree vocabulary issues when `bt.json` exists. `pxs-gen validate --strict --workspace <dir>` prints `{ ok, issues }` as canonical JSON on stdout and exits 0 when clean or 3 when any error is present.

The starter pack is authored fresh under MIT:

```text
fixtures/starter-humanoid/character.json          rig, palette, idle/walk/attack actions, clips, equipment; no `parts`
fixtures/starter-humanoid/parts/head.json          fresh part grid and variants
fixtures/starter-humanoid/parts/torso.json
fixtures/starter-humanoid/parts/arms.json
fixtures/starter-humanoid/parts/legs.json
fixtures/starter-humanoid/bt.json                  sample tree using play_action with waitForCompletion: true
fixtures/starter-humanoid/LICENSE-MANIFEST.json
```

- `LICENSE-MANIFEST.json` (`schema: 'pxs-gen/license-manifest/1'`, `packId`, `license: 'MIT'`, `author`, `provenance: 'fresh'`, `attestation`, `files[]`) lists every regular file except itself with a relative path, matching `sha256`, `source: 'fresh'` and `license: 'MIT'`; reuse fields (`originRepo`, `firstCommit`, non-`fresh` source) are refused. No pack, skill or example file contains PixelAlchemist paths, named-IP content or third-party images.
- `pxs-gen init --template starter-humanoid <dir>` copies the pack into workspace layout through `CharacterWorkspace.create`, writing revision `1` and checkpoint `checkpoint-1` named `init`; unknown templates throw `TEMPLATE_UNKNOWN` and non-empty targets `INIT_DIR_NOT_EMPTY` with exit code 2, without creating or modifying the target.
- The pack test verifies manifest completeness/sha256/provenance, strict validation with zero `POSE_DRIFT`, `writeBuild`, and a 300-tick simulation at seed 42 with zero `duplicateTriggers` and `rejectedIntents`.

`skills/pxs-character-gen/SKILL.md` declares `name: pxs-character-gen` and trigger-oriented description, with Steps 1–6:

1. Concept and palette — design/process rule constrained to the template (no hand-written rig/BT skeleton); strict validation and simulation do not compare rig/tree skeletons against the template, so this is not an automated validation gate.
2. Initialize — `pxs-gen init --template starter-humanoid <dir>`; gate: exit 0 and JSON reports `revision: 1` and a `checkpoints` entry `{ id: "checkpoint-1", name: "init" }`.
3. Parts — upsert/region patch; gate: `pxs-gen validate --strict --workspace <dir>` exits 0 with zero `RAGGED_ROW`/`UNKNOWN_SYMBOL`/`POSE_DRIFT`.
4. Actions and tree — `waitForCompletion: true` action leaves; gate: `pxs-gen simulate --workspace <dir> --ticks 300 --seed 42 --strict` exits 0 with `duplicateTriggers == 0` and `rejectedIntents == 0`.
5. Spatial acceptance — per part `render-preview --mode part_aligned --part <id> --scale 8`, adjust anchors 1px with `patch-part-anchor` until anchor cell/bbox fit, then `render-preview --mode inspect` and `pxs-gen checkpoint --name aligned`.
6. Package — `pxs-gen build --out <dir>/dist`, strict validate, and host integration; standalone proof is `test/starter-standalone.test.ts` in-repo or a live tokenized `pxs-gen preview`.

Standalone runnable proof:

- `examples/starter-humanoid/index.html` uses an import map pointing at `../../dist/{protocol,pixel,runtime,render-canvas2d}/src/index.js`, fetches `../../dist/character.source.json`, loads `./main.js`, and contains no `http://`/`https://` URL.
- `examples/starter-humanoid/main.js` exports `mountStarter({ canvas, scheduler, bundle })` returning `{ controller, runtime, framesDrawn }`, builds a `Runtime`, `BakedCharacterBank` and `CharacterController`, and also runs as a script with `--bundle <file> --ticks <n>` on a stub canvas.
- `test/starter-standalone.test.ts` builds the package into an isolated temp package directory (copying `package.json`/`LICENSE`/`README.md`, producing temp `dist/`, symlinking `node_modules/pxs-gen` to it) so it never reads or mutates repository `dist/`; it mounts on a recording stub canvas, draws 300 frames asserting one frame-sized `putImageData` per frame and a headless-equal `eventHash`.
- `scripts/build-package.ts` defaults to repository `dist/` but accepts an optional absolute `PXS_GEN_DIST_DIR` override ending in `dist`; unsafe overrides (filesystem root, repository root, ancestors of repository root, basename not `dist`) are rejected before any recursive deletion.

## Invariants

- Starter pack, manifest and scanned example directories remain 100% fresh MIT content; no PixelAlchemist asset, named-IP asset or third-party image is copied or referenced.
- Strict validation machine codes stay stable (`RAGGED_ROW`, `UNKNOWN_SYMBOL`, `POSE_DRIFT`; warnings vs errors as defined) and never mutate frozen protocol semantics.
- Skill steps bind to executable gates with the exact commands above; a failed gate stops progression; the Step 2 gate uses real init checkpoints evidence, not a parameter echo.
- The standalone proof must not depend on shared `dist/` state during parallel test runs; isolated temp builds preserve default build behavior and guard destructive override paths.

## Where it lives

- Strict validation: `packages/workspace/src/validate.ts`, `packages/cli/src/workspace-commands.ts`
- Pack and manifest: `fixtures/starter-humanoid/`
- Init template: `packages/cli/src/init.ts`, `packages/workspace/src/workspace.ts` (`CharacterWorkspace.create`)
- Skill: `skills/pxs-character-gen/SKILL.md`
- Standalone example/proof: `examples/starter-humanoid/`, `test/starter-standalone.test.ts`, `scripts/build-package.ts`, `test/build-package.test.ts`
- Workflow/pack tests: `packages/cli/test/skill-workflow.test.ts`, `packages/cli/test/init.test.ts`, `packages/workspace/test/starter-pack.test.ts`, `packages/workspace/test/validate.test.ts`, `packages/cli/test/workspace.test.ts`
- Decision rationale: `.agents/adr/implemented/architecture/2026-12-14-agent-control-plane-lightweight-viewer-and-skill-gates.md`

## Change obligations

A change to validation codes/thresholds, pack layout, manifest schema, init template behavior, skill gate commands/order or standalone proof/build script must update the corresponding tests, the manifest hashes, this page and the ADR. Any new starter asset requires fresh MIT provenance and a matching manifest entry with sha256 in the same change.
