<p align="center">
  <img src="./docs/assets/pxs-gen-hero.png" alt="pxs-gen — 64x64 pixel character protocol, compiler, runtime and Canvas 2D renderer" width="100%" />
</p>

<h1 align="center">pxs-gen</h1>

<p align="center">
  <strong>Pixel character protocol, compiler, deterministic playback runtime, and zero-dependency Canvas 2D renderer for 64×64 characters.</strong>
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

**pxs-gen** describes a 64×64 pixel character as a portable `pxs-gen/2.0` bundle, compiles it to deterministic frames, and drives or renders it in the browser with zero runtime dependencies.

- **Protocol (`pxs-gen/2.0`)**: Fixed `humanoid-64` base, `1.0.0` preset action library, semantic palette ramps, raster parts, equipment slots, VFX parts, and action extensions.
- **Compiler (`pxs-gen/pixel`)**: `compileV2Character` / `compileV2Bundle` validate and compose deterministic 64×64 RGBA frames with structural diagnostics.
- **Runtime & Renderer**: `createV2Playback` drives deterministic action playback; `drawFrame`, `CharacterController`, and `<pxs-character>` render it to Canvas 2D across browsers, React, and Vue.
- **Agent-Native Workflow**: Create, validate, render, build, checkpoint, undo, and preview characters with the `pxs-gen` CLI (8 commands), 7 MCP tools, and a static browser previewer.

---

## Quick Start

### Prerequisites

- **Node.js & npm**: Check the `engines.node` requirement in [package.json](./package.json).

### Run a Character in TypeScript

Install the core package:

```bash
npm install pxs-gen
```

Validate a `pxs-gen/2.0` bundle, compile it, and draw it to Canvas 2D:

```ts
import { validateV2Bundle, type V2Bundle } from 'pxs-gen/protocol';
import { compileV2Character } from 'pxs-gen/pixel';
import { CharacterController, drawFrame } from 'pxs-gen/render-canvas2d';

// 1. Validate a character bundle against pxs-gen/2.0
const bundle: V2Bundle = await fetch('./character.json').then((r) => r.json());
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

Framework integrations are available in [examples/react/](./examples/react/) and [examples/vue/](./examples/vue/), and the minimal host example lives in [examples/starter-humanoid/](./examples/starter-humanoid/). The built-in `starter-humanoid` character fixture lives in [fixtures/starter-humanoid/](./fixtures/starter-humanoid/).

### Author Your First Character with the CLI

Run the CLI directly with `npx -y @pxs-gen/cli`, or install it globally (`npm install -g @pxs-gen/cli`) to invoke `pxs-gen`:

```bash
# 1. Initialize a workspace from the starter-humanoid template
npx -y @pxs-gen/cli init --template starter-humanoid ./my-hero

# 2. Validate the pxs-gen/2.0 bundle
npx -y @pxs-gen/cli validate --workspace ./my-hero

# 3. Simulate deterministic action playback
npx -y @pxs-gen/cli simulate --workspace ./my-hero --action idle --ticks 120

# 4. Render a preview PNG (or --mode inspect for a contact sheet)
npx -y @pxs-gen/cli render --workspace ./my-hero --mode single --out ./my-hero-preview.png --scale 4

# 5. Build the canonical bundle and v2 build artifact
npx -y @pxs-gen/cli build --workspace ./my-hero --out ./dist/my-hero

# 6. Save a checkpoint and restore it if needed
npx -y @pxs-gen/cli checkpoint --workspace ./my-hero --name aligned
npx -y @pxs-gen/cli undo --workspace ./my-hero --id checkpoint-1

# 7. Launch the static browser previewer
npx -y @pxs-gen/cli preview --port 4173
```

When developing inside a clone of this repository, substitute `node packages/cli/src/bin.ts` for `npx -y @pxs-gen/cli`. The only built-in template for `init --template` is `starter-humanoid`.

---

## AI Agent Skill & MCP Server

### Install the Agent Skill

Install `pxs-character-gen` via the [skills.sh](https://skills.sh/docs) CLI so your coding agent can author, validate, render, and build `pxs-gen/2.0` characters:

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

`@pxs-gen/mcp` exposes 7 structured character tools over `stdio`. Add it to your MCP client configuration using `npx` (no local clone required):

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
| **Workspace** | `pxs_init`, `pxs_validate` |
| **Preview & Build** | `pxs_render`, `pxs_preview`, `pxs_build` |
| **History** | `pxs_checkpoint`, `pxs_undo` |

---

## Workflows & Guides

### Authoring Workflow

1. `init --template starter-humanoid <dir>` creates `character.json` plus the initial `checkpoint-1` (`init`).
2. Edit the `pxs-gen/2.0` bundle (`palette`, `parts`, `equipment`, optional `vfxParts`/`actionExtensions`), or use the `@pxs-gen/workspace` kernel API (`upsertPart`, `patchPartRegion`, `patchPartAnchor`, `importPng`).
3. `validate --workspace <dir>` checks protocol invariants and prints `{ ok, issues }`.
4. `simulate --workspace <dir> --ticks <n>` runs deterministic playback and reports `samples` and `transitions`.
5. `render --workspace <dir> --mode single|inspect --out <png>` writes a preview PNG and optional Spatial Manifest v2 (`--manifest <json>`).
6. `build --workspace <dir> --out <dir>` writes canonical `character.json` and `character.build.json`.
7. `checkpoint` / `undo` snapshot and restore `character.json` at a new revision.
8. `preview` serves the read-only browser previewer on loopback (`http://127.0.0.1:<port>/`).

### Render in the Browser

- **Starter host**: [examples/starter-humanoid/](./examples/starter-humanoid/) loads `dist/character.json` through an import map for `pxs-gen/protocol`, `pxs-gen/pixel`, `pxs-gen/runtime`, and `pxs-gen/render-canvas2d`, and mounts the character with `mountStarter`.
- **React & Vue**: [examples/react/](./examples/react/) and [examples/vue/](./examples/vue/) expose `usePxsCharacter` over `compileV2Character` and `CharacterController`.
- **Static previewer**: `pxs-gen preview [--port <n>] [--dist <dir>]` serves `@pxs-gen/viewer` assets and the four built core subpaths from loopback only.

---

## Architecture & Reference

```mermaid
flowchart LR
  Input["starter-humanoid / pxs-gen/2.0 bundle"] --> Workspace["@pxs-gen/workspace\n(validate · preview · build · checkpoints)"]
  Workspace --> Protocol["pxs-gen/protocol\n(pxs-gen/2.0 schema)"]
  Protocol --> Pixel["pxs-gen/pixel\n(compileV2Character)"]
  Pixel --> Runtime["pxs-gen/runtime\n(createV2Playback)"]
  Pixel --> Render["pxs-gen/render-canvas2d\n(drawFrame · CharacterController)"]
  Runtime --> Render
  CLI["@pxs-gen/cli\n(8 commands)"] --> Workspace
  CLI --> Viewer["@pxs-gen/viewer\n(static preview server)"]
  MCP["@pxs-gen/mcp\n(7 tools)"] --> Workspace
```

### Core Package Exports (`pxs-gen`)

| Subpath | Key Exports | Purpose |
| :--- | :--- | :--- |
| `pxs-gen/protocol` | `validateV2Bundle`, `resolveV2Bundle`, `V2Bundle`, `HUMANOID_64_BASE`, `ACTION_LIBRARY` | `pxs-gen/2.0` schema types, constants, validation and pose resolution |
| `pxs-gen/pixel` | `compileV2Bundle`, `compileV2Character`, `diagnoseV2Character` | Deterministic 64×64 frame compiler and structural diagnostics |
| `pxs-gen/runtime` | `createV2Playback` | Deterministic action playback loop and samples |
| `pxs-gen/render-canvas2d` | `CharacterController`, `drawFrame`, `drawFrameComposite`, `definePxsCharacter` | Canvas 2D renderer, controller, and `<pxs-character>` custom element |

### CLI Reference

All workspace commands accept `--workspace <dir>` and optional `--expected-revision <n>`; commands marked `--dry-run` support it.

| Command | Description |
| :--- | :--- |
| `init` | Create a workspace from the built-in `starter-humanoid` template (`--template starter-humanoid`, positional `<dir>`) |
| `validate` | Validate the `pxs-gen/2.0` workspace bundle; exits 0 when clean, 3 on validation errors |
| `simulate` | Run deterministic action playback (`--ticks <n>`, `--action <id>`, `--dt <ms>`, `--speed 0.25\|0.5\|1\|2`, `--facing e\|w`, `--hide-equipment`) |
| `render` | Render a preview PNG (`--mode single\|inspect`, `--out <png>`, optional `--manifest <json>`, `--scale`, `--facing`, `--action`, `--frame`, `--part`, `--overlay ground,center,anchors`, `--hide-equipment`, `--dry-run`) |
| `build` | Write canonical `character.json` and `character.build.json` (`--out <dir>`, `--dry-run`) |
| `checkpoint` | Snapshot tracked workspace files (`--name <name>`, `--dry-run`) |
| `undo` | Restore the latest or named checkpoint as a new revision (`--id <checkpoint-id>`, `--dry-run`) |
| `preview` | Start the static loopback preview server (`--port <n>`, `--dist <dir>`; no positional workspace argument) |

### Package Ecosystem

#### Published npm Packages (3)

| Package | Target Audience | Role |
| :--- | :--- | :--- |
| `pxs-gen` | App & game developers | Zero-dependency ESM package exporting `protocol`, `pixel`, `runtime`, and `render-canvas2d` |
| `@pxs-gen/cli` | Creators & CI workflows | Command-line workspace tools (`pxs-gen`), `starter-humanoid` template, and static previewer |
| `@pxs-gen/mcp` | AI coding agents | Lightweight `stdio` MCP server (`pxs-gen-mcp`) exposing 7 character tools |

#### Internal Workspace Modules (6, Private)

These modules remain private inside the monorepo and are compiled directly into the published packages above:

- **Core (`pxs-gen`)**: `@pxs-gen/protocol`, `@pxs-gen/pixel`, `@pxs-gen/runtime`, `@pxs-gen/render-canvas2d`
- **CLI (`@pxs-gen/cli`)**: `@pxs-gen/workspace`, `@pxs-gen/viewer` (Viewer server + assets)
- **MCP (`@pxs-gen/mcp`)**: `@pxs-gen/workspace`

Further reading: [Releasing & npm OIDC Guide](./docs/releasing.md)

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
```

## License

Released under the [MIT License](./LICENSE).
