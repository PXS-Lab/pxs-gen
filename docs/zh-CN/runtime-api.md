# 运行时 API

本参考文档描述 `pxs-gen`、`pxs-gen/runtime` 和 `pxs-gen/render-canvas2d` 的公开导出。这三个入口都可以在 Node.js 和 SSR 中安全导入，只有调用 `mountRig` 或 `definePxsRig` 时才需要浏览器 DOM 全局对象。

## 包入口

| 导入标识符 | 目标路径 | 导出内容 | 运行环境 |
| --- | --- | --- | --- |
| `pxs-gen` | `./dist/index.js` | `pxs-gen/runtime` 全部导出，加上 `RigController`、`definePxsRig`、`drawRigFrame`、`mountRig` 与 Canvas 类型 | Node.js 和 SSR 安全导入 |
| `pxs-gen/runtime` | `./dist/runtime/src/index.js` | `loadRig`、`loadVfxBank`、`createRigPlayer`、`resolveSlotSchema`、`evaluateActionAvailability`、`inferActionRequirements`、`inferActionTaxonomy`、`resolveActionId`、`listActionsByCategory`、`getComboChain`、`resolveActiveVfx`、合成器函数、编解码函数和运行时类型 | 零 DOM 无头运行时 |
| `pxs-gen/render-canvas2d` | `./dist/render-canvas2d/src/index.js` | `drawRigFrame`、`mountRig`、`RigController`、`definePxsRig`、Canvas 类型、`PxsRigElement`、`PxsRigElementAttributes` 与 `PxsRigIntrinsicElements`（扩充 `HTMLElementTagNameMap['pxs-rig']`） | 仅限浏览器调用 |

内部工作区包（`packages/workspace`、`packages/viewer`、`packages/cli`、`packages/mcp-studio`）不是 `pxs-gen` 的公开子路径导出。

## 加载器

两个加载器都接受 `input: string | URL`、可选 `init?: RequestInit` 和可选 `fetchImpl?: typeof fetch`（默认使用全局 `fetch`）。无论文件扩展名或 `Content-Type` 为何，都会按 JSON 解析响应体，因此 `.pxsrig`、`.json` 和 `.rig.json` 的加载行为完全一致。

- `loadRig(input, init?, fetchImpl?): Promise<RigCharacterBundle>` 校验 `schemaVersion === 'pxs-rig-character/1'`、非空字符串 `id` 与 `profile`、正有限数 `cell`、`viewport` / `actions` / `weapons` / `hats` / `outfits` / `telemetry` 对象以及非空 `actions`。
- `loadVfxBank(input, init?, fetchImpl?): Promise<VfxBank>` 校验 `schemaVersion === 'vfx-bank/1'` 和 `assets` 对象，并检查每个条目满足 `vfx-asset/1` 与 `strip.codec === 'rle-b64/1'`。深度图条校验与 RLE 解码在 `resolveActiveVfx` 首次使用时执行。

响应状态非 `ok` 时抛出 `failed to load <label> from <url>: HTTP <status>`；JSON 无效时抛出 `failed to parse <label> JSON from <url>: <reason>`。

## `createRigPlayer`

`createRigPlayer(bundle, options?: RigPlayerOptions): RigPlayer` 在 `pxs-rig-character/1` 角色包上创建零 DOM 播放器。若 `bundle.profile` 不在 `PROFILE_DIRECTIONS` 中，会抛出 `unsupported rig profile: "<profile>"`。

### `RigPlayerOptions`

| 字段 | 类型 | 默认值 |
| --- | --- | --- |
| `action` | `string` | 若存在 `'idle'` 则选 `'idle'`，否则选 `bundle.actions` 的首个键 |
| `direction` | `string` | `PROFILE_DIRECTIONS[bundle.profile].canonical[0]` |
| `outfit` | `string \| null` | `bundle.defaultOutfit ?? null` |
| `loadout` | `EquipmentSlotLoadout` | `{}` |
| `weapon` | `string \| null` | `null` |
| `hat` | `string \| null` | `null` |
| `palette` | `string` | `'original'` |
| `hairMode` | `HairOcclusionMode \| null` | `null` |
| `carryMode` | `WeaponCarryMode \| null` | `null` |
| `unifiedOutline` | `boolean` | `false` |
| `vfxBank` | `VfxBank` | `undefined` |
| `showVfx` | `boolean` | `bundle.showVfx ?? true` |
| `speed` | `number` | `1`（必须为正有限数） |
| `slotOverrides` | `SlotOverrides` | `bundle.slotOverrides` |

### `RigPlayer` 方法

所有 setter 方法返回同一个 `RigPlayer` 实例以支持链式调用；`play` 和 `playIntent` 返回 `void`。

| 分组 | 方法 | 行为 |
| --- | --- | --- |
| 播放 | `play(actionId)` | 切换至 `actionId` 并重置帧计时。 |
| 播放 | `playIntent(intent, opts?)` | 解析匹配动作，优先选择 `evaluateActionAvailability` 返回的已解锁动作。 |
| 播放 | `step(dtMs)` | 推进 `dtMs` 毫秒并返回 `RigRenderState`（`actionId`、`direction`、`frameIndex`、`frameCount`、`elapsedMs`、`finished`）。 |
| 播放 | `renderFrame()` | 合成并返回当前 `RgbaSprite`（`{ width, height, rgba }`）。 |
| 播放 | `setSpeed(speed)` | 设置播放速度倍率；非正有限数时抛出 `RangeError`。 |
| 装备 | `setSlot(slotId, itemId)` | 为声明的 `equipmentSlots` 插槽赋值或清空，并执行双手武器互斥规则。 |
| 装备 | `setLoadout(loadout)` | 先校验全部键名，再原子性地应用部分插槽更新。 |
| 装备 | `setMainHand(id)` | `setSlot('hand_R', id)` 的别名，同时清除 `legacyCarryItemId`。 |
| 装备 | `setOffHand(id)` | `setSlot('hand_L', id)` 的别名。 |
| 装备 | `setFloatWeapon(id)` | `setSlot('weapon_float', id)` 的别名。 |
| 装备 | `setBack(id)` | `setSlot('back', id)` 的别名。 |
| 装备 | `setWeapon(id)` | 赋值给 `slotSchema.primaryWeaponSlot`（或 `hand_R` / `weapon_float`），在 `hand_R` 上启用旧版携带重映射。 |
| 装备 | `setHat(id)` | 赋值给 `headgear`。 |
| 外观 | `setDirection(direction)` | 选择 `PROFILE_DIRECTIONS` 中的方向代码。 |
| 外观 | `setOutfit(outfitId)` | 选择装扮 ID，或传 `null` 显示基础素体。 |
| 外观 | `setPalette(preset)` | 选择 `'original'`、`'ember'`、`'frost'` 或 `'forest'`。 |
| 外观 | `setHairMode(mode)` | 设置 `'hat'`、`'accessory'`、`'helmet'` 或 `null`。 |
| 外观 | `setCarryMode(mode)` | 设置 `'float'`、`'back'`、`'hand'` 或 `null`。 |
| 外观 | `setUnifiedOutline(on)` | 开启或关闭统一外轮廓绘制。 |
| VFX | `setVfxBank(bank)` | 绑定或清除 `VfxBank`。 |
| VFX | `setShowVfx(on)` | 开启或关闭 VFX 合成。 |
| 自省 | `getState()` | 在不推进时间的情况下返回当前 `RigRenderState`。 |
| 自省 | `getSlots()` | 返回当前 `EquipmentSlotLoadout` 的浅拷贝。 |
| 自省 | `getSchema()` | 返回解析后的 `BundleSlotSchema`。 |
| 自省 | `getDirections()` | 返回 `directions.codes` 的拷贝。 |
| 自省 | `getPalettes()` | 返回 `['original', 'ember', 'frost', 'forest']`。 |
| 自省 | `getAvailableActions()` | 返回基于 `evaluateActionAvailability` 生成的 `Record<string, ActionAvailability>`。 |

## Canvas 2D 适配器

### `drawRigFrame`

`drawRigFrame(ctx, frame, { x = 0, y = 0, flip = false } = {})` 通过 `createImageData` 和 `putImageData` 将 `RgbaSprite` 绘制到 2D 画布上下文，不会清除帧矩形之外的像素。

### `RigController`

`new RigController(options: RigControllerOptions)` 创建 `this.player = createRigPlayer(options.bundle, options)` 并管理帧调度。`RigControllerOptions` 继承 `RigPlayerOptions`，新增必填 `bundle`、可选 `paused`（默认 `false`）、可选 `onFrame(frame, state)` 和可选 `scheduler`（`requestAnimationFrame` 与 `cancelAnimationFrame`）。公开成员包括 `player`、`running`、`paused`、`start()`、`stop()`、`setPaused(paused)` 和 `frame(timestamp)`。

### `mountRig`

`mountRig(canvas, bundle, options?: MountRigOptions): MountedRig` 同步挂载且不发起网络请求。`MountRigOptions` 继承 `Omit<RigControllerOptions, 'bundle'>`，增加 `scale`（默认 `1`）与 `flip`（默认 `false`）。它会把 `canvas.width` 和 `canvas.height` 设为 `bundle.cell`，设置 `imageRendering: 'pixelated'`，按 `scale` 缩放 CSS 尺寸，然后启动控制器（若 `paused: true` 则只绘制一帧）。返回 `{ player, controller, setScale(scale), setFlip(flip), destroy() }`。

## `<pxs-rig>` 自定义元素

调用一次 `definePxsRig()` 注册 `<pxs-rig>`；首次注册返回 `true`，已注册时返回 `false`。

### 19 个受监听属性

| 属性 | 映射行为 | 说明 |
| --- | --- | --- |
| `src` | `loadRig(src, { signal })` | 变更或断连时中止旧请求。空 `src` 不会清除已有 `.rig`。 |
| `vfx-src` | `loadVfxBank(src, { signal })` | 渲染校验失败时恢复原 VFX 库。 |
| `action` | `player.play(value)` | 非 `null` 时应用。 |
| `direction` | `player.setDirection(value)` | 移除时回退为默认规范方向。 |
| `outfit` | `player.setOutfit(value)` | 空串或移除时设为 `null`。 |
| `weapon` | `player.setWeapon(value)` | 控制器初始化时早于 `main-hand` 执行。 |
| `hat` | `player.setHat(value)` | 空串或移除时设为 `null`。 |
| `main-hand` | `player.setMainHand(value)` | 初始化缺省时跳过以保留 `weapon` 效果；存在时覆盖 `hand_R`。 |
| `off-hand` | `player.setOffHand(value)` | 初始化缺省时跳过。 |
| `float-weapon` | `player.setFloatWeapon(value)` | 初始化缺省时跳过。 |
| `back` | `player.setBack(value)` | 初始化缺省时跳过。 |
| `palette` | `player.setPalette(value)` | 缺省时为 `'original'`。 |
| `scale` | CSS 显示倍率 | 默认 `1`；非有限数或 `<= 0` 抛出 `RangeError`。 |
| `flip` | 水平翻转 | 除 `null`、`'false'`、`'0'` 外为 `true`。 |
| `paused` | `controller.setPaused(on)` | 除 `null`、`'false'`、`'0'` 外为 `true`。 |
| `show-vfx` | `player.setShowVfx(on)` | `'false'` 或 `'0'` 关闭，`null` 恢复角色包默认值。 |
| `hair-mode` | `player.setHairMode(mode)` | `'hat'`、`'accessory'`、`'helmet'` 或 `null`。 |
| `carry-mode` | `player.setCarryMode(mode)` | `'float'`、`'back'`、`'hand'` 或 `null`。 |
| `unified-outline` | `player.setUnifiedOutline(on)` | 除 `null`、`'false'`、`'0'` 外为 `true`。 |

创建控制器时，属性按以下顺序回放：`action`、`direction`、`outfit`、`weapon`、`hat`、`main-hand`、`off-hand`、`float-weapon`、`back`、`palette`、`hair-mode`、`carry-mode`、`unified-outline`。

### 属性、方法与事件

- 属性：`rig`（连接状态下赋值执行原子切换）、`vfxBank`、`showVfx`，以及只读的 `controller`、`player` 和 `frame`。
- 方法：`play(actionId)`、`playIntent(intent, opts?)` 和 `setLoadout(loadout)`。暂停状态下调用会立即重绘。
- 事件：`pxs-load`（`detail: { rig, vfxBank }`）与 `pxs-error`（`detail: { error, source: 'rig' | 'vfx' }`）。两者均为不冒泡、不穿透 Shadow DOM 的 `CustomEvent`。

## 插槽模式与动作可用性辅助函数

- `resolveSlotSchema(bundle)` 返回显式声明的 `bundle.slotSchema`，未声明时回退为 5 插槽人形 `LEGACY_SLOT_SCHEMA`。
- `evaluateActionAvailability(bundle, loadout)` 是模块级纯函数（不是 `RigPlayer` 方法），返回 `{ unlocked, locked }`，其中 `unlocked` 元素为 `{ id, matchedBySlots }`，`locked` 元素为 `{ id, missingReason }`。条件来自 `action.taxonomy.requirements` 或默认推导规则。
- `inferActionRequirements(actionId, taxonomy)` 返回战斗动作推导出的插槽需求。
- `resolveActionId(bundle, idOrAlias)` 依次匹配精确动作 ID、`LEGACY_ACTION_ALIASES`、分类 `canonicalId` 和分类别名。
- `getComboChain(bundle, actionId)` 返回角色包中存在且按 `combo.step` 排序的连招动作 ID 列表。

## `PROFILE_DIRECTIONS`

`createRigPlayer` 仅接受位于 `PROFILE_DIRECTIONS` 中的 profile。

| Profile | `codes` | `canonical` | 镜像方向（`to` 源自 `from`） |
| --- | --- | --- | --- |
| `side_chibi_64` | `R`, `L` | `R` | `L` 源自 `R` |
| `cozy_48` | `S`, `E`, `N`, `W` | `S`, `E`, `N` | `W` 源自 `E` |
| `cozy_48_iso8` | `S`, `SE`, `E`, `NE`, `N`, `NW`, `W`, `SW` | `S`, `SE`, `E`, `NE`, `N` | `SW` 源自 `SE`，`W` 源自 `E`，`NW` 源自 `NE` |
| `studio_64` | `S`, `E`, `N`, `W` | `S`, `E`, `N` | `W` 源自 `E` |
| `studio_64_iso8` | `S`, `SE`, `E`, `NE`, `N`, `NW`, `W`, `SW` | `S`, `SE`, `E`, `NE`, `N` | `SW` 源自 `SE`，`W` 源自 `E`，`NW` 源自 `NE` |
| `chibi_32` | `S`, `E`, `N`, `W` | `S`, `E`, `N` | `W` 源自 `E` |
| `chibi_32_iso8` | `S`, `SE`, `E`, `NE`, `N`, `NW`, `W`, `SW` | `S`, `SE`, `E`, `NE`, `N` | `SW` 源自 `SE`，`W` 源自 `E`，`NW` 源自 `NE` |
| `heroic_128` | `S`, `E`, `N`, `W` | `S`, `E`, `N` | `W` 源自 `E` |
| `heroic_128_iso8` | `S`, `SE`, `E`, `NE`, `N`, `NW`, `W`, `SW` | `S`, `SE`, `E`, `NE`, `N` | `SW` 源自 `SE`，`W` 源自 `E`，`NW` 源自 `NE` |
| `quad_pet_64` | `S`, `SE`, `E`, `NE`, `N`, `NW`, `W`, `SW` | `S`, `SE`, `E`, `NE`, `N` | `SW` 源自 `SE`，`W` 源自 `E`，`NW` 源自 `NE` |
