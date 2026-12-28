# 文档索引

本文档按 Diátaxis 结构组织，每个页面只承担一种阅读目的。

阅读英文版本：[English](../README.md)。

## 最快上手

如果使用 Antigravity，建议直接阅读《[Antigravity 插件](./antigravity-plugin.md)》，安装插件后即可在 PXS Studio 中创建、预览并通过一句提示词接入角色。

## 教程

不使用 Antigravity，从零搭建一个可运行的浏览器页面。

- 《[快速开始](./getting-started.md)》依次演示安装 `pxs-gen`、导出内置模板、检查角色包、使用 `<pxs-rig>` 渲染、切换调色板以及在 Character Studio 中预览。

## 操作指南

用直接的步骤完成具体任务。

- 《[Antigravity 插件](./antigravity-plugin.md)》说明如何安装 AGY 插件、选择 4 个技能、使用支持 `slotOverrides` 直接写回的 6 工具 Pixel Atelier v2 PXS Studio MCP App，以及在无宿主时使用 CLI 回退。
- 《[项目接入](./integration.md)》说明如何嵌入 `<pxs-rig>`、在 TSX 中引入类型定义，以及如何在原生 JavaScript、React、Next.js、Vue、Node.js、Phaser、PixiJS 和游戏循环中挂载角色。
- 《[Character Studio](./character-studio.md)》说明如何启动由 `packages/studio/` 统一构建的 Pixel Atelier v2 回环预览服务器、加载本地 `.pxsrig` 文件、使用 `--slots-file` 校准插槽、复制集成代码片段，以及导出无端口 HTML 预览。

## 参考文档

查询准确契约、参数、表格与内置资产。

- 《[运行时 API](./runtime-api.md)》记录 3 个包入口、加载器、`createRigPlayer`、`mountRig`、`RigController`、`drawRigFrame`、`<pxs-rig>` 的 19 个 HTML 特性、实例属性、方法与事件、`resolveSlotSchema`、`evaluateActionAvailability` 以及 `PROFILE_DIRECTIONS`。
- 《[CLI 参考](./cli-reference.md)》记录 `@pxs-gen/cli`（`pxs-gen`）的全部命令、参数、退出码和 10 种导出格式。
- 《[内置目录](./catalog.md)》记录 8 套内置角色、10 个 `RIG_PROFILES`、`side_chibi_64_mvp` 的 14 个动作、19 个 VFX 资产、4 种四足物种，以及重新计算统计值的命令。

## 原理说明

理解 `pxs-gen` 的设计原因与取舍。

- 《[架构说明](./architecture.md)》解释 `complete` 与 `layered` 的 `Z0` 至 `Z8` 合成方式、`rle-b64/1` 与 `raw-b64/1`、`slotSchema` 与 `full_head` 抑制、`MountKind` 与 VFX 绑定、`pnpm` v12 构建与发布流程，以及已规划的路线图条目。

## 现行规范

工程契约见[现行规范索引](../../.agents/specs/README.md)。

面向 AI Agent 的文档、技能、规范与 MCP Studio 工具索引见 [llms.txt](../../llms.txt)。
