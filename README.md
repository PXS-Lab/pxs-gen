# pxs-gen

![PXS Studio dark-theme Spatial Canvas Workbench displaying heroic_128_pilot in Paladin Armor with Appearance panel and Shared VFX Library](./docs/assets/studio-workbench-en.png)

<p align="center">
  <a href="https://github.com/PXS-Lab/pxs-gen/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/PXS-Lab/pxs-gen/ci.yml?branch=main&style=flat-square&label=CI&logo=githubactions&logoColor=white" /></a>
  <a href="https://www.npmjs.com/package/pxs-gen"><img alt="pxs-gen npm" src="https://img.shields.io/npm/v/pxs-gen?style=flat-square&label=pxs-gen&logo=npm&logoColor=white&color=d99b42" /></a>
  <a href="https://www.npmjs.com/package/@pxs-gen/cli"><img alt="@pxs-gen/cli npm" src="https://img.shields.io/npm/v/%40pxs-gen%2Fcli?style=flat-square&label=%40pxs-gen%2Fcli&logo=npm&logoColor=white&color=4f86c6" /></a>
  <img alt="pnpm 12" src="https://img.shields.io/badge/pnpm-12-f69220?style=flat-square&logo=pnpm&logoColor=white" />
  <a href="./LICENSE"><img alt="License MIT / CC0-1.0" src="https://img.shields.io/badge/license-MIT%20%2F%20CC0--1.0-6e7681?style=flat-square" /></a>
</p>

<p align="center">
  <strong>English</strong> · <a href="./README.zh-CN.md">简体中文</a> · <a href="./docs/antigravity-plugin.md">Antigravity Plugin</a> · <a href="./docs/README.md">Docs</a> · <a href="./docs/catalog.md">Catalog</a>
</p>

`pxs-gen` provides pixel-art character rigs (`PXS-Rig`) and a runtime for browsers and Node.js. It ships 8 complete-skin 24-color characters with zero-ghosting playback, plus layered compositing, multi-slot gear, palette LUTs, VFX, and a zero-AI `64×64` modular character pipeline.

## Start with the Antigravity plugin

Installing the Antigravity (AGY) plugin is the fastest way to create, preview, and integrate characters.

```bash
agy plugin install https://github.com/PXS-Lab/pxs-gen
```

Prerequisites are Node `>= 22.18.0` and the built-in AGY `image-generator` provider (native transparent RGBA PNG output, zero API key required). The `pxs-use` integration skill needs no image provider.

Try this prompt in AGY after installing.

```text
Create a side-scroller pixel character and integrate it into my game page
```

The plugin includes 4 skills.

- `pxs-create` handles one-prompt character creation and project integration, plus the step-by-step CLI authoring pipeline (NB3 native-alpha cards, modular `64×64` recipes, and non-destructive `base-dress` overlays).
- `pxs-use` integrates existing rigs or zero-image starters into web apps and game loops.
- `pxs-action-create` authors custom `pxs-action/1` keyframe specs.
- `pxs-character-export` exports PNGs, GIFs, sprite sheets, and engine metadata.

In the AGY Desktop App, the PXS Studio MCP App (Pixel Atelier v2) runs from `mcpServers.studio` in `mcp_config.json`. It declares 6 tools and 3 UI resources (`ui://pxs-gen/preview-card.html`, `ui://pxs-gen/studio.html`, and `ui://pxs-gen/file-viewer.html`).

- `pxs_preview_rig` opens an inline preview card with **Use in Project**, **Refine…**, and **Get Code**.
- `pxs_open_studio` opens the Global Hub or the Spatial Canvas Workbench (`aux_pane`) with **Interactive Play Mode** (`P` / stage HUD), **transparent animated GIF89a and PNG export**, live VFX, **Socket & Layer Tweak**, and direct **Save** writeback for workspace rigs.
- `pxs_view_rig_file` opens `.pxsrig` files with direct saving for named `defaultOutfit` (never the base body) and `slotOverrides` via `resources/write`, plus **Reload File** conflict recovery.
- `pxs_read_rig` (returning `sha256` for workspace path rigs), `pxs_list_rigs`, and `pxs_save_rig_overrides` are app-only helpers with `visibility: ["app"]`.

Read the full plugin guide in [Antigravity plugin](./docs/antigravity-plugin.md) and the plugin overview in [.antigravity-plugin/README.md](./.antigravity-plugin/README.md).

## PXS Studio and pixel rigs

Explore the dark-theme Pixel Atelier v2 views in PXS Studio alongside the shipped sprite matrices.

| Interactive Play Mode (`P` / stage HUD) | Transparent GIF89a and PNG export |
| --- | --- |
| ![Dark-theme PXS Studio Spatial Canvas Workbench with Interactive Play Mode HUD chips active](./docs/assets/studio-play-mode-en.png) | ![Dark-theme PXS Studio Export PNG & GIF dialog set to Transparent GIF with 2x scale preview](./docs/assets/studio-export-gif-en.png) |

| Inline preview card (`pxs_preview_rig`) | `.pxsrig` File Viewer (`pxs_view_rig_file`) |
| --- | --- |
| ![Inline chat preview card in dark English mode](./docs/assets/studio-inline-card-en.png) | ![Dark-theme file viewer displaying heroic_128_pilot.pxsrig with 8-direction compass](./docs/assets/studio-file-viewer-en.png) |

| Onion Skin and **Inspect Overlay** | **Socket & Layer Tweak** on `quad_pet_64_shiba` |
| --- | --- |
| ![Dark-theme Spatial Canvas Workbench showing Onion Skin, leader-line capsules, and pixel grid](./docs/assets/studio-workbench-inspect-en.png) | ![Dark-theme quadruped Shiba 8-direction compass and Socket & Layer Tweak drawer with 1px outline](./docs/assets/studio-workbench-tweak-shiba-en.png) |

| `side_chibi_64_mvp` 14-action matrix (56 frames) | `quad_pet_64_shiba` 8-direction matrix |
| --- | --- |
| ![side_chibi_64_mvp 14-action matrix](./docs/assets/mvp-14-actions-matrix.png) | ![quad_pet_64_shiba 8-direction matrix](./docs/assets/quadpet-8dir-matrix.png) |

### Global Hub (`pxs_open_studio`)

Open the full-width Global Hub in any workspace to browse all 4 skills, 19 live VFX previews, 8 starter templates, 14 action categories, and 4 palette LUT strips.

![Dark-theme PXS Studio Global Hub displaying 4 skills and 19 live VFX previews](./docs/assets/studio-global-hub-en.png)

## Character creation pipelines

`pxs-gen` supports two character creation pipelines that both emit the same UTF-8 `pxs-rig-character/1` bundle.

### AI native-alpha (`NB3`) pipeline

Generate deterministic reference cards with `pxs-gen ref` using `--background transparent` (default; `magenta` fallback supported). For `heroic_128` and `heroic_128_iso8`, `--layout 2x4` targets `4K` `4:3` sprite sheets (`3200x2400` reference cards). `pxs-gen extract` detects native transparent RGBA sheets (`backgroundMode: 'alpha'`, falling back to `'magenta'` for `#FF00FF` chroma-key sheets) and reports `leak_pct`, `floatingFootAlert`, and `lowPitchAlert` in `telemetry.json`. `pxs-gen rig pack` outputs complete-skin 24-color `rle-b64/1` bundles with zero-ghosting playback and reports `maxLeakPct` and `floatingFootAlerts`.

### Zero-AI `64×64` modular pipeline and `base-dress` spec

Build playable `64×64` characters locally with zero image generation. The built-in modular library includes 2 recipes (`base_female`, `base_male`), 28 built-in animations, 7 body parts, 0 equipment parts, 14 VFX parts, and 2 palettes (`crimson_valkyrie`, `dungeon_knight`). Each built-in recipe lists **11** animations and compiles to **13** actions (`guard` and `parry_recoil` are auto-appended when `attack` or `hit` is present).

```bash
pxs-gen modular list
pxs-gen modular compile --recipe base_female --out hero.pxsrig
```

To dress an existing shipped bare base rig without altering its face, eyes, stance, or timing, follow the non-destructive `base-dress` overlay specification in [skills/pxs-create/references/base-body-dress-pipeline.md](./skills/pxs-create/references/base-body-dress-pipeline.md).

![Zero-AI 64x64 modular character pipeline showcase displaying base_female and base_male animations](./docs/assets/modular-64-showcase.png)

## Standalone SDK and CLI quick start

Use the npm packages directly without Antigravity.

```bash
npm install pxs-gen
npx -y @pxs-gen/cli rig starter --list
npx -y @pxs-gen/cli rig starter --id side_chibi_64_mvp --out public/rigs/side_chibi_64_mvp --with-vfx
npx -y @pxs-gen/cli rig inspect public/rigs/side_chibi_64_mvp/rig.json
npx -y @pxs-gen/cli modular list
npx -y @pxs-gen/cli modular compile --recipe base_female --out hero.pxsrig
```

Render the bundle with `<pxs-rig>` after registering the custom element once.

```html
<script type="module">
	import { definePxsRig } from 'pxs-gen/render-canvas2d';
	definePxsRig();
</script>
<pxs-rig src="/rigs/side_chibi_64_mvp/rig.json" vfx-src="/rigs/side_chibi_64_mvp/vfx-bank.json" action="cast" direction="R" scale="4" float-weapon="spirit_grimoire"></pxs-rig>
```

Or mount a Canvas 2D player directly in JavaScript.

```js
import { loadRig, mountRig } from 'pxs-gen';

const bundle = await loadRig('/rigs/side_chibi_64_mvp/rig.json');
const rig = mountRig(document.querySelector('canvas'), bundle, { scale: 4, action: 'cast' });
rig.player.setLoadout({ weapon_float: 'spirit_grimoire' });
```

Without an MCP App host, run the loopback Pixel Atelier v2 Studio or emit a portless HTML preview, both built from `packages/studio/`.

```bash
npx -y @pxs-gen/cli preview --bundle rig.json --dir ./rigs
npx -y @pxs-gen/cli preview --bundle rig.json --out-html preview.html --with-default-vfx
```

Follow the step-by-step tutorial in [Getting started](./docs/getting-started.md). `.pxsrig`, `.json`, and `.rig.json` files contain the same UTF-8 `pxs-rig-character/1` JSON.

## Documentation

Browse the index in [docs/README.md](./docs/README.md) or jump to a topic.

- **Recommended start.** [Antigravity plugin](./docs/antigravity-plugin.md)
- **Tutorial.** [Getting started](./docs/getting-started.md)
- **How-to.** [Integration](./docs/integration.md), [Character Studio](./docs/character-studio.md), [Base-body overlay (`base-dress`)](./skills/pxs-create/references/base-body-dress-pipeline.md)
- **Reference.** [Runtime API](./docs/runtime-api.md), [CLI reference](./docs/cli-reference.md), [Catalog](./docs/catalog.md)
- **Explanation.** [Architecture](./docs/architecture.md)
- **Specs.** [Current-state specifications](./.agents/specs/README.md)

## Packages and examples

Two lockstep npm packages ship from this repository.

| Package | Contents |
| --- | --- |
| `pxs-gen` | Root library exporting `.`, `./runtime`, and `./render-canvas2d` |
| `@pxs-gen/cli` | `pxs-gen` binary plus compiled `@pxs-gen/pipeline` and unified `@pxs-gen/studio` assets |

Two runnable browser demos live under `examples/`.

- [examples/rig-canvas2d/](./examples/rig-canvas2d/) demonstrates an import-map viewer across all 8 shipped rigs.
- [examples/game-loop-canvas2d/](./examples/game-loop-canvas2d/) provides a playable Canvas 2D loop with WASD movement, `Space` one-shots, `1` to `4` LUT switching, and `E` weapon toggling.

## Development

Repository development uses `pnpm` v12 with Node `>= 22.18.0`.

```bash
pnpm install && pnpm run typecheck && pnpm run build && pnpm run build:packages && pnpm test
```

Releases publish through `pnpm run release:publish` (OIDC Trusted Publishing) and `pnpm run release:bootstrap`. `scripts/release-version.ts` updates `package.json` and `.antigravity-plugin/plugin.json` in lockstep. The optional read-only submodule `skills/nb3-pixel-character-craft` (pinned at `af3cc9f` / V3.1.0) provides CC0 mannequins and starters; core builds run without it.

## License

Code, tools, PXS Studio, and documentation use the MIT license. Original art, mannequins, and sample sprites use CC0 1.0 Universal. See [LICENSE](./LICENSE).
