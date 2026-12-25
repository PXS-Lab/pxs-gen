# pxs-gen

<p align="center">
  <strong>简体中文</strong> | <a href="./README.md">English</a>
</p>

`pxs-gen` 提供像素角色骨架（`PXS-Rig`）以及适用于浏览器和 Node.js 的运行时。仓库内置 8 套 24 色完整皮肤角色，支持零重影播放，并兼容多层合成、多槽位装备、调色板 LUT 与 VFX。

![Character Studio 展示 side_chibi_64_mvp 施法与 Spirit Grimoire](./docs/assets/studio-complete-showcase.png)

## 快速开始

安装运行时包。

```bash
npm install pxs-gen
```

导出内置零生图模板，然后查看动作、方向、装扮与插槽信息。

```bash
npx -y @pxs-gen/cli@next rig starter --list
npx -y @pxs-gen/cli@next rig starter --id side_chibi_64_mvp --out public/rigs/side_chibi_64_mvp --with-vfx
npx -y @pxs-gen/cli@next rig inspect public/rigs/side_chibi_64_mvp/rig.json
```

注册一次自定义元素后，使用 `<pxs-rig>` 渲染角色包。

```html
<script type="module">
	import { definePxsRig } from 'pxs-gen/render-canvas2d';
	definePxsRig();
</script>
<pxs-rig src="/rigs/side_chibi_64_mvp/rig.json" vfx-src="/rigs/side_chibi_64_mvp/vfx-bank.json" action="cast" direction="R" scale="4" float-weapon="spirit_grimoire"></pxs-rig>
```

也可以在 JavaScript 中直接挂载 Canvas 2D 播放器。

```js
import { loadRig, mountRig } from 'pxs-gen';

const bundle = await loadRig('/rigs/side_chibi_64_mvp/rig.json');
const rig = mountRig(document.querySelector('canvas'), bundle, { scale: 4, action: 'cast' });
rig.player.setLoadout({ weapon_float: 'spirit_grimoire' });
```

完整步骤见《[快速开始](./docs/zh-CN/getting-started.md)》。`.pxsrig`、`.json` 与 `.rig.json` 都是同一种 UTF-8 编码的 `pxs-rig-character/1` JSON 文件。

## Antigravity 插件

本仓库同时是一个单仓 Antigravity（AGY）插件。使用 `agy` CLI 安装。

```bash
agy plugin install https://github.com/PXS-Lab/pxs-gen
```

生成角色需要 Node `>= 22.18.0` 和 AGY 内置的 `image-generator` 提供方。只使用 `pxs-use` 接入已有角色包时，不需要图像提供方，也不需要 API Key。

插件包含 5 个技能。

- `pxs-create` 负责从一句描述完成角色创建和项目接入。
- `pxs-use` 负责把已有角色包或零生图模板接入 Web 应用与游戏循环。
- `pxs-character-gen` 负责分步执行 CLI 制作流程。
- `pxs-action-create` 负责编写自定义 `pxs-action/1` 关键帧规格。
- `pxs-character-export` 负责导出 PNG、GIF、精灵图集与引擎元数据。

在 AGY Desktop App 中，Wave 16 Pixel Atelier v2 PXS Studio MCP App 由 `mcp_config.json` 中的 `mcpServers.studio` 提供。该服务声明 5 个工具和 3 个 UI 资源（`ui://pxs-gen/preview-card.html`、`ui://pxs-gen/studio.html` 和 `ui://pxs-gen/file-viewer.html`）。

- `pxs_preview_rig` 打开内嵌预览卡片，提供 `Use in Project`、`Refine…` 和 `Get Code`。
- `pxs_open_studio` 打开 Global Hub 或 Spatial Canvas Workbench，支持实时 VFX、组件微调和精灵导出。
- `pxs_view_rig_file` 打开 `.pxsrig` 文件，支持 `Save as Default Outfit` 和 `Reload File` 冲突恢复。
- `pxs_read_rig` 和 `pxs_list_rigs` 是仅限应用内部调用的辅助工具，标记为 `visibility: ["app"]`。

没有 MCP App 宿主时，可以用 CLI 启动回环 Studio 或生成无端口单文件 HTML 预览。

```bash
npx -y @pxs-gen/cli@next preview --bundle rig.json --dir ./rigs
npx -y @pxs-gen/cli@next preview --bundle rig.json --out-html preview.html --with-default-vfx
```

详细用法见《[Antigravity 插件](./docs/zh-CN/antigravity-plugin.md)》和 [.antigravity-plugin/README.md](./.antigravity-plugin/README.md)。

## 视觉展示

`side_chibi_64_mvp` 内置 14 个动作、共 56 帧，其中 6 个动作带有 `vfxRefs`。

![side_chibi_64_mvp 14 动作矩阵](./docs/assets/mvp-14-actions-matrix.png)

| `full_head` 头饰抑制（`paladin_helm_armor`） | 四足三槽位装备（`quad_pet_64_shiba`） |
| --- | --- |
| ![heroic_128_pilot 身穿 Paladin Helm Armor 并抑制头饰](./docs/assets/studio-heroic-full-head.png) | ![quad_pet_64_shiba 同时装备 weapon_float、back 与 head_top](./docs/assets/studio-quadpet-3slot.png) |

| 四足八方向矩阵（`quad_pet_64_shiba`） | 等距八方向（`studio_64_iso8`） |
| --- | --- |
| ![quad_pet_64_shiba 八方向矩阵](./docs/assets/quadpet-8dir-matrix.png) | ![studio_64_iso8 在 Character Studio 中的效果](./docs/assets/studio-iso8-showcase.png) |

## 文档导航

完整目录见《[文档索引](./docs/zh-CN/README.md)》，也可直接进入对应主题。

- 教程：《[快速开始](./docs/zh-CN/getting-started.md)》
- 操作指南：《[Antigravity 插件](./docs/zh-CN/antigravity-plugin.md)》、《[项目接入](./docs/zh-CN/integration.md)》、《[Character Studio](./docs/zh-CN/character-studio.md)》
- 参考文档：《[运行时 API](./docs/zh-CN/runtime-api.md)》、《[CLI 参考](./docs/zh-CN/cli-reference.md)》、《[内置目录](./docs/zh-CN/catalog.md)》
- 原理说明：《[架构说明](./docs/zh-CN/architecture.md)》
- 现行规范：《[规范索引](./.agents/specs/README.md)》

## 包与示例

本仓库锁步发布两个 npm 包。

| 包名 | 内容 |
| --- | --- |
| `pxs-gen` | 核心库，导出 `.`、`./runtime` 和 `./render-canvas2d` |
| `@pxs-gen/cli` | `pxs-gen` 命令行工具和 Character Studio Viewer 静态资源 |

`examples/` 下提供两个可运行的浏览器示例。

- [examples/rig-canvas2d/](./examples/rig-canvas2d/) 展示基于 import map 的 8 角色预览器。
- [examples/game-loop-canvas2d/](./examples/game-loop-canvas2d/) 提供可玩的 Canvas 2D 游戏循环，支持 WASD 移动、`Space` 单次动作、`1` 至 `4` LUT 切换和 `E` 键装备切换。

## 开发

仓库开发使用 `pnpm` v12 和 Node `>= 22.18.0`。

```bash
pnpm install && pnpm run typecheck && pnpm run build && pnpm run build:packages && pnpm test
```

发布使用 `pnpm run release:publish`（OIDC Trusted Publishing）和 `pnpm run release:bootstrap`。`scripts/release-version.ts` 会锁步更新 `package.json` 和 `.antigravity-plugin/plugin.json`。

可选的只读子模块 `skills/nb3-pixel-character-craft` 提供 CC0 人偶和模板。核心构建和内置 `ref` 生成器不依赖该子模块。

## 许可

代码、工具、Viewer 和文档采用 MIT 许可。原创美术、人偶和示例精灵采用 CC0 1.0 Universal 许可。详见 [LICENSE](./LICENSE)。
