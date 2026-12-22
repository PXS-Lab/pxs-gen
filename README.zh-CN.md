# pxs-gen

<p align="center">
  <strong>简体中文</strong> | <a href="./README.md">English</a>
</p>

![Character Studio Viewer 切换器展示早期版本中的三套已发布角色：side_chibi_64、cozy_48 与 studio_64](./docs/assets/hero-3-rigs.png)

像素角色绑定构建于 Live2D 风格、保留源层的 `Z0–Z8` 分层管线（`NB3-Rig`），并配套确定性运行时、Canvas 2D 适配器、CLI、导出器与 Character Studio Viewer。当前已发布八套角色，覆盖十个 profile。

## 已发布管线

`NB3-Rig` 通过保留源层的 `Z0–Z8` 管线编译分层像素美术。每套角色将带索引图层以及服装、武器、头饰与 LUT 槽位分开保存，因此装备、调色板、朝向与动作变化都在运行时合成。已发布的 `rigs-manifest.json` 注册了八套角色：`side_chibi_64_mvp`（默认）、`cozy_48_pilot`、`studio_64_pilot`、`cozy_48_iso8`、`studio_64_iso8`、`chibi_32_iso8`、`heroic_128_pilot` 与 `quad_pet_64_shiba`。

已发布十个 `RIG_PROFILES` profile：`side_chibi_64`、`chibi_32`、`chibi_32_iso8`、`cozy_48`、`cozy_48_iso8`、`studio_64`、`studio_64_iso8`、`heroic_128`、`heroic_128_iso8` 与 `quad_pet_64`。

`side_chibi_64_mvp` 包含 33 个动作和 19 个 VFX 资产，且无头饰（`hats: {}`）。其 `weapons` 表收录 11 件武器，涵盖 `sword`、`staff`、`dual`、`heavy`、`bow`、`polearm`、`rapier`、`scythe`、`whip`、`lantern` 十个类别以及悬浮装备 `spirit_grimoire`（`weaponClass: 'any'`、`grip: 'float'`），全部 21 个战斗动作均带有显式 `taxonomy.requirements`。

## 角色目录

| 角色 id | Profile | 图层 | `rle-b64/1` 字节数 | 动作 | 服装 | 武器 | 头饰 |
|---|---|---:|---:|---:|---|---|---|
| `side_chibi_64_mvp` | `side_chibi_64` | 704 | 782,465 | 33 | `adventurer_tunic`、`mage_robe` | `iron_sword`、`crystal_staff`、`twin_dagger`、`knight_greatsword`、`hunter_bow`、`steel_halberd`、`silver_rapier`、`crescent_scythe`、`silver_whip`、`soul_lantern`、`spirit_grimoire` | `{}`（无） |
| `cozy_48_pilot` | `cozy_48` | 101 | 72,031 | 1 | `cozy_tunic` | `cozy_blade` | `cozy_hat` |
| `studio_64_pilot` | `studio_64` | 101 | 117,328 | 1 | `xianxia_robe` | `jade_sword` | `jade_crown` |
| `cozy_48_iso8` | `cozy_48_iso8` | 167 | 118,018 | 1 | `cozy_tunic` | `cozy_blade` | `cozy_hat` |
| `studio_64_iso8` | `studio_64_iso8` | 167 | 182,116 | 1 | `xianxia_robe` | `jade_sword` | `jade_crown` |
| `chibi_32_iso8` | `chibi_32_iso8` | 167 | 88,519 | 1 | `urban_jacket` | `chibi_wand` | `chibi_beret` |
| `heroic_128_pilot` | `heroic_128` | 125 | 255,627 | 1 | `paladin_armor`、`paladin_helm_armor` | `paladin_greatsword` | `paladin_circlet` |
| `quad_pet_64_shiba` | `quad_pet_64` | 168 | 149,300 | 1 | `adventure_bandana` | `mini_pack`、`spirit_bell` | `tiny_crown` |
| **合计** | | **1,700** | **1,765,404** | | | | |

Character Studio Viewer 在每套角色的服装之外还提供 `none`（仅 Base）服装选择项。在 `quad_pet_64_shiba` 中，`mini_pack` 是挂在 `back` 插槽上的背部装备，`spirit_bell` 是挂在 `weapon_float` 插槽上的悬浮装备，两者都存放在角色包的 `weapons` 表中。`heroic_128_pilot` 的 `paladin_helm_armor` 设置了 `coverage: 'full_head'`、`headOcclude: 'full'` 和 `suppressesHeadgear: true`：服装图层不在 `neckY` 处裁切，会遮挡头发并抑制 `paladin_circlet` 等头饰的绘制，但不清空已选中的头饰。已发布头饰只使用 `hairMode` `'hat'` 或 `'accessory'`；已弃用的 `'helmet'` 模式仍可由解码器兼容旧角色包和槽位覆盖数据，但 Slot Editor 不提供对应按钮。

八套角色包中有三套显式声明了 `slotSchema`（`sockets`、`equipmentSlots`、`primaryWeaponSlot`、`supportsSwappableHead`）：`side_chibi_64_mvp` 和 `heroic_128_pilot` 声明五个人形插槽（`hand_R`、`hand_L`、`weapon_float`、`back`、`head_top`）以及装备槽位 `hand_R`（Main Hand）、`hand_L`（Off Hand）、`weapon_float`（Float Weapon）、`headgear`（`head_top`）和 `back`；`quad_pet_64_shiba` 声明三个插槽（`weapon_float`、`back`、`head_top`，不含手部插槽）以及装备槽位 `weapon_float`、`back`、`headgear`，其 `primaryWeaponSlot` 为 `'weapon_float'`。其余五套角色包未写入 `slotSchema`，由 `resolveSlotSchema` 回退到同样的五插槽人形结构。已装备的槽位按各自插槽位姿同时渲染，因此 `hand_R`、`hand_L` 和 `weapon_float` 可以同时持握并绘制三件装备。向 `hand_R` 放入 `2h` 武器会腾空标记了 `reservedByTwoHand` 的槽位（`hand_L`），不影响 `weapon_float`；向 `hand_L` 放入 `2h` 装备，或在 `hand_R` 已持有 `2h` 武器时向 `hand_L` 放入任意装备，都会清空 `hand_R`。

![Character Studio Viewer 展示 studio_64 在 S、E、N、W 四个方向上的表现](./docs/assets/studio64-directions.png)

![基础身体与服装图层上的攻击/施法技术对比图](./docs/assets/cast-vs-attack.png)

## 压缩

角色包使用零依赖、同步的 `rle-b64/1` 紧凑 JSON 序列化索引。八套已发布角色包的全部 1,700 个图层均使用该格式。上表的字节数是 `rig stats` 报告的各 `rig.json` 文件大小（`bytes`），合计 1,765,404 字节。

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

`<pxs-rig>` 将 `action`、`direction`、`outfit`、`weapon`、`hat`、`main-hand`、`off-hand`、`float-weapon`、`back`、`palette`、`scale`、`flip`、`paused` 和 `show-vfx` 映射为属性。新增属性 `main-hand`、`off-hand`、`float-weapon` 和 `back` 分别调用 `RigPlayer.setMainHand`、`setOffHand`、`setFloatWeapon` 和 `setBack`；初始化时若这些属性不存在则跳过设置，不影响 `weapon` 和 `hat` 生效。`weapon` 调用 `setWeapon` 写入 `slotSchema.primaryWeaponSlot`（在 `hand_R` 上启用兼容携带逻辑解析），`hat` 调用 `setHat` 写入 `headgear`。`RigPlayer` 还提供 `setSlot` 和 `getSlots`，`pxs-gen/runtime` 则导出 `resolveSlotSchema(bundle)` 和 `evaluateActionAvailability(bundle, loadout)`。先执行 `npm run build`，再从仓库根目录启动演示；详见 [examples/rig-canvas2d/](./examples/rig-canvas2d/index.html)。

## Character Studio Viewer

Character Studio Viewer 随 CLI 提供（`pxs-gen preview`，默认端口 4173，绑定回环地址 `127.0.0.1`）：

- 由 `rigs-manifest.json` 驱动的八角色切换器，默认角色为 `side_chibi_64_mvp`。
- 分组 Action Browser：每个非空 taxonomy 分类（`locomotion`、`combat`、`defense`、`reaction`、`social`）对应一个主按钮；社交动作按分组折叠，战斗动作则由 `taxonomy` / `weaponClass` 元数据驱动，组织为武器类别分组与连招折叠项。
- 槽位驱动的 DNF 解锁与 Combat Loadout Bar：当前分类为 `combat` 时，面板顶部显示 `#combat-loadout-bar`，提供 `slotSchema.equipmentSlots` 中对应槽位的下拉框（`Hand R`、`Hand L`、`Float`），并与 Wardrobe 同步。战斗动作按当前装备判定 `taxonomy.requirements`（或推断出的需求）；默认的 `.action-tree` 只列出已解锁战斗动作，并附上槽位徽标（如 `R`、`R+L`、`Float`、`Unarmed`）。折叠的 `<details id="locked-actions-drawer">`（摘要文案为 `Show locked actions (N)`）列出未解锁动作及未满足的条件原因。若换装导致正在播放的战斗动作被锁定，Viewer 会切换到第一个已解锁的战斗动作（无可用项时回退到已解锁的 `attack_unarmed` 或 `idle`）。在 `hand_R` 装备 `2h` 武器会锁定副手选择器并禁用点击（提示 `Locked by two-handed weapon in Main Hand (R)`）。
- 按动作生效的方向模式：`side2`（`Flip L`）、`topdown4`（`S`/`E`/`N`/`W`）与 `iso8`（含 `quad_iso8`，八个方向 `S`/`SE`/`E`/`NE`/`N`/`NW`/`W`/`SW`）。
- `Wardrobe | Palette | Slot Editor` 三个标签页，可通过 `?tab=palette` 和 `?tab=slots` 直接打开对应标签页。
- Wardrobe 按 `slotSchema.equipmentSlots` 和装备 `compatibleSlots` 动态生成装备分组（`Main Hand (R)`、`Off Hand (L)`、`Float Weapon`、`Back`、`Headgear`），并提供服装选择（`none` 仅 Base 及各服装）和统一外轮廓开关。当 `hats` 为空（`hats: {}`）时隐藏头饰分组；穿着 `full_head` 服装时，`#wardrobe-headgear-suppression` 和 `#editor-headgear-suppression` 显示 `Suppressed by helmeted outfit`，同时保留已选头饰。在 `quad_pet_64_shiba` 上，顶栏 `Sockets` 数值（`#stat-sockets`）显示 `3`，`Back` 分组存放 `mini_pack`。
- Palette LUT 色板对应每套角色的 `original`、`ember`、`frost` 与 `forest` 预设，并支持搜索过滤。
- Slot 校准为可用槽位提供装备下拉选择（Main Hand 与 Headgear 选择器在对应槽位或物品不可用时隐藏，无头饰角色不显示 Headgear 选择器）；Active slot 选项来自 `equipmentSlots`，仅在 schema 含 `hand_R` 或 `hand_L` 插槽时追加 `Hair top`，因此四足宠物角色不列出 `hand_R`、`hand_L` 和 `hair_top`。发型遮挡选择器只提供 `Hat` 和 `Accessory` 按钮，携带方式选择器只在含 `hand_R` 的 schema 下显示；Active slot 与 Scope 控件位于 Advanced 之外，pivot、scale、slot-base 与逐帧控件折叠在 Advanced 区域中。
- URL 查询参数同步覆盖 `rig`、`action`、`weapon`、`mainHand`、`offHand`、`floatWeapon`、`backItem`、`hat`、`outfit`、`palette`、`zoom`、`outline`、`flip`、`dir`、`crosshair`、`bangs`、`back`、`top`、`tab`、`slot`、`target` 和 `scope`：`mainHand`、`offHand`、`floatWeapon`、`backItem` 直接指定四个装备槽位，读取时 `mainHand` 优先于 `weapon`，而 `weapon` 会写入 `primaryWeaponSlot` 并启用兼容携带逻辑解析；`back=0` 用于隐藏 `hair_back` 头发层，与 `back` 装备槽位无关。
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
