<p align="center">
  <img src="./docs/assets/pxs-gen-hero.png" alt="pxs-gen — 基于 pxs-gen/2.0 像素角色协议的六种已验证 64x64 角色" width="100%" />
</p>

<h1 align="center">pxs-gen</h1>

<p align="center">
  <strong>纯像素 64×64 角色协议、确定性编译器、播放运行时、零依赖 Canvas 2D 渲染器、CLI、MCP 服务与静态 Viewer。</strong>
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

**pxs-gen** 将固定 64×64 像素角色描述为不可变 `humanoid-64` 基础模型上的可移植 `pxs-gen/2.0` 增量角色包，编译为确定性帧数据，并在浏览器中以零运行时依赖方式驱动或渲染。

- **协议（`pxs-gen/2.0`）**：固定 64×64 画布与 `groundY = 50`，增量角色包，3 色或 6 色色阶、语义材质符号与部件标记、逐图层动作帧、封闭的身体/装备/VFX 插槽、9 个图层组、14 种姿态变体、14 个通用 VFX id、强类型 `pxs-action-ext/2.0` 动作扩展，以及锁定的 28 个动作 `2.0.0` 动作库。
- **编译器（`pxs-gen/pixel`）**：`compileV2Character` / `compileV2Bundle` 通过确定性的 10 遍合成器解析逐图层变换并生成不含帧级姿态字段的 RGBA 帧，同时输出结构诊断（`EDGE_OVERFLOW`、`ANCHOR_DRIFT`、`LAYER_CLIPPING`、`DETACHED_LIMB`、`POSE_MISSING`、`EMPTY_FRAME`；`POSE_MISSING` 仅在显式请求非默认姿态时触发）。
- **运行时与渲染器**：`createV2Playback` 提供确定性动作播放；`drawFrame`、`drawFrameComposite`、`CharacterController` 与 `<pxs-character>` 将角色渲染到 Canvas 2D，可用于浏览器、React 与 Vue。
- **创作工具**：`pxs-gen` CLI（恰好 12 个命令）、`@pxs-gen/mcp` 的 `stdio` 服务（恰好 8 个工具），以及支持展示切换、拖放加载、缩放/朝向控制、分组 28 动作牌组、白盒对比、辅助线、插槽试穿与机器诊断通道的本地静态 Viewer 工作台。
- **已验证角色**：Starter（`starter-humanoid`）以及 Knight、Mage、Rogue、Engineer 与 Archer 都是原创 MIT 授权增量角色包；全部通过 `node scripts/qa-fidelity.ts --bundle <dir> --strict` 验证：每个角色 28 个动作、110 帧，0 错误、0 `POSE_MISSING`、0 溢出，且每个预设动作至少 2 个不同帧哈希。

## 展示

所有展示图均由六个已验证角色包通过 `compileV2Character` + `drawFrame` 确定性生成。点击角色查看待机 GIF；六联主视觉尺寸为 `1536×320`，`characters[]` 哈希与角色包来源记录见 [`docs/assets/showcase-provenance.json`](./docs/assets/showcase-provenance.json)。

| Starter | Knight | Mage | Rogue | Engineer | Archer |
| :---: | :---: | :---: | :---: | :---: | :---: |
| [![Starter](./docs/assets/showcase-starter-humanoid.png)](./docs/assets/showcase-starter-humanoid-idle.gif) | [![Knight](./docs/assets/showcase-knight.png)](./docs/assets/showcase-knight-idle.gif) | [![Mage](./docs/assets/showcase-mage.png)](./docs/assets/showcase-mage-idle.gif) | [![Rogue](./docs/assets/showcase-rogue.png)](./docs/assets/showcase-rogue-idle.gif) | [![Engineer](./docs/assets/showcase-engineer.png)](./docs/assets/showcase-engineer-idle.gif) | [![Archer](./docs/assets/showcase-archer.png)](./docs/assets/showcase-archer-idle.gif) |
| [待机 GIF](./docs/assets/showcase-starter-humanoid-idle.gif) | [待机 GIF](./docs/assets/showcase-knight-idle.gif) | [待机 GIF](./docs/assets/showcase-mage-idle.gif) | [待机 GIF](./docs/assets/showcase-rogue-idle.gif) | [待机 GIF](./docs/assets/showcase-engineer-idle.gif) | [待机 GIF](./docs/assets/showcase-archer-idle.gif) |

---

## 快速开始

### 环境要求

- **Node.js**：参见 [package.json](./package.json) 中的 `engines.node`（`>=22.18.0`）。所有核心包均为 ESM，且不含第三方运行时依赖。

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

// 1. 依据 pxs-gen/2.0 校验角色包
const bundle = (await fetch('./character.json').then((r) => r.json())) as V2Bundle;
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

无头播放使用同一份已编译角色：

```ts
import { compileV2Character } from 'pxs-gen/pixel';
import { createV2Playback } from 'pxs-gen/runtime';

const character = compileV2Character(bundle);
const runtime = createV2Playback(character);
runtime.play('idle');
const sample = runtime.step(16);
console.log(sample.actionId, sample.frameIndex, sample.frameCount);
```

前端框架集成见 [examples/react/](./examples/react/) 与 [examples/vue/](./examples/vue/)，独立宿主示例见 [examples/starter-humanoid/](./examples/starter-humanoid/)，内置 `starter-humanoid` 测试夹具见 [fixtures/starter-humanoid/](./fixtures/starter-humanoid/)。

### 使用 CLI 创作角色

通过 `npx -y @pxs-gen/cli` 运行 CLI，或全局安装（`npm install -g @pxs-gen/cli`）后直接调用 `pxs-gen`：

```bash
# 1. 基于内置 humanoid-64 模板创建工作区（角色包 id：starter-humanoid）
npx -y @pxs-gen/cli init ./my-hero

# 2. 校验 pxs-gen/2.0 角色包
npx -y @pxs-gen/cli validate ./my-hero

# 3. 渲染单帧 PNG 并输出 Spatial Manifest 2.0
npx -y @pxs-gen/cli render ./my-hero --action idle --frame 0 --out ./my-hero-idle.png

# 4. 构建规范源文件与 pxs-gen/build/2.0 产物
npx -y @pxs-gen/cli build ./my-hero --out ./my-hero-dist

# 5. 保存命名快照并恢复最近快照
npx -y @pxs-gen/cli checkpoint ./my-hero --message aligned
npx -y @pxs-gen/cli undo ./my-hero

# 6. 从构建产物模拟确定性播放
npx -y @pxs-gen/cli simulate --bundle ./my-hero-dist/character.json --ticks 120 --seed 42 --strict

# 7. 启动静态回环 Viewer
npx -y @pxs-gen/cli preview --port 4173

# 8. 导出确定性精灵表、GIF 与 JSON（ZIP 为可选项）
npx -y @pxs-gen/cli export ./my-hero --out ./dist/my-hero-export

# 如需适配 Viewer 的 ZIP，请用 --formats zip,manifest 显式包含 zip
npx -y @pxs-gen/cli export ./my-hero --out ./dist/my-hero-zip --formats zip,manifest
```

在仓库本地源码中开发时，可将 `npx -y @pxs-gen/cli` 替换为 `node packages/cli/src/bin.ts`。`humanoid-64` 是 `init --template` 唯一内置模板，生成带有原创初始栅格的 `starter-humanoid` 角色包。

---

## AI Agent 技能与 MCP 服务

### Skills

`pxs-gen/2.0` 提供三个 Agent Skill，可通过 [skills.sh](https://skills.sh/docs) CLI 安装：

- `pxs-character-gen`：生成参考引导与提示词、导入参考 PNG，并创作、校验、渲染、构建、模拟与预览 `pxs-gen/2.0` 角色，详见 [skills/pxs-character-gen/SKILL.md](./skills/pxs-character-gen/SKILL.md)。
- `pxs-character-export`：将工作区或角色包导出为精灵表、GIF、逐帧序列、Aseprite/TexturePacker JSON、Godot SpriteFrames、manifest 与适配 Viewer 的 ZIP，详见 [skills/pxs-character-export/SKILL.md](./skills/pxs-character-export/SKILL.md)。
- `pxs-action-create`：生成动作引导与提示词，将精灵表切片分解为 `pxs-action-ext/2.0` 扩展，并在开放姿态时起草 `pxs-action-ext-proposal/1` PR 提案，详见 [skills/pxs-action-create/SKILL.md](./skills/pxs-action-create/SKILL.md)。

```bash
npx skills add PXS-Lab/pxs-gen --skill pxs-character-gen
npx skills add PXS-Lab/pxs-gen --skill pxs-character-export
npx skills add PXS-Lab/pxs-gen --skill pxs-action-create

# 全局安装到当前用户
npx skills add -g PXS-Lab/pxs-gen --skill pxs-character-gen
npx skills add -g PXS-Lab/pxs-gen --skill pxs-character-export
npx skills add -g PXS-Lab/pxs-gen --skill pxs-action-create

# 定向安装到指定 Agent 环境（例如 claude-code）
npx skills add PXS-Lab/pxs-gen --skill pxs-character-export -a claude-code

# 更新已安装技能
npx skills update
```

### 配置 MCP 服务

`@pxs-gen/mcp` 通过 `stdio` 暴露恰好 8 个结构化角色工具：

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

全局安装（`npm install -g @pxs-gen/mcp`）后可使用 `"command": "pxs-gen-mcp"` 与空 `"args"`；本地源码仓库使用 `"command": "node"` 与 `"args": ["/path/to/pxs-gen/packages/mcp/src/bin.ts"]`。每个工具都要求绝对路径的 `workspace`。

| 工具 | 参数 | 用途 |
| :--- | :--- | :--- |
| `pxs_init` | `workspace`、可选 `template`（`humanoid-64`） | 创建工作区并生成初始快照 `init`。 |
| `pxs_validate` | `workspace`、可选 `strict` 布尔值 | 校验角色包；`strict` 同时报告编译结构错误。 |
| `pxs_render` | `workspace`、`action`、`frame`、`out` | 渲染单帧 PNG 并返回 Spatial Manifest 2.0。 |
| `pxs_build` | `workspace`、`out` | 输出规范 `character.json` 与 `character.build.json`。 |
| `pxs_checkpoint` | `workspace`、`message` | 将 `character.json` 保存为命名快照。 |
| `pxs_undo` | `workspace`、可选 `checkpointId` | 以新版本恢复最近或指定快照。 |
| `pxs_preview` | `workspace`、可选 `action`、可选 `frame` | 只读返回帧 PNG（base64）与 manifest，不写入文件。仅含 `character.json` 的独立目录按 revision 1 预览且不会创建 `.pxs-gen`；若存在 `.pxs-gen` 则读取 revision 元数据并检查待恢复提交日志，存在时返回 `RECOVERY_REQUIRED`，不会执行恢复。 |
| `pxs_export` | `workspace`、`out`，可选 `formats`、`actions`、`scale`（1\|2\|4）、`padding`（0..16）、`facing`（e\|w）、`hideEquipment`、`background`（`transparent` 或 `#rrggbb`）、`extensions` | 将确定性导出文件写入 `out` 并返回 `pxs-gen/export-manifest/1` manifest。 |

---

## Viewer 与创作流程

### 创作流程

1. `init ./my-hero` 创建 `character.json` 与 revision 1 的初始快照 `checkpoint-1`（名称 `init`）。
2. 编辑 `pxs-gen/2.0` 增量角色包（`palette` 色阶/材质/`slotRamps`、`parts` 栅格/符号/标记、`equipment`，可选 `vfxParts`/`vfx`/`actionExtensions`），或使用内部 `@pxs-gen/workspace` 内核类 `CharacterWorkspace`（`upsertPart`、`patchPartRegion`、`patchPartAnchor`、`importPng`、`checkpoint`、`undo`、`renderPreview`、`validate`）。所需姿态变体由 `REQUIRED_LAYER_POSES` 给出；使用 `node scripts/qa-fidelity.ts --bundle <dir> --strict` 自检角色包。
3. `validate ./my-hero [--strict]` 校验协议约束并输出 `{ ok, issues }`；退出码 `3` 表示校验错误。
4. `render ./my-hero --action <id> --frame <n> --out <png>` 输出一帧逻辑 64×64 画面；默认 scale 4 时 PNG 为 256×256 像素，并打印 `pxs-gen/spatial-manifest/2.0` manifest。
5. `build ./my-hero --out ./my-hero-dist` 输出规范 `character.json` 与 `character.build.json`（`pxs-gen/build/2.0`）。
6. `checkpoint` 按新版本号生成 `checkpoint-<newRevision>` 快照（`init` 后首次显式快照为 `checkpoint-2`/revision 2），不会覆盖已有快照；CLI `undo` 仅恢复 latest checkpoint 并以新版本提交（按 checkpointId 恢复请用 MCP `pxs_undo { workspace, checkpointId }` 或 `@pxs-gen/workspace` 的 `CharacterWorkspace.undo(id)`）。
7. `simulate` 运行确定性播放（`--bundle` 或 `--workspace`、`--ticks`，可选 `--action`、`--dt`、`--speed`、`--facing`、`--hide-equipment`、`--seed`、`--strict`）。
8. `preview` 在回环地址提供静态 Viewer。
9. `export ./my-hero --out ./dist/my-hero-export` 输出 PNG 条带/网格、动画 GIF、逐帧序列、Aseprite/TexturePacker JSON、Godot `SpriteFrames` 与 `pxs-gen/export-manifest/1` manifest；ZIP 为可选项，仅在格式列表包含 `zip`（例如 `--formats zip,manifest`）时写出。
10. `guide --out ./guides` 输出三张白盒参考 PNG 以及 `prompt-template.md` 与 `prompt-template.json`（`pxs-gen/prompt-template/1`）。
11. `import ./my-hero --parts hair=./hair.png --out ./hair-delta.json` 将参考 PNG 转换为增量角色包。
12. `slice ./my-hero --sheet ./wave.png --id wave --name Wave --frames 4 --out ./wave.json` 将动作精灵表分解为可校验的 `pxs-action-ext/2.0` 扩展；若姿态超出闭集，则在 `--out-dir`（默认 `./pxs-action-proposals/<id>/`）写出 `pxs-action-ext-proposal/1` PR 草案。

### 静态 Viewer

`pxs-gen preview [--port <n>] [--dist <dir>]` 打印回环地址（`http://127.0.0.1:<port>/`，默认端口 `4173`），并直接从 CLI 包提供静态 Viewer。服务端仅接受回环来源的 GET/HEAD 请求，不提供工作区、上传或令牌 API——角色文件始终留在浏览器中。

工作流：

1. 打开打印出的回环地址。Viewer 自动加载内置 `Whitebox`（`humanoid-64`）展示条目、播放 `idle` 并显示 `Loaded`；Showcase 切换器以相同的 `source: 'showcase'` 路径加载 Whitebox、Starter、Knight、Mage、Rogue、Engineer 与 Archer。
2. 拖放（drop）或选择角色输入：`pxs-gen/2.0` JSON 文件（`character.json` / `bundle.json` 或其他 `.json` 角色包）、包含角色包的文件夹，或根目录含 `character.json` / `bundle.json` 的 ZIP 压缩包（压缩后 16 MiB、展开后 64 MiB 上限）。加载的文件/文件夹/ZIP 会替换当前展示条目。
3. 可选添加 `pxs-action-ext/2.0` 动作扩展 JSON 文件（每次加载最多 8 个），可在加载角色前排队或加载后合并。无效角色或扩展拖放会显示 4 秒纯语言提示条，保留当前角色，并将详情仅写入诊断通道。
4. 检视与迭代：
   - **舞台与视图**：缩放 `4x`、`6x`、`8x`；朝向 `Right`（`e`）/ `Left`（`w`）；Whitebox 对比 `Off`、`Onion-skin`（`onion-skin`，半透明基础合成）与 `Side-by-side`（`side-by-side`，两帧 64×64 并排）；辅助线 `Grid`（8 px 强线）、`Ground`（`y = 50`）与 `Body`（32×32，原点 `[16, 18]`）。
   - **Action Deck**：按 `Locomotion`、`Combat`、`Reactions` 与 `Extensions` 分组；按常量顺序列出全部 28 个预设动作，以及按 id 排序的已校验扩展动作。
   - **播放**：Play/Pause、Step、Restart，速度 `0.25x`、`0.5x`、`1x`、`2x`。
   - **插槽试穿**：5 个身体插槽、8 个装备插槽与 VFX 共 14 个开关，外加控制 `hideEquipment` 的 `Whitebox` 开关；当前角色包未提供的插槽禁用并附 `title="Not present on this character"`。
   - **机器诊断**：人类界面不显示表格墙或 QA 面板。每次加载、附加扩展与切换插槽后，Viewer 将深冻结的 `pxs-gen/viewer-diagnostics/1` 报告发布到 `window.__PXS_VIEWER_DIAGNOSTICS__`，并在隐藏的 `<script id="pxs-viewer-diagnostics" type="application/json">` 元素中写入相同的规范 JSON 文本。确定性保真门禁使用 `node scripts/qa-fidelity.ts --bundle <dir> --strict`，无头 Viewer 证明使用 `node scripts/qa-viewer.ts --dist packages/viewer/dist --out <dir> [--character <file>] [--extension <file>]`。

---

## 导出（Export）

`pxs-gen export <dir|bundle.json> --out <dir>`（或 MCP `pxs_export`）为选定动作写出确定性导出文件。以 `.json` 结尾的位置参数会只读读取角色包文件，其他位置参数会打开工作区。默认导出 `png,gif,frames,aseprite,texturepacker,godot,manifest`，scale 为 1、padding 为 0、朝向 `e`、透明背景且不附加扩展；`--out` 必须不存在或为空目录。ZIP 为可选项且不在默认格式中：请使用 `--formats zip,manifest` 或在格式列表中包含 `zip`。

```bash
pxs-gen export ./my-hero --out ./dist/my-hero-export
pxs-gen export ./my-hero --out ./dist/my-hero-zip --formats zip,manifest
```

| 格式 | 输出 | 说明 |
| :--- | :--- | :--- |
| `png` | `<bundleId>-<action>.png` 或 `<bundleId>.png` | 单个动作为条带，两个及以上动作组成网格，单元格之间保留 `padding` 像素。 |
| `gif` | `<bundleId>-<action>.gif` | 按帧 `durationMs` 与循环标记生成动画 GIF。 |
| `frames` | `<action>/000.png`、`001.png` 等 | 补零到 3 位的逐帧 PNG 序列。 |
| `aseprite` | `<bundleId>.aseprite.json` | 含 `frames` 与 `meta.frameTags` 的 Aseprite JSON hash。 |
| `texturepacker` | `<bundleId>.texturepacker.json` | 含 `animations` 的 TexturePacker/Phaser JSON。 |
| `godot` | `<bundleId>.godot.tres` | 含 `AtlasTexture` 子资源的 Godot 4 `SpriteFrames`。 |
| `manifest` | `<bundleId>.export.json` | 规范 `pxs-gen/export-manifest/1` manifest，含 `files[].sha256`。 |
| `zip` | `<bundleId>.zip` | 可选项，不在默认格式中：适配 Viewer 的 ZIP，包含 `character.json`、扩展 JSON 与可选 `export/manifest.json`。 |

导出确定性：相同输入与选项产生 byte-identical 文件。可将同一导出分别写入两个空目录并对比 manifest 中的 `files[].sha256`。元数据格式 `aseprite`、`texturepacker` 与 `godot` 会引用精灵表 PNG，因此只请求其中任一格式而未选择 `png` 时会自动包含 PNG 精灵表（列入 `files`，且 manifest 的 `sheet` 非空）；`manifest`、`gif`、`frames` 与 `zip` 仍可不选 `png` 单独导出。Viewer drop 验证时，先用 `--formats zip,manifest`（或在格式列表包含 `zip`）导出，再将 `<bundleId>.zip` 或包含 `character.json` 的源工作区目录拖入 Viewer 舞台；仅含 PNG 的导出目录不是角色输入。读取 `window.__PXS_VIEWER_DIAGNOSTICS__`（`pxs-gen/viewer-diagnostics/1`）确认 `bundleId`、`contentHash` 与零错误计数。

---

## 生成变体（Generate a variant）

在核心工具之外生成参考图，再将其转换为 `pxs-gen/2.0` 增量角色包。CLI、MCP 服务与各包不内置图片生成能力。

```bash
pxs-gen guide --out ./guides
pxs-gen import ./my-hero --parts hair=./hair.png --out ./hair-delta.json
```

`guide` 默认 subject 为 `character`、背景为 `transparent`、缩放为 `4`（缩放选项范围为 `1..8`），写出 `character-whitebox.png`、`character-slot-regions.png`、`character-anchor-grid.png`、`prompt-template.md` 与 `prompt-template.json`（`pxs-gen/prompt-template/1`）。将这些 PNG 与提示词交给外部图片工具，为每个装备插槽（及所需姿态）生成一张 PNG。PNG 必须为 `64x64` 或不超过 `256x256` 的整数倍；透明背景将 `alpha < 128` 视为背景，`#rrggbb` 键色背景将 RGB 距离 `<= 48` 视为背景。

`import` 通过确定性流水线转换这些 PNG：多数投票降采样、16 色量化、`±2 px` 对齐、裁剪到固定 `SLOT_REGIONS` 矩形，并映射为 3 色或 6 色色阶（`--ramp 3|6`）。它只为提供的装备插槽（`hair`、`helmet`、`chest`、`arms_gear`、`legs_gear`、`cape`、`weapon`、`offhand`）写出增量，并保留基础角色包与身体插槽；在 `--parts` 中提供身体插槽会报告 `SLOT_NOT_ALLOWED`。姿态覆盖仅限显式提供：必须通过 `--poses`（`<slot>:<variant>=<png>`）提供 `REQUIRED_LAYER_POSES` 要求的全部变体；缺失变体会报告 `POSE_COVERAGE_REQUIRED`，不会派生、镜像或复制任何姿态。`--out <file>` 写出规范增量 JSON，`--write` 先创建 `before-import` 快照再事务性写入 `<dir>/character.json`，两者都不传时为 dry run。

每个变体按以下反馈回路验证，修改输入后重复，最多 `3` 轮，直到所有门禁退出 `0`：

```bash
pxs-gen import ./my-hero --parts hair=./hair.png --out <trial>/character.json
pxs-gen validate <trial-dir> --strict
node scripts/qa-fidelity.ts --bundle <trial>/character.json --strict
node scripts/qa-viewer.ts --dist packages/viewer/dist --out <trial>/viewer --character <trial>/character.json
```

门禁要求：`import` 退出 `0`；`validate --strict` 退出 `0` 且输出 `{ "ok": true, "issues": [] }`；`qa-fidelity --strict` 退出 `0`，且 28 个预设动作均为 `errorCount: 0`、`poseMissingCount: 0`、`overflowCount: 0`、`uniqueFrameHashes >= 2`；`qa-viewer` 退出 `0`，且 `viewer-diagnostics.json` 的 `window.bundleId` 等于试验角色 id，`errorCount: 0`、`poseMissingCount: 0`、`overflowCount: 0`、`equal: true`。

---

## 创建动作（Create an action）

根据动作描述与外部工具生成的动作精灵表，创建自定义 `pxs-action-ext/2.0` 动作扩展。CLI、各包与 MCP 服务不内置图片生成能力。

```bash
pxs-gen guide --subject action --id wave --name Wave --frames 4 --out ./guides/action-wave
pxs-gen slice ./my-hero --sheet ./wave.png --id wave --name Wave --frames 4 --out ./wave.json
```

`guide --subject action` 写出 `action-<id>-grid.png`（256 px 单元格，含 `SLOT_ANCHORS` 十字与地面线）、`action-<id>-masks.png`（按固定九色图层键填充基础图层轮廓并附图例；默认开启，`--no-masks` 关闭）以及 `pxs-gen/prompt-template/1` 提示词；生成的提示词始终包含 `Layer color key` 章节，并在清单中要求带颜色编码的遮罩表，作为精确图层归属的可选指引；`--mask` 切片输入本身为可选，原始精灵表仍是文档化默认输入契约。在真实 4 帧 AI 生成的 `wave` 精灵表上用最终求解器刷新最便宜证伪器后，passes 1–3 的最小 `manualRedrawShare` 为 `0.4692`（`<= 0.5`；此前数值 `0.5184210526315789 > 0.5`），因此原始精灵表（`--sheet`）是文档化默认契约；`--mask` 与 `--layer` 仍为可选，并在原始匹配产生开放姿态提案或需要精确图层归属时推荐使用。`slice` 接受 `64 * k` 条带或网格 `--sheet`、可选的同尺寸 `--mask` PNG（图层键：`cape #aa00ff`、`legs #ffff00`、`torso #00ffff`、`bust #ff00ff`、`head #ff8800`、`arms #00ff00`、`offhand #0000ff`、`weapon #ff0000`、`vfx #ffffff`；取 RGB 距离 `<= 48` 的最近键）、逐层 `--layer <group>=<png>[,...]` 与 `1`–`3` 轮 pass；闭集姿态结果通过 `pxs-action-ext/2.0` 校验并写入 `--out`。

当某图层/帧在 F1 `0.5` 内无法匹配任何闭集姿态（`POSE_OUTSIDE_CLOSED_SET`）时，命令退出 `3` 并在 `--out-dir`（默认 `./pxs-action-proposals/<id>/`）写出 `pxs-action-ext-proposal/1` PR 草案：`<id>.proposal.json`（`frameCount` 为帧数，`frames` 为帧图层数组，占位变体为 `<layer>_open_<k>`）、该图层像素的 `open-poses/<layer>-<frame>.png` 采样图，以及包含动作简述、开放姿态表、`requiredChanges` 列表和 `actionLib: "2.0.0"` 仅通过评审 PR 修改说明的 `README.md`。命令拒绝 `packages/` 或 `fixtures/` 内的 `--out-dir`（`OUTPUT_PATH_REFUSED`），且绝不修改 `packages/**`、`fixtures/**`、工作区角色包或 `.pxs-gen`。

---

## 已验证角色

六个原创、MIT 授权的 `pxs-gen/2.0` 增量角色包作为创作参考：内置 Starter 夹具位于 [`fixtures/starter-humanoid/`](./fixtures/starter-humanoid/)，五个示例位于 [`examples/characters/`](./examples/characters/)。每个角色包都包含完整内联栅格、3 色或 6 色色阶、声明的材质与符号绑定、覆盖 `REQUIRED_LAYER_POSES` 的分部件姿态，以及自己的 `LICENSE-MANIFEST.json`：

| 角色 | 角色包 | 轮廓特征 |
| :--- | :--- | :--- |
| Starter | [`fixtures/starter-humanoid/character.json`](./fixtures/starter-humanoid/character.json) | 原创初始人形，配简洁束腰外衣与装备。 |
| Knight | [`examples/characters/knight/character.json`](./examples/characters/knight/character.json) | 封闭头盔、板甲、披风、长剑与盾牌。 |
| Mage | [`examples/characters/mage/character.json`](./examples/characters/mage/character.json) | 长发、长袍、法杖与魔典。 |
| Rogue | [`examples/characters/rogue/character.json`](./examples/characters/rogue/character.json) | 兜帽状发型、轻装、短披风与双刃。 |
| Engineer | [`examples/characters/engineer/character.json`](./examples/characters/engineer/character.json) | 宽大装备、锤子与扳手。 |
| Archer | [`examples/characters/archer/character.json`](./examples/characters/archer/character.json) | 后掠发型、轻装、短披风、弓与箭袋。 |

使用 `node scripts/qa-fidelity.ts --strict` 对六个角色包执行批量验证（`pxs-gen/qa/1`）：每个角色包均编译 28 个预设动作与 110 帧，0 错误、0 警告、0 `POSE_MISSING`、0 `EDGE_OVERFLOW`，且每个预设动作至少 2 个不同帧哈希；`examples/characters/archetypes.test.ts` 同时断言六个角色包 `hashBytes` 的待机帧 0 哈希两两不同以及清单哈希。展示 PNG/GIF、六联主视觉与 `characters[]` SHA-256 来源记录见 [`docs/assets/showcase-provenance.json`](./docs/assets/showcase-provenance.json)；Viewer 无头证明脚本为 `scripts/qa-viewer.ts`。

---

## 架构与参考

```mermaid
flowchart LR
  Bundle["pxs-gen/2.0 角色包"] --> Protocol["pxs-gen/protocol\n(校验 · 解析)"]
  Protocol --> Pixel["pxs-gen/pixel\n(compileV2Character)"]
  Pixel --> Runtime["pxs-gen/runtime\n(createV2Playback)"]
  Pixel --> Render["pxs-gen/render-canvas2d\n(drawFrame · CharacterController)"]
  Runtime --> Render
  Workspace["@pxs-gen/workspace\n(快照 · 渲染 · 构建)"] --> Pixel
  CLI["@pxs-gen/cli（12 个命令）"] --> Workspace
  CLI --> Viewer["@pxs-gen/viewer\n(静态 Viewer)"]
  Viewer --> Protocol
  Viewer --> Render
  MCP["@pxs-gen/mcp（8 个工具）"] --> Workspace
```

### 核心包导出（`pxs-gen`）

| 子路径 | 主要导出 | 用途 |
| :--- | :--- | :--- |
| `pxs-gen/protocol` | `validateV2Bundle`、`validateActionExtension`、`resolveV2Bundle`、`V2Bundle`、`HUMANOID_64_BASE`、`ACTION_LIBRARY`、协议常量 | `pxs-gen/2.0` 类型、常量、校验与姿态解析 |
| `pxs-gen/pixel` | `compileV2Bundle`、`compileV2Character`、`diagnoseV2Character` | 确定性 64×64 帧编译器与结构诊断 |
| `pxs-gen/runtime` | `createV2Playback` | 确定性动作播放与采样 |
| `pxs-gen/render-canvas2d` | `drawFrame`、`drawFrameComposite`、`CharacterController`、`definePxsCharacter` | 零 DOM Canvas 2D 渲染器、控制器与 `<pxs-character>` 元素 |

### CLI 命令参考

CLI 恰好暴露 12 个命令。执行 `npm install -g @pxs-gen/cli`（或使用 `npx -y @pxs-gen/cli`）后，标准调用示例如下：

```bash
pxs-gen init ./my-hero --template humanoid-64
pxs-gen validate ./my-hero
pxs-gen simulate --workspace ./my-hero --ticks 120 --action idle
pxs-gen render ./my-hero --action idle --frame 0 --out ./preview.png
pxs-gen build ./my-hero --out ./dist/my-hero
pxs-gen checkpoint ./my-hero --message before-edit
pxs-gen undo ./my-hero
pxs-gen preview --port 4173
pxs-gen export ./my-hero --out ./dist/my-hero-export
pxs-gen guide --out ./guides
pxs-gen import ./my-hero --parts hair=./hair.png --out ./hair-delta.json
pxs-gen slice ./my-hero --sheet ./wave.png --id wave --name Wave --frames 4 --out ./wave.json
```

| 命令 | 用法 | 行为 |
| :--- | :--- | :--- |
| `init` | `pxs-gen init <dir> [--template humanoid-64]` | 基于 `humanoid-64` 创建工作区（角色包 `starter-humanoid`），生成 revision 1 的初始快照 `checkpoint-1`（`init`）。 |
| `validate` | `pxs-gen validate <dir> [--strict]` | 校验角色包；通过退出 `0`，错误退出 `3`。`--strict` 编译并报告结构错误。 |
| `render` | `pxs-gen render <dir> --action <id> --frame <n> --out <file>` | 输出单帧逻辑 64×64 画面 PNG；默认 scale 4（256×256 像素），并打印 Spatial Manifest 2.0。 |
| `build` | `pxs-gen build <dir> --out <dir>` | 输出规范 `character.json` 与 `character.build.json`（`pxs-gen/build/2.0`）。 |
| `checkpoint` | `pxs-gen checkpoint <dir> --message <text>` | 以匹配新版本号的 `checkpoint-<newRevision>` 保存 `character.json`（`init` 后为 `checkpoint-2`/revision 2）；不会覆盖已有快照。 |
| `undo` | `pxs-gen undo <dir>` | 仅以新版本恢复 latest checkpoint；CLI 不接受 checkpoint id（按 ID 恢复请使用 MCP `pxs_undo` 或 `CharacterWorkspace.undo(id)`）。 |
| `simulate` | `pxs-gen simulate --bundle <file> --ticks <n> --seed <n> [--strict]` 或 `pxs-gen simulate --workspace <dir> --ticks <n> [--action <id>] [--dt <ms>] [--speed 0.25\|0.5\|1\|2] [--facing e\|w] [--hide-equipment] [--strict]` | 打印确定性播放采样与过渡事件。 |
| `preview` | `pxs-gen preview [--port <n>] [--dist <dir>]` | 在回环地址提供静态 Viewer（不接受位置参数工作区）。 |
| `export` | `pxs-gen export <dir\|bundle.json> --out <dir> [--formats <list>] [--actions <list>] [--padding 0..16] [--facing e\|w] [--hide-equipment] [--bg transparent\|#rrggbb] [--extension <list>]` | 将确定性 PNG/GIF/逐帧/Aseprite/TexturePacker/Godot/manifest/ZIP 导出写入不存在或为空的 `--out` 目录，并打印 `pxs-gen/export-manifest/1` manifest；scale 取 `1`、`2` 或 `4`。 |
| `guide` | `pxs-gen guide --subject character --out <dir> [--bg transparent\|#rrggbb]` | 输出三张白盒参考 PNG 以及 `prompt-template.md` 与 `prompt-template.json`（`pxs-gen/prompt-template/1`）；缩放默认 `4`（可取 `1..8`）。 |
| `import` | `pxs-gen import <dir\|bundle.json> --parts <slot>=<png>[,...] [--poses <slot>:<variant>=<png>[,...]] [--id <character-id>] [--ramp 3\|6] [--bg transparent\|#rrggbb] [--name-ramp <slot>=<name>[,...]] [--out <file>] [--write]` | 将参考 PNG 转换为增量角色包；`--out` 写出规范 JSON，`--write` 事务性写入 `<dir>/character.json`，否则为 dry run。 |
| `slice` | `pxs-gen slice <dir\|bundle.json> --sheet <png> --id <action-id> --name <text> --frames <n> [--layout strip\|grid] [--columns <n>] [--loop\|--no-loop] [--duration <ms>] [--mask <png>] [--layer <group>=<png>[,...]] [--align 0..8] [--colors 4\|8\|16] [--pass 1\|2\|3] [--bg transparent\|#rrggbb] [--out <file>] [--out-dir <dir>]` | 将动作精灵表分解为可校验的 `pxs-action-ext/2.0` 扩展（`--out`），或在 `--out-dir` 写出 `pxs-action-ext-proposal/1` PR 草案。 |

### 生态包一览

本仓库以同步版本发布三个包：

| 包名 | 面向群体 | 职责 |
| :--- | :--- | :--- |
| `pxs-gen` | 应用与游戏开发者 | 零依赖 ESM 核心包，导出 `protocol`、`pixel`、`runtime` 与 `render-canvas2d`。 |
| `@pxs-gen/cli` | 创作者、Agent、CI | `pxs-gen` CLI（12 个命令）、暂存 `starter-humanoid` 的 `humanoid-64` 模板，以及静态 Viewer 服务与资源。 |
| `@pxs-gen/mcp` | AI 编码 Agent | `pxs-gen-mcp` `stdio` 服务，暴露 8 个角色工具。 |

六个私有内部模块编译进上述发行包：`@pxs-gen/protocol`、`@pxs-gen/pixel`、`@pxs-gen/runtime`、`@pxs-gen/render-canvas2d` 编入 `pxs-gen`；`@pxs-gen/workspace` 与 `@pxs-gen/viewer` 编入 `@pxs-gen/cli`；`@pxs-gen/workspace` 编入 `@pxs-gen/mcp`。

延伸阅读：[协议 v2 契约](./docs/protocol-v2.md) · [发布与 npm OIDC 指南](./docs/releasing.md) · [创作 Skill](./skills/pxs-character-gen/SKILL.md) · [导出 Skill](./skills/pxs-character-export/SKILL.md) · [动作 Skill](./skills/pxs-action-create/SKILL.md)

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
node scripts/render-v2-showcase.ts --all --out docs/assets
node scripts/verify-v2-docs.ts
```

## 开源协议

基于 [MIT License](./LICENSE) 开源发布。
