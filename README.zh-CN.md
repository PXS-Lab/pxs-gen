# pxs-gen

<p align="center">
  <strong>简体中文</strong> | <a href="./README.md">English</a>
</p>

保留源层的 `Z0–Z8` 像素角色与运行时（`PXS-Rig`），内置零重影的 24 色完整皮肤角色，同时兼容多层、多槽位装备、LUT 与 VFX 合成，支持浏览器（Canvas 2D）与 Node.js。零 DOM 播放器 · `mountRig` · `<pxs-rig>` · 纯 PXS-Rig CLI · Character Studio Viewer。

![Character Studio 展示 side_chibi_64_mvp 施法与 Spirit Grimoire](./docs/assets/studio-complete-showcase.png)

## Antigravity（AGY）插件

本仓库同时是单仓 Antigravity 插件（[`.antigravity-plugin/`](./.antigravity-plugin/README.md)），适配 AGY Desktop App。

```bash
agy plugin install https://github.com/PXS-Lab/pxs-gen
```

- **前置条件：** Node `>= 22.18.0` 与 AGY 内置的 `image-generator`（零配置，无需 API Key）。非 AGY 环境可降级使用 `gemini-api` CLI 或 Mode B 手动投图。
- **Skill（共五个）：** `pxs-create`（一句话从需求到接入项目的总入口）、`pxs-use`（已有角色包接入与 60 秒零生图内置模板）、`pxs-character-gen`、`pxs-action-create` 与 `pxs-character-export`。
- **原生 PXS Studio MCP App：** 在 AGY Desktop App 中，`pxs_preview_rig` 打开内嵌预览卡片，`pxs_open_studio` 在侧栏或全页打开 PXS Studio 工作台，双击 `.pxsrig` 文件则打开其查看器。该 `studio` 服务共声明五个工具：上述三个用户工具，以及仅应用内可见（`visibility: ["app"]`）的 `pxs_read_rig` 与 `pxs_list_rigs` 辅助工具。`.pxsrig`、`.json` 与 `.rig.json` 均为同一种 `pxs-rig-character/1` JSON，CLI、Studio、Export 与 `loadRig` 一致接受。
- **Desktop App 工作流：** 中间产物统一写入项目工作区内的 `./.pxs-gen/<char-id>/`。CLI 回退方式为 `pxs-gen preview --bundle <rig.json> --dir <dir>`（实时 Studio）或 `pxs-gen preview --bundle <rig.json> --out-html <file.html>`（单文件预览，可直接在 Auxiliary Pane 打开，无需本地端口）。

## 快速上手

```bash
npm install pxs-gen
```

从内置模板零生图起步，并在接入前检查角色包：

```bash
npx -y @pxs-gen/cli@next rig starter --list
npx -y @pxs-gen/cli@next rig starter --id side_chibi_64_mvp --out public/rigs/side_chibi_64_mvp --with-vfx
npx -y @pxs-gen/cli@next rig inspect public/rigs/side_chibi_64_mvp/rig.json
```

`.pxsrig`、`.json` 与 `.rig.json` 是可互换的 `pxs-rig-character/1` 角色包：`loadRig`、CLI、Studio 与 Export 均接受三者，`.pxsrig` 仅是扩展名。

请自行托管 `pxs-rig-character/1` 角色包（[`side_chibi_64_mvp/rig.json`](./packages/workspace/rigs/side_chibi_64_mvp/rig.json)）和可选 `vfx-bank/1` 库（[`vfx-bank.json`](./packages/viewer/assets/vfx-bank.json)）。

- **运行环境：** `pxs-gen`、`pxs-gen/runtime`、`pxs-gen/render-canvas2d` 均可安全在 Node/SSR 中导入。`createRigPlayer`、`composeRigFrame`、`evaluateActionAvailability` 零 DOM；`loadRig`/`loadVfxBank` 仅需 `fetch`；`mountRig` 与 `definePxsRig()`/`<pxs-rig>` 仅限浏览器调用（`useEffect`、`onMounted`）。

**声明式 `<pxs-rig>`：** 调用一次 `definePxsRig()` 注册（原生 ESM import map 示例：[`examples/rig-canvas2d/index.html`](./examples/rig-canvas2d/index.html)）。

```html
<script type="module">
  import { definePxsRig } from 'pxs-gen/render-canvas2d';
  definePxsRig();
</script>
<pxs-rig src="/rigs/side_chibi_64_mvp/rig.json" vfx-src="/vfx/vfx-bank.json" action="cast" direction="R" scale="4" float-weapon="spirit_grimoire"></pxs-rig>
```

- `src`/`vfx-src` 经 `loadRig`/`loadVfxBank` 加载（断连中止）；事件：`pxs-load`、`pxs-error`；句柄：`.rig`、`.vfxBank`、`.player`、`.controller`、`.frame`。`.rig` 赋值执行原子切换（建控制器、回放属性、校验 `scale`、首帧渲染成功后替换旧控制器）。
- 属性：`src`、`vfx-src`、`action`、`direction`、`outfit`、`palette`、`weapon`、`hat`、`main-hand`、`off-hand`、`float-weapon`、`back`、`scale`、`flip`、`paused`、`show-vfx`、`hair-mode`、`carry-mode`、`unified-outline`。缺省槽位属性初始化时跳过，保留 `weapon`/`hat` 生效。

**原生 JavaScript：** `mountRig(canvas, bundle, options?)` 按 `bundle.cell` 设置画布、启动 `RigController`（`paused: true` 只画一帧），返回 `{ player, controller, setScale, setFlip, destroy }`。

```js
import { loadRig, mountRig } from 'pxs-gen';
const bundle = await loadRig('/rigs/side_chibi_64_mvp/rig.json');
const rig = mountRig(document.querySelector('canvas'), bundle, { scale: 4, action: 'cast' });
rig.player.setLoadout({ weapon_float: 'spirit_grimoire' });
// rig.destroy() 停止播放。
```

<details>
<summary>React 与 Vue 示例（<code>mountRig</code>）</summary>

**React**

```tsx
import { useEffect, useRef } from 'react';
import { loadRig, mountRig, type MountedRig } from 'pxs-gen';
export function CharacterCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let off = false, m: MountedRig | undefined;
    loadRig('/rigs/side_chibi_64_mvp/rig.json').then((b) => {
      if (!off && ref.current) m = mountRig(ref.current, b, { scale: 4, action: 'idle' });
    });
    return () => { off = true; m?.destroy(); };
  }, []);
  return <canvas ref={ref} />;
}
```

**Vue**

```vue
<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { loadRig, mountRig, type MountedRig } from 'pxs-gen';
const canvasRef = ref<HTMLCanvasElement | null>(null);
let m: MountedRig | undefined;
onMounted(async () => {
  const b = await loadRig('/rigs/side_chibi_64_mvp/rig.json');
  if (canvasRef.value) m = mountRig(canvasRef.value, b, { scale: 4, action: 'idle' });
});
onBeforeUnmount(() => m?.destroy());
</script>
<template><canvas ref="canvasRef" /></template>
```
</details>

**无头模式：** `createRigPlayer(bundle, options?)` 返回零 DOM 播放器，输出 `RgbaSprite`（`{ width, height, rgba }`）。

```ts
import { createRigPlayer } from 'pxs-gen/runtime';
const player = createRigPlayer(bundle, { action: 'cast', direction: 'R', loadout: { weapon_float: 'spirit_grimoire' } });
player.setPalette('ember').step(100);
const sprite = player.renderFrame();
```

## 视觉展示

**`side_chibi_64_mvp` 的 14 个动作** —— 56 帧武器无关动作与施法 VFX。

![side_chibi_64_mvp 14 动作矩阵](./docs/assets/mvp-14-actions-matrix.png)

| `full_head` 抑制（`paladin_helm_armor`） | 四足三槽位装备（`quad_pet_64_shiba`） |
|---|---|
| ![heroic_128_pilot 头盔抑制头饰展示](./docs/assets/studio-heroic-full-head.png) | ![quad_pet_64_shiba 三槽位装备展示](./docs/assets/studio-quadpet-3slot.png) |

| 四足八方向矩阵（`quad_pet_64_shiba`） | 等距八方向（`studio_64_iso8`） |
|---|---|
| ![quad_pet_64_shiba 八方向矩阵](./docs/assets/quadpet-8dir-matrix.png) | ![studio_64_iso8 Character Studio 展示](./docs/assets/studio-iso8-showcase.png) |

## 已发布角色目录与压缩

8 套内置角色（默认 `side_chibi_64_mvp`）使用 8 个已发布 profile（`side_chibi_64`、`cozy_48`、`studio_64`、`cozy_48_iso8`、`studio_64_iso8`、`chibi_32_iso8`、`heroic_128`、`quad_pet_64`）；`RIG_PROFILES` 另定义 2 个未随包发布角色的 profile（`chibi_32`、`heroic_128_iso8`）。全部采用 `composition: 'complete'`（24 色服装、省略 `hairLayers`、显式 `slotSchema`、`rle-b64/1`）；`base` 在 `side_chibi_64_mvp`/`quad_pet_64_shiba` 为 24 色，其余六套为 16 色。方向：`side2`（`R`/`L`）、`topdown4`（`S`/`E`/`N`/`W`）、`iso8`/`quad_iso8`（五方向镜像八方向）。[`vfx-bank.json`](./packages/viewer/assets/vfx-bank.json) 含 19 个 `rle-b64/1` VFX 资产（50,024 B）。

| 角色 id | Profile | 单元格 | 图层数 | `rle-b64/1` 字节数 | 动作数 | 服装 / 装备 / `slotSchema` 插槽 |
|---|---|---|---:|---:|---:|---|
| `side_chibi_64_mvp` | `side_chibi_64` | `64×64` | 71 | 251,976 | 14 | `adventurer_tunic`、`spirit_grimoire` · `weapon_float` |
| `cozy_48_pilot` | `cozy_48` | `48×48` | 28 | 56,818 | 1 | `cozy_tunic`、`cozy_hat` · `back`、`head_top` |
| `studio_64_pilot` | `studio_64` | `64×64` | 29 | 104,192 | 1 | `xianxia_robe`、`jade_sword`、`jade_crown` · `weapon_float`、`back`、`head_top` |
| `cozy_48_iso8` | `cozy_48_iso8` | `48×48` | 46 | 92,218 | 1 | `cozy_tunic`、`cozy_hat` · `back`、`head_top` |
| `studio_64_iso8` | `studio_64_iso8` | `64×64` | 47 | 159,350 | 1 | `xianxia_robe`、`jade_sword`、`jade_crown` · `weapon_float`、`back`、`head_top` |
| `chibi_32_iso8` | `chibi_32_iso8` | `32×32` | 47 | 71,362 | 1 | `urban_jacket`、`chibi_wand`、`chibi_beret` · `weapon_float`、`back`、`head_top` |
| `heroic_128_pilot` | `heroic_128` | `128×128` | 52 | 234,496 | 1 | `paladin_armor`、`paladin_helm_armor`（`full_head`）、`paladin_circlet` · `back`、`head_top` |
| `quad_pet_64_shiba` | `quad_pet_64` | `64×64` | 48 | 141,885 | 1 | `adventure_bandana`、`mini_pack`、`spirit_bell`、`tiny_crown` · `weapon_float`、`back`、`head_top` |
| **合计** | **8 套 / 8 profile** | — | **368** | **1,112,297** | — | — |

- **`side_chibi_64_mvp` 动作（56 帧）：** `idle`、`walk`、`run`、`walk_exhausted`、`skid`、`jump`、`fall`、`roll`、`guard`、`parry_recoil`、`hit`、`death`、`attack_unarmed`、`cast`；其中 6 个带 `vfxRefs`（`run`、`walk_exhausted`、`skid`、`roll`、`attack_unarmed`、`cast`）。
- **`rle-b64/1`：** 同步零依赖 `[run 1..255, value]` base64 编码；解码与转码支持 `raw-b64/1`（`decodeRigIndices`/`encodeRigIndices`/`transcodeRigBundle`、`pxs-gen rig transcode`）。字节列为 `rig stats` 报告的 `rig.json` 大小（`bytes`）。

## 运行时架构与 API

内置角色均采用 **`composition: 'complete'`**（24 色完整零重影角色帧，省略 `hairLayers`）。自定义角色仍兼容 **`'layered'`**（`Z0` 背部、`Z1` `hair_back`、`Z2` 完整 `base_body`、`Z3` 服装、`Z4` `hair_bangs`、`Z5` `hair_top`、`Z6` 头饰/前景、`Z7` 手持武器、可选 `Z8` 统一外轮廓）。完整约定见 [`.agents/specs/`](./.agents/specs/README.md)。

| 导入标识符 | 导出内容 | 环境 |
|---|---|---|
| `pxs-gen` | `pxs-gen/runtime` 全部导出 + `mountRig`、`definePxsRig`、`RigController`、`drawRigFrame` 与 Canvas 类型 | Node/SSR 安全导入 |
| `pxs-gen/runtime` | `createRigPlayer`、`loadRig`、`loadVfxBank`、`resolveSlotSchema`、`evaluateActionAvailability`、合成/编解码/分类 | 无头 / Node 安全 |
| `pxs-gen/render-canvas2d` | `mountRig`、`RigController`、`drawRigFrame`、`definePxsRig` 与 Canvas 类型 | 仅浏览器调用 |

| 方法分组 | 方法 |
|---|---|
| 播放 | `play(actionId)`、`playIntent(intent, opts?)`（优先已解锁，`attack` 不含 `cast`）、`step(dtMs)`、`renderFrame()` |
| 装备（链式） | `setSlot`、`setLoadout`（部分更新）、`setMainHand`、`setOffHand`、`setFloatWeapon`、`setBack`、`setWeapon`、`setHat` |
| 外观 / VFX | `setDirection`、`setOutfit`、`setPalette`、`setHairMode`、`setCarryMode`、`setUnifiedOutline`、`setVfxBank`、`setShowVfx`、`setSpeed` |
| 自省查询 | `getState()`、`getSlots()`、`getSchema()`、`getDirections()`、`getPalettes()`、`getAvailableActions()` |

- **加载与参数：** `loadRig` 校验 `pxs-rig-character/1` 与非空 `actions`；`loadVfxBank` 校验 `vfx-bank/1`（`rle-b64/1` 图条）。`createRigPlayer` 支持 `action`、`direction`、`outfit`、`loadout`、`weapon`、`hat`、`palette`、`hairMode`、`carryMode`、`unifiedOutline`、`vfxBank`、`showVfx`、`speed`、`slotOverrides`。
- **槽位、DNF 与 `full_head`：** `resolveSlotSchema(bundle)` 为未声明角色回退五插槽人形 `LEGACY_SLOT_SCHEMA`。8 套内置角色均省略 `taxonomy.requirements`，但默认战斗规则推导仍生效（`side_chibi_64_mvp` 的 `cast` 需装备 `weapon_float` 后解锁）；`primaryWeaponSlot` 在 5 套为 `'weapon_float'`，其余 `cozy_48_*` 与 `heroic_128_pilot` 为 `null`。自定义角色保留 `hand_R`/`hand_L`/`weapon_float` 并发、`2h` 清空（`reservedByTwoHand`，不清 `weapon_float`）、`dual` 与 DNF `evaluateActionAvailability`。`coverage: 'full_head'` 默认 `headOcclude: 'full'` 与 `suppressesHeadgear: true`（保留已选 id）。内置头饰全用 `hairMode: 'accessory'`，仍支持 `'hat'` 与已弃用 `'helmet'`。
- **VFX 与 `MountKind`：** 绑定取自 `action.taxonomy.vfxRefs`（覆盖项 `vfx[actionId]` 优先）；`showVfx` 默认 `bundle.showVfx ?? true`。`MountKind` 含 `'weapon_grip' | 'weapon_float' | 'headwear' | 'back'`。

## Character Studio Viewer

运行 `npx -y @pxs-gen/cli preview`（默认 `127.0.0.1:4173`），提供八角色切换器（`rigs-manifest.json`）、分组动作浏览器（五分类、Combat Loadout Bar、已解锁动作树、折叠锁定抽屉）、方向条、可搜索 LUT（`original`、`ember`、`frost`、`forest`）、19 资产 VFX 图库与 `Wardrobe | Palette | Slot Editor` 标签页（`?tab=palette`、`?tab=slots`）。缺失槽位与头发校准控件自动隐藏。URL 同步状态（`mainHand` 优先于 `weapon`；`back=0` 隐藏 `hair_back`）。默认只读（`403 VIEWER_SLOTS_READ_ONLY`）；`--slots-file <path>` 开启 `GET`/`PUT`。

## CLI

npm 包 `@pxs-gen/cli`，二进制 `pxs-gen`：

| 命令 | 参数 |
|---|---|
| `preview` | `--port <n>`（`4173`）、`--dist <dir>`、`--slots-file <path>`；`--bundle <rig.json> [--dir <dir>]`（实时 Studio；`--dir` 扫描 `rig.json`、`*.rig.json` 与 `*.pxsrig`）；`--bundle <rig.json> --out-html <file.html> [--vfx <vfx-bank.json>] [--with-default-vfx] [--title <str>]` |
| `ref` | `--list-profiles`；`--ref1 --profile <id> [--species <species>] --out <dir>`；`--id <actionId> --profile <id> [--dir <code\|all>] [--species <species>] --out <dir>`；`--action <file> [--profile <id>] [--dir <dir>] --out <dir>` |
| `extract` | `--input <file> --profile <id> [--layout <1x4\|2x4>] --out <dir> [--preserve-air-lift] [--auto-pitch] [--dir <dir>]` |
| `rig compile` | `--config <file> --out <file>`（写出 `rle-b64/1`；输出 ≠ 配置） |
| `rig stats` | `<file>`（JSON：`layerCount`、`codecs`、`directions`、`actions`、`bytes`） |
| `rig transcode` | `<file> --codec <rle-b64/1\|raw-b64/1> --out <file>`（输出 ≠ 输入） |
| `rig starter` | `--list`；`--id <id> --out <dir> [--with-vfx]` |
| `rig inspect` | `<file>`（JSON：`schemaVersion`、`id`、`profile`、`cell`、`outfits`、`actions`、`directions`、`weapons`、`hats`、`palettes`、`codecs`、`bytes` 与集成 `snippet`） |
| `rig pack` | `--id <charId> --profile <id> --action <spec> [--action <spec> ...] [--outfit-id <id>] [--outfit-label <label>] [--out <rig.json>]`；`--base <existing.rig.json\|.pxsrig> --action <spec> [...]`（增量新增或更新） |
| `rig vfx-bank` | `--out <file.json>` |
| `export <dir\|rig.json\|.pxsrig>` | `--out <dir>`、`--formats`、`--actions`、`--scale 1\|2\|4`、`--padding 0..16`、`--facing e\|w`、`--bg`、`--slots-file`、`--outfit <id\|none>` |

- `ref --list-profiles` 返回全部 10 个 `RIG_PROFILES`、各 profile 预设动作与四足 `--species` 列表（`cat_chibi`、`dog_shiba`、`fox_spirit`、`teacup_piggy`；`quad_pet_64` 默认 `dog_shiba`）。`ref --id` 在无子模块、无 Python 下覆盖全部 10 个 profile（`side_chibi_64` 为预设动作加 `attack`，其余为 `idle`、`walk`、`run`），`--dir all` 写入 `<DIR>/` 子目录，`heroic_128*` 输出 `ref2_h0.png` + `ref2_h1.png`；`ref --action` 支持除 `quad_pet_64` 外的所有 `RIG_PROFILES`（`1x4` 需 4 帧，`2x4` 需 8 帧）。
- `rig pack` 按 `baseComposition: 'complete'` + `omitHairLayers: true` 编译，`--action <spec>` 支持四种写法（`<actionId>=<rawPath>`、`<actionId>=<rawPath>@<action.json>`、`<actionId>:<DIR>=<rawPath>`、`<actionId>:<DIR>=<h0.png>,<h1.png>`），并输出 `{ id, profile, out, bytes, layerCount, actions, directions, maxLeakPct, floatingFootAlerts }`；`rig pack --base` 仅向已有 `.rig.json` 或 `.pxsrig` 角色包新增或更新指定的动作与套装，其余条目保持字节一致；`rig starter` 导出随包零生图模板，`rig inspect` 输出角色包清单与集成片段；`rig vfx-bank` 导出随包 `vfx-bank/1` JSON。
- `extract4FramesAutoPitch`（`--preserve-air-lift`）先在各帧自身纵向包围盒内采样，再施加受钳制的采样后偏移。
- `export` 格式：`png`、`gif`、`frames`、`aseprite`、`texturepacker`、`godot`、`indexed`、`lut`、`manifest`、`zip`（默认 `indexed,lut`；引擎格式同时输出 PNG）。`--hide-equipment`/`--extension` 不影响导出结果。

## 包结构与路线图

锁步发布两个 npm 包（独立八角色浏览器示例见 [`examples/rig-canvas2d/`](./examples/rig-canvas2d/)；可玩的 Canvas 2D 游戏循环示例见 [`examples/game-loop-canvas2d/`](./examples/game-loop-canvas2d/)，支持 WASD 移动、`Space` 一次性动作与 LUT 切换）：

| 包 | 内容 |
|---|---|
| `pxs-gen` | `dist/` 库代码，导出 `.`、`./runtime`、`./render-canvas2d` |
| `@pxs-gen/cli` | `pxs-gen` 二进制与静态 Character Studio Viewer 资源 |

**后续规划（未发布）：** v0.2 武器烘焙皮肤与动作包（`I-000137`）、v2 独立可替换头部管线（`I-000131`）。

## 开发

```bash
npm install && npm run typecheck && npm run build && npm run build:packages && npm test
```

Node 版本见 [`package.json`](./package.json) `engines.node`。发布使用 `npm run release:publish`（OIDC Trusted Publishing）与 `npm run release:bootstrap`；`scripts/release-version.ts` 锁步更新 `package.json`、`package-lock.json` 与 `.antigravity-plugin/plugin.json`。可选只读子模块 `skills/nb3-pixel-character-craft` 提供 CC0 人偶与模板（发射器/提取器为 MIT 移植），核心构建不依赖它。

## 许可

代码、工具、Viewer 与文档采用 MIT；原创美术、人偶与示例精灵采用 CC0 1.0 Universal。见 [LICENSE](./LICENSE)。
