# pxs-gen

![深色中文空间画布工作台展示 heroic_128_pilot 圣骑士铠甲、外观面板与公共特效库](./docs/assets/studio-workbench-vfx-zh.png)

<p align="center">
  <a href="https://github.com/PXS-Lab/pxs-gen/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/PXS-Lab/pxs-gen/ci.yml?branch=main&style=flat-square&label=CI&logo=githubactions&logoColor=white" /></a>
  <a href="https://www.npmjs.com/package/pxs-gen"><img alt="pxs-gen npm next" src="https://img.shields.io/npm/v/pxs-gen/next?style=flat-square&label=pxs-gen&logo=npm&logoColor=white&color=d99b42" /></a>
  <a href="https://www.npmjs.com/package/@pxs-gen/cli"><img alt="@pxs-gen/cli npm next" src="https://img.shields.io/npm/v/%40pxs-gen%2Fcli/next?style=flat-square&label=%40pxs-gen%2Fcli&logo=npm&logoColor=white&color=4f86c6" /></a>
  <img alt="pnpm 12" src="https://img.shields.io/badge/pnpm-12-f69220?style=flat-square&logo=pnpm&logoColor=white" />
  <a href="./LICENSE"><img alt="License MIT / CC0-1.0" src="https://img.shields.io/badge/license-MIT%20%2F%20CC0--1.0-6e7681?style=flat-square" /></a>
</p>

<p align="center">
  <a href="./README.md">English</a> · <strong>简体中文</strong> · <a href="./docs/zh-CN/antigravity-plugin.md">Antigravity 插件</a> · <a href="./docs/zh-CN/README.md">文档索引</a> · <a href="./docs/zh-CN/catalog.md">内置目录</a>
</p>

`pxs-gen` 提供像素角色骨架（`PXS-Rig`）以及适用于浏览器和 Node.js 的运行时。仓库内置 8 套 24 色完整皮肤角色，支持零重影播放，并兼容多层合成、多槽位装备、调色板 LUT 与 VFX。

## 最快上手（Antigravity 插件）

安装 Antigravity（AGY）插件是创建、预览和接入像素角色最快的方式。

```bash
agy plugin install https://github.com/PXS-Lab/pxs-gen
```

生成角色需要 Node `>= 22.18.0` 和 AGY 内置的 `image-generator` 提供方，无需配置 API Key。只使用 `pxs-use` 接入已有角色包时，不需要图像提供方。

安装后可以直接在 AGY 对话中输入以下提示词。

```text
Create a side-scroller pixel character and integrate it into my game page
```

插件包含 5 个技能。

- `pxs-create` 负责从一句描述完成角色创建和项目接入。
- `pxs-use` 负责把已有角色包或零生图模板接入 Web 应用与游戏循环。
- `pxs-character-gen` 负责分步执行 CLI 制作流程。
- `pxs-action-create` 负责编写自定义 `pxs-action/1` 关键帧规格。
- `pxs-character-export` 负责导出 PNG、GIF、精灵图集与引擎元数据。

在 AGY Desktop App 中，PXS Studio MCP App（Pixel Atelier v2）由 `mcp_config.json` 中的 `mcpServers.studio` 提供。该服务声明 6 个工具和 3 个 UI 资源（`ui://pxs-gen/preview-card.html`、`ui://pxs-gen/studio.html` 和 `ui://pxs-gen/file-viewer.html`）。

- `pxs_preview_rig` 打开内嵌预览卡片，提供「集成到项目」「微调…」和「获取代码」。
- `pxs_open_studio` 打开 PXS 全局工具箱或空间画布工作台（`aux_pane`），支持实时特效、组件微调、工作区角色直接写回保存和精灵导出。
- `pxs_view_rig_file` 打开 `.pxsrig` 文件，通过 `resources/write` 直接保存具名 `defaultOutfit`（禁止写入基础素体）和 `slotOverrides`，并提供「重新加载」冲突恢复。
- `pxs_read_rig`（对工作区路径角色返回 `sha256`）、`pxs_list_rigs` 和 `pxs_save_rig_overrides` 是仅限应用内部调用的辅助工具，标记为 `visibility: ["app"]`。

详细用法见《[Antigravity 插件](./docs/zh-CN/antigravity-plugin.md)》和 [.antigravity-plugin/README.md](./.antigravity-plugin/README.md)。

## PXS Studio 与内置角色展示

下图展示 Wave 16 Pixel Atelier v2 深色中文工作台视图以及内置角色动作和方向矩阵。

| 对话内嵌预览卡片（`pxs_preview_rig`） | `.pxsrig` 文件查看器（`heroic_128_pilot.pxsrig`） |
| --- | --- |
| ![深色中文内嵌预览卡片](./docs/assets/studio-inline-card-zh.png) | ![深色中文文件查看器展示 heroic_128_pilot.pxsrig 与 8 方向罗盘](./docs/assets/studio-file-viewer-zh.png) |

| 洋葱皮与审片辅助叠加层 | `quad_pet_64_shiba` 组件微调与 8 方向罗盘 |
| --- | --- |
| ![深色中文工作台开启洋葱皮、挂点引线标注与像素网格](./docs/assets/studio-workbench-inspect-zh.png) | ![四足柴犬 8 方向罗盘与组件微调抽屉及 1px 外描边](./docs/assets/studio-workbench-tweak-shiba-zh.png) |

| `side_chibi_64_mvp` 14 动作矩阵（56 帧） | `quad_pet_64_shiba` 八方向矩阵 |
| --- | --- |
| ![side_chibi_64_mvp 14 动作矩阵](./docs/assets/mvp-14-actions-matrix.png) | ![quad_pet_64_shiba 八方向矩阵](./docs/assets/quadpet-8dir-matrix.png) |

### PXS 全局工具箱（`pxs_open_studio`）

在任意工作区打开全宽 PXS 全局工具箱，即可集中浏览 5 个技能、19 个实时特效预览、8 套内置模板、14 类动作说明和 4 条共享调色板 LUT 色带。

![AGY Desktop App 中运行的中文版 PXS 全局工具箱](./docs/assets/studio-global-hub-live-zh.png)

## 独立使用 SDK 与 CLI

不依赖 Antigravity，也可以直接安装 npm 包使用。

```bash
npm install pxs-gen
npx -y @pxs-gen/cli@next rig starter --list
npx -y @pxs-gen/cli@next rig starter --id side_chibi_64_mvp --out public/rigs/side_chibi_64_mvp --with-vfx
npx -y @pxs-gen/cli@next rig inspect public/rigs/side_chibi_64_mvp/rig.json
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
npx -y @pxs-gen/cli@next preview --bundle rig.json --dir ./rigs
npx -y @pxs-gen/cli@next preview --bundle rig.json --out-html preview.html --with-default-vfx
```

完整步骤见《[快速开始](./docs/zh-CN/getting-started.md)》。`.pxsrig`、`.json` 与 `.rig.json` 都是同一种 UTF-8 编码的 `pxs-rig-character/1` JSON 文件。

## 文档导航

完整目录见《[文档索引](./docs/zh-CN/README.md)》，也可直接进入对应主题。

- 推荐入口：《[Antigravity 插件](./docs/zh-CN/antigravity-plugin.md)》
- 教程：《[快速开始](./docs/zh-CN/getting-started.md)》
- 操作指南：《[项目接入](./docs/zh-CN/integration.md)》、《[Character Studio](./docs/zh-CN/character-studio.md)》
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

发布使用 `pnpm run release:publish`（OIDC Trusted Publishing）和 `pnpm run release:bootstrap`。`scripts/release-version.ts` 会锁步更新 `package.json` 和 `.antigravity-plugin/plugin.json`。可选的只读子模块 `skills/nb3-pixel-character-craft` 提供 CC0 人偶和模板，核心构建不依赖该子模块。

## 许可

代码、工具、PXS Studio 和文档采用 MIT 许可。原创美术、人偶和示例精灵采用 CC0 1.0 Universal 许可。详见 [LICENSE](./LICENSE)。
