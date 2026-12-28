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

`pxs-gen` is a four-layer hourglass platform for pixel-art character rigs (`PXS-Rig`): **two first-class creation pipelines** (AI-Native NB3 native-alpha cards and a deterministic Zero-AI `64×64` modular and `base-dress` compiler) converge on **one unified UTF-8 protocol** (`pxs-rig-character/1`), open inside **one playable Studio hub** (PXS Studio MCP App with CLI fallback), and deploy through **one consumption layer** (`<pxs-rig>`, `mountRig`, `createRigPlayer`, CLI `preview`, and 10 export formats).

```mermaid
flowchart TD
    NB3["AI-Native NB3 Pipeline (10 RIG_PROFILES · RGBA · Pilot Gate)"]
    MOD["Zero-AI 64x64 Modular & base-dress (28 anims · 2 recipes · deterministic)"]
    WAIST["PXS-Rig Protocol (pxs-rig-character/1 · .pxsrig · rle-b64/1 · 4 LUTs)"]
    STUDIO["PXS Studio (Dual-Pipeline Hub · Play Mode · Tweak · GIF89a)"]
    WEB["Web Component & SDK (<pxs-rig> · mountRig · createRigPlayer)"]
    CLI["CLI Preview (loopback studio · portless --out-html)"]
    EXP["10 Export Formats (png · gif · frames · indexed · lut · aseprite · texturepacker · godot · manifest · zip)"]

    NB3 --> WAIST
    MOD --> WAIST
    WAIST --> STUDIO
    STUDIO --> WEB
    STUDIO --> CLI
    STUDIO --> EXP
```

## Two creation pipelines

Both creation pipelines are first-class and produce the same UTF-8 `pxs-rig-character/1` bundle (`.pxsrig`, `.rig.json`, or `.json`). Choose AI-Native generation for bespoke multi-direction art, or choose the Zero-AI modular compiler for instant deterministic builds without an API key.

| Pipeline | Best for | AI / API key | Profiles & actions | Entry command |
| --- | --- | --- | --- | --- |
| **AI-Native NB3** | Custom characters, multi-direction views (`iso8` / `topdown4` / `128px` / quadruped pets), rich outfits | AGY `image-generator` (no API key) or external `gemini-api` / manual sheets | 10 `RIG_PROFILES`, 8 shipped complete-skin 24-color rigs | `pxs-gen ref --ref1 --profile side_chibi_64 --out ./.pxs-gen/hero/ref1` |
| **Zero-AI `64×64` Modular & `base-dress`** | Deterministic local builds, CI reproducibility, bare base bodies dressed via non-destructive overlays | None (100% local) | 28 built-in animations, 7 body parts, 0 equipment parts, 14 VFX parts, 2 palettes, 2 recipes (`base_female`, `base_male`, 11 listed → 13 compiled actions) | `pxs-gen modular compile --recipe base_female --out hero.pxsrig` |

### AI-Native NB3 pipeline

Generate deterministic reference cards with `pxs-gen ref` using `--background transparent` (default; `magenta` fallback supported). Across the 10 `RIG_PROFILES` (`side_chibi_64`, `cozy_48`, `cozy_48_iso8`, `studio_64`, `studio_64_iso8`, `chibi_32`, `chibi_32_iso8`, `heroic_128`, `heroic_128_iso8`, `quad_pet_64`), `--layout 2x4` on `heroic_128` and `heroic_128_iso8` targets `4K` `4:3` sprite sheets (`3200x2400` reference cards). Review reference sheets at the Pilot Gate, then run `pxs-gen extract` for alpha-first extraction (`backgroundMode: 'alpha'`, falling back to `'magenta'` for `#FF00FF` chroma-key sheets) with `telemetry.json` reporting `leak_pct`, `floatingFootAlert`, and `lowPitchAlert`. `pxs-gen rig pack` outputs complete-skin 24-color `rle-b64/1` bundles with zero-ghosting playback, reporting `maxLeakPct` and `floatingFootAlerts`.

| `side_chibi_64_mvp` 14-action matrix (56 frames) | `quad_pet_64_shiba` 8-direction matrix |
| --- | --- |
| ![side_chibi_64_mvp 14-action matrix](./docs/assets/mvp-14-actions-matrix.png) | ![quad_pet_64_shiba 8-direction matrix](./docs/assets/quadpet-8dir-matrix.png) |

### Zero-AI `64×64` modular & `base-dress` pipeline

Compile playable `64×64` characters locally with zero image generation or network calls. The built-in library ships 28 animations, 7 body parts, 0 equipment parts, 14 VFX parts, 2 palettes (`crimson_valkyrie`, `dungeon_knight`), and 2 recipes (`base_female`, `base_male`). Each built-in recipe lists **11** animations and compiles to **13** actions (`guard` and `parry_recoil` are auto-appended when `attack` or `hit` is present).

```bash
pxs-gen modular list
pxs-gen modular compile --recipe base_female --out hero.pxsrig
```

To dress a bare base rig without altering its face, eyes, stance, or timing, apply the non-destructive `base-dress` overlay specification in [skills/pxs-create/references/base-body-dress-pipeline.md](./skills/pxs-create/references/base-body-dress-pipeline.md).

![Zero-AI 64x64 modular character pipeline showcase displaying base_female and base_male animations](./docs/assets/modular-64-showcase.png)

## Antigravity plugin & PXS Studio

Installing the Antigravity (AGY) plugin brings both pipelines, all 4 lifecycle skills, and the PXS Studio MCP App into one workspace.

```bash
agy plugin install https://github.com/PXS-Lab/pxs-gen
```

Prerequisites are Node `>= 22.18.0`. The built-in AGY `image-generator` provider (native transparent RGBA PNG output, zero API key required) is needed only for AI-Native character generation; it is optional when using the Zero-AI modular pipeline or `pxs-use`.

Starter prompts for both pipelines:

```text
# AI-Native NB3 pipeline
Create a side-scroller pixel character and integrate it into my game page

# Zero-AI 64x64 modular & base-dress pipeline
Compile modular recipe base_female to .pxsrig and preview it in PXS Studio
```

The 4 skills follow the character lifecycle (**create → extend → export → integrate**):

1. `pxs-create` (**create**): one-prompt NB3 native-alpha character creation, step-by-step CLI authoring (`ref`, `extract`, `rig pack`, `rig pack --base`, `rig stats`/`transcode`, optional `layered`), Zero-AI `modular` recipes, and non-destructive `base-dress` overlays.
2. `pxs-action-create` (**extend**): custom `pxs-action/1` keyframe specs merged through `rig pack` or `rig compile`.
3. `pxs-character-export` (**export**): 10 output formats including palette-indexed PNGs, LUTs, sprite sheets, GIFs, frames, engine metadata, manifests, and ZIP archives.
4. `pxs-use` (**integrate**): existing `.pxsrig`/`.rig.json`/`rig.json` bundles or zero-image starters wired into HTML, React, Next.js, Vue, Node.js, Phaser, PixiJS, or game loops.

In the AGY Desktop App, `mcpServers.studio` in root `mcp_config.json` runs the PXS Studio MCP App (Pixel Atelier v2). It declares 6 tools and 3 UI resources (`ui://pxs-gen/preview-card.html`, `ui://pxs-gen/studio.html`, and `ui://pxs-gen/file-viewer.html`).

- `pxs_preview_rig` opens an inline preview card with **Use in Project**, **Refine…**, and **Get Code**.
- `pxs_open_studio` opens the Dual-Pipeline **Global Hub** (`data-mode="global"`) or the Spatial Canvas Workbench (`data-mode="aux_pane"`), with one-click **Playtest in Workbench** (`#tmpl-open-wb`) switching directly into Play Mode and a **← Global Hub** return button.
- `pxs_view_rig_file` opens `.pxsrig` files with direct saving for named `defaultOutfit` (never the base body) and `slotOverrides` via `resources/write`, plus **Reload File** conflict recovery.
- `pxs_read_rig` (returning `sha256` for workspace path rigs, compiling `modular:*` / `builtin:modular:*` recipes live, and loading canonical `vfx-bank/1` on demand via `includeVfxBank: true`), `pxs_list_rigs` (returning `builtinRigs` and `modularRigs`), and `pxs_save_rig_overrides` are app-only helpers with `visibility: ["app"]`.

### Dual-Pipeline Global Hub (`pxs_open_studio`)

Open the full-width Global Hub in any workspace (including empty folders) to compare both creation pipelines side-by-side, inspect 2 live-compiled modular recipes (`modular:base_female`, `modular:base_male`), browse 8 AI-Native starter templates with `--id <id> --out ... --with-vfx` CLI commands, copy starter prompts for 4 skills, preview 19 live VFX overlays (loaded on demand via `pxs_read_rig({ includeVfxBank: true })`), and review 14 action categories and 4 palette LUT strips.

![Dark-theme PXS Studio Global Hub displaying 4 skills and 19 live VFX previews](./docs/assets/studio-global-hub-en.png)

### Studio showcase

| Interactive Play Mode (AI-Native starter) | One-click Playtest (`modular:base_female`) |
| --- | --- |
| ![Dark-theme PXS Studio Spatial Canvas Workbench with Interactive Play Mode HUD chips active](./docs/assets/studio-play-mode-en.png) | ![Dark-theme PXS Studio Spatial Canvas Workbench running live Play Mode on modular:base_female with back-to-hub button](./docs/assets/studio-modular-play-en.png) |

| Transparent GIF89a & PNG Export | `.pxsrig` File Viewer (`pxs_view_rig_file`) |
| --- | --- |
| ![Dark-theme PXS Studio Export PNG & GIF dialog set to Transparent GIF with 2x scale preview](./docs/assets/studio-export-gif-en.png) | ![Dark-theme file viewer displaying heroic_128_pilot.pxsrig with 8-direction compass](./docs/assets/studio-file-viewer-en.png) |

| Inline preview card (`pxs_preview_rig`) | Onion Skin & **Inspect Overlay** |
| --- | --- |
| ![Inline chat preview card in dark English mode](./docs/assets/studio-inline-card-en.png) | ![Dark-theme Spatial Canvas Workbench showing Onion Skin, leader-line capsules, and pixel grid](./docs/assets/studio-workbench-inspect-en.png) |

**Socket & Layer Tweak (`quad_pet_64_shiba`)** — adjust equipped gear offsets (`±32px`), swap `back`/`front` layers, apply `1px` outline presets, inspect `hairLayers` status, and save overrides back to workspace rigs.

![Dark-theme quadruped Shiba 8-direction compass and Socket & Layer Tweak drawer with 1px outline](./docs/assets/studio-workbench-tweak-shiba-en.png)

Read the full plugin guide in [Antigravity plugin](./docs/antigravity-plugin.md) and the plugin overview in [.antigravity-plugin/README.md](./.antigravity-plugin/README.md).

## Unified consumption (SDK, CLI preview & 10 exports)

Whether a bundle comes from AI-Native NB3 or Zero-AI `64×64` modular compilation, downstream apps consume the exact same `pxs-rig-character/1` file (`.pxsrig`, `.rig.json`, or `.json`) with `rle-b64/1` indexed strips, 4 LUT presets, sockets, and optional outfits, gear, and VFX.

```bash
npm install pxs-gen
npx -y @pxs-gen/cli rig starter --list
npx -y @pxs-gen/cli rig starter --id side_chibi_64_mvp --out public/rigs/side_chibi_64_mvp --with-vfx
npx -y @pxs-gen/cli rig inspect public/rigs/side_chibi_64_mvp/rig.json
npx -y @pxs-gen/cli modular list
npx -y @pxs-gen/cli modular compile --recipe base_female --out public/rigs/base_female.pxsrig
```

Render any bundle with `<pxs-rig>` after registering the custom element once.

```html
<script type="module">
	import { definePxsRig } from 'pxs-gen/render-canvas2d';
	definePxsRig();
</script>
<pxs-rig src="/rigs/side_chibi_64_mvp/rig.json" vfx-src="/rigs/side_chibi_64_mvp/vfx-bank.json" action="cast" direction="R" scale="4" float-weapon="spirit_grimoire"></pxs-rig>
```

Or mount a Canvas 2D player directly in JavaScript (`mountRig` / `createRigPlayer`).

```js
import { loadRig, mountRig } from 'pxs-gen';

const bundle = await loadRig('/rigs/side_chibi_64_mvp/rig.json');
const rig = mountRig(document.querySelector('canvas'), bundle, { scale: 4, action: 'cast' });
rig.player.setLoadout({ weapon_float: 'spirit_grimoire' });
```

Without an MCP App host, run the loopback Pixel Atelier v2 Studio or emit a portless HTML preview built from `packages/studio/`.

```bash
npx -y @pxs-gen/cli preview --bundle rig.json --dir ./rigs
npx -y @pxs-gen/cli preview --bundle rig.json --out-html preview.html --with-default-vfx
```

Export rigs to downstream engines and pipelines with `pxs-gen export`, supporting 10 formats: `png`, `gif`, `frames`, `indexed`, `lut`, `aseprite`, `texturepacker`, `godot`, `manifest`, and `zip`.

```bash
npx -y @pxs-gen/cli export rig.json --formats png,gif,godot,manifest --out ./dist/hero
```

Follow the step-by-step tutorial in [Getting started](./docs/getting-started.md).

## Documentation

Browse the index in [docs/README.md](./docs/README.md) or jump to a topic.

- **Recommended start.** [Antigravity plugin](./docs/antigravity-plugin.md)
- **Tutorial.** [Getting started](./docs/getting-started.md)
- **How-to.** [Integration](./docs/integration.md), [Character Studio](./docs/character-studio.md), [Base-body overlay (`base-dress`)](./skills/pxs-create/references/base-body-dress-pipeline.md)
- **Reference.** [Runtime API](./docs/runtime-api.md), [CLI reference](./docs/cli-reference.md), [Catalog](./docs/catalog.md)
- **Explanation.** [Architecture](./docs/architecture.md)
- **Specs.** [Current-state specifications](./.agents/specs/README.md)

## Packages & examples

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
