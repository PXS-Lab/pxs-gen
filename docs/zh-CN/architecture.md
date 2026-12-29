# 架构说明

本页解释 `pxs-gen` 的核心设计取舍，包括合成模式、索引压缩、插槽模式与头饰抑制、VFX 绑定、单仓构建与发布流程，以及后续规划。

## `complete` 与 `layered` 合成模式

在像素动画中，如果用独立服装层去覆盖扭转的身体轮廓，哪怕只有 1 像素偏差，也会让头发、肩膀或肢体像素从衣服边缘漏出。

`pxs-gen` 因此将 `composition: 'complete'` 设为 9 套内置角色和 `rig pack` 的默认模式。该模式下每帧装扮直接保存完整的 24 色角色轮廓，并省略 `hairLayers`。当 `outfitComposition(outfitInfo) === 'complete'` 且对应帧存在时，合成器会跳过 `hair_back`、`base_body`、`hair_bangs` 和 `hair_top`，实现零重影播放，同时保留动态调色板 LUT、装备挂载与 VFX。

自定义角色包仍可使用兼容旧版的 `composition: 'layered'` 模式，按 `DEFAULT_Z_ORDER` 分层绘制。

1. `Z0`（`back`）：背部饰品与置于后层的武器。
2. `Z1`（`hair_back`）：后发图条。
3. `Z2`（`base_body`）：完整基础素体轮廓。
4. `Z3`（`outfit`）：服装覆盖层。
5. `Z4`（`hair_bangs`）：前刘海。
6. `Z5`（`hair_top`）：头顶发量。
7. `Z6`（`front`）：头饰与前景挂件。
8. `Z7`：绘制于前景之上的手持武器。
9. `Z8`（`outline`）：可选的统一外轮廓通道。

同时保留两种模式，既能让新生成的角色免受重影困扰，也能继续运行旧版手工分层素材。

## `rle-b64/1` 与 `raw-b64/1` 编码

所有角色帧和装备精灵都保存调色板索引而非烘焙后的 RGBA 像素。索引表示让 `original`、`ember`、`frost`、`forest` 四套 LUT 可以实时换色，而无需复制图片资源。

由于像素精灵包含大段透明背景和纯色块，`pxs-gen` 默认采用 `rle-b64/1`。它以零依赖方式把索引编码为同步的 `[run 1..255, value]` 字节对并转为 base64。另一种 `raw-b64/1` 编码把未压缩的调色板字节直接转为 base64，便于调试或与其他工具对接。两种编码之间可通过 `transcodeRigBundle` 或 `pxs-gen rig transcode` 互相转换。

## `slotSchema` 与 `full_head` 抑制

不同体型拥有不同的挂载点。悬浮法书型 Q 版角色需要 `weapon_float`，而四足宠物只有 `weapon_float`、`back` 和 `head_top`，没有手部插槽。

每个角色包都显式声明 `slotSchema`，列出 `sockets`、`equipmentSlots` 和 `primaryWeaponSlot`。省略 `slotSchema` 的自定义角色包会通过 `resolveSlotSchema` 回退到 5 插槽人形 `LEGACY_SLOT_SCHEMA`。运行时播放器、Character Studio Wardrobe、Combat Loadout Bar 和 Slot Editor 共用这一定义，因此缺失插槽会自动隐藏。

双手（`2h`）武器遵守严格的互斥规则：在 `hand_R` 装备 `2h` 物品会清空 `reservedByTwoHand` 插槽；给 `hand_L` 装备物品时，若新物品或当前 `hand_R` 为 `2h`，则会清空 `hand_R`。悬浮武器 `weapon_float` 不受双手规则影响。

全头覆盖盔甲采用非破坏性隐藏策略。声明 `coverage: 'full_head'` 的装扮（例如 `heroic_128_pilot` 的 `paladin_helm_armor`）默认设置 `headOcclude: 'full'` 与 `suppressesHeadgear: true`。合成器会隐藏当前头饰，Studio 显示抑制提示，但不会删除 `loadout.headgear`。切回 `body` 装扮或 `none` 后，原先选中的头饰会自动恢复显示。

![PXS Studio 中 heroic_128_pilot 穿戴圣骑士全盔甲并抑制常规头饰槽位](../assets/studio-workbench-fullhead-zh.png)

## `MountKind` 与 VFX 绑定

每件装备都声明 `MountKind`（`'weapon_grip'`、`'weapon_float'`、`'headwear'` 或 `'back'`），以便合成器和导出器确定相对于帧插槽的锚定与朝向方式。

VFX 叠加层与角色帧解耦。动作通过 `taxonomy.vfxRefs` 引用共享的 `vfx-bank/1` 文件；`vfx[actionId]` 覆盖配置优先于角色包默认值，`showVfx` 默认值为 `bundle.showVfx ?? true`。独立存放 VFX 库让 19 组动画能够复用于所有角色而不增加单个角色包体积，也让对话内嵌卡片（`pxs_preview_rig`）可以剔除 VFX 库以保持体积精简。

## 单仓包结构与 `pnpm` v12 构建流程

本仓库使用 `pnpm` v12（`pnpm-workspace.yaml` 与 `pnpm-lock.yaml`）管理内部包，并锁步发布两个 npm 包。

- `pxs-gen`（根包）通过 `pnpm run build` 将 `packages/index.ts`、`packages/runtime/src/**/*.ts` 和 `packages/render-canvas2d/src/**/*.ts` 编译到 `dist/`。
- `@pxs-gen/cli` 通过 `pnpm run build:packages` 将编译后的 `pipeline`、`studio`（排除浏览器 UI 源码以避免进入 Node `tsc` 产物）与 `cli` 模块，以及规范的 `dist/rigs/`、单一 `dist/vfx/vfx-bank.json`、`dist/mannequins/` 和 `dist/studio/` HTML 目标产物暂存到 `dist-packages/cli`。

`scripts/build-studio.ts` 从 `packages/studio/` 构建两套目标产物。

1. 默认模式（`pnpm run build:studio`）将 `packages/studio/**` 打包为零运行时依赖的 stdio MCP 服务 `scripts/pxs-mcp-studio.mjs`，仅导入 `node:` 内置模块，确保 AGY 插件无需安装 `node_modules` 即可直接由 Node.js 启动。构建拆分会将工作台代码和 `vfx-bank.json` 从 `preview-card.html` 中剔除，不在 `studio.html` 中混入 CLI HTTP 逻辑，并暴露 6 个工具（`pxs_preview_rig`、`pxs_open_studio`、`pxs_view_rig_file`、`pxs_read_rig`、`pxs_list_rigs` 与 `pxs_save_rig_overrides`）。
2. CLI 产物模式（`node scripts/build-studio.ts --cli-dist`，由 `pnpm run build` 调用）生成被 git 忽略的 `packages/studio/dist/cli-studio.html` 和 `packages/studio/dist/standalone-template.html`。CLI `pxs-gen preview`（包括 `127.0.0.1` 回环 HTTP 服务器与无端口 `--out-html`）均渲染这套统一的 Pixel Atelier v2 界面。

旧版独立 Viewer 包与旧版 CLI HTML 渲染器已退役，去除了重复的角色 JSON 拷贝（9 套内置角色总体积 `1.19 MB`，此前 8 套双份拷贝为 `2.22 MB`），并将所有预览入口收敛至 `packages/studio/`。工作区直接写回逻辑位于 `packages/studio/src/slot-overrides-io.ts`，包含工作区路径约束、`O_NOFOLLOW`、大小上限（`64 KiB`、`1 MiB`、`10 MiB`）和 SHA-256 乐观并发控制。

发布脚本 `scripts/release-version.ts` 会锁步更新 `package.json` 和 `.antigravity-plugin/plugin.json`。正式发布使用 `pnpm run release:publish`（基于 npm OIDC Trusted Publishing，先发布 `pxs-gen`，再发布 `@pxs-gen/cli`），本地首次发布使用 `pnpm run release:bootstrap`。

## 路线图

以下两项计划中的能力尚未在当前版本发布。

- v0.2 武器烘焙皮肤与动作包（`I-000137`）。
- v2 独立可替换头部管线（`I-000131`）。
