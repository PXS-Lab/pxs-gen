<p align="center">
  <img src="./docs/assets/pxs-gen-hero.png" alt="pxs-gen — Concept-first character protocol, multi-resolution procedural studio, and TypeScript runtime" width="100%" />
</p>

<h1 align="center">pxs-gen</h1>

<p align="center">
  <strong>Concept-first character protocol, multi-resolution pixel &amp; voxel studio, and zero-dependency TypeScript runtime.</strong>
</p>

<p align="center">
  <a href="https://github.com/PXS-Lab/pxs-gen/actions/workflows/ci.yml"><img src="https://github.com/PXS-Lab/pxs-gen/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="License: MIT" /></a>
  <a href="./docs/protocol-v1.md"><img src="https://img.shields.io/badge/protocol-pxs--gen%2F1.0-0ea5e9.svg" alt="Protocol: pxs-gen/1.0" /></a>
  <a href="./package.json"><img src="https://img.shields.io/badge/TypeScript-ESM-3178c6.svg" alt="TypeScript ESM" /></a>
</p>

<p align="center">
  <strong>English</strong> | <a href="./README.zh-CN.md">简体中文</a>
</p>

---

**pxs-gen** decouples **what a character is** (slots, limbs, facings, actions, and behavior trees) from **how it is authored and rendered** (multi-tier pixel art, concept-art conversion, MagicaVoxel models, Canvas 2D, PixiJS, or Three.js).

- **Concept-First Protocol (`pxs-gen/1.0`)**: Author modular character rigs with semantic palettes, equipment slots, directional facings, and timeline-driven actions.
- **Multi-Resolution Studio**: Build clean characters across `48×48`, `72×72`, `128×128`, and `256×256` tiers from procedural archetype templates, concept-art PNG imports, Aseprite round-trips, or `.vox` models.
- **Zero-Dependency Runtime**: Compile character banks into deterministic runtime instances driven by seeded behavior trees—portable across browsers, game loops, React, Vue, PixiJS, and Three.js.
- **Agent-Native Workflow**: Create, inspect, critique, and refine characters interactively with an installable Agent Skill, CLI, 18 MCP tools, and a live browser inspector.

---

## Showcase

Multi-resolution characters authored across `48×48`, `72×72`, `128×128`, and `256×256` tiers:

<p align="center">
  <img src="./docs/assets/showcase-tiers.png" alt="Multi-resolution character gallery across 48x48, 72x72, 128x128, and 256x256 tiers" width="100%" />
</p>

| [Ember Knight (`48×48 · Walk`)](./examples/characters/ember-knight-48/) | [Moss Ranger (`72×72 · Walk`)](./examples/characters/moss-ranger-72/) | [Astral Mage (`128×128 · Walk`)](./examples/characters/astral-mage-128/) | [Lantern Warden (`256×256 · Walk`)](./examples/characters/lantern-warden-256/) |
| :---: | :---: | :---: | :---: |
| <img src="./docs/assets/showcase-ember-knight-48-walk.gif" alt="Ember Knight 48x48 walk cycle" width="180" /> | <img src="./docs/assets/showcase-moss-ranger-72-walk.gif" alt="Moss Ranger 72x72 walk cycle" width="180" /> | <img src="./docs/assets/showcase-astral-mage-128-walk.gif" alt="Astral Mage 128x128 walk cycle" width="180" /> | <img src="./docs/assets/showcase-lantern-warden-256-walk.gif" alt="Lantern Warden 256x256 walk cycle" width="180" /> |

Full `48×48` action set (`idle`, `walk`, `attack`, `slash`, `dash`, `roll`) compiled from a single [`ember-knight-48`](./examples/characters/ember-knight-48/) bundle:

<p align="center">
  <img src="./docs/assets/showcase-ember-knight-48-actions.gif" alt="Ember Knight 48x48 full action set: idle, walk, attack, slash, dash, and roll" width="100%" />
</p>

Adaptive concept-art import scales a single illustration across all four canvas tiers while preserving crisp silhouettes and semantic color slots:

<p align="center">
  <img src="./docs/assets/showcase-concept-import.png" alt="Adaptive concept-art import across 48, 72, 128, and 256 pixel tiers" width="100%" />
</p>

---

## Quick Start

### Prerequisites

- **Node.js & npm**: Check the `engines.node` requirement in [package.json](./package.json).
- **Git LFS** (optional, when cloning this repository to pull showcase images): `git lfs pull`.

### Run a Character in TypeScript

Install the core package:

```bash
npm install pxs-gen
```

Load a bundle, bake or decode a bank, step the deterministic behavior-tree runtime, and draw to Canvas 2D:

```ts
import { validateBundle, type CharacterBundle } from 'pxs-gen/protocol';
import { BakedCharacterBank } from 'pxs-gen/pixel';
import { Runtime } from 'pxs-gen/runtime';
import { CharacterController, definePxsCharacter } from 'pxs-gen/render-canvas2d';

// 1. Validate a character bundle against pxs-gen/1.0
const bundle: CharacterBundle = await fetch('./character.json').then((r) => r.json());
const check = validateBundle(bundle);
if (!check.ok) {
  throw new Error(check.errors.map((e) => e.message).join('; '));
}

// 2. Initialize the bank and deterministic runtime
const bank = new BakedCharacterBank(bundle);
const runtime = new Runtime({ bundle, bank, seed: 42 });

// 3. Drive a Canvas 2D controller or register <pxs-character>
const canvas = document.querySelector('canvas')!;
const controller = new CharacterController(canvas, runtime);
controller.start();

// Or mount as a framework-agnostic Web Component:
// <pxs-character action="idle" facing="s" scale="4"></pxs-character>
definePxsCharacter();
```

Framework integrations are available in [examples/react/](./examples/react/) and [examples/vue/](./examples/vue/). Complete showcase workspaces and pre-built JSON bundles (`dist/character.source.json`) live in [examples/characters/](./examples/characters/), alongside a minimal host example in [examples/starter-humanoid/](./examples/starter-humanoid/).

### Author Your First Character with the CLI

Run the CLI directly with `npx -y @pxs-gen/cli`, or install it globally (`npm install -g @pxs-gen/cli`) to invoke `pxs-gen`:

```bash
# 1. Scaffold a character workspace from a flagship archetype template
npx -y @pxs-gen/cli init ./my-hero --template pro-vanguard-128

# 2. Validate schema invariants and pixel craft quality
npx -y @pxs-gen/cli validate ./my-hero --strict --craft

# 3. Simulate the behavior tree deterministically
npx -y @pxs-gen/cli simulate ./my-hero --ticks 120 --seed 42 --strict

# 4. Render a contact sheet preview or launch the live browser inspector
npx -y @pxs-gen/cli render-preview ./my-hero --out ./my-hero-preview.png
npx -y @pxs-gen/cli preview ./my-hero

# 5. Build the distributable character bundle and runtime assets
npx -y @pxs-gen/cli build ./my-hero --out ./dist/my-hero
```

When developing inside a clone of this repository, substitute `node packages/cli/src/bin.ts` for `npx -y @pxs-gen/cli`. Available built-in templates for `init --template`: `pro-vanguard-48`, `pro-vanguard-72`, `pro-vanguard-128`, `pro-vanguard-256`, and `starter-humanoid`.

---

## AI Agent Skill & MCP Server

### Install the Agent Skill

Install `pxs-character-gen` via the [skills.sh](https://skills.sh/docs) CLI so your coding agent can author, import, audit, and build compliant characters automatically:

```bash
npx skills add PXS-Lab/pxs-gen --skill pxs-character-gen
```

Common options:

```bash
# Install globally for your user profile
npx skills add -g PXS-Lab/pxs-gen --skill pxs-character-gen

# Target a specific agent environment (e.g., claude-code)
npx skills add PXS-Lab/pxs-gen --skill pxs-character-gen -a claude-code

# Update installed skills to the latest version
npx skills update
```

Read the full skill workflow in [skills/pxs-character-gen/SKILL.md](./skills/pxs-character-gen/SKILL.md).

### Configure the MCP Server

`@pxs-gen/mcp` exposes 18 structured authoring, inspection, and verification tools over `stdio`. Add it to your MCP client configuration using `npx` (no local clone required):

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

If installed globally (`npm install -g @pxs-gen/mcp`), use `"command": "pxs-gen-mcp"` with `"args": []`; inside a local repo checkout, use `"command": "node"` with `"args": ["/path/to/pxs-gen/packages/mcp/src/bin.ts"]`.

| Category | Tools |
| :--- | :--- |
| **Workspace & History** | `pxs_workspace_open`, `pxs_checkpoint`, `pxs_undo` |
| **Parts & Motion** | `pxs_upsert_part`, `pxs_patch_part_region`, `pxs_patch_part_anchor`, `pxs_patch_clip`, `pxs_compose_motion`, `pxs_bake_character`, `pxs_set_tree` |
| **Import & Export** | `pxs_import_png`, `pxs_export_aseprite`, `pxs_import_aseprite` |
| **Quality & Build** | `pxs_validate`, `pxs_audit_craft`, `pxs_simulate`, `pxs_render_preview`, `pxs_build` |

---

## Workflows & Guides

### Import Concept Art or Pixel Sheets (`import-png`)

Convert either exact pixel sheets or full-resolution concept illustrations into semantic character parts:

```bash
# Convert a high-resolution concept illustration into a 72x72 adaptive part
node packages/cli/src/bin.ts import-png ./my-hero \
  --file ./concept.png \
  --mode concept \
  --target-size 72 \
  --color-mode adaptive \
  --allowed-slots head,torso,legs,cape

# Import an exact pre-aligned pixel sheet
node packages/cli/src/bin.ts import-png ./my-hero \
  --file ./sprite.png \
  --mode exact
```

Run `audit-craft --strict --json` after editing parts to verify silhouette cleanliness, palette discipline, and tier detail targets.

### Compose Procedural Motion & Round-Trip with Aseprite

Layer multi-direction procedural animations or edit sprites directly in Aseprite:

```bash
# Synthesize procedural motion and bake compiled frames
node packages/cli/src/bin.ts compose-motion ./my-hero
node packages/cli/src/bin.ts bake-character ./my-hero

# Export to Aseprite JSON/layers, edit externally, then re-import
node packages/cli/src/bin.ts export-aseprite ./my-hero --out ./my-hero.aseprite.json
node packages/cli/src/bin.ts import-aseprite ./my-hero --file ./my-hero.aseprite.json
```

### Live Browser Inspector

`preview` launches an authenticated local web viewer (`http://127.0.0.1:<port>/#token=<token>`) with live workspace hot-reload, frame stepping, part visibility toggles, and directional inspection.

### Render in 3D Voxel, PixiJS, or Extend with Plugins

- **3D Voxel (`@pxs-gen/voxel`)**: Parse MagicaVoxel `.vox` files (`parseVox`), import voxel parts (`importVoxAsPart`), sample 3D frames (`sampleVoxelCharacter`), and mount Three.js scenes (`createVoxelScene`).
- **PixiJS (`@pxs-gen/render-pixi`)**: Mount characters onto PixiJS v8 stages with `createPixiCanvasSurface` and `mountPixiCharacter`.
- **Custom Extensions (`@pxs-gen/matter`)**: Attach domain-specific material, elemental, or gameplay behaviors outside the core protocol using `registerMatterExtension`, `createMatterPlugin`, and `registerMatterPlugin`.

---

## Architecture & Reference

```mermaid
flowchart LR
  Input["Templates / Concept PNG / Aseprite / VOX"] --> Studio["@pxs-gen/workspace\n(@pxs-gen/craft + @pxs-gen/bakery)"]
  Studio -->|"validate & build"| Bundle["pxs-gen/1.0 Bundle"]
  Bundle --> Pixel["pxs-gen/pixel\n(Live & Baked Banks)"]
  Bundle --> Runtime["pxs-gen/runtime\n(BehaviorTree & Timeline)"]
  Pixel --> Canvas2D["pxs-gen/render-canvas2d\n(<pxs-character>)"]
  Pixel --> Pixi["@pxs-gen/render-pixi\n(PixiJS v8)"]
  Bundle --> Voxel["@pxs-gen/voxel\n(Three.js / .vox)"]
  Runtime --> Ext["@pxs-gen/matter\n(Extensions)"]
```

### Core Package Exports (`pxs-gen`)

| Subpath | Key Exports | Purpose |
| :--- | :--- | :--- |
| `pxs-gen/protocol` | `validateBundle`, `CharacterBundle` | Schema types, invariants, and bundle validation |
| `pxs-gen/pixel` | `LiveCharacterBank`, `BakedCharacterBank`, `CompiledCharacterBank`, `bakeCharacter`, `compileHashOf` | Palette resolution, frame baking, and deterministic hashing |
| `pxs-gen/runtime` | `Runtime`, `BehaviorTreeRunner` | Seeded simulation loop, action clips, and behavior-tree execution |
| `pxs-gen/render-canvas2d` | `CharacterController`, `drawFrame`, `definePxsCharacter` | Canvas 2D renderer and `<pxs-character>` custom element (`action`, `facing`, `scale`) |

### CLI Reference

| Command | Description |
| :--- | :--- |
| `init` | Create a character workspace from `pro-vanguard-{48,72,128,256}` or `starter-humanoid` |
| `import-png` | Import pixel art (`--mode exact`) or concept art (`--mode concept`) into a part slot |
| `upsert-part` | Create or replace a named character part definition |
| `patch-part-region` | Patch pixel cells inside a part region |
| `patch-part-anchor` | Update pivot and attachment anchor coordinates for a part |
| `patch-clip` | Edit action clip frames, offsets, durations, or FX tags |
| `compose-motion` | Generate procedural motion curves across facings and actions |
| `bake-character` | Bake procedural/live parts into a compiled character bank |
| `set-tree` | Replace or update the character's behavior tree |
| `validate` | Validate protocol compliance (`--strict`) and craft rules (`--craft`) |
| `audit-craft` | Run craft diagnostics (`--strict`, `--json`) |
| `simulate` | Run seeded behavior-tree ticks (`--ticks`, `--seed`, `--strict`) |
| `render-preview` | Render a static preview PNG contact sheet |
| `preview` | Start the live local browser inspector |
| `build` | Compile and emit production bundle artifacts |
| `export-aseprite` | Export character layers and tags to Aseprite JSON |
| `import-aseprite` | Import edited Aseprite JSON back into the workspace |
| `checkpoint` | Save a named workspace rollback snapshot |
| `undo` | Restore the workspace to a previous snapshot |

### Package Ecosystem

#### Published npm Packages (6)

| Package | Target Audience | Role |
| :--- | :--- | :--- |
| `pxs-gen` | App & game developers | Zero-dependency ESM package exporting `protocol`, `pixel`, `runtime`, and `render-canvas2d` |
| `@pxs-gen/cli` | Creators & CI workflows | Command-line studio (`pxs-gen`), bundled archetype templates, and live browser previewer |
| `@pxs-gen/mcp` | AI coding agents | Lightweight `stdio` MCP server (`pxs-gen-mcp`) exposing 18 character authoring & audit tools |
| `@pxs-gen/voxel` | Three.js / voxel users | MagicaVoxel `.vox` parser, importer, and Three.js scene renderer (`three` peer dep) |
| `@pxs-gen/render-pixi` | PixiJS games | PixiJS v8 character renderer adapter (`pixi.js` optional peer dep) |
| `@pxs-gen/matter` | Gameplay extension authors | Optional `pxs.matter` validator and deterministic runtime plugin |

#### Internal Workspace Modules (9, Private)

These modules remain private inside the monorepo and are bundled directly into the published packages above:

- **Core (`pxs-gen`)**: `@pxs-gen/protocol`, `@pxs-gen/pixel`, `@pxs-gen/runtime`, `@pxs-gen/render-canvas2d`
- **Tooling (`@pxs-gen/cli`, `@pxs-gen/mcp`)**: `@pxs-gen/craft`, `@pxs-gen/bakery`, `@pxs-gen/workspace`, `@pxs-gen/viewer` (CLI only)
- **Fixtures**: `@pxs-gen/voxel-fixture`

Further reading: [Protocol Specification v1](./docs/protocol-v1.md) · [Releasing & npm OIDC Guide](./docs/releasing.md)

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
npm run freeze-report
```

## License

Released under the [MIT License](./LICENSE).
