![两条创作管线汇聚为统一的 .pxsrig 角色包，在 PXS Studio 中试玩微调后导出并接入网页与游戏引擎](./docs/assets/concept-architecture-zh.png)

<p align="center">
  <a href="https://github.com/PXS-Lab/pxs-gen/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/PXS-Lab/pxs-gen/ci.yml?branch=main&style=flat-square&label=CI&logo=githubactions&logoColor=white" /></a>
  <a href="https://www.npmjs.com/package/pxs-gen"><img alt="pxs-gen npm" src="https://img.shields.io/npm/v/pxs-gen?style=flat-square&label=pxs-gen&logo=npm&logoColor=white&color=d99b42" /></a>
  <a href="https://www.npmjs.com/package/@pxs-gen/cli"><img alt="@pxs-gen/cli npm" src="https://img.shields.io/npm/v/%40pxs-gen%2Fcli?style=flat-square&label=%40pxs-gen%2Fcli&logo=npm&logoColor=white&color=4f86c6" /></a>
  <img alt="pnpm 12" src="https://img.shields.io/badge/pnpm-12-f69220?style=flat-square&logo=pnpm&logoColor=white" />
  <a href="./LICENSE"><img alt="License MIT / CC0-1.0" src="https://img.shields.io/badge/license-MIT%20%2F%20CC0--1.0-6e7681?style=flat-square" /></a>
</p>

<p align="center">
  <a href="./README.md">English</a> · <strong>简体中文</strong> · <a href="#快速开始">快速开始</a> · <a href="#如何使用">如何使用</a> · <a href="./docs/zh-CN/README.md">文档</a> · <a href="#面向-ai-agent">面向 AI Agent</a>
</p>

pxs-gen 用于创作、预览并接入可动画化的像素角色，免去手动切分精灵图和拼凑图层逻辑的麻烦。你可以通过 AIGC 生图或零 AIGC 本地编译产出一个便携的 `.pxsrig` 角色包，在 PXS Studio 中试玩与微调，再直接接入网页或游戏引擎。

https://github.com/user-attachments/assets/35713117-f4ab-4227-8a00-1c27ca78322d

## 快速开始

### 1. 安装 Antigravity 插件

需要 Node `>= 22.18.0`。使用 AIGC 原生管线时可直接调用 AGY 内置图像生成器（免 API Key）；使用零 AIGC 模块化管线或接入已有角色包时，无需图像生成器。

```bash
agy plugin install https://github.com/PXS-Lab/pxs-gen
```

### 2. 在 PXS 全局工具箱中复制起手 Prompt

在 Antigravity 中打开 **PXS Studio**，即可进入 **PXS 全局工具箱**（无需打开工作区也能使用）。选择创作管线、内置模板或技能，点击 **复制 Prompt** 并粘贴到对话中，即可开始创作角色。

![在 PXS 全局工具箱中点击「复制 Prompt」获取起手提示词](./docs/assets/studio-global-hub-copy-prompt-zh.png)

## 核心能力

两条管线都输出统一的 `.pxsrig`（`pxs-rig-character/1`）角色包，共用 PXS Studio 与全部 10 种导出格式。

### 管线对比

| 对比维度 | 零 AIGC 管线（`modular` 与 `base-dress`） | AIGC 原生管线（`ref` 与 `rig pack`） |
| --- | --- | --- |
| 实现方式 | 本地确定性编译 | 图像生成与格网提取 |
| 画幅规格 | `64×64`（`side_chibi_64`） | `32×32` 至 `256×256`（12 个规格） |
| 视角与形态 | 横版 2 方向，人形素体 | 2 / 4 / 8 方向，人形与四足 |
| 动作支持 | 一次编译 13 至 28 个动作 | 预设 2 至 14 个动作（按动作补图） |
| 一致性 | 确定性输出（`maxLeakPct: 0`） | 概率性生成（需 Pilot Gate 与重绘重试） |
| 接口与离线 | 0 次生图调用，可离线与 CI 构建 | AGY `image-generator`（免 Key）或 `gemini-api` |
| 适用场景 | 群像、NPC、多套换装与 13 动作原型 | 主角、Boss、`128px` / `256px` 立绘与宠物 |
| 起始命令 | `pxs-gen modular compile --recipe base_female --out hero.pxsrig` | `pxs-gen ref --ref1 --profile side_chibi_64 --out ./.pxs-gen/hero/ref1` |

### 生成速度

| 对比项 | 对比范围 | 零 AIGC | AIGC 原生 | 提速倍数 |
| --- | --- | ---: | ---: | ---: |
| 纯编译 | 单角色（对照理想 2 动作无重试） | **0.20~0.30 s** | **3~10 min** | **700~2,500×** |
| 端到端（`128px`） | 单角色（13~16 动作对照 2 动作） | **1.1 min** | **30.8~74.1 min** | **27~65×** |
| 端到端（`256px`） | 单角色（13~16 动作对照 2 动作） | **1.1 min** | **96.2~114.5 min** | **84~100×** |
| 单帧吞吐 | 513 帧对照 48 帧 | **1.3 s** | **38.5~143.2 s** | **29~108×** |
| 单套换装 | 8 套 `base-dress`（13 动作） | **1.5~3.5 min** | **30.8~74.1 min** | **9~49×** |
| 局部修改 | 单点视觉修正 | **2.5 min** | **30.8 min** | **12×** |

*采样环境：Apple Silicon macOS、Node 24。零 AIGC 基于 10 个模块化角色（513 帧）与 8 套 `base-dress` 外观（360 帧）；AIGC 原生基于 `heroic_128` 与 `heroic_256` 实产日志（各 48 帧，含 Pilot Gate 与重试退避）。*

完整内置角色与规格见《[内置目录](./docs/zh-CN/catalog.md)》；如需在不改动素体面部、眼神、站姿与动作时序的前提下叠层换装，见《[素体叠层指南](./skills/pxs-create/references/base-body-dress-pipeline.md)》。

![零 AIGC 64×64 模块化 base_female 与 base_male 动画](./docs/assets/modular-64-showcase.png)

*本地编译的 `base_female` 与 `base_male` 确定性动画，无需图像生成。*

### PXS Studio

在 PXS Studio 中打开任意 `.pxsrig` 角色包或内置配方，即可试玩动作、切换调色板、调整装备挂点并导出透明素材。工作台既可在 Antigravity 中运行，也可通过 CLI 在本地启动。

![深色中文工作台展示 heroic_128_pilot 圣骑士铠甲、外观面板与公共特效库](./docs/assets/studio-workbench-vfx-zh.png)

| 操控模式 | 零 AIGC 模块化试玩 |
| --- | --- |
| ![深色中文空间画布工作台开启操控模式](./docs/assets/studio-play-mode-zh.png) | ![深色中文工作台试玩 modular:base_female](./docs/assets/studio-modular-play-zh.png) |

| 透明 GIF 与 PNG 导出 | 装备挂点与 8 方向微调 |
| --- | --- |
| ![深色中文工作台导出透明 GIF 弹窗（2 倍缩放）](./docs/assets/studio-export-gif-zh.png) | ![四足柴犬 8 方向罗盘与组件微调抽屉](./docs/assets/studio-workbench-tweak-shiba-zh.png) |

<details>
<summary>展开全宽「PXS 全局工具箱」视图</summary>
<img src="./docs/assets/studio-global-hub-live-zh.png" alt="深色中文版 PXS 全局工具箱，展示全局资产与当前项目标签页、9 套按方向分组模板、4 个技能与 19 个实时特效预览" width="100%" />
</details>

## 如何使用

### 0. 安装 npm 包

在项目中安装 `pxs-gen` 以加载并渲染 `.pxsrig` 角色包。如果还没有现成角色包，也可以通过 CLI 导出内置模板并在本地预览工作台中查看：

```bash
npm install pxs-gen

# 可选：导出带特效的内置模板角色并启动本地预览工作台
npx -y @pxs-gen/cli rig starter --id side_chibi_64_mvp --out public/rigs/hero --with-vfx
npx -y @pxs-gen/cli preview --bundle public/rigs/hero/rig.json
```

### 1. 直接嵌入 HTML（`<pxs-rig>`）

注册一次自定义元素，即可渲染任意 `.pxsrig` 或 `rig.json` 角色包并叠加特效。

```html
<script type="module">
	import { definePxsRig } from 'pxs-gen/render-canvas2d';
	definePxsRig();
</script>
<pxs-rig src="/rigs/hero/rig.json" vfx-src="/rigs/hero/vfx-bank.json" action="cast" direction="R" scale="4" float-weapon="spirit_grimoire"></pxs-rig>
```

### 2. 在 JavaScript 或 React 中控制（`mountRig`）

挂载 Canvas 2D 播放器后，可在代码中切换装备、调色板或朝向。

```js
import { loadRig, mountRig } from 'pxs-gen';

const bundle = await loadRig('/rigs/hero/rig.json');
const rig = mountRig(document.querySelector('canvas'), bundle, { scale: 4, action: 'cast' });
rig.player.setLoadout({ weapon_float: 'spirit_grimoire' });
rig.player.setPalette('frost');
```

### 3. 可玩的 2D 游戏循环

执行 `pnpm run build` 后，可以运行以下两个浏览器示例：

- [examples/game-loop-canvas2d/](./examples/game-loop-canvas2d/) 演示 WASD 移动、`Space` 单次施法或攻击、`1` 至 `4` 调色板切换与 `E` 键装备开关。
- [examples/rig-canvas2d/](./examples/rig-canvas2d/) 提供覆盖全部 9 套内置角色与编解码对比的交互切换器。

### 4. 本地编译零 AIGC 角色

无需图像生成，直接编译确定性 `64×64` 角色并在预览工作台中查看。

```bash
npx -y @pxs-gen/cli modular compile --recipe base_female --out hero.pxsrig
npx -y @pxs-gen/cli preview --bundle hero.pxsrig
```

### 5. 导出游戏引擎资产、GIF 或离线预览

导出引擎可用的图集与元数据，或生成自带特效的无端口单文件 HTML 预览。

```bash
npx -y @pxs-gen/cli export hero.pxsrig --out ./dist/hero --formats png,gif,godot,aseprite
npx -y @pxs-gen/cli preview --bundle hero.pxsrig --out-html preview.html --with-default-vfx
```

### 6. 在 Antigravity 中通过提示词驱动全流程

可直接从 **PXS 全局工具箱** 一键复制起手 Prompt，或在对话中按需调整：

- AIGC 原生创作：`帮我创建一个横版像素冒险者角色并接入当前游戏页面`
- 零 AIGC 模块化编译：`用 pxs-create 把模块化配方 base_female 编译为 .pxsrig 并在 PXS Studio 中预览`
- 自定义动作扩展：`给 hero.pxsrig 新增一个蓄力格挡动作并重新编译`
- 导出与接入：`把 hero.pxsrig 导出为 godot 和 gif 格式并接入当前 React 组件`

## 文档

- 《[快速开始](./docs/zh-CN/getting-started.md)》：使用内置模板搭建首个浏览器页面。
- 《[Antigravity 插件](./docs/zh-CN/antigravity-plugin.md)》：安装插件、技能与 PXS Studio MCP App。
- 《[项目接入](./docs/zh-CN/integration.md)》：接入 HTML、React、Next.js、Vue、Node.js、Phaser 与 PixiJS。
- 《[Character Studio](./docs/zh-CN/character-studio.md)》：启动本地预览服务、校准插槽与导出 HTML 预览。
- 《[运行时 API](./docs/zh-CN/runtime-api.md)》：包入口、`mountRig`、`createRigPlayer` 与 `<pxs-rig>` 接口参考。
- 《[CLI 参考](./docs/zh-CN/cli-reference.md)》：`@pxs-gen/cli` 全部命令、参数、退出码与 10 种导出格式。
- 《[内置目录](./docs/zh-CN/catalog.md)》：内置角色、规格、动作、VFX 资产与四足物种。
- 《[架构说明](./docs/zh-CN/architecture.md)》：图层合成、压缩编码、头饰覆盖规则与发布流程。

## 面向 AI Agent

AI Agent 请优先读取以下结构化入口，不必从本页提取细节：

- [llms.txt](./llms.txt)：机器可读的仓库索引，包含架构约束、MCP 工具清单与文档映射。
- 《[Antigravity 插件与 MCP Studio 参考](./docs/zh-CN/antigravity-plugin.md)》：完整工具参数、UI 资源与 CLI 回退命令。
- [Agent 技能目录](./skills/)：覆盖全生命周期的 4 个技能（`pxs-create`、`pxs-action-create`、`pxs-character-export`、`pxs-use`）。
- [技术规范索引](./.agents/specs/README.md)：现行工程契约。

## 许可

代码、工具、PXS Studio 与文档采用 MIT 许可。原创美术、人偶与示例精灵采用 CC0 1.0 Universal 许可，详见 [LICENSE](./LICENSE)。
