# pxs-gen

<p align="center">
  <strong>简体中文</strong> | <a href="./README.md">English</a>
</p>

保留源层的 `Z0–Z8` 分层像素角色与运行时（`PXS-Rig`），支持运行时的服装、多槽位装备、LUT 与 VFX 合成，可在浏览器（Canvas 2D）或无头 Node.js 中运行。

![Character Studio 中 side_chibi_64 同时持有 Iron Sword、Silver Rapier 与悬浮 Spirit Grimoire，左侧为 Combat Loadout Bar](./docs/assets/studio-combat-loadout.png)

零 DOM 播放器核心 · 同步 `mountRig` · `<pxs-rig>` 自定义元素 · 纯 PXS-Rig CLI · Character Studio Viewer。

## 快速上手

```bash
npm install pxs-gen
```

`pxs-gen` 只包含运行时代码，不包含角色 JSON。请自行托管 `pxs-rig-character/1` 角色包（仓库示例：[`side_chibi_64_mvp/rig.json`](./packages/workspace/rigs/side_chibi_64_mvp/rig.json)）以及可选的 `vfx-bank/1` VFX 库（[`vfx-bank.json`](./packages/viewer/assets/vfx-bank.json)），并提供可访问的 URL。

**运行环境：**`pxs-gen`、`pxs-gen/runtime`、`pxs-gen/render-canvas2d` 三个入口在 Node/SSR 中均可安全导入，模块求值不会访问 `window`、`document` 或 `customElements`。

- **无头 / Node 安全：**`createRigPlayer`、`composeRigFrame`、`evaluateActionAvailability` 不需要 DOM；`loadRig` 与 `loadVfxBank` 只需要 `fetch`（Node.js 内置，也可传入 `fetchImpl`）。
- **仅浏览器调用时可用：**`mountRig` 需要 `<canvas>`（未设 `paused: true` 时还需 `requestAnimationFrame`）；`definePxsRig()` 与 `<pxs-rig>` 需要 DOM `customElements`。请在 `useEffect`、`onMounted` 等客户端生命周期中调用。

### 声明式：`<pxs-rig src vfx-src>`

先注册 `<pxs-rig>`，再从 URL 加载。打包器按 `package.json` 的 `exports` 解析子路径；不使用打包器的原生浏览器 ESM 场景通过 import map 映射 `pxs-gen`、`pxs-gen/runtime`、`pxs-gen/render-canvas2d`（见 [`examples/rig-canvas2d/index.html`](./examples/rig-canvas2d/index.html)）。

```html
<script type="module">
  import { definePxsRig } from 'pxs-gen/render-canvas2d';
  definePxsRig();
</script>

<pxs-rig
  src="/rigs/side_chibi_64_mvp/rig.json"
  vfx-src="/vfx/vfx-bank.json"
  action="idle"
  direction="R"
  main-hand="iron_sword"
  off-hand="silver_rapier"
  float-weapon="spirit_grimoire"
  scale="4"
></pxs-rig>
```

- `src` 通过 `loadRig` 加载，`vfx-src` 通过 `loadVfxBank` 加载；修改属性会触发重载，从 DOM 移除元素会中止未完成的请求并停止播放。
- 事件：`pxs-load`（`detail: { rig, vfxBank }`）与 `pxs-error`（`detail: { error, source: 'rig' | 'vfx' }`）。
- 句柄：`.rig`、`.vfxBank`、`.player`、`.controller`、`.frame`，方法 `play(actionId)`、`playIntent(intent, opts?)`、`setLoadout(loadout)`。
- 属性分组：URL `src`、`vfx-src`；状态 `action`、`direction`、`outfit`、`palette`；槽位 `weapon`、`hat`、`main-hand`、`off-hand`、`float-weapon`、`back`；显示 `scale`、`flip`、`paused`、`show-vfx`、`hair-mode`、`carry-mode`、`unified-outline`。初始化时缺省的 `main-hand`/`off-hand`/`float-weapon`/`back` 会跳过，不影响 `weapon` 和 `hat`；`weapon` 写入 `primaryWeaponSlot`，`hat` 写入 `headgear`。

### 原生 JavaScript：`loadRig` + 同步 `mountRig`

`mountRig(canvas, bundle, options?)` 同步将画布尺寸设为 `bundle.cell`、启用像素化缩放、启动 `RigController`（`paused: true` 时只画一帧），并返回 `{ player, controller, setScale, setFlip, destroy }`。已有的 JSON 对象可直接作为 `bundle` 传入，无需 `loadRig`。

```js
import { loadRig, mountRig } from 'pxs-gen';

const bundle = await loadRig('/rigs/side_chibi_64_mvp/rig.json');
const rig = mountRig(document.querySelector('canvas'), bundle, { scale: 4, action: 'attack_sword_1' });
rig.player.setLoadout({ hand_R: 'iron_sword', hand_L: 'silver_rapier', weapon_float: 'spirit_grimoire' });
// 卸载时调用 rig.destroy() 停止动画循环。
```

### React（`mountRig`）

```tsx
import { useEffect, useRef } from 'react';
import { loadRig, mountRig, type MountedRig } from 'pxs-gen';

export function CharacterCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let cancelled = false;
    let mounted: MountedRig | undefined;

    loadRig('/rigs/side_chibi_64_mvp/rig.json').then((bundle) => {
      if (!cancelled && canvasRef.current) {
        mounted = mountRig(canvasRef.current, bundle, { scale: 4, action: 'idle' });
      }
    });

    return () => {
      cancelled = true;
      mounted?.destroy();
    };
  }, []);

  return <canvas ref={canvasRef} />;
}
```

### Vue（`mountRig`）

```vue
<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { loadRig, mountRig, type MountedRig } from 'pxs-gen';

const canvasRef = ref<HTMLCanvasElement | null>(null);
let mounted: MountedRig | undefined;

onMounted(async () => {
  const bundle = await loadRig('/rigs/side_chibi_64_mvp/rig.json');
  if (canvasRef.value) {
    mounted = mountRig(canvasRef.value, bundle, { scale: 4, action: 'idle' });
  }
});

onBeforeUnmount(() => {
  mounted?.destroy();
});
</script>

<template>
  <canvas ref="canvasRef" />
</template>
```

### 无头模式：`createRigPlayer(bundle, options?)`

零 DOM 播放器，`renderFrame()` 返回 `RgbaSprite`（`{ width, height, rgba }`），用 `step(dtMs)` 推进时间，可在浏览器、Web Worker 和 Node.js 中运行。

```ts
import { createRigPlayer } from 'pxs-gen/runtime';

const player = createRigPlayer(bundle, {
  action: 'attack_sword_1',
  direction: 'R',
  loadout: { hand_R: 'iron_sword', hand_L: 'silver_rapier', weapon_float: 'spirit_grimoire' },
});

player.setHat(null).setPalette('ember'); // chainable setters return the player
player.step(100);                        // advance 100 ms
const sprite = player.renderFrame();     // { width, height, rgba }
```

## 视觉展示

**`side_chibi_64_mvp` 的 11 件武器**：同一角色身体承载 11 套武器装备组合。

![side_chibi_64_mvp 手持全部 11 件内置武器的武器矩阵](./docs/assets/mvp-11-weapons-matrix.png)

**`full_head` 服装抑制**：`paladin_helm_armor` 遮挡头发并抑制头饰绘制，但保留头饰选中状态。

![Character Studio 中 heroic_128_pilot 穿着 paladin_helm_armor 并显示头饰抑制提示](./docs/assets/studio-heroic-full-head.png)

**四足三槽位装备**：`quad_pet_64_shiba` 在无手插槽对应的槽位上同时装备。

![Character Studio 中 quad_pet_64_shiba 装备三个装备槽位](./docs/assets/studio-quadpet-3slot.png)

**四足八方向矩阵**：`quad_pet_64_shiba` 在全部八个方向上的效果。

![quad_pet_64_shiba 的八方向精灵矩阵](./docs/assets/quadpet-8dir-matrix.png)

**等距八方向展示**：Character Studio 中的 `studio_64_iso8`。

![Character Studio 展示 studio_64_iso8](./docs/assets/studio-iso8-showcase.png)

**战斗装备组合**：`hand_R`、`hand_L`、`weapon_float` 三件武器同时绘制。

![Character Studio 侧视战斗装备组合，同时装备三件武器](./docs/assets/studio-combat-loadout.png)

## 已发布角色目录与压缩

`rigs-manifest.json` 注册了 **8 套角色**（默认 `side_chibi_64_mvp`），`RIG_PROFILES` 定义了 **10 个 profile**：`side_chibi_64`、`chibi_32`、`chibi_32_iso8`、`cozy_48`、`cozy_48_iso8`、`studio_64`、`studio_64_iso8`、`heroic_128`、`heroic_128_iso8`、`quad_pet_64`。方向模式：`side2`（`R`/`L`）、`topdown4`（`S`/`E`/`N`/`W`）、`iso8` 与 `quad_iso8`（八方向，由五个规范方向镜像生成）。

| 角色 id | Profile | 图层数 | `rle-b64/1` 字节数 | 动作数 |
|---|---|---:|---:|---:|
| `side_chibi_64_mvp` | `side_chibi_64` | 704 | 782,465 | 33 |
| `cozy_48_pilot` | `cozy_48` | 101 | 72,031 | 1 |
| `studio_64_pilot` | `studio_64` | 101 | 117,328 | 1 |
| `cozy_48_iso8` | `cozy_48_iso8` | 167 | 118,018 | 1 |
| `studio_64_iso8` | `studio_64_iso8` | 167 | 182,116 | 1 |
| `chibi_32_iso8` | `chibi_32_iso8` | 167 | 88,519 | 1 |
| `heroic_128_pilot` | `heroic_128` | 125 | 255,627 | 1 |
| `quad_pet_64_shiba` | `quad_pet_64` | 168 | 149,300 | 1 |
| **合计** | **8 套角色 / 10 个 profile** | **1,700** | **1,765,404** | |

- **`side_chibi_64_mvp`：**服装 `adventurer_tunic`（默认）与 `mage_robe`；11 件武器（`iron_sword`、`crystal_staff`、`twin_dagger`、`knight_greatsword`、`hunter_bow`、`steel_halberd`、`silver_rapier`、`crescent_scythe`、`silver_whip`、`soul_lantern`，以及悬浮的 `spirit_grimoire`，其 `weaponClass: 'any'`、`grip: 'float'`）；无头饰（`hats: {}`）；21 个战斗动作均带显式 `taxonomy.requirements`。
- **其他装备说明：**`heroic_128_pilot` 有 `paladin_armor` 和 `paladin_helm_armor` 两套服装。`quad_pet_64_shiba` 的 `mini_pack` 挂在 `back` 插槽，`spirit_bell` 悬浮在 `weapon_float` 插槽，两者都在 `weapons` 表中。
- **VFX：**Character Studio 的 [`vfx-bank.json`](./packages/viewer/assets/vfx-bank.json) 包含 19 个 `rle-b64/1` VFX 资产。

### `rle-b64/1` 格式

`rle-b64/1` 是零依赖、同步的编解码格式：将调色板索引字节编码为 `[run 1..255, value]` 字节对的 base64 字符串，不依赖 `Buffer`、zlib 或 `CompressionStream`，浏览器和 Node.js 均可运行。解码与转码同时支持 `raw-b64/1`（索引字节直接做 base64），接口为 `decodeRigIndices`、`encodeRigIndices`、`transcodeRigBundle` 或 `pxs-gen rig transcode`。

全部 **1,700** 个内置图层都使用 `rle-b64/1`。字节列是 `rig stats` 报告的各 `rig.json` 文件大小（`bytes`），磁盘合计 **1,765,404 字节**，不是解压后的 RGBA 内存占用，也不是 npm 压缩包大小。

## 运行时架构与 API

非破坏式 `Z0–Z8` 合成保持基础层与服装层分离：`Z0` 背部附件、`Z1` `hair_back`、`Z2` `base_body`、`Z3` 服装、`Z4` `hair_bangs`、`Z5` `hair_top`、`Z6` 头饰/前景附件、`Z7` 手持武器，以及可选的 `Z8` 统一外轮廓。隐藏头发或装备不会挖空 `base_body` 像素。

### 包入口（`package.json` 的 `exports`）

| 导入标识符 | 导出内容 | 环境要求 |
|---|---|---|
| `pxs-gen`（根入口） | `pxs-gen/runtime` 全部导出，外加 `mountRig`、`definePxsRig`、`RigController`、`drawRigFrame` 与 Canvas 类型 | Node/SSR 可安全导入 |
| `pxs-gen/runtime` | `createRigPlayer`、`loadRig`、`loadVfxBank`、`resolveSlotSchema`、`evaluateActionAvailability`、合成/编解码/分类辅助函数与类型 | 可无头导入和运行 |
| `pxs-gen/render-canvas2d` | `mountRig`、`RigController`、`drawRigFrame`、`definePxsRig` 与 Canvas 类型 | 导入安全；仅浏览器调用 |

### 加载器与 `RigPlayer`

- `loadRig(input, init?, fetchImpl?)` 请求 URL 字符串或 `URL` 对象，检查 `schemaVersion === 'pxs-rig-character/1'`、必填字段（`id`、`profile`、`cell`、`viewport`、`actions`、`weapons`、`hats`、`outfits`、`telemetry`）和非空 `actions`；非 2xx 或结构错误会 reject 并给出 `Error`。
- `loadVfxBank(input, init?, fetchImpl?)` 检查 `schemaVersion === 'vfx-bank/1'`、`assets` 对象，以及每个 `vfx-asset/1` 条目的 `rle-b64/1` 图条。
- `createRigPlayer(bundle, options?)` 接收 `RigPlayerOptions`：`action`、`direction`、`outfit`、`loadout`、`weapon`、`hat`、`palette`、`hairMode`、`carryMode`、`unifiedOutline`、`vfxBank`、`showVfx`、`speed`。

| 方法分组 | 方法 |
|---|---|
| 播放 | `play(actionId)`（别名感知的直接切换，未知 id 抛错）、`playIntent(intent, opts?)`（优先已解锁，`attack` 不含 `cast`）、`step(dtMs)`、`renderFrame()` |
| 装备（链式） | `setSlot`、`setLoadout`（仅更新传入键的部分更新）、`setMainHand`、`setOffHand`、`setFloatWeapon`、`setBack`、`setWeapon`（写入 `primaryWeaponSlot`）、`setHat`（写入 `headgear`） |
| 外观 / VFX（链式） | `setDirection`、`setOutfit`、`setPalette`、`setHairMode`、`setCarryMode`、`setUnifiedOutline`、`setVfxBank`、`setShowVfx`、`setSpeed` |
| 自省查询 | `getState()`（`actionId`、`direction`、`frameIndex`、`frameCount`、`elapsedMs`、`finished`）、`getSlots()`（副本）、`getSchema()`、`getDirections()`、`getPalettes()`、`getAvailableActions()` |

`getAvailableActions()` 返回 `Record<string, { available, matchedBySlots, missingReason? }>`。

### `slotSchema` 与三武器并发

`resolveSlotSchema(bundle)` / `player.getSchema()` 返回角色包的 `slotSchema`（`sockets`、`equipmentSlots`、`primaryWeaponSlot`、`supportsSwappableHead`），未声明时返回五插槽人形回退结构。三套角色包显式声明了 `slotSchema`，其余五套使用人形回退结构。

| 角色包 | 插槽 `sockets` | 装备槽位 `equipmentSlots` | `primaryWeaponSlot` |
|---|---|---|---|
| `side_chibi_64_mvp`、`heroic_128_pilot` | `hand_R`、`hand_L`、`weapon_float`、`back`、`head_top` | `hand_R`、`hand_L`、`weapon_float`、`headgear`（`head_top`）、`back` | `'hand_R'` |
| `quad_pet_64_shiba` | `weapon_float`、`back`、`head_top` | `weapon_float`、`back`、`headgear` | `'weapon_float'` |

- **三武器并发：**`hand_R`、`hand_L` 与 `weapon_float` 按各自插槽位姿同时合成，三件武器可同时绘制。
- **双手武器规则：**`hand_R` 中的 `2h` 武器清空标记 `reservedByTwoHand` 的槽位（`hand_L`），不影响 `weapon_float`；`hand_L` 中的 `2h` 装备、或在 `hand_R` 持有 `2h` 时向 `hand_L` 放入装备，都会清空 `hand_R`。

### DNF 战斗可用性

`ActionSlotRequirement` 是析取范式（DNF）：装备槽位条件的外层 OR、内层 AND。第一个全部满足的内层子句列表生效，并提供 `matchedBySlots`。

- **判定顺序：**显式 `taxonomy.requirements` 优先，否则由 `inferActionRequirements` 按动作分类与武器类别推导；无需求的动作一律可用。
- **API：**`evaluateActionAvailability(bundle, loadout)` 返回 `{ unlocked: [{ id, matchedBySlots }], locked: [{ id, missingReason }] }`。`playIntent` 优先选匹配的已解锁候选（全部锁定时才回退到匹配的被锁定候选）；`play(actionId)` 直接切换、不做可用性拦截，按钮状态请自行查询。

### `full_head` 抑制

带 `coverage: 'full_head'` 的服装（如 `paladin_helm_armor`）默认 `headOcclude: 'full'`、`suppressesHeadgear: true`：不在 `neckY` 处裁切、遮挡头发、抑制头饰（如 `paladin_circlet`）绘制但保留已选头饰 id；设 `suppressesHeadgear: false` 可关闭。内置头饰只用 `hairMode` `'hat'` 或 `'accessory'`；`'helmet'` 仍可被旧角色包和槽位覆盖数据解码，但 Slot Editor 无对应按钮。

### VFX Bank

- **格式：**`vfx-bank/1` JSON，`assets` 表存放 `vfx-asset/1` 条目（`rle-b64/1` 图条、`frameDurationMs`、`cell`、`loop`、调色板与 LUT）。
- **接入方式：**用 `loadVfxBank` 加载，通过 `createRigPlayer(bundle, { vfxBank, showVfx })`、`player.setVfxBank` / `setShowVfx`、`mountRig(canvas, bundle, { vfxBank })` 或 `<pxs-rig vfx-src="..." show-vfx="true">` 传入。
- **绑定与默认值：**绑定取自 `action.taxonomy.vfxRefs`（若槽位覆盖中有 `vfx[actionId]` 则优先）；`pxs-gen/runtime` 导出 `resolveActiveVfx`。`showVfx` 默认为 `bundle.showVfx ?? true`。

## Character Studio Viewer

运行 `npx -y @pxs-gen/cli preview`（全局安装 CLI 后可直接运行 `pxs-gen preview`），默认端口 `4173`，绑定回环地址 `127.0.0.1`。

- **八角色切换器**由 `rigs-manifest.json` 驱动（默认 `side_chibi_64_mvp`）；动作浏览器覆盖五个分类（社交折叠，战斗按武器类别与连招分组）。
- **槽位驱动的战斗装备：**Combat Loadout Bar 与 Wardrobe 同步，默认只显示带槽位徽标（`R`、`R+L`、`Float`、`Unarmed`）的已解锁战斗动作，折叠抽屉列出被锁定动作及 `missingReason`；换装导致当前动作被锁定时自动切到第一个已解锁战斗动作（回退顺序：已解锁 `attack_unarmed` → 已解锁 `idle`）；`hand_R` 的 `2h` 武器禁用副手选择。
- **方向与调色板：**按动作的方向模式（`side2` 带 `Flip L`、`topdown4` 的 `S`/`E`/`N`/`W`、`iso8`/`quad_iso8` 八方向），以及支持搜索的 LUT 色板（`original`、`ember`、`frost`、`forest`）。
- **Wardrobe / Palette / Slot Editor 标签页**（支持 `?tab=palette`、`?tab=slots` 深链）：按 `slotSchema.equipmentSlots` 和 `compatibleSlots` 动态分组，`none`（仅 Base）服装选项，统一外轮廓开关；`full_head` 抑制提示下保留已选头饰，无头饰角色隐藏头饰控件。
- **槽位校准：**可用槽位装备选择器；仅在含 `hand_R`/`hand_L` 时提供 `Hair top`；发型遮挡仅 `Hat`/`Accessory`；携带方式仅在有 `hand_R` 时显示；pivot/scale/slot-base/逐帧参数在 Advanced 区域。
- **URL 状态同步**覆盖角色、动作、各装备槽位、服装、调色板、缩放/视图与当前标签页（读取时 `mainHand` 优先于 `weapon`；`back=0` 隐藏 `hair_back` 而非 `back` 装备槽位）。
- **默认只读：**`/api/slots` 返回 `403 VIEWER_SLOTS_READ_ONLY`；在 `127.0.0.1` 传 `--slots-file <path>` 启用经过检查的 `GET`/`PUT` 持久化。
- **VFX 图库与按动作绑定器**覆盖 19 个内置 VFX 资产。

## CLI

纯 PXS-Rig CLI：npm 包 `@pxs-gen/cli`，二进制名 `pxs-gen`。通过 `npx -y @pxs-gen/cli <command>` 运行，或 `npm install -g @pxs-gen/cli` 后运行 `pxs-gen <command>`。

| 命令 | 参数 |
|---|---|
| `preview` | `--port <n>`（默认 `4173`）、`--dist <dir>`、`--slots-file <path>` |
| `ref` | `--list-profiles`；`--action <file> [--profile <id>] [--dir <dir>] --out <dir>`；`--id <id> --profile <id> [--dir <dir>] --out <dir>` |
| `extract` | `--input <file> --profile <id> [--layout <1x4\|2x4>] --out <dir> [--preserve-air-lift] [--auto-pitch] [--dir <dir>]` |
| `rig compile` | `--config <file> --out <file>`（输出不能与配置同路径；写出 `rle-b64/1`） |
| `rig stats` | `<file>`（以 JSON 输出 `layerCount`、`codecs`、`directions`、`actions`、`bytes`） |
| `rig transcode` | `<file> --codec <rle-b64/1\|raw-b64/1> --out <file>`（输出不能与输入同路径） |
| `export <dir\|rig.json>` | `--out <dir>`，可选 `--formats`、`--actions`、`--scale 1\|2\|4`、`--padding 0..16`、`--facing e\|w`、`--hide-equipment`、`--bg transparent\|#rrggbb`、`--extension`、`--slots-file`、`--outfit <id\|none>` |

- **`ref --list-profiles`：**列出全部十个 `RIG_PROFILES` id。
- **`ref --action <file>`：**对除 `quad_pet_64` 外的 profile 调用 `emitAction`（`--profile` 默认取 `action.profile`）。`1x4` profile（`side_chibi_64`、`heroic_128`、`heroic_128_iso8`）需 4 个关键帧；`2x4` profile（`chibi_32`、`chibi_32_iso8`、`cozy_48`、`cozy_48_iso8`、`studio_64`、`studio_64_iso8`）需 8 个。
- **`ref --id <id>`：**仅接受 `SIDE_CHIBI_64_ACTION_PRESETS` 的 id 且必须带 `--profile`。`--dir` 默认取 `action.direction` 或 `R`，接受 profile 方向码与 `R`/`S`/`E`/`N`。`quad_pet_64` 卡片请用内部 `packages/workspace` 的 `composeActionCard` 或 NB3 skill 子模块。
- **`export` 格式：**`png`、`gif`、`frames`、`aseprite`、`texturepacker`、`godot`、`indexed`、`lut`、`manifest`、`zip`。默认 `indexed,lut`；Aseprite、TexturePacker、Godot 同时输出 PNG。

## 包结构

两个 npm 包按锁步版本发布；`packages/*` 模块是内部构建输入。

| 包 | 内容 |
|---|---|
| `pxs-gen` | `dist/` 下的库代码，导出 `.`（`pxs-gen`）、`./runtime`（`pxs-gen/runtime`）、`./render-canvas2d`（`pxs-gen/render-canvas2d`）。 |
| `@pxs-gen/cli` | `pxs-gen` CLI 二进制与静态 Character Studio Viewer 资源（内置 workspace 与 viewer 模块）。 |

带 import map 和编解码对比的独立八角色浏览器示例：[`examples/rig-canvas2d/`](./examples/rig-canvas2d/)。

## 开发

Node.js 版本要求见 [`package.json`](./package.json) 的 `engines.node` 字段。

```bash
npm install
npm run typecheck
npm run build
npm run build:packages
npm test
```

- `npm run build` 输出到 `dist/`；`npm run build:packages` 在 `dist-packages/cli` 下暂存 `@pxs-gen/cli`。在仓库根目录与 `dist-packages/cli` 分别运行 `npm pack --dry-run` 可查看发布压缩包内容。
- 发布脚本：`npm run release:publish`（npm OIDC Trusted Publishing 锁步发布）与 `npm run release:bootstrap`（首次本地发布）。CI 运行 `npm run typecheck`、`npm run build` 与 `npm test`。
- `skills/nb3-pixel-character-craft` 是可选的只读 git 子模块，提供 CC0 人偶与起始模板（发射器/提取器为 MIT 移植）；核心包与 CLI 不依赖它即可构建运行。拉取命令：`git clone --recurse-submodules` 或 `git submodule update --init --recursive`。

## 许可

双许可：代码、工具、Viewer 与文档采用 MIT；原创美术资产、人偶与示例精灵采用 CC0 1.0 Universal。详见 [LICENSE](./LICENSE)。
