# pxs-gen

<p align="center">
  <a href="./README.zh-CN.md">简体中文</a> | <strong>English</strong>
</p>

Pixel-only 64×64 character protocol (`pxs-gen/2.0`), deterministic compiler, playback runtime, Canvas 2D renderer, CLI, export pipeline and static Viewer.

## Packages

| Package | Purpose |
| :--- | :--- |
| `@pxs-gen/protocol` | Fixed 64×64 `pxs-gen/2.0` bundle schema, 28-action library, validation and fallback resolution. |
| `@pxs-gen/pixel` | Deterministic compiler, compositor, color ramps, outline and diagnostics. |
| `@pxs-gen/runtime` | Deterministic playback runtime (`createV2Playback`). |
| `@pxs-gen/render-canvas2d` | Zero-dependency Canvas 2D renderer, controller and custom element. |
| `@pxs-gen/workspace` | Workspace storage, PNG/GIF/ZIP codecs, build artifacts and export formats. |
| `@pxs-gen/viewer` | Loopback static Viewer server and browser assets. |
| `@pxs-gen/cli` | CLI: `init`, `validate`, `render`, `build`, `simulate`, `preview`, `export`. |

Published outputs: `pxs-gen` (core subpaths) and `@pxs-gen/cli` (CLI and Viewer).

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
pxs-gen init ./hero --template humanoid-64
pxs-gen validate ./hero --strict
pxs-gen export ./hero --out ./hero-export --formats png,gif,aseprite,texturepacker,godot,manifest
```

- `pxs-gen render <dir> --action <id> --frame <n> --out <file>` writes a 4x frame PNG and prints `pxs-gen/spatial-manifest/2.0`.
- `pxs-gen build <dir> --out <dir>` writes canonical source and a `pxs-gen/build/2.0` artifact.
- `pxs-gen simulate --workspace <dir> --ticks <n>` runs deterministic playback samples.
- `pxs-gen preview [--port <n>] [--dist <dir>]` serves the static Viewer on `127.0.0.1`.
- `pxs-gen export <dir|bundle.json> --out <dir>` writes PNG sheets, GIFs, frame sequences, Aseprite/TexturePacker/Godot metadata, manifest and optional ZIP.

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

`png`, `gif`, `frames`, `aseprite`, `texturepacker`, `godot`, `manifest`, `zip`. Default formats include all except `zip`.

## Release Pipeline

- `npm run build:packages` stages `@pxs-gen/cli` under `dist-packages/cli` with compiled output and Viewer assets.
- `npm run release:publish` publishes `pxs-gen` and `@pxs-gen/cli` in lockstep order via npm OIDC Trusted Publishing; `npm run release:bootstrap` handles initial local publishing.
- `.github/workflows/release-cut.yml` prepares release PRs and changelog notes from `cliff.toml` / `CHANGELOG.md`; `.github/workflows/release-publish.yml` publishes the packages and creates the GitHub Release.
- `node scripts/release-version.ts --bump patch --json` computes the next lockstep version without modifying files (add `--apply` to write).

## Development Notes

- Build output goes to `dist/`; Viewer assets are staged into `packages/viewer/dist/`.
- CI runs `npm run typecheck`, `npm run build` and `npm test`.
- Bundled skill base `skills/nb3-pixel-character-craft` is tracked as a git submodule; fetch it with `git clone --recurse-submodules` or `git submodule update --init --recursive`. Core packages and CLI build and run without requiring the submodule checkout.
- License: dual — code, tools, Viewer and documentation are MIT; original art assets, mannequins and sample sprites are CC0 1.0 Universal. See [LICENSE](./LICENSE).
