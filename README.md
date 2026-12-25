# pxs-gen

<p align="center">
  <a href="./README.zh-CN.md">简体中文</a> | <strong>English</strong>
</p>

`pxs-gen` provides pixel-art character rigs (`PXS-Rig`) and a runtime for browsers and Node.js. It ships 8 complete-skin 24-color characters with zero-ghosting playback, plus backward-compatible layered compositing, multi-slot gear, palette LUTs, and VFX.

![Character Studio displaying side_chibi_64_mvp casting with Spirit Grimoire and VFX](./docs/assets/studio-complete-showcase.png)

## Quick start

Install the runtime package.

```bash
npm install pxs-gen
```

Export a built-in zero-image starter and inspect its actions, directions, outfits, and slots.

```bash
npx -y @pxs-gen/cli@next rig starter --list
npx -y @pxs-gen/cli@next rig starter --id side_chibi_64_mvp --out public/rigs/side_chibi_64_mvp --with-vfx
npx -y @pxs-gen/cli@next rig inspect public/rigs/side_chibi_64_mvp/rig.json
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

Follow the step-by-step tutorial in [Getting started](./docs/getting-started.md). `.pxsrig`, `.json`, and `.rig.json` files contain the same UTF-8 `pxs-rig-character/1` JSON.

## Antigravity plugin

This repository is also a single-repo Antigravity (AGY) plugin. Install it with the `agy` CLI.

```bash
agy plugin install https://github.com/PXS-Lab/pxs-gen
```

Prerequisites include Node `>= 22.18.0` and the built-in AGY `image-generator` provider for character generation. The `pxs-use` path requires no image provider and no API key.

The plugin includes 5 skills.

- `pxs-create` handles one-prompt character creation and project integration.
- `pxs-use` integrates existing rigs or zero-image starters into web apps and game loops.
- `pxs-character-gen` runs the step-by-step CLI authoring pipeline.
- `pxs-action-create` authors custom `pxs-action/1` keyframe specs.
- `pxs-character-export` exports PNGs, GIFs, sprite sheets, and engine metadata.

In the AGY Desktop App, the Wave 16 Pixel Atelier v2 PXS Studio MCP App runs from `mcpServers.studio` in `mcp_config.json`. It declares 5 tools and 3 UI resources (`ui://pxs-gen/preview-card.html`, `ui://pxs-gen/studio.html`, and `ui://pxs-gen/file-viewer.html`).

- `pxs_preview_rig` opens a compact inline preview card with `Use in Project`, `Refine…`, and `Get Code`.
- `pxs_open_studio` opens the Global Hub or the Spatial Canvas Workbench for live VFX, tweaking, and sprite export.
- `pxs_view_rig_file` opens `.pxsrig` files with `Save as Default Outfit` and `Reload File` conflict recovery.
- `pxs_read_rig` and `pxs_list_rigs` are app-only helpers with `visibility: ["app"]`.

When no MCP App host is available, run the CLI fallback to start the loopback Studio or emit a portless HTML preview.

```bash
npx -y @pxs-gen/cli@next preview --bundle rig.json --dir ./rigs
npx -y @pxs-gen/cli@next preview --bundle rig.json --out-html preview.html --with-default-vfx
```

Read the full plugin guide in [Antigravity plugin](./docs/antigravity-plugin.md) and the plugin overview in [.antigravity-plugin/README.md](./.antigravity-plugin/README.md).

## Visual gallery

The `side_chibi_64_mvp` rig ships 14 actions across 56 frames, including 6 actions with `vfxRefs`.

![side_chibi_64_mvp 14-action matrix](./docs/assets/mvp-14-actions-matrix.png)

| `full_head` suppression (`paladin_helm_armor`) | Quadruped 3-slot loadout (`quad_pet_64_shiba`) |
| --- | --- |
| ![heroic_128_pilot in Paladin Helm Armor with headgear suppressed](./docs/assets/studio-heroic-full-head.png) | ![quad_pet_64_shiba equipped on weapon_float, back, and head_top](./docs/assets/studio-quadpet-3slot.png) |

| Quadruped 8-direction matrix (`quad_pet_64_shiba`) | Isometric 8-direction (`studio_64_iso8`) |
| --- | --- |
| ![quad_pet_64_shiba 8-direction matrix](./docs/assets/quadpet-8dir-matrix.png) | ![studio_64_iso8 in Character Studio](./docs/assets/studio-iso8-showcase.png) |

## Documentation

Browse the documentation index in [docs/README.md](./docs/README.md) or jump to a topic.

- Tutorial: [Getting started](./docs/getting-started.md)
- How-to: [Antigravity plugin](./docs/antigravity-plugin.md), [Integration](./docs/integration.md), [Character Studio](./docs/character-studio.md)
- Reference: [Runtime API](./docs/runtime-api.md), [CLI reference](./docs/cli-reference.md), [Catalog](./docs/catalog.md)
- Explanation: [Architecture](./docs/architecture.md)
- Specs: [Current-state specifications](./.agents/specs/README.md)

## Packages and examples

Two lockstep npm packages ship from this repository.

| Package | Contents |
| --- | --- |
| `pxs-gen` | Root library exporting `.`, `./runtime`, and `./render-canvas2d` |
| `@pxs-gen/cli` | `pxs-gen` binary and static Character Studio Viewer assets |

Two runnable browser demos live under `examples/`.

- [examples/rig-canvas2d/](./examples/rig-canvas2d/) demonstrates an import-map viewer across all 8 shipped rigs.
- [examples/game-loop-canvas2d/](./examples/game-loop-canvas2d/) provides a playable Canvas 2D loop with WASD movement, `Space` one-shots, `1` to `4` LUT switching, and `E` weapon toggling.

## Development

Repository development uses `pnpm` v12 with Node `>= 22.18.0`.

```bash
pnpm install && pnpm run typecheck && pnpm run build && pnpm run build:packages && pnpm test
```

Releases publish through `pnpm run release:publish` (OIDC Trusted Publishing) and `pnpm run release:bootstrap`. `scripts/release-version.ts` updates `package.json` and `.antigravity-plugin/plugin.json` in lockstep.

The optional read-only submodule `skills/nb3-pixel-character-craft` provides CC0 mannequins and starters. Core builds and the self-contained `ref` emitters run without it.

## License

Code, tools, the Viewer, and documentation use the MIT license. Original art, mannequins, and sample sprites use CC0 1.0 Universal. See [LICENSE](./LICENSE).
