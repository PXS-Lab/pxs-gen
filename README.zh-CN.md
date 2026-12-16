<p align="center">
  <img src="./docs/assets/pxs-gen-hero.png" alt="pxs-gen — 面向概念驱动的角色协议、多分辨率创作工作室与 TypeScript 运行时" width="100%" />
</p>

<h1 align="center">pxs-gen</h1>

<p align="center">
  <strong>面向概念驱动的角色协议、多分辨率像素/体素创作工作室，以及零外部依赖的 TypeScript 运行时。</strong>
</p>

<p align="center">
  <a href="https://github.com/PXS-Lab/pxs-gen/actions/workflows/ci.yml"><img src="https://github.com/PXS-Lab/pxs-gen/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="License: MIT" /></a>
  <a href="./docs/protocol-v1.md"><img src="https://img.shields.io/badge/protocol-pxs--gen%2F1.0-0ea5e9.svg" alt="Protocol: pxs-gen/1.0" /></a>
  <a href="./package.json"><img src="https://img.shields.io/badge/TypeScript-ESM-3178c6.svg" alt="TypeScript ESM" /></a>
</p>

<p align="center">
  <a href="./README.md">English</a> | <strong>简体中文</strong>
</p>

---

**pxs-gen** 将**“角色是什么”**（部件、插槽、朝向、动作与行为树）与**“角色如何创作和渲染”**（多档位像素、概念图转换、MagicaVoxel 体素、Canvas 2D、PixiJS 或 Three.js）彻底解耦。

- **概念驱动协议（`pxs-gen/1.0`）**：以语义化调色板、装备插槽、多方向朝向与时间轴动作定义模块化角色，而非硬编码精灵表坐标。
- **多分辨率创作工作室**：支持 `48×48`、`72×72`、`128×128` 与 `256×256` 四档规格，覆盖程序化原型模板、概念原画 PNG 自适应导入、Aseprite 往返编辑及 `.vox` 体素导入。
- **零外部依赖运行时**：将角色资产编译为确定性运行时银行与带随机种子的行为树实例，可无缝嵌入浏览器、游戏循环、React、Vue、PixiJS 与 Three.js。
- **Agent 原生工作流**：通过可安装的 Agent Skill、CLI、18 个 MCP 工具以及实时浏览器预览器，由 AI 协同或脚本自动化完成角色生成与打磨。

---

## 效果展示

覆盖 `48×48`、`72×72`、`128×128` 与 `256×256` 多分辨率档位的角色生成效果：

<p align="center">
  <img src="./docs/assets/showcase-tiers.png" alt="48x48、72x72、128x128 与 256x256 多分辨率角色总览" width="100%" />
</p>

| [Ember Knight (`48×48 · 行走`)](./examples/characters/ember-knight-48/) | [Moss Ranger (`72×72 · 行走`)](./examples/characters/moss-ranger-72/) | [Astral Mage (`128×128 · 行走`)](./examples/characters/astral-mage-128/) | [Lantern Warden (`256×256 · 行走`)](./examples/characters/lantern-warden-256/) |
| :---: | :---: | :---: | :---: |
| <img src="./docs/assets/showcase-ember-knight-48-walk.gif" alt="Ember Knight 48x48 行走动画" width="180" /> | <img src="./docs/assets/showcase-moss-ranger-72-walk.gif" alt="Moss Ranger 72x72 行走动画" width="180" /> | <img src="./docs/assets/showcase-astral-mage-128-walk.gif" alt="Astral Mage 128x128 行走动画" width="180" /> | <img src="./docs/assets/showcase-lantern-warden-256-walk.gif" alt="Lantern Warden 256x256 行走动画" width="180" /> |

单个 [`ember-knight-48`](./examples/characters/ember-knight-48/) 角色包编译输出的 `48×48` 全套动作演示（`idle` / `walk` / `attack` / `slash` / `dash` / `roll`）：

<p align="center">
  <img src="./docs/assets/showcase-ember-knight-48-actions.gif" alt="Ember Knight 48x48 全套动作：idle、walk、attack、slash、dash、roll" width="100%" />
</p>

自适应概念图导入可将单张高分辨率原画按目标画布档位转换为轮廓干净、语义色槽清晰的多规格角色资产：

<p align="center">
  <img src="./docs/assets/showcase-concept-import.png" alt="单张概念图自适应导入 48、72、128 与 256 四档画布效果" width="100%" />
</p>

---

## 快速开始

### 环境要求

- **Node.js 与 npm**：请参考 [package.json](./package.json) 中的 `engines.node` 版本要求。
- **Git LFS**（可选，克隆本仓库拉取展示图片时使用）：执行 `git lfs pull`。

### 在 TypeScript 中运行角色

安装核心运行时包：

```bash
npm install pxs-gen
```

加载角色包、初始化离线烘焙银行、驱动确定性行为树运行时并渲染到 Canvas 2D：

```ts
import { validateBundle, type CharacterBundle } from 'pxs-gen/protocol';
import { BakedCharacterBank } from 'pxs-gen/pixel';
import { Runtime } from 'pxs-gen/runtime';
import { CharacterController, definePxsCharacter } from 'pxs-gen/render-canvas2d';

// 1. 依据 pxs-gen/1.0 协议校验角色包
const bundle: CharacterBundle = await fetch('./character.json').then((r) => r.json());
const check = validateBundle(bundle);
if (!check.ok) {
  throw new Error(check.errors.map((e) => e.message).join('; '));
}

// 2. 初始化角色银行与确定性运行时
const bank = new BakedCharacterBank(bundle);
const runtime = new Runtime({ bundle, bank, seed: 42 });

// 3. 绑定 Canvas 2D 控制器或注册 <pxs-character> Web Component
const canvas = document.querySelector('canvas')!;
const controller = new CharacterController(canvas, runtime);
controller.start();

// 也可以直接使用无框架依赖的自定义元素：
// <pxs-character action="idle" facing="s" scale="4"></pxs-character>
definePxsCharacter();
```

如需在前端框架中使用，可参考 [examples/react/](./examples/react/) 与 [examples/vue/](./examples/vue/)；完整展示角色的工作区与预构建 JSON 产物（`dist/character.source.json`）位于 [examples/characters/](./examples/characters/)，基础运行示例见 [examples/starter-humanoid/](./examples/starter-humanoid/)。

### 使用 CLI 创建你的第一个角色

可直接通过 `npx -y @pxs-gen/cli` 运行，或全局安装（`npm install -g @pxs-gen/cli`）后直接调用 `pxs-gen`：

```bash
# 1. 基于旗舰原型模板初始化角色工作区
npx -y @pxs-gen/cli init ./my-hero --template pro-vanguard-128

# 2. 校验协议结构与像素工艺规范
npx -y @pxs-gen/cli validate ./my-hero --strict --craft

# 3. 带固定随机种子模拟行为树运行
npx -y @pxs-gen/cli simulate ./my-hero --ticks 120 --seed 42 --strict

# 4. 导出预览拼图或启动本地实时浏览器预览器
npx -y @pxs-gen/cli render-preview ./my-hero --out ./my-hero-preview.png
npx -y @pxs-gen/cli preview ./my-hero

# 5. 构建可分发的角色包与运行时产物
npx -y @pxs-gen/cli build ./my-hero --out ./dist/my-hero
```

若在仓库本地源码中开发，可将 `npx -y @pxs-gen/cli` 替换为 `node packages/cli/src/bin.ts`。`init --template` 支持内置模板：`pro-vanguard-48`、`pro-vanguard-72`、`pro-vanguard-128`、`pro-vanguard-256` 与 `starter-humanoid`。

---

## AI Agent 技能与 MCP 服务

### 安装 Agent Skill

通过 [skills.sh](https://skills.sh/docs) CLI 一键安装 `pxs-character-gen` 技能，让你的编码 Agent 具备按规范生成、导入、质检与构建角色的能力：

```bash
npx skills add PXS-Lab/pxs-gen --skill pxs-character-gen
```

常用安装与更新选项：

```bash
# 全局安装到当前用户目录
npx skills add -g PXS-Lab/pxs-gen --skill pxs-character-gen

# 定向安装到指定 Agent 环境（例如 claude-code）
npx skills add PXS-Lab/pxs-gen --skill pxs-character-gen -a claude-code

# 更新已安装的技能到最新版本
npx skills update
```

完整技能说明请参阅 [skills/pxs-character-gen/SKILL.md](./skills/pxs-character-gen/SKILL.md)。

### 配置 MCP 服务

`@pxs-gen/mcp` 通过 `stdio` 提供 18 个结构化创作、质检与构建工具。使用 `npx` 即可直接接入 MCP 客户端（无需克隆本地仓库）：

```json
{
  "mcpServers": {
    "pxs-gen": {
      "command": "npx",
      "args": ["-y", "@pxs-gen/mcp"]
    }
  }
}
```

若全局安装（`npm install -g @pxs-gen/mcp`），可将 `"command"` 设为 `"pxs-gen-mcp"` 并留空 `"args"`；若在本地源码仓库开发，可设 `"command": "node"` 与 `"args": ["/path/to/pxs-gen/packages/mcp/src/bin.ts"]`。

| 类别 | 工具列表 |
| :--- | :--- |
| **工作区与历史回溯** | `pxs_workspace_open`、`pxs_checkpoint`、`pxs_undo` |
| **部件与动作编排** | `pxs_upsert_part`、`pxs_patch_part_region`、`pxs_patch_part_anchor`、`pxs_patch_clip`、`pxs_compose_motion`、`pxs_bake_character`、`pxs_set_tree` |
| **导入与导出** | `pxs_import_png`、`pxs_export_aseprite`、`pxs_import_aseprite` |
| **校验、预览与构建** | `pxs_validate`、`pxs_audit_craft`、`pxs_simulate`、`pxs_render_preview`、`pxs_build` |

---

## 使用指南

### 导入概念原画或精确像素图（`import-png`）

支持将精确像素图或高分辨率概念原画转换为语义化角色部件：

```bash
# 将高分辨率概念原画自适应转换为 72x72 像素部件
node packages/cli/src/bin.ts import-png ./my-hero \
  --file ./concept.png \
  --mode concept \
  --target-size 72 \
  --color-mode adaptive \
  --allowed-slots head,torso,legs,cape

# 导入已对齐画布规格的精确像素图
node packages/cli/src/bin.ts import-png ./my-hero \
  --file ./sprite.png \
  --mode exact
```

编辑部件后，可执行 `audit-craft --strict --json` 检查轮廓整洁度、调色板约束与目标档位细节密度。

### 合成程序化动作与 Aseprite 往返协作

可直接使用内置程序化动作合成与烘焙，也可导出到 Aseprite 手绘精修后导回：

```bash
# 合成多方向程序化动作曲线并烘焙帧数据
node packages/cli/src/bin.ts compose-motion ./my-hero
node packages/cli/src/bin.ts bake-character ./my-hero

# 导出为 Aseprite JSON/图层，外部精修后再导回工作区
node packages/cli/src/bin.ts export-aseprite ./my-hero --out ./my-hero.aseprite.json
node packages/cli/src/bin.ts import-aseprite ./my-hero --file ./my-hero.aseprite.json
```

### 实时浏览器预览器

执行 `preview` 会启动带鉴权的本地交互式预览服务（`http://127.0.0.1:<port>/#token=<token>`），支持工作区热重载、逐帧步进、部件显隐开关与多朝向检视。

### 3D 体素、PixiJS 渲染与领域扩展

- **3D 体素（`@pxs-gen/voxel`）**：解析 MagicaVoxel `.vox` 文件（`parseVox`）、将体素导入为角色部件（`importVoxAsPart`）、采样 3D 帧（`sampleVoxelCharacter`），以及创建 Three.js 场景（`createVoxelScene`）。
- **PixiJS（`@pxs-gen/render-pixi`）**：通过 `createPixiCanvasSurface` 与 `mountPixiCharacter` 将角色挂载到 PixiJS v8 舞台。
- **扩展机制（`@pxs-gen/matter`）**：在核心协议之外挂载材质、元素或玩法扩展逻辑，提供 `registerMatterExtension`、`createMatterPlugin` 与 `registerMatterPlugin`。

---

## 架构与参考

```mermaid
flowchart LR
  Input["模板 / 概念图 PNG / Aseprite / VOX"] --> Studio["@pxs-gen/workspace\n(@pxs-gen/craft + @pxs-gen/bakery)"]
  Studio -->|"校验与构建"| Bundle["pxs-gen/1.0 角色包"]
  Bundle --> Pixel["pxs-gen/pixel\n(实时与烘焙银行)"]
  Bundle --> Runtime["pxs-gen/runtime\n(行为树与时间轴)"]
  Pixel --> Canvas2D["pxs-gen/render-canvas2d\n(<pxs-character>)"]
  Pixel --> Pixi["@pxs-gen/render-pixi\n(PixiJS v8)"]
  Bundle --> Voxel["@pxs-gen/voxel\n(Three.js / .vox)"]
  Runtime --> Ext["@pxs-gen/matter\n(领域扩展)"]
```

### 核心导出子路径（`pxs-gen`）

| 子路径 | 主要导出 | 用途 |
| :--- | :--- | :--- |
| `pxs-gen/protocol` | `validateBundle`、`CharacterBundle` | 协议类型定义、结构约束与校验 |
| `pxs-gen/pixel` | `LiveCharacterBank`、`BakedCharacterBank`、`CompiledCharacterBank`、`bakeCharacter`、`compileHashOf` | 语义调色板解析、帧烘焙与确定性哈希 |
| `pxs-gen/runtime` | `Runtime`、`BehaviorTreeRunner` | 带随机种子的确定性仿真循环、动作剪辑与行为树执行 |
| `pxs-gen/render-canvas2d` | `CharacterController`、`drawFrame`、`definePxsCharacter` | Canvas 2D 渲染器及 `<pxs-character>` 自定义元素（支持 `action`、`facing`、`scale` 属性） |

### CLI 命令参考

| 命令 | 说明 |
| :--- | :--- |
| `init` | 基于 `pro-vanguard-{48,72,128,256}` 或 `starter-humanoid` 创建角色工作区 |
| `import-png` | 将精确像素图（`--mode exact`）或概念原画（`--mode concept`）导入部件插槽 |
| `upsert-part` | 新增或替换命名角色部件定义 |
| `patch-part-region` | 局部修补指定部件区域内的像素单元 |
| `patch-part-anchor` | 更新部件的轴心与挂接锚点坐标 |
| `patch-clip` | 编辑动作剪辑的帧序、位移、时长或特效标签 |
| `compose-motion` | 生成跨朝向、跨动作的程序化运动曲线 |
| `bake-character` | 将程序化/实时部件烘焙为编译期角色帧银行 |
| `set-tree` | 替换或更新角色行为树 |
| `validate` | 校验协议合规性（`--strict`）与像素工艺质量（`--craft`） |
| `audit-craft` | 执行像素工艺诊断检查（`--strict`、`--json`） |
| `simulate` | 运行带固定种子的行为树仿真测试（`--ticks`、`--seed`、`--strict`） |
| `render-preview` | 导出静态 PNG 预览总览图 |
| `preview` | 启动本地交互式浏览器预览器 |
| `build` | 编译并输出生产环境角色包与运行时产物 |
| `export-aseprite` | 导出角色图层与标签为 Aseprite JSON |
| `import-aseprite` | 将编辑后的 Aseprite JSON 导回工作区 |
| `checkpoint` | 保存命名工作区快照以便回退 |
| `undo` | 将工作区恢复到上一个快照 |

### 生态包一览

#### 公开发布的 npm 包（6 个）

| 包名 | 面向群体 | 职责 |
| :--- | :--- | :--- |
| `pxs-gen` | 应用与游戏开发者 | 零外部依赖 ESM 核心包，聚合导出 `protocol`、`pixel`、`runtime` 与 `render-canvas2d` |
| `@pxs-gen/cli` | 创作者与 CI 流程 | 命令行创作工具（`pxs-gen`）、内置原型模板与本地浏览器实时预览器 |
| `@pxs-gen/mcp` | AI 编码 Agent | 轻量级 `stdio` MCP 服务（`pxs-gen-mcp`），暴露 18 个角色创作与校验工具 |
| `@pxs-gen/voxel` | Three.js / 体素用户 | MagicaVoxel `.vox` 解析器、导入器与 Three.js 场景渲染适配器（peer: `three`） |
| `@pxs-gen/render-pixi` | PixiJS 游戏开发者 | PixiJS v8 角色渲染适配器（可选 peer: `pixi.js`） |
| `@pxs-gen/matter` | 玩法扩展作者 | 面向 `pxs.matter` 的可选校验器与确定性运行时扩展插件 |

#### 仓库内部模块（9 个，保持 Private）

以下模块仅保留在 monorepo 内部维护与单测，构建时直接打包进上述公共发行包中，不单独对外发布：

- **核心层（编译进 `pxs-gen`）**：`@pxs-gen/protocol`、`@pxs-gen/pixel`、`@pxs-gen/runtime`、`@pxs-gen/render-canvas2d`
- **工具层（编译进 `@pxs-gen/cli` / `@pxs-gen/mcp`）**：`@pxs-gen/craft`、`@pxs-gen/bakery`、`@pxs-gen/workspace`、`@pxs-gen/viewer`（仅 CLI 包含）
- **测试基准**：`@pxs-gen/voxel-fixture`

延伸阅读：[协议规范 v1](./docs/protocol-v1.md) · [发布与 npm OIDC 指南](./docs/releasing.md)

---

## 本地开发

```bash
npm install
npm run typecheck
npm run build
npm run build:packages
npm test
npm run test:examples
npm run verify:package
npm run verify:release-packages
npm run freeze-report
```

## 开源协议

基于 [MIT License](./LICENSE) 开源发布。
