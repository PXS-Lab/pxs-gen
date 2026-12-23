# pxs-gen

<p align="center">
  <strong>简体中文</strong> | <a href="./README.md">English</a>
</p>

保留源层的 `Z0–Z8` 像素角色与运行时（`PXS-Rig`），内置零重影的 24 色完整皮肤角色，同时保持对多层、多槽位装备、LUT 与 VFX 合成的向后兼容，可在浏览器（Canvas 2D）或无头 Node.js 中运行。零 DOM 播放器核心 · 同步 `mountRig` · `<pxs-rig>` 自定义元素 · 纯 PXS-Rig CLI · Character Studio Viewer。

![Character Studio 中 side_chibi_64_mvp 身着完整皮肤 Adventurer Tunic 施法，悬浮 Spirit Grimoire 并叠加施法 VFX，左侧为 Combat Loadout，右侧为 Wardrobe](./docs/assets/studio-complete-showcase.png)

## 快速上手

```bash
npm install pxs-gen
```

`pxs-gen` 只发布运行时代码，不包含角色 JSON。请自行托管 `pxs-rig-character/1` 角色包（仓库示例：[`side_chibi_64_mvp/rig.json`](./packages/workspace/rigs/side_chibi_64_mvp/rig.json)）和可选的 `vfx-bank/1` VFX 库（[`vfx-bank.json`](./packages/viewer/assets/vfx-bank.json)），并提供可访问的 URL。

- **运行环境：** `pxs-gen`、`pxs-gen/runtime`、`pxs-gen/render-canvas2d` 三个入口均可安全在 Node/SSR 中导入，模块求值不会访问 `window`、`document` 或 `customElements`。
- **无头 / Node 安全：** `createRigPlayer`、`composeRigFrame`、`evaluateActionAvailability` 不依赖 DOM；`loadRig` 与 `loadVfxBank` 只需要 `fetch`（Node.js 内置，也可传入 `fetchImpl`）。
- **仅浏览器调用时可用：** `mountRig` 需要 `<canvas>`（未设 `paused: true` 时还需 `requestAnimationFrame`）；`definePxsRig()` 与 `<pxs-rig>` 需要 DOM `customElements`。请在 `useEffect`、`onMounted` 等客户端生命周期中调用。

**声明式 `<pxs-rig>`：** 先调用 `definePxsRig()` 注册一次，再从 URL 加载。打包器按 `package.json` 的 `exports` 解析子路径；原生浏览器 ESM 通过 import map 映射 `pxs-gen`、`pxs-gen/runtime`、`pxs-gen/render-canvas2d`（见 [`examples/rig-canvas2d/index.html`](./examples/rig-canvas2d/index.html)）。

```html
<script type="module">
  import { definePxsRig } from 'pxs-gen/render-canvas2d';
  definePxsRig();
</script>
<pxs-rig src="/rigs/side_chibi_64_mvp/rig.json" vfx-src="/vfx/vfx-bank.json" action="cast" direction="R" scale="4" float-weapon="spirit_grimoire"></pxs-rig>
```

- `src` 通过 `loadRig` 加载，`vfx-src` 通过 `loadVfxBank` 加载；修改任一属性会触发重载，从 DOM 移除会中止未完成请求并停止播放。事件：`pxs-load`（`detail: { rig, vfxBank }`）与 `pxs-error`（`detail: { error, source: 'rig' | 'vfx' }`）。句柄：`.rig`、`.vfxBank`、`.player`、`.controller`、`.frame`。
- 为 `.rig` 赋值执行原子切换：先完成新角色包创建、属性回放、`scale` 解析和首帧渲染，全部成功后才替换当前控制器与角色包。
- 属性覆盖 URL（`src`、`vfx-src`）、状态（`action`、`direction`、`outfit`、`palette`）、槽位（`weapon`、`hat`、`main-hand`、`off-hand`、`float-weapon`、`back`）与显示（`scale`、`flip`、`paused`、`show-vfx`、`hair-mode`、`carry-mode`、`unified-outline`）。初始化时缺省的槽位属性会跳过，不影响 `weapon`（写入 `primaryWeaponSlot`）和 `hat`（写入 `headgear`）生效。

**原生 JavaScript：** `mountRig(canvas, bundle, options?)` 同步将画布尺寸设为 `bundle.cell`、启用像素化缩放、启动 `RigController`（`paused: true` 时只绘制一帧），返回 `{ player, controller, setScale, setFlip, destroy }`。已解析的 JSON 对象可直接传入，无需 `loadRig`。

```js
import { loadRig, mountRig } from 'pxs-gen';
const bundle = await loadRig('/rigs/side_chibi_64_mvp/rig.json');
const rig = mountRig(document.querySelector('canvas'), bundle, { scale: 4, action: 'cast' });
rig.player.setLoadout({ weapon_float: 'spirit_grimoire' });
// 卸载时调用 rig.destroy() 停止动画循环。
```

<details>
<summary>React 与 Vue 示例（<code>mountRig</code>）</summary>

**React**

```tsx
import { useEffect, useRef } from 'react';
import { loadRig, mountRig, type MountedRig } from 'pxs-gen';
export function CharacterCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let cancelled = false, mounted: MountedRig | undefined;
    loadRig('/rigs/side_chibi_64_mvp/rig.json').then((bundle) => {
      if (!cancelled && canvasRef.current) mounted = mountRig(canvasRef.current, bundle, { scale: 4, action: 'idle' });
    });
    return () => { cancelled = true; mounted?.destroy(); };
  }, []);
  return <canvas ref={canvasRef} />;
}
```

**Vue**

```vue
<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { loadRig, mountRig, type MountedRig } from 'pxs-gen';
const canvasRef = ref<HTMLCanvasElement | null>(null);
let mounted: MountedRig | undefined;
onMounted(async () => {
  const bundle = await loadRig('/rigs/side_chibi_64_mvp/rig.json');
  if (canvasRef.value) mounted = mountRig(canvasRef.value, bundle, { scale: 4, action: 'idle' });
});
onBeforeUnmount(() => mounted?.destroy());
</script>
<template><canvas ref={canvasRef} /></template>
```
</details>

**无头模式：** `createRigPlayer(bundle, options?)` 返回零 DOM 播放器，`renderFrame()` 生成 `RgbaSprite`（`{ width, height, rgba }`），用 `step(dtMs)` 推进时间，可在浏览器、Web Worker 和 Node.js 中运行。

```ts
import { createRigPlayer } from 'pxs-gen/runtime';
const player = createRigPlayer(bundle, { action: 'cast', direction: 'R', loadout: { weapon_float: 'spirit_grimoire' } });
player.setPalette('ember'); // 链式 setter 返回播放器实例
player.step(100);          // 推进 100 ms
const sprite = player.renderFrame(); // 返回 { width, height, rgba }
```

## 视觉展示

**`side_chibi_64_mvp` 的 14 个动作** —— 共 56 帧武器无关动作，覆盖移动、防御、受击与战斗，配备悬浮 `spirit_grimoire` 与施法 VFX。

![side_chibi_64_mvp 全部 14 个动作各 4 帧的矩阵图，使用 24 色 adventurer_tunic、悬浮 spirit_grimoire 与动作 VFX](./docs/assets/mvp-14-actions-matrix.png)

| `full_head` 抑制 —— `paladin_helm_armor` 抑制 `paladin_circlet` 显示并保留选中状态 | 四足三槽位装备 —— `quad_pet_64_shiba` 在 `weapon_float`、`back` 与 `head_top` 同时装备 |
|---|---|
| ![Character Studio 中 heroic_128_pilot 身着完整皮肤 Paladin Helm Armor 朝 S 方向，显示头饰抑制提示与 19 个资产的 VFX Gallery](./docs/assets/studio-heroic-full-head.png) | ![Character Studio 中 quad_pet_64_shiba 朝 SE 方向，同时装备 Spirit Bell、Mini Pack、Tiny Crown 与 Adventure Bandana](./docs/assets/studio-quadpet-3slot.png) |

| 四足八方向矩阵 —— `quad_pet_64_shiba` 的 Base、Bandana 与三槽位全装对比 | 等距八方向展示 —— Character Studio 中的 `studio_64_iso8` |
|---|---|
| ![quad_pet_64_shiba 在 S、SE、E、NE、N、NW、W、SW 八个方向上的 Base、adventure_bandana 与三槽位全装对比矩阵](./docs/assets/quadpet-8dir-matrix.png) | ![Character Studio 展示 studio_64_iso8 朝 S 方向，装备 Jade Sword、Jade Crown 与完整皮肤 Xianxia Robe](./docs/assets/studio-iso8-showcase.png) |

## 已发布角色目录与压缩

`rigs-manifest.json` 注册了 **8 套角色**（默认 `side_chibi_64_mvp`），使用 **8 个已发布 profile**；`RIG_PROFILES` 共定义 **10 个 profile**：`side_chibi_64`、`chibi_32`、`chibi_32_iso8`、`cozy_48`、`cozy_48_iso8`、`studio_64`、`studio_64_iso8`、`heroic_128`、`heroic_128_iso8`、`quad_pet_64`。全部内置角色包都采用 `composition: 'complete'` 完整皮肤与 24 色服装调色板，省略 `hairLayers` 并显式声明 `slotSchema`（`base` 条带调色板在 `side_chibi_64_mvp` 与 `quad_pet_64_shiba` 上为 24 色，其余六套为 16 色）。方向模式：`side2`（`R`/`L`）、`topdown4`（`S`/`E`/`N`/`W`）、`iso8` 与 `quad_iso8`（八方向，由五个规范方向镜像生成）。Character Studio 的 [`vfx-bank.json`](./packages/viewer/assets/vfx-bank.json) 包含 19 个 `rle-b64/1` VFX 资产（50,024 字节）。

| 角色 id | Profile | 单元格 | 图层数 | `rle-b64/1` 字节数 | 动作数 | 显式 `slotSchema` 插槽 |
|---|---|---|---:|---:|---:|---|
| `side_chibi_64_mvp` | `side_chibi_64` | `64×64` | 71 | 251,976 | 14 | `weapon_float` |
| `cozy_48_pilot` | `cozy_48` | `48×48` | 28 | 56,818 | 1 | `back`、`head_top` |
| `studio_64_pilot` | `studio_64` | `64×64` | 29 | 104,192 | 1 | `weapon_float`、`back`、`head_top` |
| `cozy_48_iso8` | `cozy_48_iso8` | `48×48` | 46 | 92,218 | 1 | `back`、`head_top` |
| `studio_64_iso8` | `studio_64_iso8` | `64×64` | 47 | 159,350 | 1 | `weapon_float`、`back`、`head_top` |
| `chibi_32_iso8` | `chibi_32_iso8` | `32×32` | 47 | 71,362 | 1 | `weapon_float`、`back`、`head_top` |
| `heroic_128_pilot` | `heroic_128` | `128×128` | 52 | 234,496 | 1 | `back`、`head_top` |
| `quad_pet_64_shiba` | `quad_pet_64` | `64×64` | 48 | 141,885 | 1 | `weapon_float`、`back`、`head_top` |
| **合计** | **8 套角色 / 8 个已发布 profile** | — | **368** | **1,112,297** | — | — |

- **`side_chibi_64_mvp`：** 服装 `adventurer_tunic`（默认，`composition: 'complete'`，`body`）；悬浮武器 `spirit_grimoire`（`socket: 'weapon_float'`、`mount: 'weapon_float'`、`grip: 'float'`、`weaponClass: 'any'`）；无头饰（`hats: {}`）；14 个武器无关动作（56 帧）：`idle`、`walk`、`run`、`walk_exhausted`、`skid`、`jump`、`fall`、`roll`、`guard`、`parry_recoil`、`hit`、`death`、`attack_unarmed` 与 `cast`。其中 6 个动作带 `taxonomy.vfxRefs`（`run`、`walk_exhausted`、`skid`、`roll`、`attack_unarmed`、`cast`）。
- **其余内置角色（均只含 `walk`）：** `cozy_48_pilot`/`cozy_48_iso8`（`cozy_tunic`、`cozy_hat` `accessory`、无武器），`studio_64_pilot`/`studio_64_iso8`（`xianxia_robe`、`jade_sword` 挂 `weapon_float`、`jade_crown` `accessory`），`chibi_32_iso8`（`urban_jacket`、`chibi_wand` 挂 `weapon_float`、`chibi_beret` `accessory`），`heroic_128_pilot`（`paladin_armor` 默认与 `paladin_helm_armor` `full_head`、`paladin_circlet` `accessory`、无武器），`quad_pet_64_shiba`（`adventure_bandana`、`mini_pack` 挂 `back`、`spirit_bell` 挂 `weapon_float`、`tiny_crown` `accessory`）。
- **`rle-b64/1` 编解码：** 零依赖、同步格式，将调色板索引字节编码为 `[run 1..255, value]` 字节对的 base64 字符串，不依赖 `Buffer`、zlib 或 `CompressionStream`。解码与转码同时支持 `raw-b64/1`，接口为 `decodeRigIndices`、`encodeRigIndices`、`transcodeRigBundle` 或 `pxs-gen rig transcode`。全部 **368** 个图层都使用 `rle-b64/1`；字节列为 `rig stats` 报告的各 `rig.json` 文件大小（`bytes`），磁盘合计 **1,112,297 字节**。

## 运行时架构与 API

`pxs-gen` 支持两种服装合成模式。全部内置角色包使用 **`composition: 'complete'`**，每层服装都是 24 色调色板的完整零重影角色帧（烘焙了身体、头发与服装，省略 `hairLayers`），合成器为该服装跳过 `base_body` 与拆分头发层。自定义角色包仍可使用向后兼容的 **`'layered'`** 模式（`Z0` 背部附件、`Z1` `hair_back`、`Z2` `base_body`、`Z3` 服装、`Z4` `hair_bangs`、`Z5` `hair_top`、`Z6` 头饰/前景附件、`Z7` 手持武器，以及可选的 `Z8` 统一外轮廓），隐藏头发或装备不会挖空 `base_body` 像素。完整约定见 [`.agents/specs/`](./.agents/specs/README.md)。

| 导入标识符 | 导出内容 | 环境要求 |
|---|---|---|
| `pxs-gen`（根入口） | `pxs-gen/runtime` 全部导出，外加 `mountRig`、`definePxsRig`、`RigController`、`drawRigFrame` 与 Canvas 类型 | Node/SSR 可安全导入 |
| `pxs-gen/runtime` | `createRigPlayer`、`loadRig`、`loadVfxBank`、`resolveSlotSchema`、`evaluateActionAvailability`、合成/编解码/分类辅助函数与类型 | 可无头导入和运行 |
| `pxs-gen/render-canvas2d` | `mountRig`、`RigController`、`drawRigFrame`、`definePxsRig` 与 Canvas 类型 | 导入安全；仅浏览器调用 |

- **加载器：** `loadRig(input, init?, fetchImpl?)` 校验 `schemaVersion === 'pxs-rig-character/1'`、必填字段（`id`、`profile`、`cell`、`viewport`、`actions`、`weapons`、`hats`、`outfits`、`telemetry`）和非空 `actions`。`loadVfxBank` 校验 `schemaVersion === 'vfx-bank/1'`、`assets` 以及每个 `vfx-asset/1` 条目的 `rle-b64/1` 图条。
- **参数：** `createRigPlayer(bundle, options?)` 接收 `action`、`direction`、`outfit`、`loadout`、`weapon`、`hat`、`palette`、`hairMode`、`carryMode`、`unifiedOutline`、`vfxBank`、`showVfx`、`speed` 与 `slotOverrides`。

| 方法分组 | 方法 |
|---|---|
| 播放 | `play(actionId)`（别名感知切换，未知 id 抛错）、`playIntent(intent, opts?)`（优先已解锁，`attack` 不含 `cast`）、`step(dtMs)`、`renderFrame()` |
| 装备（链式） | `setSlot`、`setLoadout`（仅更新传入键的部分更新）、`setMainHand`、`setOffHand`、`setFloatWeapon`、`setBack`、`setWeapon`（写入 `primaryWeaponSlot`）、`setHat`（写入 `headgear`） |
| 外观 / VFX（链式） | `setDirection`、`setOutfit`、`setPalette`、`setHairMode`、`setCarryMode`、`setUnifiedOutline`、`setVfxBank`、`setShowVfx`、`setSpeed` |
| 自省查询 | `getState()`、`getSlots()`、`getSchema()`、`getDirections()`、`getPalettes()`、`getAvailableActions()` |

- **`slotSchema`：** `resolveSlotSchema(bundle)` / `player.getSchema()` 返回角色包的 `slotSchema`（`sockets`、`equipmentSlots`、`primaryWeaponSlot`、`supportsSwappableHead`），未声明时返回五插槽人形回退结构（`LEGACY_SLOT_SCHEMA`）。8 套内置角色包均显式声明 `slotSchema`：`side_chibi_64_mvp`、`studio_64_pilot`、`studio_64_iso8`、`chibi_32_iso8` 与 `quad_pet_64_shiba` 的 `primaryWeaponSlot` 为 `'weapon_float'`；`cozy_48_pilot`、`cozy_48_iso8` 与 `heroic_128_pilot` 为 `null`。
- **自定义多槽位与 DNF 支持：** 自定义角色包继续支持 `hand_R`/`hand_L`/`weapon_float`/`back`/`headgear` 多槽位同时合成、`2h` 槽位清空（`reservedByTwoHand` 作用于 `hand_L`，不清 `weapon_float`）、`dual` 类型装备与基于 `evaluateActionAvailability(bundle, loadout)` 的 DNF `taxonomy.requirements`。8 套内置角色包均未设置 `taxonomy.requirements`，全部动作在任意装备组合下都可用。
- **`full_head` 与发型模式：** 带 `coverage: 'full_head'` 的服装默认 `headOcclude: 'full'` 与 `suppressesHeadgear: true`：不在 `neckY` 处裁切，抑制头饰（如 `paladin_helm_armor` 抑制 `paladin_circlet`）绘制并保留已选 id。全部 5 件内置头饰都使用 `hairMode: 'accessory'`；`'hat'` 与已弃用的 `'helmet'` 仍保留给自定义角色包与槽位覆盖数据。
- **VFX Bank：** `vfx-bank/1` 的 `assets` 存放 `vfx-asset/1` 条目（`rle-b64/1` 图条、`frameDurationMs`、`cell`、`loop`、调色板与 LUT）。绑定取自 `action.taxonomy.vfxRefs`（槽位覆盖 `vfx[actionId]` 优先）；`showVfx` 默认为 `bundle.showVfx ?? true`。`MountKind` 包含 `'weapon_grip' | 'weapon_float' | 'headwear' | 'back'`。

## Character Studio Viewer

运行 `npx -y @pxs-gen/cli preview`（全局安装后直接运行 `pxs-gen preview`），默认端口 `4173`，绑定回环地址 `127.0.0.1`，提供覆盖 19 个内置资产的 VFX 图库。

- **角色与动作：** `rigs-manifest.json` 驱动的八角色切换器（默认 `side_chibi_64_mvp`），动作浏览器按五个分类分组（社交折叠，战斗由 Combat Loadout Bar、已解锁动作树与折叠的锁定抽屉构成）。
- **方向、调色板与标签页：** 按动作的方向模式（`side2` 带 `Flip L`、`topdown4` 的 `S`/`E`/`N`/`W`、`iso8`/`quad_iso8` 八方向），可搜索的 LUT 色板（`original`、`ember`、`frost`、`forest`），以及 Wardrobe / Palette / Slot Editor 标签页（`?tab=palette`、`?tab=slots` 深链）。
- **Wardrobe 与 Slot Editor：** 按 `slotSchema.equipmentSlots` 与 `compatibleSlots` 动态分组，提供 `none`（仅 Base）服装、统一外轮廓开关、`full_head` 抑制提示（保留已选头饰）；当角色包不含对应槽位或 `hairLayers` 时自动隐藏手部、头饰或头发校准控件。
- **URL 与持久化：** URL 同步覆盖角色、动作、装备槽位、服装、调色板、视图缩放与标签页（读取时 `mainHand` 优先于 `weapon`；`back=0` 隐藏 `hair_back` 而非 `back` 装备槽位）。默认只读：`/api/slots` 返回 `403 VIEWER_SLOTS_READ_ONLY`；在 `127.0.0.1` 传 `--slots-file <path>` 启用经过检查的 `GET`/`PUT` 持久化。

## CLI

纯 PXS-Rig CLI：npm 包 `@pxs-gen/cli`，二进制名 `pxs-gen`。

| 命令 | 参数 |
|---|---|
| `preview` | `--port <n>`（默认 `4173`）、`--dist <dir>`、`--slots-file <path>` |
| `ref` | `--list-profiles`；`--action <file> [--profile <id>] [--dir <dir>] --out <dir>`；`--id <id> --profile <id> [--dir <dir>] --out <dir>` |
| `extract` | `--input <file> --profile <id> [--layout <1x4\|2x4>] --out <dir> [--preserve-air-lift] [--auto-pitch] [--dir <dir>]` |
| `rig compile` | `--config <file> --out <file>`（输出不能与配置同路径；写出 `rle-b64/1`） |
| `rig stats` | `<file>`（以 JSON 输出 `layerCount`、`codecs`、`directions`、`actions`、`bytes`） |
| `rig transcode` | `<file> --codec <rle-b64/1\|raw-b64/1> --out <file>`（输出不能与输入同路径） |
| `export <dir\|rig.json>` | `--out <dir>`，可选 `--formats`、`--actions`、`--scale 1\|2\|4`、`--padding 0..16`、`--facing e\|w`、`--bg transparent\|#rrggbb`、`--slots-file`、`--outfit <id\|none>` |

- **`ref` 预设：** `--list-profiles` 列出全部十个 `RIG_PROFILES` id。`--action <file>` 对除 `quad_pet_64` 外的 profile 调用 `emitAction`（`1x4` 需 4 个关键帧，`2x4` 需 8 个）。`ref --id` 仅接受 `SIDE_CHIBI_64_ACTION_PRESETS` id 且必须传 `--profile`。
- **`extract`：** 开启 `--preserve-air-lift` 时，`extract4FramesAutoPitch` 先在各帧自身纵向包围盒内采样，再施加受钳制的采样后偏移，避免高空帧在采样前被裁切。
- **`export` 格式：** `png`、`gif`、`frames`、`aseprite`、`texturepacker`、`godot`、`indexed`、`lut`、`manifest`、`zip`（默认 `indexed,lut`；引擎格式同时输出 PNG）。`--hide-equipment` 与 `--extension` 会被接受，但不影响导出结果。

## 包结构与路线图

发布管线按锁步版本发布两个 npm 包；带 import map 与编解码对比的独立八角色浏览器示例见 [`examples/rig-canvas2d/`](./examples/rig-canvas2d/)。

| 包 | 内容 |
|---|---|
| `pxs-gen` | `dist/` 下的库代码，导出 `.`（`pxs-gen`）、`./runtime`（`pxs-gen/runtime`）、`./render-canvas2d`（`pxs-gen/render-canvas2d`）。 |
| `@pxs-gen/cli` | `pxs-gen` CLI 二进制与静态 Character Studio Viewer 资源。 |

**后续规划（尚未发布）：** v0.2 武器烘焙皮肤与动作包（跟踪于 `I-000137`）和 v2 独立可替换头部管线（`I-000131`）。

## 开发

```bash
npm install
npm run typecheck
npm run build
npm run build:packages
npm test
```

- Node.js 版本要求见 [`package.json`](./package.json) 的 `engines.node` 字段。`npm run build` 输出到 `dist/`；`npm run build:packages` 在 `dist-packages/cli` 下暂存 `@pxs-gen/cli`。
- 发布脚本：`npm run release:publish`（npm OIDC Trusted Publishing 锁步发布）与 `npm run release:bootstrap`（首次本地发布）。CI 运行 `npm run typecheck`、`npm run build` 与 `npm test`。
- `skills/nb3-pixel-character-craft` 是可选的只读 git 子模块，提供 CC0 人偶与起始模板（发射器/提取器为 MIT 移植）；核心包与 CLI 不依赖它即可构建运行。

## 许可

双许可：代码、工具、Viewer 与文档采用 MIT；原创美术资产、人偶与示例精灵采用 CC0 1.0 Universal。详见 [LICENSE](./LICENSE)。
