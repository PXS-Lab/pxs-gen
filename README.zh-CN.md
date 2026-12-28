![深色中文工作台展示 heroic_128_pilot 圣骑士铠甲、外观面板与公共特效库](./docs/assets/studio-workbench-vfx-zh.png)

<p align="center">
  <a href="https://github.com/PXS-Lab/pxs-gen/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/PXS-Lab/pxs-gen/ci.yml?branch=main&style=flat-square&label=CI&logo=githubactions&logoColor=white" /></a>
  <a href="https://www.npmjs.com/package/pxs-gen"><img alt="pxs-gen npm" src="https://img.shields.io/npm/v/pxs-gen?style=flat-square&label=pxs-gen&logo=npm&logoColor=white&color=d99b42" /></a>
  <a href="https://www.npmjs.com/package/@pxs-gen/cli"><img alt="@pxs-gen/cli npm" src="https://img.shields.io/npm/v/%40pxs-gen%2Fcli?style=flat-square&label=%40pxs-gen%2Fcli&logo=npm&logoColor=white&color=4f86c6" /></a>
  <img alt="pnpm 12" src="https://img.shields.io/badge/pnpm-12-f69220?style=flat-square&logo=pnpm&logoColor=white" />
  <a href="./LICENSE"><img alt="License MIT / CC0-1.0" src="https://img.shields.io/badge/license-MIT%20%2F%20CC0--1.0-6e7681?style=flat-square" /></a>
</p>

<p align="center">
  <a href="./README.md">English</a> · <strong>简体中文</strong> · <a href="#快速开始">快速开始</a> · <a href="#使用示例">使用示例</a> · <a href="./docs/zh-CN/README.md">文档</a> · <a href="#面向-ai-agent">面向 AI Agent</a>
</p>

告别脆弱的精灵图切片和零散的图层拼接代码。通过一句提示词或本地确定性编译器生成一次像素角色，在 PXS Studio 中试玩微调，再将同一个 `.pxsrig` 文件直接接入任意网页或游戏引擎。

![两条创作管线汇聚为统一的 .pxsrig 角色包，在 PXS Studio 中试玩微调后导出并接入网页与游戏引擎](./docs/assets/concept-architecture-zh.png)

## 快速开始

**Antigravity 插件。** 环境要求为 Node `>= 22.18.0`。AGY 内置图像生成器在 AI 创作时无需 API Key；使用零 AI 模块化管线或接入已有角色包时，图像生成器为可选项。

```bash
agy plugin install https://github.com/PXS-Lab/pxs-gen
```

起手提示词：`Create a side-scroller pixel character and integrate it into my game page`

**npm 与 CLI。** 安装 `pxs-gen`，导出带特效的内置模板角色，并在本地预览工作台中打开。

```bash
npm install pxs-gen
npx -y @pxs-gen/cli rig starter --id side_chibi_64_mvp --out public/rigs/hero --with-vfx
npx -y @pxs-gen/cli preview --bundle public/rigs/hero/rig.json
```

## 核心能力

两条创作管线都输出同一个可移植的 `.pxsrig` 角色包。需要定制多视角美术时使用 AI 原生管线；需要零 API Key 的确定性本地编译时使用模块化管线。

| 管线 | 适用场景 | 需要 AI 吗 | 起始命令 |
| --- | --- | --- | --- |
| AI 原生管线 | 32px 至 128px 角色、多视角、四足宠物与定制装扮 | AGY `image-generator`（免 API Key）或自有图稿 | `pxs-gen ref --ref1 --profile side_chibi_64 --out ./.pxs-gen/hero/ref1` |
| 零 AI `64×64` 模块化管线 | 纯本地确定性构建、28 套动画、2 套素体配方与无损叠层换装 | 否（100% 本地） | `pxs-gen modular compile --recipe base_female --out hero.pxsrig` |

完整内置角色与规格见《[内置目录](./docs/zh-CN/catalog.md)》；如需在不改动素体面部、眼神、站姿与动作时序的前提下叠层换装，见《[素体叠层指南](./skills/pxs-create/references/base-body-dress-pipeline.md)》。

| `side_chibi_64_mvp` 14 动作矩阵 | `quad_pet_64_shiba` 八方向矩阵 |
| --- | --- |
| ![side_chibi_64_mvp 14 动作矩阵](./docs/assets/mvp-14-actions-matrix.png) | ![quad_pet_64_shiba 八方向矩阵](./docs/assets/quadpet-8dir-matrix.png) |

![零生图 64×64 模块化 base_female 与 base_male 动画](./docs/assets/modular-64-showcase.png)

*本地编译的 `base_female` 与 `base_male` 确定性动画，无需图像生成。*

### PXS Studio

在 PXS Studio 中打开任意 `.pxsrig` 角色包或内置配方，即可试玩动作、切换调色板、调整装备挂点并导出透明素材。工作台既可在 Antigravity 中运行，也可通过 CLI 在本地启动。

| 操控模式 | 零 AI 模块化试玩 |
| --- | --- |
| ![深色中文空间画布工作台开启操控模式](./docs/assets/studio-play-mode-zh.png) | ![深色中文工作台试玩 modular:base_female](./docs/assets/studio-modular-play-zh.png) |

| 透明 GIF 与 PNG 导出 | 装备挂点与 8 方向微调 |
| --- | --- |
| ![深色中文工作台导出透明 GIF 弹窗（2 倍缩放）](./docs/assets/studio-export-gif-zh.png) | ![四足柴犬 8 方向罗盘与组件微调抽屉](./docs/assets/studio-workbench-tweak-shiba-zh.png) |

<details>
<summary>展开全宽「PXS 全局工具箱」视图</summary>
<img src="./docs/assets/studio-global-hub-live-zh.png" alt="AGY Desktop App 中运行的中文版 PXS 全局工具箱" width="100%" />
</details>

## 使用示例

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
- [examples/rig-canvas2d/](./examples/rig-canvas2d/) 提供覆盖全部 8 套内置角色与编解码对比的交互切换器。

### 4. 本地编译零 AI 角色

无需任何 API Key，直接编译确定性 `64×64` 角色并在预览工作台中查看。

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

- AI 创作：`Create a side-scroller pixel character and integrate it into my game page`
- 零 AI 模块化编译：`用 pxs-create 把模块化配方 base_female 编译为 .pxsrig 并在 PXS Studio 中预览`
- 自定义动作扩展：`给 hero.pxsrig 新增一个蓄力格挡动作并重新编译`
- 导出与接入：`把 hero.pxsrig 导出为 godot 和 gif 格式并接入当前 React 组件`

## 文档

- 《[快速开始](./docs/zh-CN/getting-started.md)》：使用内置模板搭建首个浏览器页面。
- 《[Antigravity 插件](./docs/zh-CN/antigravity-plugin.md)》：安装插件、技能与 PXS Studio MCP App。
- 《[项目接入](./docs/zh-CN/integration.md)》：接入 HTML、React、Next.js、Vue、Node.js、Phaser 与 PixiJS。
- 《[Character Studio](./docs/zh-CN/character-studio.md)》：启动本地预览服务、校准插槽与导出 HTML 预览。
- 《[运行时 API](./docs/zh-CN/runtime-api.md)》：包入口、`mountRig`、`createRigPlayer` 与 `<pxs-rig>` 参考。
- 《[CLI 参考](./docs/zh-CN/cli-reference.md)》：`@pxs-gen/cli` 全部命令、参数、退出码与 10 种导出格式。
- 《[内置目录](./docs/zh-CN/catalog.md)》：内置角色、规格、动作、VFX 资产与四足物种。
- 《[架构说明](./docs/zh-CN/architecture.md)》：图层合成、压缩编码、插槽抑制与发布流程。

## 面向 AI Agent

请优先读取以下结构化索引，而非解析本页 README：

- [llms.txt](./llms.txt)：面向机器可读的仓库索引、不变量、MCP 工具清单与文档映射。
- 《[Antigravity 插件与 MCP Studio 参考](./docs/zh-CN/antigravity-plugin.md)》：完整工具参数、UI 资源与 CLI 回退命令。
- [Agent 技能目录](./skills/)：覆盖全生命周期的 4 个技能（`pxs-create`、`pxs-action-create`、`pxs-character-export`、`pxs-use`）。
- [技术规范索引](./.agents/specs/README.md)：现行工程契约。

## 许可

代码、工具、PXS Studio 与文档采用 MIT 许可。原创美术、人偶与示例精灵采用 CC0 1.0 Universal 许可，详见 [LICENSE](./LICENSE)。
