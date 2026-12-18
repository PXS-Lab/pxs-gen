<p align="center">
  <img src="./docs/assets/pxs-gen-hero.png" alt="pxs-gen — six verified 64x64 characters on the pxs-gen/2.0 pixel character protocol" width="100%" />
</p>

<h1 align="center">pxs-gen</h1>

<p align="center">
  <strong>Pixel-only 64×64 character protocol, deterministic compiler, playback runtime, zero-dependency Canvas 2D renderer, CLI, MCP server and static Viewer.</strong>
</p>

<p align="center">
  <a href="https://github.com/PXS-Lab/pxs-gen/actions/workflows/ci.yml"><img src="https://github.com/PXS-Lab/pxs-gen/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="License: MIT" /></a>
  <img src="https://img.shields.io/badge/protocol-pxs--gen%2F2.0-0ea5e9.svg" alt="Protocol: pxs-gen/2.0" />
  <a href="./package.json"><img src="https://img.shields.io/badge/TypeScript-ESM-3178c6.svg" alt="TypeScript ESM" /></a>
</p>

<p align="center">
  <strong>English</strong> | <a href="./README.zh-CN.md">简体中文</a>
</p>

---

**pxs-gen** describes a fixed 64×64 pixel character as a portable `pxs-gen/2.0` delta bundle on the immutable `humanoid-64` base, compiles it into deterministic frames, and drives or renders it in the browser with zero runtime dependencies.

- **Protocol (`pxs-gen/2.0`)** — fixed 64×64 canvas, `groundY = 50`, delta-only bundles, 3-tone or 6-tone color ramps, semantic material symbols and part flags, per-layer action frames, closed body/equipment/VFX slots, 9 layer groups, 14 pose variants, 14 generic VFX ids, typed `pxs-action-ext/2.0` action extensions and the locked 28-action `2.0.0` library.
- **Compiler (`pxs-gen/pixel`)** — `compileV2Character` / `compileV2Bundle` resolve per-layer transforms through the deterministic 10-pass compositor and produce RGBA frames without per-frame pose fields, plus structural diagnostics (`EDGE_OVERFLOW`, `ANCHOR_DRIFT`, `LAYER_CLIPPING`, `DETACHED_LIMB`, `POSE_MISSING`, `EMPTY_FRAME`; `POSE_MISSING` is explicit-only).
- **Runtime & renderer** — `createV2Playback` drives deterministic playback; `drawFrame`, `drawFrameComposite`, `CharacterController` and `<pxs-character>` render to Canvas 2D in browsers, React and Vue.
- **Authoring tools** — the `pxs-gen` CLI (exactly 12 commands), the `@pxs-gen/mcp` stdio server (exactly 8 tools) and a static local Viewer studio with showcase switching, drag-and-drop loading, zoom/facing controls, a grouped 28-action deck, whitebox comparison, guides, slot try-on and a machine diagnostics channel.
- **Verified characters** — Starter (`starter-humanoid`) plus Knight, Mage, Rogue, Engineer and Archer are original MIT-licensed delta bundles, all verified with `node scripts/qa-fidelity.ts --bundle <dir> --strict`: 28 actions and 110 frames each, 0 errors, 0 `POSE_MISSING`, 0 overflow, and at least 2 unique frame hashes per preset action.

## Showcase

All showcase images are generated deterministically from the six verified bundles with `compileV2Character` + `drawFrame`. Click a portrait for its idle GIF; the six-tile hero is `1536×320`, and `characters[]` hashes and bundle provenance live in [`docs/assets/showcase-provenance.json`](./docs/assets/showcase-provenance.json).

| Starter | Knight | Mage | Rogue | Engineer | Archer |
| :---: | :---: | :---: | :---: | :---: | :---: |
| [![Starter](./docs/assets/showcase-starter-humanoid.png)](./docs/assets/showcase-starter-humanoid-idle.gif) | [![Knight](./docs/assets/showcase-knight.png)](./docs/assets/showcase-knight-idle.gif) | [![Mage](./docs/assets/showcase-mage.png)](./docs/assets/showcase-mage-idle.gif) | [![Rogue](./docs/assets/showcase-rogue.png)](./docs/assets/showcase-rogue-idle.gif) | [![Engineer](./docs/assets/showcase-engineer.png)](./docs/assets/showcase-engineer-idle.gif) | [![Archer](./docs/assets/showcase-archer.png)](./docs/assets/showcase-archer-idle.gif) |
| [idle GIF](./docs/assets/showcase-starter-humanoid-idle.gif) | [idle GIF](./docs/assets/showcase-knight-idle.gif) | [idle GIF](./docs/assets/showcase-mage-idle.gif) | [idle GIF](./docs/assets/showcase-rogue-idle.gif) | [idle GIF](./docs/assets/showcase-engineer-idle.gif) | [idle GIF](./docs/assets/showcase-archer-idle.gif) |

---

## Quick Start

### Prerequisites

- **Node.js** — `engines.node` in [package.json](./package.json) (`>=22.18.0`). All core packages are ESM and have no third-party runtime dependencies.

### Run a Character in TypeScript

Install the core package:

```bash
npm install pxs-gen
```

Validate a `pxs-gen/2.0` bundle, compile it and draw it to Canvas 2D:

```ts
import { validateV2Bundle, type V2Bundle } from 'pxs-gen/protocol';
import { compileV2Character } from 'pxs-gen/pixel';
import { CharacterController, drawFrame } from 'pxs-gen/render-canvas2d';

// 1. Validate against pxs-gen/2.0
const bundle = (await fetch('./character.json').then((r) => r.json())) as V2Bundle;
const check = validateV2Bundle(bundle);
if (!check.ok) {
  throw new Error(check.issues.map((issue) => `${issue.path}: ${issue.message}`).join('; '));
}

// 2. Compile deterministic 64x64 frames
const character = compileV2Character(bundle);

// 3. Drive a Canvas 2D controller
const canvas = document.querySelector('canvas')!;
const context = canvas.getContext('2d')!;
const controller = new CharacterController({
  character,
  onFrame(_sample, frame) {
    if (!frame) return;
    canvas.width = frame.width;
    canvas.height = frame.height;
    drawFrame(context, frame);
  },
});
controller.setAction('idle');
controller.start();
```

Headless playback uses the same compiled character:

```ts
import { compileV2Character } from 'pxs-gen/pixel';
import { createV2Playback } from 'pxs-gen/runtime';

const character = compileV2Character(bundle);
const runtime = createV2Playback(character);
runtime.play('idle');
const sample = runtime.step(16);
console.log(sample.actionId, sample.frameIndex, sample.frameCount);
```

Framework integrations live in [examples/react/](./examples/react/) and [examples/vue/](./examples/vue/); the standalone host lives in [examples/starter-humanoid/](./examples/starter-humanoid/). The built-in `starter-humanoid` fixture is in [fixtures/starter-humanoid/](./fixtures/starter-humanoid/).

### Author a Character with the CLI

Run the CLI with `npx -y @pxs-gen/cli` or install it globally (`npm install -g @pxs-gen/cli`) and call `pxs-gen`:

```bash
# 1. Create a workspace from the built-in humanoid-64 template (bundle id: starter-humanoid)
npx -y @pxs-gen/cli init ./my-hero

# 2. Validate the pxs-gen/2.0 bundle
npx -y @pxs-gen/cli validate ./my-hero

# 3. Render one action frame to PNG and print its Spatial Manifest 2.0
npx -y @pxs-gen/cli render ./my-hero --action idle --frame 0 --out ./my-hero-idle.png

# 4. Build canonical source and the pxs-gen/build/2.0 artifact
npx -y @pxs-gen/cli build ./my-hero --out ./my-hero-dist

# 5. Save a named checkpoint and restore the latest checkpoint
npx -y @pxs-gen/cli checkpoint ./my-hero --message aligned
npx -y @pxs-gen/cli undo ./my-hero

# 6. Simulate deterministic playback from the built bundle
npx -y @pxs-gen/cli simulate --bundle ./my-hero-dist/character.json --ticks 120 --seed 42 --strict

# 7. Start the static loopback Viewer
npx -y @pxs-gen/cli preview --port 4173

# 8. Export deterministic sprite sheets, GIFs and JSON (ZIP is optional)
npx -y @pxs-gen/cli export ./my-hero --out ./dist/my-hero-export

# Include the Viewer-ready ZIP explicitly with --formats zip,manifest
npx -y @pxs-gen/cli export ./my-hero --out ./dist/my-hero-zip --formats zip,manifest
```

Inside a repository checkout, substitute `node packages/cli/src/bin.ts` for `npx -y @pxs-gen/cli`. `humanoid-64` is the only built-in template for `init --template`; it produces the `starter-humanoid` bundle with original starter rasters.

---

## AI Agent Skill & MCP Server

### Skills

Three Agent Skills ship for `pxs-gen/2.0`; install them with the [skills.sh](https://skills.sh/docs) CLI:

- `pxs-character-gen` — emit guides and prompts, import reference PNGs, author, validate, render, build, simulate and preview `pxs-gen/2.0` characters: [skills/pxs-character-gen/SKILL.md](./skills/pxs-character-gen/SKILL.md).
- `pxs-character-export` — export workspaces or bundles to sprite sheets, GIFs, frame sequences, Aseprite/TexturePacker JSON, Godot SpriteFrames, manifests and Viewer-ready ZIP archives: [skills/pxs-character-export/SKILL.md](./skills/pxs-character-export/SKILL.md).
- `pxs-action-create` — emit action guides and prompts, slice and decompose sheets into `pxs-action-ext/2.0` extensions and draft `pxs-action-ext-proposal/1` PR proposals for open poses: [skills/pxs-action-create/SKILL.md](./skills/pxs-action-create/SKILL.md).

```bash
npx skills add PXS-Lab/pxs-gen --skill pxs-character-gen
npx skills add PXS-Lab/pxs-gen --skill pxs-character-export
npx skills add PXS-Lab/pxs-gen --skill pxs-action-create

# Global install for the current user
npx skills add -g PXS-Lab/pxs-gen --skill pxs-character-gen
npx skills add -g PXS-Lab/pxs-gen --skill pxs-character-export
npx skills add -g PXS-Lab/pxs-gen --skill pxs-action-create

# Target a specific agent environment (for example claude-code)
npx skills add PXS-Lab/pxs-gen --skill pxs-character-export -a claude-code

# Update installed skills
npx skills update
```

### Configure the MCP Server

`@pxs-gen/mcp` exposes exactly 8 structured character tools over `stdio`:

```json
{
  "mcpServers": {
    "pxs-gen": {
      "command": "npx",
      "args": ["-y", "@pxs-gen/mcp"]
    }
  }
}
```

If installed globally (`npm install -g @pxs-gen/mcp`), use `"command": "pxs-gen-mcp"` with `"args": []`; in a local checkout use `"command": "node"` with `"args": ["/path/to/pxs-gen/packages/mcp/src/bin.ts"]`. Every tool requires an absolute `workspace` path.

| Tool | Arguments | Purpose |
| :--- | :--- | :--- |
| `pxs_init` | `workspace`, optional `template` (`humanoid-64`) | Create a workspace with initial checkpoint `init`. |
| `pxs_validate` | `workspace`, optional `strict` boolean | Validate the bundle; `strict` adds compiled structural errors. |
| `pxs_render` | `workspace`, `action`, `frame`, `out` | Render one frame PNG and return its Spatial Manifest 2.0. |
| `pxs_build` | `workspace`, `out` | Write canonical `character.json` and `character.build.json`. |
| `pxs_checkpoint` | `workspace`, `message` | Snapshot `character.json` as a named checkpoint. |
| `pxs_undo` | `workspace`, optional `checkpointId` | Restore the latest or named checkpoint as a new revision. |
| `pxs_preview` | `workspace`, optional `action`, optional `frame` | Read-only frame PNG (base64) + manifest; writes no files. A standalone directory containing only `character.json` previews at revision 1 and does not create `.pxs-gen`; when `.pxs-gen` exists it reads revision metadata and checks the pending commit journal, returning `RECOVERY_REQUIRED` without recovering if a journal is pending. |
| `pxs_export` | `workspace`, `out`, optional `formats`, `actions`, `scale` (1\|2\|4), `padding` (0..16), `facing` (e\|w), `hideEquipment`, `background` (`transparent` or `#rrggbb`), `extensions` | Write deterministic export outputs to `out` and return the `pxs-gen/export-manifest/1` manifest. |

---

## Viewer and Authoring Workflow

### Authoring Workflow

1. `init ./my-hero` creates `character.json` and the initial `checkpoint-1` snapshot at revision 1 (`init`).
2. Edit the `pxs-gen/2.0` delta bundle (`palette` ramps/materials/slotRamps, `parts` rasters/symbols/flags, `equipment`, optional `vfxParts`/`vfx`/`actionExtensions`), or use the internal `@pxs-gen/workspace` kernel class `CharacterWorkspace` (`upsertPart`, `patchPartRegion`, `patchPartAnchor`, `importPng`, `checkpoint`, `undo`, `renderPreview`, `validate`). Required pose variants come from `REQUIRED_LAYER_POSES`; check a bundle with `node scripts/qa-fidelity.ts --bundle <dir> --strict`.
3. `validate ./my-hero [--strict]` checks protocol invariants and prints `{ ok, issues }`; exit code `3` means validation errors.
4. `render ./my-hero --action <id> --frame <n> --out <png>` writes one deterministic logical 64×64 frame as a 256×256 PNG at the default scale 4 and prints its `pxs-gen/spatial-manifest/2.0` manifest.
5. `build ./my-hero --out ./my-hero-dist` writes canonical `character.json` and `character.build.json` (`pxs-gen/build/2.0`).
6. `checkpoint` snapshots tracked `character.json` under a new id `checkpoint-<newRevision>` matching the bumped revision (after init, the first explicit checkpoint is `checkpoint-2`/revision 2; existing checkpoints are never overwritten); CLI `undo` restores only the latest checkpoint as a new revision (restore a named checkpoint with MCP `pxs_undo { workspace, checkpointId }` or `@pxs-gen/workspace` `CharacterWorkspace.undo(id)`).
7. `simulate` runs deterministic playback (`--bundle` or `--workspace`, `--ticks`, optional `--action`, `--dt`, `--speed`, `--facing`, `--hide-equipment`, `--seed`, `--strict`).
8. `preview` serves the static Viewer on loopback.
9. `export ./my-hero --out ./dist/my-hero-export` writes PNG strips/grids, animated GIFs, frame sequences, Aseprite/TexturePacker JSON, Godot `SpriteFrames` and a `pxs-gen/export-manifest/1` manifest; ZIP is optional and is written only when `zip` is included (for example `--formats zip,manifest`).
10. `guide --out ./guides` writes the three whitebox reference PNGs plus `prompt-template.md` and `prompt-template.json` (`pxs-gen/prompt-template/1`).
11. `import ./my-hero --parts hair=./hair.png --out ./hair-delta.json` converts reference PNGs into a delta-only bundle.
12. `slice ./my-hero --sheet ./wave.png --id wave --name Wave --frames 4 --out ./wave.json` decomposes an action sheet into a validating `pxs-action-ext/2.0` extension or, when a pose is outside the closed set, writes a `pxs-action-ext-proposal/1` PR draft under `--out-dir` (default `./pxs-action-proposals/<id>/`).

### The Static Viewer

`pxs-gen preview [--port <n>] [--dist <dir>]` prints the loopback URL (`http://127.0.0.1:<port>/`, default port `4173`) and serves the static Viewer from the CLI package. The server accepts only GET/HEAD on loopback origins and exposes no workspace, upload or token API — character files stay in the browser.

Workflow:

1. Open the printed URL. The Viewer auto-loads the built-in `Whitebox` (`humanoid-64`) showcase entry, plays `idle` and reports `Loaded`; the Showcase switcher loads Whitebox, Starter, Knight, Mage, Rogue, Engineer and Archer with the same `source: 'showcase'` path.
2. Drop or choose a character JSON (`character.json` / `bundle.json` or another `.json` bundle), a folder containing the bundle, or a ZIP archive with `character.json` / `bundle.json` at its root (16 MiB compressed and 64 MiB expanded limits). A loaded file/folder/ZIP replaces the showcase entry.
3. Optionally add `pxs-action-ext/2.0` action extension JSON files (up to 8 per load), before or after loading the character. Invalid character or extension drops show a plain-language toast for 4 seconds, keep the previous character loaded, and report details only in the diagnostics channel.
4. Inspect and iterate:
   - **Stage and view** — Zoom `4x`, `6x`, `8x`; Facing `Right` (`e`) / `Left` (`w`); Whitebox compare `Off`, `Onion-skin` (`onion-skin`, half-alpha base composite) and `Side-by-side` (`side-by-side`, two 64×64 frames); Guides `Grid` (8 px strong lines), `Ground` (`y = 50`) and `Body` (32×32 at `[16, 18]`).
   - **Action Deck** — grouped under `Locomotion`, `Combat`, `Reactions` and `Extensions`; all 28 preset actions in constant order plus validated extension actions sorted by id.
   - **Playback** — Play/Pause, Step, Restart and speeds `0.25x`, `0.5x`, `1x`, `2x`.
   - **Slot try-on** — toggles for 5 body slots, 8 equipment slots and VFX (14 toggles total) plus a `Whitebox` toggle for `hideEquipment`; slots absent from the loaded bundle are disabled with `title="Not present on this character"`.
   - **Machine diagnostics** — no table walls or QA panel in the human UI. The Viewer publishes a deep-frozen `pxs-gen/viewer-diagnostics/1` report to `window.__PXS_VIEWER_DIAGNOSTICS__` and an identical canonical JSON string in the hidden `<script id="pxs-viewer-diagnostics" type="application/json">` element after each load, extension attach and slot toggle. Use `node scripts/qa-fidelity.ts --bundle <dir> --strict` for deterministic fidelity gates and `node scripts/qa-viewer.ts --dist packages/viewer/dist --out <dir> [--character <file>] [--extension <file>]` for the headless Viewer proof.

---

## Export

`pxs-gen export <dir|bundle.json> --out <dir>` (or MCP `pxs_export`) writes deterministic outputs for the selected actions. A positional ending in `.json` reads a bundle file read-only; any other positional opens a workspace. Defaults emit `png,gif,frames,aseprite,texturepacker,godot,manifest` with scale 1, padding 0, facing `e`, transparent background and no extensions; `--out` must be absent or empty. ZIP is optional and not in the defaults: request it with `--formats zip,manifest` or include `zip` in the format list.

```bash
pxs-gen export ./my-hero --out ./dist/my-hero-export
pxs-gen export ./my-hero --out ./dist/my-hero-zip --formats zip,manifest
```

| Format | Output | Notes |
| :--- | :--- | :--- |
| `png` | `<bundleId>-<action>.png` or `<bundleId>.png` | One action is a strip; two or more actions form a grid with `padding` pixels between cells. |
| `gif` | `<bundleId>-<action>.gif` | Animated GIF per action using each frame's `durationMs` and loop flag. |
| `frames` | `<action>/000.png`, `001.png`, ... | Per-frame PNG sequence zero-padded to 3 digits. |
| `aseprite` | `<bundleId>.aseprite.json` | Aseprite JSON hash with `frames` and `meta.frameTags`. |
| `texturepacker` | `<bundleId>.texturepacker.json` | TexturePacker/Phaser JSON with `animations`. |
| `godot` | `<bundleId>.godot.tres` | Godot 4 `SpriteFrames` resource with `AtlasTexture` sub-resources. |
| `manifest` | `<bundleId>.export.json` | Canonical `pxs-gen/export-manifest/1` manifest listing `files[].sha256`. |
| `zip` | `<bundleId>.zip` | Optional, not in the default formats: Viewer-ready ZIP with `character.json`, extension JSON and optional `export/manifest.json`. |

Export determinism: identical inputs and options produce byte-identical files. Repeat the export into two empty directories and compare `files[].sha256` from both manifests. Metadata formats `aseprite`, `texturepacker` and `godot` reference the sheet PNG, so requesting any of them without `png` automatically includes the PNG spritesheet (listed in `files`, with a non-null manifest `sheet`); `manifest`, `gif`, `frames` and `zip` can still be requested without `png`. For the Viewer drop check, export a ZIP with `--formats zip,manifest` (or include `zip` in the format list) and drop `<bundleId>.zip`, or drop a source workspace directory containing `character.json`, onto the Viewer stage; a PNG-only export directory is not a character input. Read `window.__PXS_VIEWER_DIAGNOSTICS__` (`pxs-gen/viewer-diagnostics/1`) for `bundleId`, `contentHash` and zero error counts.

---

## Generate a variant

Generate a reference image outside the core tools, then convert it into a `pxs-gen/2.0` delta bundle. Image generation is never built into the CLI, MCP server or packages.

```bash
pxs-gen guide --out ./guides
pxs-gen import ./my-hero --parts hair=./hair.png --out ./hair-delta.json
```

`guide` writes `character-whitebox.png`, `character-slot-regions.png`, `character-anchor-grid.png`, `prompt-template.md` and `prompt-template.json` (`pxs-gen/prompt-template/1`) with defaults subject `character`, background `transparent` and scale `4` (the scale option accepts `1..8`). Use the PNGs and prompt with an external image tool to produce one PNG per equipment slot (and per required pose). PNGs must be `64x64` or an integer multiple up to `256x256`; transparent background treats `alpha < 128` as background, and a `#rrggbb` key background treats RGB distance `<= 48` as background.

`import` converts those PNGs through a deterministic pipeline: majority-vote downscale, 16-color quantization, `±2 px` alignment, crop to the fixed `SLOT_REGIONS` rectangles, and a 3-tone or 6-tone ramp (`--ramp 3|6`). It writes only the delta for the supplied equipment slots (`hair`, `helmet`, `chest`, `arms_gear`, `legs_gear`, `cape`, `weapon`, `offhand`), preserving the base bundle and body slots; body slots in `--parts` report `SLOT_NOT_ALLOWED`. Pose coverage is explicit-only: supply every variant required by `REQUIRED_LAYER_POSES` through `--poses` (`<slot>:<variant>=<png>`); missing variants report `POSE_COVERAGE_REQUIRED` and no pose is derived, mirrored or copied. `--out <file>` writes canonical delta JSON, `--write` checkpoints `before-import` and writes `<dir>/character.json` transactionally, and neither flag performs a dry run.

Run the feedback loop for each variant, revising the inputs and repeating for at most `3` loops until every gate exits `0`:

```bash
pxs-gen import ./my-hero --parts hair=./hair.png --out <trial>/character.json
pxs-gen validate <trial-dir> --strict
node scripts/qa-fidelity.ts --bundle <trial>/character.json --strict
node scripts/qa-viewer.ts --dist packages/viewer/dist --out <trial>/viewer --character <trial>/character.json
```

The gates require: `import` exit `0`; `validate --strict` exit `0` with `{ "ok": true, "issues": [] }`; `qa-fidelity --strict` exit `0` with `errorCount: 0`, `poseMissingCount: 0`, `overflowCount: 0` and `uniqueFrameHashes >= 2` on all 28 preset actions; and `qa-viewer` exit `0` with `viewer-diagnostics.json` `window.bundleId` equal to the trial id, `errorCount: 0`, `poseMissingCount: 0`, `overflowCount: 0` and `equal: true`.

---

## Create an action

Create custom `pxs-action-ext/2.0` action extensions from a motion brief and an action spritesheet produced outside the tools. Image generation is never built into the CLI, packages or MCP server.

```bash
pxs-gen guide --subject action --id wave --name Wave --frames 4 --out ./guides/action-wave
pxs-gen slice ./my-hero --sheet ./wave.png --id wave --name Wave --frames 4 --out ./wave.json
```

`guide --subject action` writes `action-<id>-grid.png` (256 px cells with the `SLOT_ANCHORS` crosses and ground line), `action-<id>-masks.png` (base layer silhouettes in the fixed nine-color layer key plus a legend; on by default, `--no-masks` opts out) and the `pxs-gen/prompt-template/1` prompt, which always includes the `Layer color key` section and asks for a color-coded mask sheet in its checklist as optional guidance for exact layer ownership; the `--mask` slice input itself is optional and the raw sprite sheet remains the documented default input contract. The refreshed cheapest falsifier on a real 4-frame AI-generated `wave` sheet with the final solver measured minimum `manualRedrawShare` `0.4692` (`<= 0.5` over passes 1–3; prior figure `0.5184210526315789 > 0.5`), so the raw sprite sheet (`--sheet`) is the documented default contract; `--mask` and `--layer` remain optional and are recommended when raw matching yields open-pose proposals or exact layer ownership is needed. `slice` accepts a `64 * k` strip or grid `--sheet`, an optional same-size `--mask` PNG (layer keys `cape #aa00ff`, `legs #ffff00`, `torso #00ffff`, `bust #ff00ff`, `head #ff8800`, `arms #00ff00`, `offhand #0000ff`, `weapon #ff0000`, `vfx #ffffff`; nearest key within RGB distance `<= 48`), per-layer `--layer <group>=<png>[,...]` sheets and passes `1`–`3`; closed-pose results validate as `pxs-action-ext/2.0` and write to `--out`.

When a layer/frame matches no closed pose within F1 `0.5` (`POSE_OUTSIDE_CLOSED_SET`), the command exits `3` and writes a `pxs-action-ext-proposal/1` PR draft to `--out-dir` (default `./pxs-action-proposals/<id>/`): `<id>.proposal.json` (`frameCount` holds the frame count, `frames` is the layer array, placeholders are `<layer>_open_<k>`), `open-poses/<layer>-<frame>.png` samples of that layer's pixels, and a `README.md` with the motion brief, open-pose table, `requiredChanges` list and the rule that `actionLib: "2.0.0"` changes only through a reviewed PR. The command refuses `--out-dir` inside `packages/` or `fixtures/` with `OUTPUT_PATH_REFUSED` and never mutates `packages/**`, `fixtures/**`, workspace bundles or `.pxs-gen`.

---

## Verified Characters

Six original, MIT-licensed `pxs-gen/2.0` delta bundles ship as authoring references: the built-in Starter fixture in [`fixtures/starter-humanoid/`](./fixtures/starter-humanoid/) and five examples in [`examples/characters/`](./examples/characters/). Each bundle has complete inline rasters, 3-tone or 6-tone ramps, declared materials/symbol bindings, per-part poses covering `REQUIRED_LAYER_POSES`, and its own `LICENSE-MANIFEST.json`:

| Character | Bundle | Silhouette focus |
| :--- | :--- | :--- |
| Starter | [`fixtures/starter-humanoid/character.json`](./fixtures/starter-humanoid/character.json) | Original starter humanoid with simple tunic and gear. |
| Knight | [`examples/characters/knight/character.json`](./examples/characters/knight/character.json) | Closed helm, plate, cape, sword and shield. |
| Mage | [`examples/characters/mage/character.json`](./examples/characters/mage/character.json) | Long hair, robe, staff and tome. |
| Rogue | [`examples/characters/rogue/character.json`](./examples/characters/rogue/character.json) | Hood-like hair, light gear, short cape and dual blades. |
| Engineer | [`examples/characters/engineer/character.json`](./examples/characters/engineer/character.json) | Broad gear, hammer and wrench. |
| Archer | [`examples/characters/archer/character.json`](./examples/characters/archer/character.json) | Swept hair, light gear, short cape, bow and quiver. |

Verified with `node scripts/qa-fidelity.ts --strict` over all six bundles (`pxs-gen/qa/1`): every bundle compiles 28 preset actions and 110 frames with 0 errors, 0 warnings, 0 `POSE_MISSING`, 0 `EDGE_OVERFLOW`, and at least 2 unique frame hashes on every preset action; `examples/characters/archetypes.test.ts` also asserts pairwise-distinct `hashBytes` idle frame 0 hashes and manifest hashes. Showcase PNG/GIF assets, the six-tile hero and `characters[]` SHA-256 provenance live in [`docs/assets/showcase-provenance.json`](./docs/assets/showcase-provenance.json); the Viewer headless proof is `scripts/qa-viewer.ts`.

---

## Architecture and Reference

```mermaid
flowchart LR
  Bundle["pxs-gen/2.0 bundle"] --> Protocol["pxs-gen/protocol\n(validate · resolve)"]
  Protocol --> Pixel["pxs-gen/pixel\n(compileV2Character)"]
  Pixel --> Runtime["pxs-gen/runtime\n(createV2Playback)"]
  Pixel --> Render["pxs-gen/render-canvas2d\n(drawFrame · CharacterController)"]
  Runtime --> Render
  Workspace["@pxs-gen/workspace\n(checkpoints · render · build)"] --> Pixel
  CLI["@pxs-gen/cli (12 commands)"] --> Workspace
  CLI --> Viewer["@pxs-gen/viewer\n(static Viewer)"]
  Viewer --> Protocol
  Viewer --> Render
  MCP["@pxs-gen/mcp (8 tools)"] --> Workspace
```

### Core Package Exports (`pxs-gen`)

| Subpath | Key exports | Purpose |
| :--- | :--- | :--- |
| `pxs-gen/protocol` | `validateV2Bundle`, `validateActionExtension`, `resolveV2Bundle`, `V2Bundle`, `HUMANOID_64_BASE`, `ACTION_LIBRARY`, protocol constants | `pxs-gen/2.0` types, constants, validation and pose resolution |
| `pxs-gen/pixel` | `compileV2Bundle`, `compileV2Character`, `diagnoseV2Character` | Deterministic 64×64 frame compiler and structural diagnostics |
| `pxs-gen/runtime` | `createV2Playback` | Deterministic action playback and samples |
| `pxs-gen/render-canvas2d` | `drawFrame`, `drawFrameComposite`, `CharacterController`, `definePxsCharacter` | Zero-DOM Canvas 2D renderer, controller and `<pxs-character>` element |

### CLI Reference

The CLI exposes exactly 12 commands. After `npm install -g @pxs-gen/cli` (or `npx -y @pxs-gen/cli`), the canonical invocation examples are:

```bash
pxs-gen init ./my-hero --template humanoid-64
pxs-gen validate ./my-hero
pxs-gen simulate --workspace ./my-hero --ticks 120 --action idle
pxs-gen render ./my-hero --action idle --frame 0 --out ./preview.png
pxs-gen build ./my-hero --out ./dist/my-hero
pxs-gen checkpoint ./my-hero --message before-edit
pxs-gen undo ./my-hero
pxs-gen preview --port 4173
pxs-gen export ./my-hero --out ./dist/my-hero-export
pxs-gen guide --out ./guides
pxs-gen import ./my-hero --parts hair=./hair.png --out ./hair-delta.json
pxs-gen slice ./my-hero --sheet ./wave.png --id wave --name Wave --frames 4 --out ./wave.json
```

| Command | Usage | Behavior |
| :--- | :--- | :--- |
| `init` | `pxs-gen init <dir> [--template humanoid-64]` | Create a workspace from `humanoid-64` (bundle `starter-humanoid`) with initial `checkpoint-1` (`init`) at revision 1. |
| `validate` | `pxs-gen validate <dir> [--strict]` | Validate the bundle; exit `0` clean, `3` on errors. `--strict` compiles and reports structural errors. |
| `render` | `pxs-gen render <dir> --action <id> --frame <n> --out <file>` | Write one logical 64×64 frame PNG at the default scale 4 (256×256 pixels) and print Spatial Manifest 2.0. |
| `build` | `pxs-gen build <dir> --out <dir>` | Write canonical `character.json` and `character.build.json` (`pxs-gen/build/2.0`). |
| `checkpoint` | `pxs-gen checkpoint <dir> --message <text>` | Snapshot `character.json` under `checkpoint-<newRevision>` matching the bumped revision (after init: `checkpoint-2`/revision 2); existing checkpoints are never overwritten. |
| `undo` | `pxs-gen undo <dir>` | Restore only the latest checkpoint as a new revision; the CLI has no checkpoint-id selector (use MCP `pxs_undo` or `CharacterWorkspace.undo(id)` for a named checkpoint). |
| `simulate` | `pxs-gen simulate --bundle <file> --ticks <n> --seed <n> [--strict]` or `pxs-gen simulate --workspace <dir> --ticks <n> [--action <id>] [--dt <ms>] [--speed 0.25\|0.5\|1\|2] [--facing e\|w] [--hide-equipment] [--strict]` | Print deterministic playback samples and transition events. |
| `preview` | `pxs-gen preview [--port <n>] [--dist <dir>]` | Serve the static Viewer on loopback (no positional workspace argument). |
| `export` | `pxs-gen export <dir\|bundle.json> --out <dir> [--formats <list>] [--actions <list>] [--padding 0..16] [--facing e\|w] [--hide-equipment] [--bg transparent\|#rrggbb] [--extension <list>]` | Write deterministic PNG/GIF/frame/Aseprite/TexturePacker/Godot/manifest/ZIP exports into an empty or absent `--out` directory and print the `pxs-gen/export-manifest/1` manifest; scale is `1`, `2` or `4`. |
| `guide` | `pxs-gen guide --subject character --out <dir> [--bg transparent\|#rrggbb]` | Write the three whitebox reference PNGs plus `prompt-template.md` and `prompt-template.json` (`pxs-gen/prompt-template/1`); scale defaults to `4` (accepts `1..8`). |
| `import` | `pxs-gen import <dir\|bundle.json> --parts <slot>=<png>[,...] [--poses <slot>:<variant>=<png>[,...]] [--id <character-id>] [--ramp 3\|6] [--bg transparent\|#rrggbb] [--name-ramp <slot>=<name>[,...]] [--out <file>] [--write]` | Convert reference PNGs into a delta-only bundle, writing canonical JSON with `--out` or `<dir>/character.json` transactionally with `--write`; dry run otherwise. |
| `slice` | `pxs-gen slice <dir\|bundle.json> --sheet <png> --id <action-id> --name <text> --frames <n> [--layout strip\|grid] [--columns <n>] [--loop\|--no-loop] [--duration <ms>] [--mask <png>] [--layer <group>=<png>[,...]] [--align 0..8] [--colors 4\|8\|16] [--pass 1\|2\|3] [--bg transparent\|#rrggbb] [--out <file>] [--out-dir <dir>]` | Decompose an action sheet into a validating `pxs-action-ext/2.0` extension (`--out`) or write a `pxs-action-ext-proposal/1` PR draft under `--out-dir`. |

### Package Ecosystem

Three lockstep-versioned packages are published from this repository:

| Package | Audience | Role |
| :--- | :--- | :--- |
| `pxs-gen` | App and game developers | Zero-dependency ESM core exporting `protocol`, `pixel`, `runtime` and `render-canvas2d`. |
| `@pxs-gen/cli` | Creators, agents, CI | `pxs-gen` CLI (12 commands), `humanoid-64` template staging `starter-humanoid`, and static Viewer server + assets. |
| `@pxs-gen/mcp` | AI coding agents | `pxs-gen-mcp` stdio server exposing 8 character tools. |

Six private internal workspace modules compile into those distributions: `@pxs-gen/protocol`, `@pxs-gen/pixel`, `@pxs-gen/runtime`, `@pxs-gen/render-canvas2d` into `pxs-gen`; `@pxs-gen/workspace` and `@pxs-gen/viewer` into `@pxs-gen/cli`; `@pxs-gen/workspace` into `@pxs-gen/mcp`.

Further reading: [Protocol v2 contract](./docs/protocol-v2.md) · [Releasing & npm OIDC guide](./docs/releasing.md) · [Authoring Skill](./skills/pxs-character-gen/SKILL.md) · [Export Skill](./skills/pxs-character-export/SKILL.md) · [Action Skill](./skills/pxs-action-create/SKILL.md)

---

## Development

```bash
npm install
npm run typecheck
npm run build
npm run build:packages
npm test
npm run test:examples
npm run verify:package
npm run verify:release-packages
node scripts/render-v2-showcase.ts --all --out docs/assets
node scripts/verify-v2-docs.ts
```

## License

Released under the [MIT License](./LICENSE).
