# pxs-gen

![深色中文空间画布工作台展示 heroic_128_pilot 圣骑士铠甲、外观面板与公共特效库](./docs/assets/studio-workbench-vfx-zh.png)

<p align="center">
  <a href="https://github.com/PXS-Lab/pxs-gen/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/PXS-Lab/pxs-gen/ci.yml?branch=main&style=flat-square&label=CI&logo=githubactions&logoColor=white" /></a>
  <a href="https://www.npmjs.com/package/pxs-gen"><img alt="pxs-gen npm" src="https://img.shields.io/npm/v/pxs-gen?style=flat-square&label=pxs-gen&logo=npm&logoColor=white&color=d99b42" /></a>
  <a href="https://www.npmjs.com/package/@pxs-gen/cli"><img alt="@pxs-gen/cli npm" src="https://img.shields.io/npm/v/%40pxs-gen%2Fcli?style=flat-square&label=%40pxs-gen%2Fcli&logo=npm&logoColor=white&color=4f86c6" /></a>
  <img alt="pnpm 12" src="https://img.shields.io/badge/pnpm-12-f69220?style=flat-square&logo=pnpm&logoColor=white" />
  <a href="./LICENSE"><img alt="License MIT / CC0-1.0" src="https://img.shields.io/badge/license-MIT%20%2F%20CC0--1.0-6e7681?style=flat-square" /></a>
</p>

<p align="center">
  <a href="./README.md">English</a> · <strong>简体中文</strong> · <a href="./docs/zh-CN/antigravity-plugin.md">Antigravity 插件</a> · <a href="./docs/zh-CN/README.md">文档索引</a> · <a href="./docs/zh-CN/catalog.md">内置目录</a>
</p>

`pxs-gen` 提供像素角色骨架（`PXS-Rig`）以及适用于浏览器和 Node.js 的运行时。仓库内置 8 套 24 色完整皮肤角色，支持零重影播放，并提供多层合成、多槽位装备、调色板 LUT、VFX 与零生图 `64×64` 模块化角色管线。

## 最快上手（Antigravity 插件）

安装 Antigravity（AGY）插件是创建、预览和接入像素角色最快的方式。

```bash
agy plugin install https://github.com/PXS-Lab/pxs-gen
```

生成角色需要 Node `>= 22.18.0` 和 AGY 内置的 `image-generator` 提供方（原生透明 RGBA PNG 输出，无需配置 API Key）。只使用 `pxs-use` 接入已有角色包时，不需要图像提供方。

安装后可以直接在 AGY 对话中输入以下提示词。

```text
Create a side-scroller pixel character and integrate it into my game page
```

插件包含 4 个技能。

- `pxs-create` 负责从一句描述完成角色创建和项目接入，也支持分步执行 CLI 制作流程（NB3 原生透明参考图、模块化 `64×64` 配方与无损 `base-dress` 叠层规范）。
- `pxs-use` 负责把已有角色包或零生图模板接入 Web 应用与游戏循环。
- `pxs-action-create` 负责编写自定义 `pxs-action/1` 关键帧规格。
- `pxs-character-export` 负责导出 PNG、GIF、精灵图集与引擎元数据。

在 AGY Desktop App 中，PXS Studio MCP App（Pixel Atelier v2）由 `mcp_config.json` 中的 `mcpServers.studio` 提供。该服务声明 6 个工具和 3 个 UI 资源（`ui://pxs-gen/preview-card.html`、`ui://pxs-gen/studio.html` 和 `ui://pxs-gen/file-viewer.html`）。

- `pxs_preview_rig` 打开内嵌预览卡片，提供「集成到项目」「微调…」和「获取代码」。
- `pxs_open_studio` 打开 PXS 全局工具箱或空间画布工作台（`aux_pane`），支持「操控模式」（`P` / 舞台 HUD）、透明动态 GIF89a 与 PNG 导出、实时特效、组件微调和工作区角色直接写回保存。
- `pxs_view_rig_file` 打开 `.pxsrig` 文件，通过 `resources/write` 直接保存具名 `defaultOutfit`（禁止写入基础素体）和 `slotOverrides`，并提供「重新加载」冲突恢复。
- `pxs_read_rig`（对工作区路径角色返回 `sha256`）、`pxs_list_rigs` 和 `pxs_save_rig_overrides` 是仅限应用内部调用的辅助工具，标记为 `visibility: ["app"]`。

详细用法见《[Antigravity 插件](./docs/zh-CN/antigravity-plugin.md)》和 [.antigravity-plugin/README.md](./.antigravity-plugin/README.md)。

## PXS Studio 与内置角色展示

下图展示 Pixel Atelier v2 深色中文工作台视图以及内置角色动作和方向矩阵。

| 操控模式（`P` / 舞台 HUD） | 透明 GIF89a 与 PNG 导出 |
| --- | --- |
| ![深色中文空间画布工作台开启操控模式并显示舞台按键提示栏](./docs/assets/studio-play-mode-zh.png) | ![深色中文工作台导出 PNG 与透明 GIF 弹窗选择透明 GIF 并显示 2 倍缩放预览](./docs/assets/studio-export-gif-zh.png) |

| 对话内嵌预览卡片（`pxs_preview_rig`） | `.pxsrig` 文件查看器（`pxs_view_rig_file`） |
| --- | --- |
| ![深色中文内嵌预览卡片](./docs/assets/studio-inline-card-zh.png) | ![深色中文文件查看器展示 heroic_128_pilot.pxsrig 与 8 方向罗盘](./docs/assets/studio-file-viewer-zh.png) |

| 洋葱皮与审片辅助叠加层 | `quad_pet_64_shiba` 组件微调与 8 方向罗盘 |
| --- | --- |
| ![深色中文工作台开启洋葱皮、挂点引线标注与像素网格](./docs/assets/studio-workbench-inspect-zh.png) | ![四足柴犬 8 方向罗盘与组件微调抽屉及 1px 外描边](./docs/assets/studio-workbench-tweak-shiba-zh.png) |

| `side_chibi_64_mvp` 14 动作矩阵（56 帧） | `quad_pet_64_shiba` 八方向矩阵 |
| --- | --- |
| ![side_chibi_64_mvp 14 动作矩阵](./docs/assets/mvp-14-actions-matrix.png) | ![quad_pet_64_shiba 八方向矩阵](./docs/assets/quadpet-8dir-matrix.png) |

### PXS 全局工具箱（`pxs_open_studio`）

在任意工作区打开全宽 PXS 全局工具箱，即可集中浏览 4 个技能、19 个实时特效预览、8 套内置模板、14 类动作说明和 4 条共享调色板 LUT 色带。

![AGY Desktop App 中运行的中文版 PXS 全局工具箱](./docs/assets/studio-global-hub-live-zh.png)

## 角色创建管线

`pxs-gen` 提供两条角色创建管线，均输出同一种 UTF-8 编码的 `pxs-rig-character/1` 角色包。

### AI 原生透明（`NB3`）管线

使用 `pxs-gen ref` 生成确定性参考图，默认 `--background transparent`（同时支持 `magenta` 回退）。对于 `heroic_128` 与 `heroic_128_iso8`，`--layout 2x4` 生成 `4K` `4:3` 规格的精灵图参数（参考图 `3200x2400`）。`pxs-gen extract` 自动识别原生透明 RGBA 图（`backgroundMode: 'alpha'`，遇到 `#FF00FF` 品红底时回退为 `'magenta'`），并在 `telemetry.json` 中输出 `leak_pct`、`floatingFootAlert` 和 `lowPitchAlert`。`pxs-gen rig pack` 生成 24 色完整皮肤 `rle-b64/1` 角色包，实现零重影播放并报告 `maxLeakPct` 和 `floatingFootAlerts`。

### 零生图 `64×64` 模块化管线与 `base-dress` 规范

无需调用图像模型，即可在本地编译可玩 `64×64` 角色。内置模块化资源包含 2 套配方（`base_female`、`base_male`）、28 个内置动作、7 个素体部件、0 个装备部件、14 个特效部件和 2 套调色板（`crimson_valkyrie`、`dungeon_knight`）。每套内置配方列出 **11** 个动作并编译为 **13** 个动作（存在 `attack` 或 `hit` 时自动追加 `guard` 与 `parry_recoil`）。

```bash
pxs-gen modular list
pxs-gen modular compile --recipe base_female --out hero.pxsrig
```

如需在不改动内置素体面部、眼神、站姿与动作时序的前提下制作角色服装，参见无损叠层规范 [skills/pxs-create/references/base-body-dress-pipeline.md](./skills/pxs-create/references/base-body-dress-pipeline.md)。

![零生图 64x64 模块化角色管线展示 base_female 与 base_male 动作](./docs/assets/modular-64-showcase.png)

## 独立使用 SDK 与 CLI

不依赖 Antigravity，也可以直接安装 npm 包使用。

```bash
npm install pxs-gen
npx -y @pxs-gen/cli rig starter --list
npx -y @pxs-gen/cli rig starter --id side_chibi_64_mvp --out public/rigs/side_chibi_64_mvp --with-vfx
npx -y @pxs-gen/cli rig inspect public/rigs/side_chibi_64_mvp/rig.json
npx -y @pxs-gen/cli modular list
npx -y @pxs-gen/cli modular compile --recipe base_female --out hero.pxsrig
```

注册一次自定义元素后，使用 `<pxs-rig>` 渲染角色包。

```html
<script type="module">
	import { definePxsRig } from 'pxs-gen/render-canvas2d';
	definePxsRig();
</script>
<pxs-rig src="/rigs/side_chibi_64_mvp/rig.json" vfx-src="/rigs/side_chibi_64_mvp/vfx-bank.json" action="cast" direction="R" scale="4" float-weapon="spirit_grimoire"></pxs-rig>
```

也可以在 JavaScript 中直接挂载 Canvas 2D 播放器。

```js
import { loadRig, mountRig } from 'pxs-gen';

const bundle = await loadRig('/rigs/side_chibi_64_mvp/rig.json');
const rig = mountRig(document.querySelector('canvas'), bundle, { scale: 4, action: 'cast' });
rig.player.setLoadout({ weapon_float: 'spirit_grimoire' });
```

没有 MCP App 宿主时，可以用 CLI 启动回环 Pixel Atelier v2 Studio 或生成无端口单文件 HTML 预览，两者均由 `packages/studio/` 统一构建。

```bash
npx -y @pxs-gen/cli preview --bundle rig.json --dir ./rigs
npx -y @pxs-gen/cli preview --bundle rig.json --out-html preview.html --with-default-vfx
```

完整步骤见《[快速开始](./docs/zh-CN/getting-started.md)》。`.pxsrig`、`.json` 与 `.rig.json` 都是同一种 UTF-8 编码的 `pxs-rig-character/1` JSON 文件。

## 文档导航

完整目录见《[文档索引](./docs/zh-CN/README.md)》，也可直接进入对应主题。

- 推荐入口：《[Antigravity 插件](./docs/zh-CN/antigravity-plugin.md)》
- 教程：《[快速开始](./docs/zh-CN/getting-started.md)》
- 操作指南：《[项目接入](./docs/zh-CN/integration.md)》、《[Character Studio](./docs/zh-CN/character-studio.md)》、《[素体叠层规范（base-dress）](./skills/pxs-create/references/base-body-dress-pipeline.md)》
- 参考文档：《[运行时 API](./docs/zh-CN/runtime-api.md)》、《[CLI 参考](./docs/zh-CN/cli-reference.md)》、《[内置目录](./docs/zh-CN/catalog.md)》
- 原理说明：《[架构说明](./docs/zh-CN/architecture.md)》
- 现行规范：《[规范索引](./.agents/specs/README.md)》

## 包与示例

本仓库锁步发布两个 npm 包。

| 包名 | 内容 |
| --- | --- |
| `pxs-gen` | 核心库，导出 `.`、`./runtime` 和 `./render-canvas2d` |
| `@pxs-gen/cli` | `pxs-gen` 命令行工具以及编译后的 `@pxs-gen/pipeline` 和统一 `@pxs-gen/studio` 资源 |

`examples/` 下提供两个可运行的浏览器示例。

- [examples/rig-canvas2d/](./examples/rig-canvas2d/) 展示基于 import map 的 8 角色预览器。
- [examples/game-loop-canvas2d/](./examples/game-loop-canvas2d/) 提供可玩的 Canvas 2D 游戏循环，支持 WASD 移动、`Space` 单次动作、`1` 至 `4` LUT 切换和 `E` 键装备切换。

## 开发

仓库开发使用 `pnpm` v12 和 Node `>= 22.18.0`。

```bash
pnpm install && pnpm run typecheck && pnpm run build && pnpm run build:packages && pnpm test
```

发布使用 `pnpm run release:publish`（OIDC Trusted Publishing）和 `pnpm run release:bootstrap`。`scripts/release-version.ts` 会锁步更新 `package.json` 和 `.antigravity-plugin/plugin.json`。可选的只读子模块 `skills/nb3-pixel-character-craft`（固定于 `af3cc9f` / V3.1.0）提供 CC0 人偶和模板，核心构建不依赖该子模块。

## 许可

代码、工具、PXS Studio 和文档采用 MIT 许可。原创美术、人偶和示例精灵采用 CC0 1.0 Universal 许可。详见 [LICENSE](./LICENSE)。
