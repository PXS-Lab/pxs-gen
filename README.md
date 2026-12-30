![Two creation pipelines converging on one portable .pxsrig bundle, refined in PXS Studio, and shipped to web, game engines, and media exports](./docs/assets/concept-architecture-en.png)

<p align="center">
  <a href="https://github.com/PXS-Lab/pxs-gen/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/PXS-Lab/pxs-gen/ci.yml?branch=main&style=flat-square&label=CI&logo=githubactions&logoColor=white" /></a>
  <a href="https://www.npmjs.com/package/pxs-gen"><img alt="pxs-gen npm" src="https://img.shields.io/npm/v/pxs-gen?style=flat-square&label=pxs-gen&logo=npm&logoColor=white&color=d99b42" /></a>
  <a href="https://www.npmjs.com/package/@pxs-gen/cli"><img alt="@pxs-gen/cli npm" src="https://img.shields.io/npm/v/%40pxs-gen%2Fcli?style=flat-square&label=%40pxs-gen%2Fcli&logo=npm&logoColor=white&color=4f86c6" /></a>
  <img alt="pnpm 12" src="https://img.shields.io/badge/pnpm-12-f69220?style=flat-square&logo=pnpm&logoColor=white" />
  <a href="./LICENSE"><img alt="License MIT / CC0-1.0" src="https://img.shields.io/badge/license-MIT%20%2F%20CC0--1.0-6e7681?style=flat-square" /></a>
</p>

<p align="center">
  <strong>English</strong> · <a href="./README.zh-CN.md">简体中文</a> · <a href="#quick-start">Quick Start</a> · <a href="#how-to-use">How to use</a> · <a href="./docs/README.md">Docs</a> · <a href="#for-ai-agents">For AI Agents</a>
</p>

pxs-gen creates, previews, and ships animated pixel-art characters without manual sprite-sheet slicing or fragile layer glue. Build one portable `.pxsrig` bundle with AIGC image generation or the Zero-AIGC local compiler, test it in PXS Studio, and ship it anywhere.

https://github.com/user-attachments/assets/35713117-f4ab-4227-8a00-1c27ca78322d

## Quick start

### 1. Install the Antigravity plugin

Requires Node `>= 22.18.0`. The built-in AGY image generator needs no API key for AIGC-Native creation, and it is optional for Zero-AIGC modular builds and integration.

```bash
agy plugin install https://github.com/PXS-Lab/pxs-gen
```

### 2. Get a starter prompt from PXS Global Hub

Open **PXS Studio** in Antigravity to enter **PXS Global Hub** (works in any workspace, even an empty one). Pick a creation pipeline, starter template, or skill, click **Copy Prompt**, and paste it into chat to start generating your character.

![Clicking Copy Prompt in PXS Global Hub to start character creation](./docs/assets/studio-global-hub-copy-prompt-en.png)

## What it gives you

Both pipelines write the same `.pxsrig` (`pxs-rig-character/1`) bundle, share PXS Studio, and export to all 10 targets.

### Pipeline comparison

| Dimension | Zero-AIGC (`modular` and `base-dress`) | AIGC-Native (`ref` and `rig pack`) |
| --- | --- | --- |
| Method | Deterministic local compiler | Image generation and grid extraction |
| Canvas sizes | `64x64` (`side_chibi_64`) | `32x32` to `256x256` (12 profiles) |
| Directions and forms | Side-view 2 directions, humanoid | 2, 4, and 8 directions; humanoid and quadruped |
| Actions per build | 13 to 28 compiled at once | 2 to 14 (new sheets per action) |
| Consistency | Deterministic (`maxLeakPct: 0`) | Probabilistic (Pilot Gate and redraw retries) |
| API and offline | 0 image calls, offline, CI-ready | AGY `image-generator` (no key) or `gemini-api` |
| Best fit | Casts, NPCs, outfits, 13-action prototypes | Lead characters, bosses, `128px` and `256px` art, pets |
| Starter command | `pxs-gen modular compile --recipe base_female --out hero.pxsrig` | `pxs-gen ref --ref1 --profile side_chibi_64 --out ./.pxs-gen/hero/ref1` |

### Generation speed

| Metric | Scope | Zero-AIGC | AIGC-Native | Speedup |
| --- | --- | ---: | ---: | ---: |
| Pure compile | 1 character (ideal AIGC, 2 actions) | **0.20 to 0.30 s** | **3 to 10 min** | **700x to 2,500x** |
| End-to-end (`128px`) | 1 character (13 to 16 vs 2 actions) | **1.1 min** | **30.8 to 74.1 min** | **27x to 65x** |
| End-to-end (`256px`) | 1 character (13 to 16 vs 2 actions) | **1.1 min** | **96.2 to 114.5 min** | **84x to 100x** |
| Per frame | 513 frames vs 48 frames | **1.3 s** | **38.5 to 143.2 s** | **29x to 108x** |
| Outfit variant | 8 `base-dress` outfits (13 actions) | **1.5 to 3.5 min** | **30.8 to 74.1 min** | **9x to 49x** |
| Targeted edit | Single visual fix | **2.5 min** | **30.8 min** | **12x** |

*Apple Silicon macOS, Node 24: 10 custom modular characters (513 frames) and 8 `base-dress` outfits (360 frames) vs logged `heroic_128` and `heroic_256` runs (48 frames each, including Pilot Gate and retries).*

See the [Catalog](./docs/catalog.md) for all shipped rigs and profiles, or read the [base-dress overlay guide](./skills/pxs-create/references/base-body-dress-pipeline.md) to dress base bodies without changing face, eyes, stance, or timing.

![Zero-AIGC 64×64 modular base_female and base_male animations](./docs/assets/modular-64-showcase.png)

*Deterministic `base_female` and `base_male` animations compiled locally with zero image generation.*

### PXS Studio

Open any `.pxsrig` bundle or built-in recipe in PXS Studio to test movement, switch palettes, adjust gear sockets, and export transparent assets. The same studio runs inside Antigravity or from the CLI as a local preview server.

![PXS Studio dark-theme workbench displaying heroic_128_pilot in Paladin Armor with Appearance panel and Shared VFX Library](./docs/assets/studio-workbench-en.png)

| Interactive Play Mode | Zero-AIGC Modular Playtest |
| --- | --- |
| ![Dark-theme PXS Studio with Interactive Play Mode active](./docs/assets/studio-play-mode-en.png) | ![Dark-theme PXS Studio running Play Mode on modular:base_female](./docs/assets/studio-modular-play-en.png) |

| Transparent GIF & PNG Export | Gear, Socket & 8-Dir Tweak |
| --- | --- |
| ![Dark-theme PXS Studio Export dialog set to Transparent GIF at 2x scale](./docs/assets/studio-export-gif-en.png) | ![Dark-theme quadruped Shiba 8-direction compass and Socket and Layer Tweak drawer](./docs/assets/studio-workbench-tweak-shiba-en.png) |

<details>
<summary>Open the full-width Global Hub view</summary>
<img src="./docs/assets/studio-global-hub-en.png" alt="Dark-theme PXS Studio Global Hub displaying Global Hub and Your Project tabs, 9 direction-grouped starter templates, 4 skills, and 19 live VFX previews" width="100%" />
</details>

## How to use

### 0. Install the npm package

Install `pxs-gen` in your project to load and render `.pxsrig` bundles. If you want a ready-made rig to test right away, generate a built-in starter with the CLI and open it in the local preview studio:

```bash
npm install pxs-gen

# Optional: generate a starter rig with VFX and open the local preview studio
npx -y @pxs-gen/cli rig starter --id side_chibi_64_mvp --out public/rigs/hero --with-vfx
npx -y @pxs-gen/cli preview --bundle public/rigs/hero/rig.json
```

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
- [examples/rig-canvas2d/](./examples/rig-canvas2d/) provides an interactive switcher across all 9 shipped characters and codecs.

### 4. Compile a Zero-AIGC character locally

Build a deterministic `64×64` character without image generation and inspect it in the preview studio.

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

Copy ready-made prompts from **PXS Global Hub**, or adapt them directly in chat:

- AIGC-Native creation: `Create a side-scroller pixel character and integrate it into my game page`
- Zero-AIGC modular compile: `Compile modular recipe base_female to .pxsrig and preview it in PXS Studio`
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

Code, tools, PXS Studio, and documentation use the MIT license. Original art, mannequins, and sample sprites use CC0 1.0 Universal. See [LICENSE](./LICENSE).
