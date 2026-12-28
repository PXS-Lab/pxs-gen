![PXS Studio dark-theme workbench displaying heroic_128_pilot in Paladin Armor with Appearance panel and Shared VFX Library](./docs/assets/studio-workbench-en.png)

<p align="center">
  <a href="https://github.com/PXS-Lab/pxs-gen/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/PXS-Lab/pxs-gen/ci.yml?branch=main&style=flat-square&label=CI&logo=githubactions&logoColor=white" /></a>
  <a href="https://www.npmjs.com/package/pxs-gen"><img alt="pxs-gen npm" src="https://img.shields.io/npm/v/pxs-gen?style=flat-square&label=pxs-gen&logo=npm&logoColor=white&color=d99b42" /></a>
  <a href="https://www.npmjs.com/package/@pxs-gen/cli"><img alt="@pxs-gen/cli npm" src="https://img.shields.io/npm/v/%40pxs-gen%2Fcli?style=flat-square&label=%40pxs-gen%2Fcli&logo=npm&logoColor=white&color=4f86c6" /></a>
  <img alt="pnpm 12" src="https://img.shields.io/badge/pnpm-12-f69220?style=flat-square&logo=pnpm&logoColor=white" />
  <a href="./LICENSE"><img alt="License MIT / CC0-1.0" src="https://img.shields.io/badge/license-MIT%20%2F%20CC0--1.0-6e7681?style=flat-square" /></a>
</p>

<p align="center">
  <strong>English</strong> · <a href="./README.zh-CN.md">简体中文</a> · <a href="#quick-start">Quick Start</a> · <a href="#examples">Examples</a> · <a href="./docs/README.md">Docs</a> · <a href="#for-ai-agents">For AI Agents</a>
</p>

Stop juggling brittle sprite sheets and custom layer glue. Create a pixel-art character once from a prompt or a deterministic local compiler, playtest and tweak it in PXS Studio, and ship the same portable `.pxsrig` file to any web app or game engine.

![Two creation pipelines converging on one portable .pxsrig bundle, refined in PXS Studio, and shipped to web, game engines, and media exports](./docs/assets/concept-architecture-en.png)

## Quick start

**Antigravity plugin.** Requires Node `>= 22.18.0`. The built-in AGY image generator needs no API key for AI creation, and it is optional for zero-AI modular builds and integration.

```bash
agy plugin install https://github.com/PXS-Lab/pxs-gen
```

Starter prompt: `Create a side-scroller pixel character and integrate it into my game page`

**npm and CLI.** Install `pxs-gen`, generate a starter rig with VFX, and open it in the local preview studio.

```bash
npm install pxs-gen
npx -y @pxs-gen/cli rig starter --id side_chibi_64_mvp --out public/rigs/hero --with-vfx
npx -y @pxs-gen/cli preview --bundle public/rigs/hero/rig.json
```

## What it gives you

Both creation pipelines produce the same portable `.pxsrig` bundle. Pick AI generation for custom multi-direction art, or pick the local modular compiler for deterministic builds with no API key.

| Pipeline | Best for | Needs AI? | Starter command |
| --- | --- | --- | --- |
| AI-Native pipeline | 32px to 128px characters, multi-direction views, quadrupeds, custom outfits | AGY `image-generator` (no API key) or your own sheets | `pxs-gen ref --ref1 --profile side_chibi_64 --out ./.pxs-gen/hero/ref1` |
| Zero-AI `64x64` modular pipeline | Local deterministic builds, 28 animations, 2 base recipes, non-destructive dressing | None (100% local) | `pxs-gen modular compile --recipe base_female --out hero.pxsrig` |

See the [Catalog](./docs/catalog.md) for all shipped rigs and profiles, or read the [base-dress overlay guide](./skills/pxs-create/references/base-body-dress-pipeline.md) to dress base bodies without changing face, eyes, stance, or timing.

| `side_chibi_64_mvp` 14-action matrix | `quad_pet_64_shiba` 8-direction matrix |
| --- | --- |
| ![side_chibi_64_mvp 14-action matrix](./docs/assets/mvp-14-actions-matrix.png) | ![quad_pet_64_shiba 8-direction matrix](./docs/assets/quadpet-8dir-matrix.png) |

![Zero-AI 64x64 modular base_female and base_male animations](./docs/assets/modular-64-showcase.png)

*Deterministic `base_female` and `base_male` animations compiled locally with zero image generation.*

### PXS Studio

Open any `.pxsrig` bundle or built-in recipe in PXS Studio to test movement, switch palettes, adjust gear sockets, and export transparent assets. The same studio runs inside Antigravity or from the CLI as a local preview server.

| Interactive Play Mode | Zero-AI Modular Playtest |
| --- | --- |
| ![Dark-theme PXS Studio with Interactive Play Mode active](./docs/assets/studio-play-mode-en.png) | ![Dark-theme PXS Studio running Play Mode on modular:base_female](./docs/assets/studio-modular-play-en.png) |

| Transparent GIF & PNG Export | Gear, Socket & 8-Dir Tweak |
| --- | --- |
| ![Dark-theme PXS Studio Export dialog set to Transparent GIF at 2x scale](./docs/assets/studio-export-gif-en.png) | ![Dark-theme quadruped Shiba 8-direction compass and Socket and Layer Tweak drawer](./docs/assets/studio-workbench-tweak-shiba-en.png) |

<details>
<summary>Open the full-width Global Hub view</summary>
<img src="./docs/assets/studio-global-hub-en.png" alt="Dark-theme PXS Studio Global Hub displaying 4 skills and 19 live VFX previews" width="100%" />
</details>

## Examples

### 1. Drop into HTML (`<pxs-rig>`)

Register the custom element once and render any `.pxsrig` or `rig.json` bundle with optional VFX.

```html
<script type="module">
	import { definePxsRig } from 'pxs-gen/render-canvas2d';
	definePxsRig();
</script>
<pxs-rig src="/rigs/hero/rig.json" vfx-src="/rigs/hero/vfx-bank.json" action="cast" direction="R" scale="4" float-weapon="spirit_grimoire"></pxs-rig>
```

### 2. Control in JavaScript or React (`mountRig`)

Mount a Canvas 2D player and update loadout, palette, or facing direction from code.

```js
import { loadRig, mountRig } from 'pxs-gen';

const bundle = await loadRig('/rigs/hero/rig.json');
const rig = mountRig(document.querySelector('canvas'), bundle, { scale: 4, action: 'cast' });
rig.player.setLoadout({ weapon_float: 'spirit_grimoire' });
rig.player.setPalette('frost');
```

### 3. Playable 2D game loop

Run the browser demos after `pnpm run build`:

- [examples/game-loop-canvas2d/](./examples/game-loop-canvas2d/) maps WASD movement, `Space` one-shot cast or attack, `1` to `4` palette switching, and `E` weapon toggling.
- [examples/rig-canvas2d/](./examples/rig-canvas2d/) gives an 8-rig interactive switcher across all shipped characters and codecs.

### 4. Compile a zero-AI character locally

Build a deterministic `64x64` character without any API key and inspect it in the preview studio.

```bash
npx -y @pxs-gen/cli modular compile --recipe base_female --out hero.pxsrig
npx -y @pxs-gen/cli preview --bundle hero.pxsrig
```

### 5. Export for game engines, GIF, or offline sharing

Write engine-ready sheets and metadata, or emit one portless HTML preview file with bundled VFX.

```bash
npx -y @pxs-gen/cli export hero.pxsrig --out ./dist/hero --formats png,gif,godot,aseprite
npx -y @pxs-gen/cli preview --bundle hero.pxsrig --out-html preview.html --with-default-vfx
```

### 6. Drive everything by prompt in Antigravity

- AI creation: `Create a side-scroller pixel character and integrate it into my game page`
- Zero-AI modular compile: `Compile modular recipe base_female to .pxsrig and preview it in PXS Studio`
- Custom action extension: `Add a charged parry action to hero.pxsrig and recompile it`
- Export and integration: `Export hero.pxsrig to godot and gif formats and wire it into my React component`

## Documentation

- [Getting started](./docs/getting-started.md): Build your first browser page from a starter rig.
- [Antigravity plugin](./docs/antigravity-plugin.md): Install the plugin, skills, and PXS Studio MCP App.
- [Integration](./docs/integration.md): Embed rigs in HTML, React, Next.js, Vue, Node.js, Phaser, and PixiJS.
- [Character Studio](./docs/character-studio.md): Run the local preview server, calibrate slots, and export HTML previews.
- [Runtime API](./docs/runtime-api.md): Package exports, `mountRig`, `createRigPlayer`, and `<pxs-rig>` reference.
- [CLI reference](./docs/cli-reference.md): All `@pxs-gen/cli` commands, flags, exit codes, and 10 export formats.
- [Catalog](./docs/catalog.md): Shipped rigs, profiles, actions, VFX assets, and quadruped species.
- [Architecture](./docs/architecture.md): Layer compositing, compression codecs, slot suppression, and releases.

## For AI agents

Use these structured references instead of scraping this README:

- [llms.txt](./llms.txt): Machine-readable repository index, invariants, MCP tool inventory, and documentation map.
- [Antigravity plugin and MCP Studio reference](./docs/antigravity-plugin.md): Full tool schemas, UI resources, and fallback commands.
- [Agent skills](./skills/): Lifecycle skills (`pxs-create`, `pxs-action-create`, `pxs-character-export`, `pxs-use`).
- [Technical specifications](./.agents/specs/README.md): Current-state engineering contracts.

## License

Code, tools, PXS Studio, and documentation use the MIT license. Original art, mannequins, and sample sprites use CC0 1.0 Universal; see [LICENSE](./LICENSE).
