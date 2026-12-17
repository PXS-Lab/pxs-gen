<p align="center">
  <img src="./docs/assets/pxs-gen-hero.png" alt="pxs-gen — 64x64 像素角色协议、编译器、运行时与 Canvas 2D 渲染器" width="100%" />
</p>

<h1 align="center">pxs-gen</h1>

<p align="center">
  <strong>面向 64×64 角色的像素角色协议、编译器、确定性播放运行时与零外部依赖 Canvas 2D 渲染器。</strong>
</p>

<p align="center">
  <a href="https://github.com/PXS-Lab/pxs-gen/actions/workflows/ci.yml"><img src="https://github.com/PXS-Lab/pxs-gen/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="License: MIT" /></a>
  <img src="https://img.shields.io/badge/protocol-pxs--gen%2F2.0-0ea5e9.svg" alt="Protocol: pxs-gen/2.0" />
  <a href="./package.json"><img src="https://img.shields.io/badge/TypeScript-ESM-3178c6.svg" alt="TypeScript ESM" /></a>
</p>

<p align="center">
  <a href="./README.md">English</a> | <strong>简体中文</strong>
</p>

---

**pxs-gen** 将 64×64 像素角色描述为可移植的 `pxs-gen/2.0` 角色包，编译为确定性帧数据，并在浏览器中以零运行时依赖的方式驱动或渲染。

- **协议（`pxs-gen/2.0`）**：固定 `humanoid-64` 基础模型、`1.0.0` 预设动作库、语义化调色板色阶、栅格部件、装备插槽、VFX 部件与动作扩展。
- **编译器（`pxs-gen/pixel`）**：`compileV2Character` / `compileV2Bundle` 校验并合成确定性 64×64 RGBA 帧，同时输出结构诊断。
- **运行时与渲染器**：`createV2Playback` 提供确定性动作播放；`drawFrame`、`CharacterController` 与 `<pxs-character>` 将角色渲染到 Canvas 2D，可用于浏览器、React 与 Vue。
- **Agent 原生工作流**：通过 `pxs-gen` CLI（8 个命令）、7 个 MCP 工具与只读浏览器预览器创作、校验、渲染、构建、回退快照和预览角色。

---

## 快速开始

### 环境要求

- **Node.js 与 npm**：请参考 [package.json](./package.json) 中的 `engines.node` 版本要求。

### 在 TypeScript 中运行角色

安装核心包：

```bash
npm install pxs-gen
```

校验 `pxs-gen/2.0` 角色包、编译并绘制到 Canvas 2D：

```ts
import { validateV2Bundle, type V2Bundle } from 'pxs-gen/protocol';
import { compileV2Character } from 'pxs-gen/pixel';
import { CharacterController, drawFrame } from 'pxs-gen/render-canvas2d';

// 1. 依据 pxs-gen/2.0 协议校验角色包
const bundle: V2Bundle = await fetch('./character.json').then((r) => r.json());
const check = validateV2Bundle(bundle);
if (!check.ok) {
  throw new Error(check.issues.map((issue) => `${issue.path}: ${issue.message}`).join('; '));
}

// 2. 编译确定性 64x64 帧
const character = compileV2Character(bundle);

// 3. 驱动 Canvas 2D 控制器
const canvas = document.querySelector('canvas')!;
const context = canvas.getContext('2d')!;
const controller = new CharacterController({
  character,
  onFrame(_sample, frame) {
    if (!frame) return;
    canvas.width = frame.width;
    canvas.height = frame.height;
    drawFrame(context, frame);
  },
});
controller.setAction('idle');
controller.start();
```

前端框架集成见 [examples/react/](./examples/react/) 与 [examples/vue/](./examples/vue/)，最小宿主示例见 [examples/starter-humanoid/](./examples/starter-humanoid/)，内置 `starter-humanoid` 角色测试夹具见 [fixtures/starter-humanoid/](./fixtures/starter-humanoid/)。

### 使用 CLI 创建你的第一个角色

可直接通过 `npx -y @pxs-gen/cli` 运行，或全局安装（`npm install -g @pxs-gen/cli`）后直接调用 `pxs-gen`：

```bash
# 1. 基于 starter-humanoid 模板初始化工作区
npx -y @pxs-gen/cli init --template starter-humanoid ./my-hero

# 2. 校验 pxs-gen/2.0 角色包
npx -y @pxs-gen/cli validate --workspace ./my-hero

# 3. 模拟确定性动作播放
npx -y @pxs-gen/cli simulate --workspace ./my-hero --action idle --ticks 120

# 4. 导出预览 PNG（使用 --mode inspect 可导出检视拼图）
npx -y @pxs-gen/cli render --workspace ./my-hero --mode single --out ./my-hero-preview.png --scale 4

# 5. 构建规范角色包与 v2 构建产物
npx -y @pxs-gen/cli build --workspace ./my-hero --out ./dist/my-hero

# 6. 保存快照并在需要时回退
npx -y @pxs-gen/cli checkpoint --workspace ./my-hero --name aligned
npx -y @pxs-gen/cli undo --workspace ./my-hero --id checkpoint-1

# 7. 启动只读浏览器预览器
npx -y @pxs-gen/cli preview --port 4173
```

若在仓库本地源码中开发，可将 `npx -y @pxs-gen/cli` 替换为 `node packages/cli/src/bin.ts`。`init --template` 仅支持内置模板 `starter-humanoid`。

---

## AI Agent 技能与 MCP 服务

### 安装 Agent Skill

通过 [skills.sh](https://skills.sh/docs) CLI 安装 `pxs-character-gen` 技能，让编码 Agent 能够创作、校验、渲染与构建 `pxs-gen/2.0` 角色：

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

`@pxs-gen/mcp` 通过 `stdio` 提供 7 个结构化角色工具。使用 `npx` 即可直接接入 MCP 客户端（无需克隆本地仓库）：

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
| **工作区** | `pxs_init`、`pxs_validate` |
| **预览与构建** | `pxs_render`、`pxs_preview`、`pxs_build` |
| **历史回溯** | `pxs_checkpoint`、`pxs_undo` |

---

## 使用指南

### 创作流程

1. `init --template starter-humanoid <dir>` 创建 `character.json` 及初始快照 `checkpoint-1`（名称 `init`）。
2. 编辑 `pxs-gen/2.0` 角色包（`palette`、`parts`、`equipment`，可选 `vfxParts` / `actionExtensions`），或使用 `@pxs-gen/workspace` 内核 API（`upsertPart`、`patchPartRegion`、`patchPartAnchor`、`importPng`）。
3. `validate --workspace <dir>` 校验协议约束并输出 `{ ok, issues }`。
4. `simulate --workspace <dir> --ticks <n>` 执行确定性播放并输出 `samples` 与 `transitions`。
5. `render --workspace <dir> --mode single|inspect --out <png>` 导出预览 PNG 与可选 Spatial Manifest v2（`--manifest <json>`）。
6. `build --workspace <dir> --out <dir>` 输出规范 `character.json` 与 `character.build.json`。
7. `checkpoint` / `undo` 以新版本号保存或恢复 `character.json` 快照。
8. `preview` 在回环地址提供只读浏览器预览器（`http://127.0.0.1:<port>/`）。

### 在浏览器中渲染

- **基础宿主**：[examples/starter-humanoid/](./examples/starter-humanoid/) 通过 import map 加载 `pxs-gen/protocol`、`pxs-gen/pixel`、`pxs-gen/runtime`、`pxs-gen/render-canvas2d` 与 `dist/character.json`，并使用 `mountStarter` 挂载角色。
- **React 与 Vue**：[examples/react/](./examples/react/) 与 [examples/vue/](./examples/vue/) 提供基于 `compileV2Character` 与 `CharacterController` 的 `usePxsCharacter`。
- **只读预览器**：`pxs-gen preview [--port <n>] [--dist <dir>]` 仅在回环地址提供 `@pxs-gen/viewer` 静态资源与四个核心子路径构建产物。

---

## 架构与参考

```mermaid
flowchart LR
  Input["starter-humanoid / pxs-gen/2.0 角色包"] --> Workspace["@pxs-gen/workspace\n(校验 · 预览 · 构建 · 快照)"]
  Workspace --> Protocol["pxs-gen/protocol\n(pxs-gen/2.0 schema)"]
  Protocol --> Pixel["pxs-gen/pixel\n(compileV2Character)"]
  Pixel --> Runtime["pxs-gen/runtime\n(createV2Playback)"]
  Pixel --> Render["pxs-gen/render-canvas2d\n(drawFrame · CharacterController)"]
  Runtime --> Render
  CLI["@pxs-gen/cli\n(8 个命令)"] --> Workspace
  CLI --> Viewer["@pxs-gen/viewer\n(静态预览服务)"]
  MCP["@pxs-gen/mcp\n(7 个工具)"] --> Workspace
```

### 核心导出子路径（`pxs-gen`）

| 子路径 | 主要导出 | 用途 |
| :--- | :--- | :--- |
| `pxs-gen/protocol` | `validateV2Bundle`、`resolveV2Bundle`、`V2Bundle`、`HUMANOID_64_BASE`、`ACTION_LIBRARY` | `pxs-gen/2.0` 类型定义、常量、校验与姿态解析 |
| `pxs-gen/pixel` | `compileV2Bundle`、`compileV2Character`、`diagnoseV2Character` | 确定性 64×64 帧编译器与结构诊断 |
| `pxs-gen/runtime` | `createV2Playback` | 确定性动作播放循环与采样 |
| `pxs-gen/render-canvas2d` | `CharacterController`、`drawFrame`、`drawFrameComposite`、`definePxsCharacter` | Canvas 2D 渲染器、控制器及 `<pxs-character>` 自定义元素 |

### CLI 命令参考

所有工作区命令均支持 `--workspace <dir>` 与可选 `--expected-revision <n>`；标注 `--dry-run` 的命令支持预览而不写入。

| 命令 | 说明 |
| :--- | :--- |
| `init` | 基于内置 `starter-humanoid` 模板创建角色工作区（`--template starter-humanoid`，位置参数 `<dir>`） |
| `validate` | 校验 `pxs-gen/2.0` 工作区角色包；通过退出 0，校验错误退出 3 |
| `simulate` | 运行确定性动作播放（`--ticks <n>`、`--action <id>`、`--dt <ms>`、`--speed 0.25\|0.5\|1\|2`、`--facing e\|w`、`--hide-equipment`） |
| `render` | 导出预览 PNG（`--mode single\|inspect`、`--out <png>`，可选 `--manifest <json>`、`--scale`、`--facing`、`--action`、`--frame`、`--part`、`--overlay ground,center,anchors`、`--hide-equipment`、`--dry-run`） |
| `build` | 输出规范 `character.json` 与 `character.build.json`（`--out <dir>`、`--dry-run`） |
| `checkpoint` | 保存工作区文件快照（`--name <name>`、`--dry-run`） |
| `undo` | 以新版本号恢复最近或指定快照（`--id <checkpoint-id>`、`--dry-run`） |
| `preview` | 启动静态回环预览服务（`--port <n>`、`--dist <dir>`；不接受位置参数工作区） |

### 生态包一览

#### 公开发布的 npm 包（3 个）

| 包名 | 面向群体 | 职责 |
| :--- | :--- | :--- |
| `pxs-gen` | 应用与游戏开发者 | 零外部依赖 ESM 核心包，导出 `protocol`、`pixel`、`runtime` 与 `render-canvas2d` |
| `@pxs-gen/cli` | 创作者与 CI 流程 | 命令行工作区工具（`pxs-gen`）、`starter-humanoid` 模板与静态预览器 |
| `@pxs-gen/mcp` | AI 编码 Agent | 轻量级 `stdio` MCP 服务（`pxs-gen-mcp`），暴露 7 个角色工具 |

#### 仓库内部模块（6 个，保持 Private）

以下模块仅保留在 monorepo 内部维护与单测，构建时直接打包进上述公共发行包中，不单独对外发布：

- **核心层（编译进 `pxs-gen`）**：`@pxs-gen/protocol`、`@pxs-gen/pixel`、`@pxs-gen/runtime`、`@pxs-gen/render-canvas2d`
- **CLI 层（编译进 `@pxs-gen/cli`）**：`@pxs-gen/workspace`、`@pxs-gen/viewer`（Viewer 服务与静态资源）
- **MCP 层（编译进 `@pxs-gen/mcp`）**：`@pxs-gen/workspace`

延伸阅读：[发布与 npm OIDC 指南](./docs/releasing.md)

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
```

## 开源协议

基于 [MIT License](./LICENSE) 开源发布。
