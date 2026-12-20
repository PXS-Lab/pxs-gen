# pxs-gen

<p align="center">
  <strong>简体中文</strong> | <a href="./README.md">English</a>
</p>

![深色 Studio Viewer 切换器展示三套已发布角色：side_chibi_64、cozy_48 与 studio_64](./docs/assets/hero-3-rigs.png)

像素角色绑定构建于 Live2D 风格、非破坏性的 `Z0–Z8` 分层管线（`NB3-Rig`），并配套确定性运行时、Canvas 2D 适配器、CLI、导出器与深色 Studio Viewer。当前已发布三套角色：`side_chibi_64`、`cozy_48` 与 `studio_64`。

## 已发布管线

`NB3-Rig` 通过非破坏性的 `Z0–Z8` 管线编译分层像素美术。每套角色将带索引图层以及服装、武器、头饰与 LUT 槽位分开保存，因此装备、调色板、朝向与动作变化都在运行时合成，而非改写源美术。已发布清单包含三套角色：`side_chibi_64`、`cozy_48` 与 `studio_64`。

## 角色目录

| 字段 | `side_chibi_64` | `cozy_48` | `studio_64` |
|---|---|---|---|
| Bundle id | `side_chibi_64_mvp` | `cozy_48_pilot` | `studio_64_pilot` |
| 单元格 / 视口 | 64×64 / 64×80 | 48×48 / 48×60 | 64×64 / 64×80 |
| 视角 | `side2` | `topdown4` | `topdown4` |
| 方向 | `R`；`L` 镜像 `R` | `S/E/N`；`W` 镜像 `E` | `S/E/N`；`W` 镜像 `E` |
| 动作 | `idle`、`walk`、`run`、`jump`、`attack`、`hit`、`cast`（各 4 帧） | `walk` | `walk` |
| 服装 | `adventurer_tunic`、`mage_robe` | `cozy_tunic` | `xianxia_robe` |
| 武器 | `iron_sword`、`crystal_staff` | `cozy_blade` | `jade_sword` |
| 头饰 | `knight_helm`、`wizard_hat` | `cozy_hat` | `jade_crown` |
| LUT 预设 | `original`、`ember`、`frost`、`forest` | 同上四项 | 同上四项 |
| 带索引图层 | 151 | 101 | 101 |
| 文件字节数 | 170,039 | 71,951 | 117,144 |

`studio_64` 是仙侠风格旗舰角色，采用 2×3 宝石眼部处理；截图呈现青绿色眼睛。Viewer 在每套角色的服装之外还提供 `none`（仅 Base）服装选择项。

![Studio Viewer 展示 studio_64 在 S、E、N、W 四个方向上的表现](./docs/assets/studio64-directions.png)

![基础身体与服装图层上的攻击/施法技术对比图](./docs/assets/cast-vs-attack.png)

## 压缩

角色包默认使用零依赖、同步的 `rle-b64/1` 紧凑 JSON 序列化索引。全部 353 个已发布图层均使用该格式。旧版 `raw-b64/1` 角色包仍保持读取兼容。

| 角色 | 此前原始文件字节数 | `rle-b64/1` 后字节数 |
|---|---:|---:|
| `side_chibi_64_mvp` | 1,217,582 | 170,039 |
| `cozy_48_pilot` | 516,609 | 71,951 |
| `studio_64_pilot` | 803,618 | 117,144 |
| 合计 | 2,537,809（2.54 MB） | 359,134（359.13 KB） |

相对此前发布的原始文件缩减 85.85%；相对紧凑原始数据的纯编解码缩减为 82.70%。

![Studio Viewer 展示 studio_64 搭配 Ember LUT 与仙侠装备](./docs/assets/studio64-ember.png)

## 运行时适配器

`pxs-gen/render-canvas2d` 导出 `definePxsRig`，在 `pxs-gen/runtime` 之上注册 `<pxs-rig>` 自定义元素。`examples/rig-canvas2d/` 中的独立演示挂载全部三套已发布角色，并对比 `raw-b64/1` 与 `rle-b64/1` 的像素一致性读数。

下面的代码节选使用 `examples/rig-canvas2d/index.html` 中的 import map 与角色包路径。

```html
<script type="importmap">
{
  "imports": {
    "pxs-gen/protocol": "../../dist/protocol/src/index.js",
    "pxs-gen/pixel": "../../dist/pixel/src/index.js",
    "pxs-gen/runtime": "../../dist/runtime/src/index.js",
    "pxs-gen/render-canvas2d": "../../dist/render-canvas2d/src/index.js"
  }
}
</script>
<pxs-rig id="stage" action="idle" direction="R" palette="original" scale="4"></pxs-rig>
<script type="module">
  import { transcodeRigBundle } from 'pxs-gen/runtime';
  import { definePxsRig } from 'pxs-gen/render-canvas2d';

  definePxsRig();
  const rigBundle = await (await fetch('../../packages/workspace/rigs/side_chibi_64_mvp/rig.json')).json();
  const stage = document.getElementById('stage');
  stage.rig = transcodeRigBundle(rigBundle, 'rle-b64/1');
</script>
```

`<pxs-rig>` 将 `action`、`direction`、`outfit`、`weapon`、`hat`、`palette`、`scale`、`flip` 与 `paused` 映射为属性。执行 `npm run build` 后从仓库根目录运行演示；详见 [examples/rig-canvas2d/](./examples/rig-canvas2d/index.html)。

![两套角色时期的历史适配器演示截图](./docs/assets/adapter-demo.png)

*历史适配器截图，采集自两套角色阶段；当前清单发布三套角色。*

## Studio Viewer

深色 Studio Viewer 随 CLI 提供（`pxs-gen preview`，默认端口 4173，绑定回环地址 `127.0.0.1`）：

- 多模板切换器，覆盖全部已发布角色。
- 自适应方向控件：侧视角色使用 `Flip L`，俯视角色使用 `S/E/N/W` 罗盘。
- 实时 LUT 色板，对应每套角色的 `original`、`ember`、`frost` 与 `forest` 预设。
- 统一外轮廓开关。
- 可折叠的 Slot Editor，提供 pivot、scale、slot-base 与逐帧控件。
- 通过 `--slots-file <path>` 在 `127.0.0.1` 上启用可选的回环持久化。

## CLI

| 命令 | 参数 |
|---|---|
| `init <dir>` | `--template humanoid-64` |
| `validate <dir>` | `--strict` |
| `render <dir>` | `--action <id> --frame <n> --out <file>` |
| `build <dir>` | `--out <dir>` |
| `preview` | `--port <n>`（默认 4173）、`--dist <dir>`、`--slots-file <path>` |
| `simulate` | `--bundle` 或 `--workspace`、`--ticks`、`--action`、`--dt`、`--speed 0.25\|0.5\|1\|2`、`--facing e\|w`、`--hide-equipment`、`--seed`、`--strict` |
| `export <dir\|bundle.json>` | `--out`、`--formats`、`--actions`、`--scale 1\|2\|4`、`--padding 0..16`、`--facing e\|w`、`--hide-equipment`、`--bg transparent\|#rrggbb`、`--extension`、`--slots-file`、`--outfit <id\|none>` |

导出格式：`png`、`gif`、`frames`、`indexed`、`lut`、`aseprite`、`texturepacker`、`godot`、`manifest`、`zip`。角色导出默认包含 `indexed` 与 `lut`；`zip` 从不作为默认格式。Aseprite、TexturePacker 与 Godot 导出同时输出 PNG。

## 发布包

发布管线发布两个 npm 包：

| 包 | 内容 |
|---|---|
| `pxs-gen` | 核心子路径 `pxs-gen/protocol`、`pxs-gen/pixel`、`pxs-gen/runtime` 与 `pxs-gen/render-canvas2d`。 |
| `@pxs-gen/cli` | `pxs-gen` CLI 命令与静态 Viewer 资源。 |

`packages/` 下的工作区模块是内部构建输入，不单独作为发布产物。

## 路线图（后续计划，尚未发布）

以下条目面向 Release Cut，尚未包含在当前发布中：

- 新角色：`chibi_32`、`heroic_128` 与 `quad_pet_64`。
- 为 `cozy_48` 与 `studio_64` 增加 `iso8` 视角。
- 包含 `social` 的四轴动作分类法（Action Taxonomy）。
- PA 35 动作迁移与 VFX 扩展。

## 开发

需要 Node.js `>=22.18.0`。

```bash
npm install
npm run typecheck
npm run build
npm test
```

- `npm run build` 输出到 `dist/`；`npm run build:packages` 在 `dist-packages/cli` 下暂存 `@pxs-gen/cli` 的编译产物与 Viewer 资源。
- `npm run release:publish` 通过 npm OIDC Trusted Publishing 按锁步顺序发布 `pxs-gen` 与 `@pxs-gen/cli`；`npm run release:bootstrap` 用于首次本地发布。
- `node scripts/release-version.ts --bump patch --json` 只读计算下一个锁步版本（`--apply` 会写回文件）。
- CI 运行 `npm run typecheck`、`npm run build` 与 `npm test`。
- `skills/nb3-pixel-character-craft` 是 git submodule，提供 CC0 人偶与起始模板；发射器（emitter）与提取器（extractor）为 MIT 移植。核心包与 CLI 的构建和运行不依赖该 submodule 检出。可通过 `git clone --recurse-submodules` 或 `git submodule update --init --recursive` 拉取。

## 许可

双许可：代码、工具、Viewer 与文档采用 MIT；原始美术资产、人偶（mannequins）与示例精灵采用 CC0 1.0 Universal。详见 [LICENSE](./LICENSE)。
