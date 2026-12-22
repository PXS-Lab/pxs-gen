# pxs-gen

<p align="center">
  <strong>简体中文</strong> | <a href="./README.md">English</a>
</p>

![Character Studio Viewer 切换器展示早期版本中的三套已发布角色：side_chibi_64、cozy_48 与 studio_64](./docs/assets/hero-3-rigs.png)

像素角色绑定构建于 Live2D 风格、保留源层的 `Z0–Z8` 分层管线（`NB3-Rig`），并配套确定性运行时、Canvas 2D 适配器、CLI、导出器与 Character Studio Viewer。当前已发布八套角色，覆盖十个 profile。

## 已发布管线

`NB3-Rig` 通过保留源层的 `Z0–Z8` 管线编译分层像素美术。每套角色将带索引图层以及服装、武器、头饰与 LUT 槽位分开保存，因此装备、调色板、朝向与动作变化都在运行时合成。已发布的 `rigs-manifest.json` 注册了八套角色：`side_chibi_64_mvp`（默认）、`cozy_48_pilot`、`studio_64_pilot`、`cozy_48_iso8`、`studio_64_iso8`、`chibi_32_iso8`、`heroic_128_pilot` 与 `quad_pet_64_shiba`。

已发布十个 `RIG_PROFILES` profile：`side_chibi_64`、`chibi_32`、`chibi_32_iso8`、`cozy_48`、`cozy_48_iso8`、`studio_64`、`studio_64_iso8`、`heroic_128`、`heroic_128_iso8` 与 `quad_pet_64`。

`side_chibi_64_mvp` 包含 33 个动作 + 19 VFX 资产，且为无头饰角色（`hats: {}`）。

## 角色目录

| 角色 id | Profile | 图层 | `rle-b64/1` 字节数 | 动作 | 服装 | 武器 | 头饰 |
|---|---|---:|---:|---:|---|---|---|
| `side_chibi_64_mvp` | `side_chibi_64` | 695 | 761,561 | 33 | `adventurer_tunic`、`mage_robe` | `iron_sword`、`crystal_staff` | `{}`（无） |
| `cozy_48_pilot` | `cozy_48` | 101 | 72,031 | 1 | `cozy_tunic` | `cozy_blade` | `cozy_hat` |
| `studio_64_pilot` | `studio_64` | 101 | 117,328 | 1 | `xianxia_robe` | `jade_sword` | `jade_crown` |
| `cozy_48_iso8` | `cozy_48_iso8` | 167 | 118,018 | 1 | `cozy_tunic` | `cozy_blade` | `cozy_hat` |
| `studio_64_iso8` | `studio_64_iso8` | 167 | 182,116 | 1 | `xianxia_robe` | `jade_sword` | `jade_crown` |
| `chibi_32_iso8` | `chibi_32_iso8` | 167 | 88,519 | 1 | `urban_jacket` | `chibi_wand` | `chibi_beret` |
| `heroic_128_pilot` | `heroic_128` | 101 | 171,241 | 1 | `paladin_armor` | `paladin_greatsword` | `paladin_circlet` |
| `quad_pet_64_shiba` | `quad_pet_64` | 167 | 151,987 | 1 | `adventure_bandana` | `mini_pack` | `tiny_crown` |
| **合计** | | **1,666** | **1,662,801** | | | | |

`side_chibi_64_mvp` 包含 33 个动作 + 19 个 VFX，且无头饰（`hats: {}`）。Character Studio Viewer 在每套角色的服装之外还提供 `none`（仅 Base）服装选择项。

![Character Studio Viewer 展示 studio_64 在 S、E、N、W 四个方向上的表现](./docs/assets/studio64-directions.png)

![基础身体与服装图层上的攻击/施法技术对比图](./docs/assets/cast-vs-attack.png)

## 压缩

角色包使用零依赖、同步的 `rle-b64/1` 紧凑 JSON 序列化索引。全部 1,666 个已发布图层均使用该格式。

| 角色 | `rle-b64/1` 紧凑 JSON 字节数 |
|---|---:|
| `side_chibi_64_mvp` | 761,561 |
| `cozy_48_pilot` | 72,031 |
| `studio_64_pilot` | 117,328 |
| `cozy_48_iso8` | 118,018 |
| `studio_64_iso8` | 182,116 |
| `chibi_32_iso8` | 88,519 |
| `heroic_128_pilot` | 171,241 |
| `quad_pet_64_shiba` | 151,987 |
| 合计 | 1,662,801 |

![Character Studio Viewer 展示 studio_64 搭配 Ember LUT 与仙侠装备](./docs/assets/studio64-ember.png)

## 运行时适配器

`pxs-gen/render-canvas2d` 导出 `definePxsRig`，在 `pxs-gen/runtime` 之上注册 `<pxs-rig>` 自定义元素。`examples/rig-canvas2d/` 中的独立八角色演示挂载全部八套已发布角色，覆盖全部十个 profile 的方向映射（`side2`、`topdown4`、`iso8` 与 `quad_iso8`），并使用 `rle-b64/1` 角色包。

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
  import { definePxsRig } from 'pxs-gen/render-canvas2d';

  definePxsRig();
  const rigBundle = await (await fetch('../../packages/workspace/rigs/side_chibi_64_mvp/rig.json')).json();
  const stage = document.getElementById('stage');
  stage.rig = rigBundle;
</script>
```

`<pxs-rig>` 将 `action`、`direction`、`outfit`、`weapon`、`hat`、`palette`、`scale`、`flip` 与 `paused` 映射为属性。先执行 `npm run build`，再从仓库根目录启动演示；详见 [examples/rig-canvas2d/](./examples/rig-canvas2d/index.html)。

## Character Studio Viewer

Character Studio Viewer 随 CLI 提供（`pxs-gen preview`，默认端口 4173，绑定回环地址 `127.0.0.1`）：

- 由 `rigs-manifest.json` 驱动的八角色切换器，默认角色为 `side_chibi_64_mvp`。
- 分组 Action Browser：按分类、武器类别、连招（combo）与社会分组组织动作，由动作上可选的 `taxonomy` / `weaponClass` / `vfxRefs` 元数据驱动。
- 按动作生效的方向模式：`side2`（`Flip L`）、`topdown4`（`S`/`E`/`N`/`W`）与 `iso8`（八个方向 `S`/`SE`/`E`/`NE`/`N`/`NW`/`W`/`SW`）。
- `Wardrobe | Palette | Slot Editor` 三个标签页，并可通过 `?tab=palette` 直接打开 Palette 标签页。
- Wardrobe 控件支持武器、服装与头饰选择，以及统一外轮廓开关；服装选择包含 `none`（仅 Base）。
- Palette LUT 色板对应每套角色的 `original`、`ember`、`frost` 与 `forest` 预设，并支持搜索过滤。
- Slot 校准提供装备下拉选择（当当前角色无头饰时隐藏 Headgear 选择器，例如 `hats: {}` 的 `side_chibi_64_mvp`）、位于 Advanced 之外的 Active slot 与 Scope 控件，以及折叠在 Advanced 区域中的 pivot、scale、slot-base 与逐帧控件。
- 默认只读预览：`/api/slots` 返回 `403 VIEWER_SLOTS_READ_ONLY`；通过 `--slots-file <path>` 在 `127.0.0.1` 上启用经过校验的 `GET`/`PUT` 持久化。
- 覆盖 19 个已发布 VFX 资产的 VFX 图库与按动作绑定的 VFX binder。

## CLI

| 命令 | 参数 |
|---|---|
| `init <dir>` | `--template humanoid-64` |
| `validate <dir>` | `--strict` |
| `render <dir>` | `--action <id> --frame <n> --out <file>` |
| `build <dir>` | `--out <dir>` |
| `preview` | `--port <n>`（默认 4173）、`--dist <dir>`、`--slots-file <path>` |
| `simulate` | `--bundle` 或 `--workspace`、`--ticks`、`--action`、`--dt`、`--speed 0.25\|0.5\|1\|2`、`--facing e\|w`、`--hide-equipment`、`--seed`、`--strict` |
| `ref` | `--list-profiles`；`--action <file> [--profile <id>] [--dir <dir>] --out <dir>`；`--id <id> --profile <id> [--dir <dir>] --out <dir>`（见下方 `ref` 卡片发射契约） |
| `extract` | `--input <file> --profile <id> [--layout <1x4\|2x4>] --out <dir> [--preserve-air-lift] [--auto-pitch] [--dir <dir>]` |
| `rig compile` | `--config <file> --out <file>` |
| `rig stats` | `<file>` |
| `rig transcode` | `<file> --codec <rle-b64/1\|raw-b64/1> --out <file>` |
| `export <dir\|bundle.json>` | `--out`、`--formats`、`--actions`、`--scale 1\|2\|4`、`--padding 0..16`、`--facing e\|w`、`--hide-equipment`、`--bg transparent\|#rrggbb`、`--extension`、`--slots-file`、`--outfit <id\|none>` |

`pxs-gen ref --list-profiles` 列出全部十个已实现的 `RIG_PROFILES` profile，但其本身并不承诺卡片发射器支持。`ref --action <file>` 解析任意 `RIG_PROFILES` id（未传 `--profile` 时默认取 `action.profile`）并调用 `emitAction`，支持除 `quad_pet_64`（`quad_iso8`）以外的所有 profile：`1x4` profile（`side_chibi_64`、`heroic_128`、`heroic_128_iso8`）需要 4 个关键帧（4 keyframes），`2x4` profile（`chibi_32`、`chibi_32_iso8`、`cozy_48`、`cozy_48_iso8`、`studio_64`、`studio_64_iso8`）需要 8 个关键帧（8 keyframes）。`ref --id <id>` 仅接受 `SIDE_CHIBI_64_ACTION_PRESETS` 中的 id（仅限 side_chibi_64 presets），且仍必须提供 `--profile <id>`。`--dir` 默认为动作的 `direction` 或 `R`，接受该 profile 的方向码以及兼容的 `R`/`S`/`E`/`N`——因此 iso8 profile 也接受 `SE`/`NE`/`NW`/`SW`——无效方向码会被拒绝。`quad_pet_64` 的确定性卡片请使用 NB3 submodule 或工作区 `composeActionCard`。

导出格式：`png`、`gif`、`frames`、`indexed`、`lut`、`aseprite`、`texturepacker`、`godot`、`manifest`、`zip`。角色导出默认包含 `indexed` 与 `lut`，传入 `zip` 输出归档。Aseprite、TexturePacker 与 Godot 导出同时输出 PNG。

## 发布包

发布管线发布两个 npm 包：

| 包 | 内容 |
|---|---|
| `pxs-gen` | 核心子路径 `pxs-gen/protocol`、`pxs-gen/pixel`、`pxs-gen/runtime` 与 `pxs-gen/render-canvas2d`。 |
| `@pxs-gen/cli` | `pxs-gen` CLI 命令与静态 Viewer 资源。 |

`packages/` 下的工作区模块是内部构建输入，发布产物为 `pxs-gen` 与 `@pxs-gen/cli`。

## 路线图（后续计划）

以下条目安排在后续版本：

- 在八套已发布角色与十个已发布 profile 之外增加更多角色原型。
- 在现有动作、服装、装备与 VFX 之外继续扩展。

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
- `node scripts/release-version.ts --bump patch --json` 输出下一个锁步版本的 JSON；传入 `--apply` 写回更新。
- CI 运行 `npm run typecheck`、`npm run build` 与 `npm test`。
- `skills/nb3-pixel-character-craft` 是 git submodule，提供 CC0 人偶与起始模板；发射器（emitter）与提取器（extractor）为 MIT 移植。核心包与 CLI 独立构建与运行。可通过 `git clone --recurse-submodules` 或 `git submodule update --init --recursive` 拉取。

## 许可

双许可：代码、工具、Viewer 与文档采用 MIT；原始美术资产、人偶（mannequins）与示例精灵采用 CC0 1.0 Universal。详见 [LICENSE](./LICENSE)。
