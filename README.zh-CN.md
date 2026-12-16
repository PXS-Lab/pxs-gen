[English](./README.md) | 简体中文

<p align="center">
  <img src="./docs/assets/pxs-gen-hero.png" alt="pxs-gen —— 跨媒介像素与体素角色协议和工具集" width="100%">
</p>

<p align="center">
  <img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="许可证：MIT">
  <img src="https://img.shields.io/badge/TypeScript-ESM-3178c6.svg" alt="TypeScript ESM">
  <img src="https://img.shields.io/badge/schema-pxs--gen%2F1.0-8b5cf6.svg" alt="Schema pxs-gen/1.0">
</p>

**一套覆盖 2D 像素与 3D 体素美术的通用角色协议，配套确定性运行时、预览工具与受工具门禁约束的 AI 生成流程。**

## 说明 —— 为什么选择 pxs-gen？适用人群

角色只需以扁平 `CharacterBundle`（schema `pxs-gen/1.0`）编写一次。同一份 bundle 在 2D 与 3D 之间共享单个 `RigArchetype`、`MaterialPalette`、`ActionSpec`、`ClipSpec` 和 `CoordinateContract`。后端专属几何数据只存放在不透明的 `representations` 中（`pxs-2d`、`vox-3d`），可选行为则位于命名空间扩展下：`pxs.shading2d`、`pxs.rig2d`、`pxs.pbr`、`pxs.rig3d` 和 `pxs.matter`。核心校验与路由不感知具体媒介，因此像素后端与体素后端消费同一份 bundle hash 和 `ClipState`。

运行时零 DOM 且完全确定：`Runtime` 以固定步长、带种子的 RNG 和带哈希的快照推进，`BehaviorTreeRunner` 在同一份 bundle 上执行声明式行为树。预览保持轻量：`@pxs-gen/viewer` 是只读、带令牌的本地服务，提供实时重载（`/api/state` 与文件监听）以进行交互式 Canvas2D 检查且不修改文件；静态 PNG 预览表与空间清单则由 `@pxs-gen/workspace`（`pxs-gen render-preview` CLI / `pxs_render_preview` MCP 工具）渲染生成。AI 生成始终经由工具操作：`pxs-character-gen` skill 驱动 CLI/MCP 工作区，严格校验、模拟、空间检查与检查点门禁必须依次通过后，角色才能打包。

| 受众 | pxs-gen 提供的能力 | 从这里开始 |
|---|---|---|
| 开发者（游戏 / 应用工程师） | 单个 `pxs-gen` 包下的四个框架无关子路径：协议类型与校验、像素编译器与 Bank、确定性运行时，以及带控制器和自定义元素的 Canvas2D 渲染器。 | [教程 · 路线 B](#路线-b开发者typescriptwebreactvue) |
| 创作者与技术美术 | 初始工作区、严格的网格与符号校验、确定性的动作与行为树模拟、像素级空间预览，以及可复现的检查点。 | [教程 · 路线 A](#路线-a创作者模组爱好者与玩家) |
| 玩家、模组爱好者与 AI Agent 构建者 | 有文档的 bundle 格式、与核心解耦的可选体素 / PixiJS / Matter 扩展，以及用于安全自动生成角色的 18 个 MCP 工具和 6 步 skill。 | [操作指南](#操作指南) |

## 真实示例（由 pxs-gen 生成）

| 预览 | 证明的能力 |
|---|---|
| ![初始人形多动作 inspect 表](./docs/assets/sample-starter-inspect.png) | **初始人形 inspect 表** —— 从初始工作区编译出的 `attack`、`idle` 和 `walk` 三行，每格 16×16 清晰排布。 |
| ![头部部件对齐检查](./docs/assets/sample-starter-aligned.png) | **头部的 `part_aligned` 检查** —— 面向 Agent 的空间验收：其余身体 30% 幽灵化显示、品红色像素坐标标尺，以及红色锚点十字线。 |
| ![Starlight Scout inspect 表](./docs/assets/sample-starlight-scout-inspect.png) | **Starlight Scout inspect 表** —— 通过 `skills/pxs-character-gen` 的 CLI 门禁从零创作的原创 MIT 角色：`upsert-part`、`validate --strict`、`simulate --strict`、`checkpoint`。 |
| ![Starlight Scout attack 第 1 帧](./docs/assets/sample-starlight-scout-single.png) | **Starlight Scout attack 第 1 帧** —— 8× 像素缩放的单帧渲染，展示发光的琥珀色提灯护手。 |

## Slice F 展示（模板、自适应导入、动作与烘焙）

Slice F 示例覆盖全部四个原生档位（`48`、`72`、`128`、`256`），用三个原创 MIT 角色走通刷新后的六步 skill。所有 PNG 均由 Git LFS 跟踪。

| 预览 | 证明的能力 |
|---|---|
| ![四档自适应概念导入](./docs/assets/slice-f-concept-import-tiers.png) | **旗舰：四档自适应概念导入** —— 以 `--mode concept --color-mode adaptive` 从 `concept-gemini-1024.png` 原生导入 `48/72/128/256` 四个档位；每档都通过 `audit-craft` 门禁、`meetsTierDetail` 与非朴素放大检查。 |
| ![Slice F 展示接触表](./docs/assets/slice-f-showcase-sheet.png) | **1024×512 接触表** —— 四个示例角色按档位升序 `48 | 72 | 128 | 256` 排列并使用最近邻放大：`ember-knight-48`、`moss-ranger-72`、`ember-knight-128`、`lantern-warden-256`。 |
| ![Ember Knight 48×48](./docs/assets/slice-f-ember-knight-48.png) | **Ember Knight 48×48** —— 派生自 `pro-vanguard-48` 模板，运行时套用 Ember Knight 绯红-金-炭黑语义调色板与暖琥珀宝石。 |
| ![Ember Knight 128×128](./docs/assets/slice-f-ember-knight-128.png) | **Ember Knight 128×128** —— 同一原型由 `pro-vanguard-128` 原生重建并套用同一绯红-金-炭黑语义调色板，并非从 48 px 放大。 |
| ![Moss Ranger 72×72](./docs/assets/slice-f-moss-ranger-72.png) | **Moss Ranger 72×72** —— 从业主提供的 `concept-moss-ranger-1024.png` 自适应概念导入，并带哑光琥珀斗篷扣徽记。 |
| ![Lantern Warden 256×256](./docs/assets/slice-f-lantern-warden-256.png) | **Lantern Warden 256×256（旗舰示例）** —— 从 `concept-gemini-1024.png` 自适应概念导入；旗舰工作区位于 `examples/slice-f/characters/lantern-warden-256/`。 |
| ![128 档烘焙结构底稿表](./docs/assets/slice-f-bakery-under-drawing.png) | **128 档 `bake-character` 结构底稿表** —— 8 个方向 × `idle`/`attack`/`slash` 帧，`cel.specklePct <= 1`；是结构起草底稿，不是最终成品像素。 |

### Slice F 档位、工艺、导入、动作、烘焙与 Aseprite 命令

四个示例及其确定性证据位于 [`examples/slice-f/characters/`](./examples/slice-f/characters/) 与 [`examples/slice-f/showcase-report.json`](./examples/slice-f/showcase-report.json)。每个档位都原生生成；每帧必须通过 `TIER_DETAIL`、`meetsTierDetail`，并满足 `detectNaiveUpscale(frame, null, k) === false`（`k ∈ {2, 3, 4}`）。

```sh
# 档位模板（旗舰默认）：pro-vanguard-48|72|128|256
node packages/cli/src/bin.ts init ./my-character --template pro-vanguard-128

# 插画驱动旗舰路径：自适应概念导入（保留源面部像素）
node packages/cli/src/bin.ts import-png --workspace ./my-character --part body --file ./concept.png \
  --mode concept --target-size 128 --color-mode adaptive

# 强制门禁：严格校验 + 工艺、确定性模拟、工艺审计
node packages/cli/src/bin.ts validate --workspace ./my-character --strict --craft
node packages/cli/src/bin.ts simulate --workspace ./my-character --ticks 300 --seed 42 --strict
node packages/cli/src/bin.ts audit-craft --workspace ./my-character --strict --json

# 程序化动作弧线、斩击特效与顿帧/震屏元数据
node packages/cli/src/bin.ts compose-motion --workspace ./my-character --spec ./motion.json

# 结构底稿 / 多姿势烘焙（起草底稿，8 方向，128/256 下 <5 s）
node packages/cli/src/bin.ts bake-character --spec ./rig.spec.json --out ./baked --facing 8dir

# 打包与 .aseprite 往返
node packages/cli/src/bin.ts build --workspace ./my-character --out ./my-character/dist
node packages/cli/src/bin.ts export-aseprite --workspace ./my-character --out ./my-character/idle.aseprite --action idle
node packages/cli/src/bin.ts import-aseprite --workspace ./my-character --file ./my-character/idle.aseprite
```

`docs/assets/slice-f-*.png` 资源由 `node scripts/render-slice-f-showcase.ts` 从示例工作区与概念源重新生成。修改 skill 参数或门禁时，必须保持这些展示检查与 `node scripts/verify-slice-f-skill.ts` 通过。

`node scripts/render-slice-f-showcase.ts` 需要业主提供的 `concept-gemini-1024.png`，而 `node scripts/verify-slice-f-skill.ts` 需要 `concept-gemini-1024.png` 与 `concept-moss-ranger-1024.png` 两者。这些概念源未跟踪在仓库中。在干净检出中，请用 `PXS_CONCEPT_DIR=<dir>` 指向它们所在目录（例如 `PXS_CONCEPT_DIR=../concept-sources node scripts/verify-slice-f-skill.ts`）；否则脚本会失败并提示 `concept source "..." was not found; set PXS_CONCEPT_DIR`。

## 教程 —— 快速上手

### 路线 A：创作者、模组爱好者与玩家

以下命令均在仓库根目录、[`package.json`](./package.json) 所声明的 Node 引擎下运行（CLI 直接运行 TypeScript）。已安装或发布的 CLI 暴露同名命令 `pxs-gen`；在检出仓库内使用 `node packages/cli/src/bin.ts`（CLI + 查看器，2 分钟）。

```sh
# 1. 创建初始工作区（revision 1，检查点 "init"）
node packages/cli/src/bin.ts init --template starter-humanoid ./my-character

# 2. 严格校验：网格、符号、词汇表与姿势
node packages/cli/src/bin.ts validate --strict --workspace ./my-character

# 3. 确定性行为树模拟门禁
node packages/cli/src/bin.ts simulate --workspace ./my-character --ticks 300 --seed 42 --strict

# 4. 渲染 inspect 表与空间清单
node packages/cli/src/bin.ts render-preview --mode inspect --workspace ./my-character \
  --out ./my-character/.pxs-gen/previews/inspect.png \
  --manifest ./my-character/.pxs-gen/previews/inspect.json

# 5. 构建独立 source 与 baked 产物
node packages/cli/src/bin.ts build --workspace ./my-character --out ./my-character/dist

# 6. 启动轻量、带令牌的只读查看器（默认端口 4173）
node packages/cli/src/bin.ts preview ./my-character
```

`preview` 会输出 `http://127.0.0.1:<port>/#token=<token>` 地址，并从 `dist/` 提供查看器资源；若 `dist/` 尚未存在，请先运行一次 `npm run build`。每个门禁只有在验收条件满足时才以 `0` 退出：例如 `validate --strict` 会在碎行（ragged rows）、未知符号或姿势漂移时失败，`simulate --strict` 必须满足重复触发与拒绝意图均为零。

### 路线 B：开发者（TypeScript、Web、React、Vue）

```sh
npm ci                                   # 或：npm install
npm run build                            # 为四个 pxs-gen/* 子路径生成 dist/
npm install --prefix examples/react
npm install --prefix examples/vue
```

核心导入只使用单个 `pxs-gen` 包中的四个子路径：

```ts
import { validateBundle } from 'pxs-gen/protocol';
import type { CharacterBundle } from 'pxs-gen/protocol';
import { LiveCharacterBank } from 'pxs-gen/pixel';
import { Runtime } from 'pxs-gen/runtime';
import { CharacterController, drawFrame } from 'pxs-gen/render-canvas2d';

const check = validateBundle(bundle);
if (!check.ok) throw new Error('Invalid character bundle');

const runtime = new Runtime({ bundle, seed: 42, fixedDtMs: 16, defaultActionId: 'idle' });
const bank = new LiveCharacterBank(bundle, { maxEntries: 32 });
const context = canvas.getContext('2d')!;

const controller = new CharacterController({
  runtime,
  bank,
  onFrame(_sample, frame) {
    if (!frame || !context) return;
    if (canvas.width !== frame.width) canvas.width = frame.width;
    if (canvas.height !== frame.height) canvas.height = frame.height;
    drawFrame(context, frame);
  },
});

runtime.request({ kind: 'action', action: 'idle' });
controller.start();
```

`pxs-gen/render-canvas2d` 还导出 `definePxsCharacter()`，在 DOM 全局对象就绪后注册一次 `<pxs-character>` 自定义元素。设置其 `bundle` 属性，并使用被监听属性 `action`、`facing` 和 `scale`；该元素会自行创建像素化 canvas 并处理缩放。

可直接运行的集成示例：

- [`examples/starter-humanoid/`](./examples/starter-humanoid/) —— 使用 import map 的独立页面，演示 `BakedCharacterBank`、`Runtime`、`CharacterController` 与 `drawFrame`。
- [`examples/react/`](./examples/react/) —— React 生命周期 hook `usePxsCharacter`，消费构建后的包子路径。
- [`examples/vue/`](./examples/vue/) —— Vue 3 composable `usePxsCharacter`，消费构建后的包子路径。

## 操作指南

### 指南 1 —— 使用 AI Agent 生成角色

加载 [`skills/pxs-character-gen/SKILL.md`](./skills/pxs-character-gen/SKILL.md)，按顺序执行六个带门禁的步骤。旗舰视觉路径为多档模板 → 自适应概念到语义像素导入 → 程序化动作/特效 → `.aseprite`；出现非零退出码或未满足输出条件时，工作流停止，先修复原因再重新运行失败的门禁：

1. **概念与调色板** —— 应用六支柱语法与 60-30-10 配比，为至少三个材质族选择作者手调的色相偏移色阶，并列出动作。
2. **档位与来源** —— 选择原生档位（`48`/`72`/`128`/`256`），通过 `pxs-gen init <dir> --template pro-vanguard-<tier>` 初始化旗舰模板，或通过 `pxs-gen import-png --mode concept --color-mode adaptive --target-size <tier>` 导入插画，或用 `pxs-gen bake-character --spec <rig.spec.json> --out <dir>` 生成结构底稿/多姿势起草底稿。
3. **部件、装备、动作与动作合成** —— 使用 `pxs_upsert_part` / `upsert-part`、`pxs_patch_part_region` / `patch-part-region` 与 `pxs_patch_part_anchor` / `patch-part-anchor` 编辑部件；使用 `pxs-gen compose-motion --workspace <dir> --spec <motion.json>` 合成次级滞后、斩击特效与顿帧/震屏元数据。
4. **强制门禁** —— `pxs-gen validate --workspace <dir> --strict --craft`、`pxs-gen simulate --workspace <dir> --ticks 300 --seed 42 --strict` 与 `pxs-gen audit-craft --workspace <dir> --strict --json`；每帧还必须通过 `meetsTierDetail` 与非朴素放大检查。
5. **空间验收** —— 为每个部件渲染 `part_aligned`（`pxs_render_preview` / `render-preview`），检查 `partAnchorPx.<id>` 与 `occupiedBboxPx.parts.<id>`，通过 `pxs_patch_part_anchor` / `patch-part-anchor` 每次调整一个像素，然后渲染 `inspect` 并执行 `pxs_checkpoint` / `checkpoint`。
6. **打包** —— 执行 `pxs-gen build --workspace <dir> --out <dir>/dist`、最终 `pxs-gen validate --strict --workspace <dir>`，以及 `pxs-gen export-aseprite --workspace <dir> --out <file.aseprite> --action <id>`。

`starter-humanoid` 作为 16×16 旧版模板保留；旗舰模板为 `pro-vanguard-48`、`pro-vanguard-72`、`pro-vanguard-128` 与 `pro-vanguard-256`。

`@pxs-gen/mcp` 通过 18 个工具暴露同一工作区：`pxs_workspace_open`、`pxs_upsert_part`、`pxs_patch_part_region`、`pxs_patch_part_anchor`、`pxs_patch_clip`、`pxs_import_png`、`pxs_export_aseprite`、`pxs_import_aseprite`、`pxs_bake_character`、`pxs_compose_motion`、`pxs_set_tree`、`pxs_validate`、`pxs_audit_craft`、`pxs_render_preview`、`pxs_build`、`pxs_checkpoint`、`pxs_undo` 和 `pxs_simulate`。在本仓库中用 `node packages/mcp/src/bin.ts` 启动该 stdio 服务；安装后的可执行文件名为 `pxs-gen-mcp`。

### 指南 2 —— 预烘焙快速路径与内容寻址实时 LRU Bank

两个 Bank 都实现 `CompiledCharacterBank`，提供 `getFrame` 与 `getTimeline`；按可变更性与启动成本选择。

- **预烘焙快速路径（`BakedCharacterBank`）**：先用 `bakeCharacter(bundle, variants)` 预编译，再构造 `new BakedCharacterBank(baked)`。适合变体列表固定、已发布的角色；查询直接命中，运行时不再编译。
- **内容寻址实时 LRU（`LiveCharacterBank`）**：构造 `new LiveCharacterBank(bundle, { maxEntries })`。它按需惰性编译变体，以内容哈希加变体作为编译缓存键（`compileHashOf`），满载时淘汰最近最少使用的条目。编辑后调用 `setBundle(bundle)`，新的内容哈希会让所有旧缓存失效。统计信息（`hits`、`misses`、`evictions`、`size`、`maxEntries`）通过 `bank.stats` 读取。

### 指南 3 —— 按需加入可选扩展，避免核心膨胀

核心 `pxs-gen` 固定只有四个子路径。可选能力放在独立工作区包中：

- **3D 体素** —— [`@pxs-gen/voxel`](./packages/voxel/)：`parseVox` / `importVoxAsPart` 导入 MagicaVoxel `.vox`（版本 150，单轴最大 256）；`sampleVoxelCharacter` 提供无头采样；`createVoxelScene` 基于同一份 bundle 与运行时构建 Three.js 场景图。
- **PixiJS** —— [`@pxs-gen/render-pixi`](./packages/render-pixi/)：当 Canvas2D 不是目标渲染面时，`createPixiCanvasSurface` 与 `mountPixiCharacter` 将 `Runtime` 和 `CompiledCharacterBank` 适配到 Pixi 纹理表面。
- **Matter 化学系统** —— [`@pxs-gen/matter`](./packages/matter/)：`registerMatterExtension()` 向 `@pxs-gen/protocol` 注册 `pxs.matter` 校验器；`createMatterPlugin({ bundle, onState })` 或 `registerMatterPlugin(registry, options)` 挂载可选运行时插件。未加载该包时，核心仅将 `pxs.matter` 视为不透明 JSON。

## 参考 —— 架构、包拓扑与文档索引

```mermaid
flowchart TB
  Bundle["CharacterBundle (pxs-gen/1.0)"]

  subgraph Core["核心包：pxs-gen（4 个子路径）"]
    Protocol["pxs-gen/protocol<br/>类型、校验、扩展、路由"]
    Pixel["pxs-gen/pixel<br/>编译器、Baked/Live Bank"]
    Runtime["pxs-gen/runtime<br/>Runtime、BehaviorTreeRunner、模拟器"]
    Canvas["pxs-gen/render-canvas2d<br/>CharacterController、drawFrame、&lt;pxs-character&gt;"]
    Protocol --> Pixel
    Protocol --> Runtime
    Pixel --> Canvas
    Runtime --> Canvas
  end

  subgraph Tools["工具包（@pxs-gen/*）"]
    Workspace["@pxs-gen/workspace<br/>事务型角色工作区"]
    CLI["@pxs-gen/cli<br/>pxs-gen 命令"]
    MCP["@pxs-gen/mcp<br/>18 个工具"]
    Viewer["@pxs-gen/viewer<br/>只读令牌化预览"]
  end

  subgraph Optional["可选扩展（@pxs-gen/*）"]
    Voxel["@pxs-gen/voxel<br/>Three.js + .vox"]
    Pixi["@pxs-gen/render-pixi<br/>PixiJS 适配器"]
    Matter["@pxs-gen/matter<br/>pxs.matter 插件"]
  end

  Bundle --> Protocol
  Pixel --> Workspace
  Runtime --> Workspace
  Protocol --> Workspace
  Workspace --> CLI
  Workspace --> Viewer
  Workspace --> MCP
  Voxel -.->|"同一份 bundle"| Protocol
  Pixi -.->|"Bank + Runtime"| Core
  Matter -.->|"注册 + 插件"| Runtime
```

| 包 | 类别 | 职责 |
|---|---|---|
| `pxs-gen`（子路径 `pxs-gen/protocol`、`pxs-gen/pixel`、`pxs-gen/runtime`、`pxs-gen/render-canvas2d`，由工作区包 `@pxs-gen/protocol`、`@pxs-gen/pixel`、`@pxs-gen/runtime`、`@pxs-gen/render-canvas2d` 构建） | 核心单包 | 媒介无关的协议与校验、像素编译器与 Bank、确定性运行时与行为树、Canvas2D 控制器与自定义元素。 |
| `@pxs-gen/workspace` | 工具包 | 事务型角色工作区：修订、检查点、变更、预览、构建产物。 |
| `@pxs-gen/cli` | 工具包 | `pxs-gen` CLI（`init`、`validate`、`simulate`、`render-preview`、`build`、`preview` 及变更命令）。 |
| `@pxs-gen/mcp` | 工具包 | `pxs-gen-mcp` stdio 服务，暴露 18 个工作区工具。 |
| `@pxs-gen/viewer` | 工具包 | 只读、带令牌的查看器服务与 `/api/state` 端点。 |
| `@pxs-gen/voxel` | 可选扩展 | Three.js 体素场景与 `.vox` 导入器。 |
| `@pxs-gen/render-pixi` | 可选扩展 | 基于共享 Bank 与运行时循环的 PixiJS 渲染适配器。 |
| `@pxs-gen/matter` | 可选扩展 | `pxs.matter` 校验器注册与可选运行时插件。 |
| `@pxs-gen/migration` | 内部工具 | 将旧资产迁移为协议 bundle。 |
| `@pxs-gen/voxel-fixture` | 开发夹具 | 无头跨媒介证明与冻结报告。 |

文档索引：

- [协议契约](./docs/protocol-v1.md) —— 冻结的 `pxs-gen/1.0` schema、校验码、扩展与跨媒介证明。
- [角色生成 skill](./skills/pxs-character-gen/SKILL.md) —— 6 步受工具门禁约束的工作流。
- [架构规格](./.agents/specs/architecture/) —— 协议、运行时、行为树、Bank、工作区、查看器与可选包。
- [已实现 ADR](./.agents/adr/implemented/architecture/) —— 协议、包拓扑、运行时、查看器与早期体素证明的设计决策。

## 开发、验证与许可证（MIT）

```sh
npm ci                                   # 或：npm install
npm install --prefix examples/react && npm install --prefix examples/vue
npm run typecheck
npm run build
npm run verify:package
npm test
npm run test:examples
```

`npm run test:examples` 会重新构建 `dist/`，运行 React 与 Vue 示例测试及两者的类型检查。`npm run verify:package` 验证外部消费者能从构建后的包导入上述四个发布子路径。

**许可证：** MIT。公开交付物不包含任何 PixelAlchemist 运行时或素材依赖；所有展示角色均为通过 pxs-gen 生成的原创 MIT 作品。
