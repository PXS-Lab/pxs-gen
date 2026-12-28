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

`pxs-gen` 是一个面向像素角色骨架（`PXS-Rig`）的四层沙漏架构平台：**两条并列的创作管线**（AI 原生 NB3 透明底卡管线与确定性零 AI `64×64` 模块化及 `base-dress` 编译管线）汇聚到**同一套 UTF-8 协议**（`pxs-rig-character/1`），在**同一个可试玩的工作台总控台**（PXS Studio MCP App 与 CLI 回退）内预览和微调，再通过**统一的消费层**（`<pxs-rig>`、`mountRig`、`createRigPlayer`、CLI `preview` 与 10 种导出格式）接入任意项目。

```mermaid
flowchart TD
    NB3["AI 原生 NB3 管线 (10 档 RIG_PROFILES · 原生 RGBA · Pilot Gate)"]
    MOD["零 AI 64x64 模块化与 base-dress (28 套动画 · 2 套配方 · 确定性编译)"]
    WAIST["PXS-Rig 协议层 (pxs-rig-character/1 · .pxsrig · rle-b64/1 · 4 组 LUT)"]
    STUDIO["PXS Studio (双管线总控台 · 操控模式 · 组件微调 · GIF89a)"]
    WEB["Web 组件与 SDK (<pxs-rig> · mountRig · createRigPlayer)"]
    CLI["CLI 预览 (回环工作台 · 无端口 --out-html)"]
    EXP["10 种导出格式 (png · gif · frames · indexed · lut · aseprite · texturepacker · godot · manifest · zip)"]

    NB3 --> WAIST
    MOD --> WAIST
    WAIST --> STUDIO
    STUDIO --> WEB
    STUDIO --> CLI
    STUDIO --> EXP
```

## 两条角色创作管线

两条创作管线均为一等公民，输出完全相同的 UTF-8 `pxs-rig-character/1` 角色包（`.pxsrig`、`.rig.json` 或 `.json`）。需要定制多视角美术时选择 AI 原生 NB3 管线；需要零 API Key 的确定性本地编译时选择零 AI 模块化与 `base-dress` 管线。

| 管线 | 适用场景 | AI / API Key | 规格与动作 | 入口命令 |
| --- | --- | --- | --- | --- |
| **AI 原生 NB3** | 定制角色、多视角（`iso8` / `topdown4` / `128px` / 四足宠物）与多装扮角色 | AGY 内置 `image-generator`（免 API Key）或外部 `gemini-api` / 手工精灵图 | 10 档 `RIG_PROFILES`、8 套 24 色完整皮肤内置角色 | `pxs-gen ref --ref1 --profile side_chibi_64 --out ./.pxs-gen/hero/ref1` |
| **零 AI `64×64` 模块化与 `base-dress`** | 确定性本地构建、CI 可复现编译、在素体上无损叠层换装 | 无（纯本地计算） | 28 套内置动画、7 个素体部件、0 个装备部件、14 个特效部件、2 套调色板、2 套配方（`base_female`、`base_male`，11 项清单 → 编译 13 动作） | `pxs-gen modular compile --recipe base_female --out hero.pxsrig` |

### AI 原生 NB3 管线

使用 `pxs-gen ref` 生成确定性参考图，默认 `--background transparent`（同时支持 `magenta` 回退）。10 档 `RIG_PROFILES` 覆盖 `side_chibi_64`、`cozy_48`、`cozy_48_iso8`、`studio_64`、`studio_64_iso8`、`chibi_32`、`chibi_32_iso8`、`heroic_128`、`heroic_128_iso8` 和 `quad_pet_64`；其中 `heroic_128` 与 `heroic_128_iso8` 使用 `--layout 2x4` 对应 `4K` `4:3` 规格精灵图（参考图 `3200x2400`）。通过 Pilot Gate 审核参考图后，执行 `pxs-gen extract` 进行原生透明通道提取（`backgroundMode: 'alpha'`，遇到 `#FF00FF` 品红底时回退为 `'magenta'`），在 `telemetry.json` 中输出 `leak_pct`、`floatingFootAlert` 和 `lowPitchAlert`。`pxs-gen rig pack` 输出 24 色完整皮肤 `rle-b64/1` 角色包，实现零重影播放并报告 `maxLeakPct` 和 `floatingFootAlerts`。

| `side_chibi_64_mvp` 14 动作矩阵（56 帧） | `quad_pet_64_shiba` 八方向矩阵 |
| --- | --- |
| ![side_chibi_64_mvp 14 动作矩阵](./docs/assets/mvp-14-actions-matrix.png) | ![quad_pet_64_shiba 八方向矩阵](./docs/assets/quadpet-8dir-matrix.png) |

### 零 AI `64×64` 模块化与 `base-dress` 管线

无需图像模型或网络调用，即可在本地编译可玩 `64×64` 角色。内置模块化资源包含 28 套动画、7 个素体部件、0 个装备部件、14 个特效部件、2 套调色板（`crimson_valkyrie`、`dungeon_knight`）和 2 套配方（`base_female`、`base_male`）。每套内置配方列出 **11** 个动作并编译为 **13** 个动作（存在 `attack` 或 `hit` 时自动追加 `guard` 与 `parry_recoil`）。

```bash
pxs-gen modular list
pxs-gen modular compile --recipe base_female --out hero.pxsrig
```

如需在不改动内置素体面部、眼神、站姿与动作时序的前提下制作角色服装，参见无损叠层规范 [skills/pxs-create/references/base-body-dress-pipeline.md](./skills/pxs-create/references/base-body-dress-pipeline.md)。

![零生图 64x64 模块化角色管线展示 base_female 与 base_male 动作](./docs/assets/modular-64-showcase.png)

## Antigravity 插件与 PXS Studio

安装 Antigravity（AGY）插件后，可以在同一工作区使用两条管线、4 个全生命周期技能和 PXS Studio MCP App。

```bash
agy plugin install https://github.com/PXS-Lab/pxs-gen
```

环境要求为 Node `>= 22.18.0`。AGY 内置的 `image-generator` 提供方（原生透明 RGBA PNG 输出，免 API Key）仅在运行 AI 原生角色生成时需要；使用零 AI 模块化管线或 `pxs-use` 时无需图像提供方。

两条管线的起手提示词如下。

```text
# AI 原生 NB3 管线
Create a side-scroller pixel character and integrate it into my game page

# 零 AI 64×64 模块化与 base-dress 管线
用 pxs-create 把模块化配方 base_female 编译为 .pxsrig 并在 PXS Studio 中预览
```

插件的 4 个技能按角色生命周期划分（**创建 → 扩展 → 导出 → 接入**）。

1. `pxs-create`（**创建**）：从一句描述完成 NB3 原生透明角色生成与接入，也支持分步执行 CLI（`ref`、`extract`、`rig pack`、`rig pack --base`、`rig stats`/`transcode`、可选 `layered`）、零 AI `modular` 配方与无损 `base-dress` 叠层规范。
2. `pxs-action-create`（**扩展**）：编写自定义 `pxs-action/1` 关键帧规格，通过 `rig pack` 或 `rig compile` 合并。
3. `pxs-character-export`（**导出**）：导出 10 种格式，涵盖索引 PNG、LUT、精灵图集、GIF、帧序列、引擎元数据、清单与 ZIP 归档。
4. `pxs-use`（**接入**）：将已有 `.pxsrig`/`.rig.json`/`rig.json` 角色包或零生图模板接入 HTML、React、Next.js、Vue、Node.js、Phaser、PixiJS 或游戏循环。

在 AGY Desktop App 中，根目录 `mcp_config.json` 的 `mcpServers.studio` 启动 PXS Studio MCP App（Pixel Atelier v2），声明 6 个工具和 3 个 UI 资源（`ui://pxs-gen/preview-card.html`、`ui://pxs-gen/studio.html` 和 `ui://pxs-gen/file-viewer.html`）。

- `pxs_preview_rig` 打开内嵌预览卡片，提供「集成到项目」「微调…」和「获取代码」。
- `pxs_open_studio` 打开双管线「PXS 全局工具箱」（`data-mode="global"`）或空间画布工作台（`data-mode="aux_pane"`），支持一键「在工作台试玩」（`#tmpl-open-wb`）直接进入操控模式，并通过「← 返回总控台」返回总控台。
- `pxs_view_rig_file` 打开 `.pxsrig` 文件，通过 `resources/write` 直接保存具名 `defaultOutfit`（禁止写入基础素体）和 `slotOverrides`，并提供「重新加载」冲突恢复。
- `pxs_read_rig`（对工作区路径角色返回 `sha256`，支持实时编译 `modular:*` / `builtin:modular:*` 配方，并可通过 `includeVfxBank: true` 按需加载规范 `vfx-bank/1`）、`pxs_list_rigs`（返回 `builtinRigs` 与 `modularRigs`）和 `pxs_save_rig_overrides` 是仅限应用内部调用的辅助工具，标记为 `visibility: ["app"]`。

### 双管线 PXS 全局工具箱（`pxs_open_studio`）

在任意工作区（含空目录）打开全宽 PXS 全局工具箱，可并列查看两条创作管线、2 套实时编译的模块化配方（`modular:base_female`、`modular:base_male`）、8 套带 `--id <id> --out ... --with-vfx` 命令的 AI 原生内置模板、4 个技能起手 Prompt、19 个按需加载的实时特效预览（通过 `pxs_read_rig({ includeVfxBank: true })` 获取）、14 类动作说明和 4 条共享配色 LUT 色带。

![AGY Desktop App 中运行的中文版 PXS 全局工具箱](./docs/assets/studio-global-hub-live-zh.png)

### Studio 界面矩阵

| 操控模式（AI 原生模板） | 一键工作台试玩（`modular:base_female`） |
| --- | --- |
| ![深色中文空间画布工作台开启操控模式并显示舞台按键提示栏](./docs/assets/studio-play-mode-zh.png) | ![深色中文空间画布工作台对 modular:base_female 开启操控模式并显示返回总控台按钮](./docs/assets/studio-modular-play-zh.png) |

| 透明 GIF89a 与 PNG 导出 | `.pxsrig` 文件查看器（`pxs_view_rig_file`） |
| --- | --- |
| ![深色中文工作台导出 PNG 与透明 GIF 弹窗选择透明 GIF 并显示 2 倍缩放预览](./docs/assets/studio-export-gif-zh.png) | ![深色中文文件查看器展示 heroic_128_pilot.pxsrig 与 8 方向罗盘](./docs/assets/studio-file-viewer-zh.png) |

| 对话内嵌预览卡片（`pxs_preview_rig`） | 洋葱皮与审片辅助叠加层 |
| --- | --- |
| ![深色中文内嵌预览卡片](./docs/assets/studio-inline-card-zh.png) | ![深色中文工作台开启洋葱皮、挂点引线标注与像素网格](./docs/assets/studio-workbench-inspect-zh.png) |

**组件微调（`quad_pet_64_shiba`）**——支持调整已装备组件的 `±32px` 偏移、切换「后层」/「前层」、应用 `1px` 外描边预设、查看 `hairLayers` 状态，并将配置写回工作区角色文件。

![四足柴犬 8 方向罗盘与组件微调抽屉及 1px 外描边](./docs/assets/studio-workbench-tweak-shiba-zh.png)

详细说明见《[Antigravity 插件](./docs/zh-CN/antigravity-plugin.md)》和 [.antigravity-plugin/README.md](./.antigravity-plugin/README.md)。

## 统一消费层（SDK、CLI 预览与 10 种导出）

无论角色包来自 AI 原生 NB3 管线还是零 AI `64×64` 模块化编译，下游项目都以完全相同的方式消费 UTF-8 `pxs-rig-character/1` 文件（`.pxsrig`、`.rig.json` 或 `.json`），包含 `rle-b64/1` 索引精灵条带、4 组 LUT 预设、挂点以及可选的装扮、装备与 VFX。

```bash
npm install pxs-gen
npx -y @pxs-gen/cli rig starter --list
npx -y @pxs-gen/cli rig starter --id side_chibi_64_mvp --out public/rigs/side_chibi_64_mvp --with-vfx
npx -y @pxs-gen/cli rig inspect public/rigs/side_chibi_64_mvp/rig.json
npx -y @pxs-gen/cli modular list
npx -y @pxs-gen/cli modular compile --recipe base_female --out public/rigs/base_female.pxsrig
```

注册一次自定义元素后，使用 `<pxs-rig>` 渲染任意角色包。

```html
<script type="module">
	import { definePxsRig } from 'pxs-gen/render-canvas2d';
	definePxsRig();
</script>
<pxs-rig src="/rigs/side_chibi_64_mvp/rig.json" vfx-src="/rigs/side_chibi_64_mvp/vfx-bank.json" action="cast" direction="R" scale="4" float-weapon="spirit_grimoire"></pxs-rig>
```

也可以在 JavaScript 中直接挂载 Canvas 2D 播放器（`mountRig` / `createRigPlayer`）。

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

使用 `pxs-gen export` 可导出 10 种格式：`png`、`gif`、`frames`、`indexed`、`lut`、`aseprite`、`texturepacker`、`godot`、`manifest` 和 `zip`。

```bash
npx -y @pxs-gen/cli export rig.json --formats png,gif,godot,manifest --out ./dist/hero
```

完整步骤见《[快速开始](./docs/zh-CN/getting-started.md)》。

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
