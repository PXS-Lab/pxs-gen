# pxs-gen

Pixel-only 64×64 character protocol (`pxs-gen/2.0`), deterministic compiler, playback runtime, Canvas 2D renderer, CLI, export pipeline and static Viewer.

Batch 1 slim baseline: legacy authoring guardrails (`slice`/`import`/`guide`/MCP/WAL/checkpoints) were removed; the core pipeline and `Export` remain.

## Packages

| Package | Purpose |
| :--- | :--- |
| `@pxs-gen/protocol` | Fixed 64×64 `pxs-gen/2.0` bundle schema, 28-action library, validation and resolution. |
| `@pxs-gen/pixel` | Deterministic compiler, compositor, color ramps, outline and diagnostics. |
| `@pxs-gen/runtime` | Deterministic playback runtime (`createV2Playback`). |
| `@pxs-gen/render-canvas2d` | Zero-dependency Canvas 2D renderer, controller and custom element. |
| `@pxs-gen/workspace` | Workspace storage, PNG/GIF/ZIP codecs, build artifacts and export formats. |
| `@pxs-gen/viewer` | Loopback static Viewer server and browser assets. |
| `@pxs-gen/cli` | CLI: `init`, `validate`, `render`, `build`, `simulate`, `preview`, `export`. |

## Quick Start

Requires Node.js `>=22.18.0`.

```bash
npm install
npm run typecheck
npm run build
npm test
```

Initialize a workspace and export it:

```bash
pxs-gen init ./hero
pxs-gen validate ./hero --strict
pxs-gen export ./hero --out ./hero-export --formats png,gif,aseprite,texturepacker,godot,manifest
```

- `pxs-gen preview [--port <n>] [--dist <dir>]` starts the local static Viewer (`127.0.0.1`).
- `pxs-gen render <dir> --action idle --frame 0 --out frame.png` writes a scaled frame PNG.
- `pxs-gen build <dir> --out <dir>` writes canonical source and a `pxs-gen/build/2.0` artifact.
- `pxs-gen export <dir|bundle.json> --out <dir>` writes PNG sheets, GIFs, Aseprite/TexturePacker/Godot metadata and a manifest.
- `pxs-gen simulate --bundle <file> --ticks <n>` runs deterministic playback samples.

## Library Usage

```ts
import { readFile } from 'node:fs/promises';
import { validateV2Bundle, type V2Bundle } from 'pxs-gen/protocol';
import { compileV2Character } from 'pxs-gen/pixel';
import { createV2Playback } from 'pxs-gen/runtime';

const bundle = JSON.parse(await readFile('./character.json', 'utf8')) as V2Bundle;
const validation = validateV2Bundle(bundle);
if (!validation.ok) throw new Error(validation.issues.map((issue) => issue.path).join(', '));

const character = compileV2Character(bundle);
const runtime = createV2Playback(character);
runtime.play('idle');
const sample = runtime.step(16);
```

## Export Formats

`png`, `gif`, `frames`, `aseprite`, `texturepacker`, `godot`, `manifest`, `zip`. See `packages/workspace/src/export.ts` for option details.

## Development Notes

- Build output goes to `dist/`; Viewer assets are staged into `packages/viewer/dist/`.
- CI runs `npm run typecheck`, `npm run build`, `npm test`.
- License: MIT.
