# Antigravity 插件

本指南说明如何安装 `pxs-gen` Antigravity（AGY）插件、选择对应的技能、使用 Pixel Atelier v2 PXS Studio MCP App 预览并保存角色，以及在没有 MCP App 宿主时改用 CLI 预览。

## 安装插件

安装前确认满足以下条件。

- Node.js `>= 22.18.0`。
- 如需生成自定义角色，环境需具备 AGY 内置的 `image-generator` 提供方（原生透明 RGBA PNG 输出，无需配置 API Key）。只使用 `pxs-use` 接入已有角色包或使用零 AIGC `modular` 管线时，不需要图像提供方。

使用 `agy` CLI 安装该单仓插件。

```bash
agy plugin install https://github.com/PXS-Lab/pxs-gen
```

安装后可以直接在对话中输入以下提示词。

```text
Create a side-scroller pixel character and integrate it into my game page
```

插件清单位于 `.antigravity-plugin/plugin.json`，根目录 `mcp_config.json` 注册了 `mcpServers.studio`（`command: "node"`，`args: ["${PLUGIN_ROOT}/scripts/pxs-mcp-studio.mjs"]`），不声明 `sidecars/` 目录。

## 选择技能

插件包含 4 个技能。无论扩展名是 `.pxsrig`、`.json` 还是 `.rig.json`，这 4 个技能都读写同一种 UTF-8 编码的 `pxs-rig-character/1` JSON 文件。

| 技能 | 适用场景 |
| --- | --- |
| `pxs-create` | 从一句描述完成自定义角色生成并接入项目，也可分步执行 CLI（默认 `--background transparent` 的 `ref`、`rig pack`、`rig pack --base`、`rig stats`/`transcode`、零 AIGC `modular` 配方、无损 `base-dress` 叠层，以及可选的 `layered` `extract` + `rig compile`）。 |
| `pxs-use` | 把已有 `rig.json`、`.rig.json`、`.pxsrig` 或无需生图的内置预构建模板接入 HTML、React、Next.js、Vue、Node.js、Phaser、PixiJS 或游戏循环。 |
| `pxs-action-create` | 编写自定义 `pxs-action/1` 关键帧规格，并通过 `rig pack` 或 `rig compile` 合并。 |
| `pxs-character-export` | 将角色包导出为索引 PNG、LUT、精灵图集、GIF、帧序列、Aseprite、TexturePacker、Godot、清单或 ZIP 归档。 |

在 AGY Desktop App 中生成角色时，中间产物存放在工作区的 `./.pxs-gen/<char-id>/` 下。在 AGY 之外，可以使用 `gemini-api` CLI 生成图片，或通过 Mode B 手动提供原始精灵图。

## 使用 PXS Studio MCP App

在 AGY Desktop App 中，`mcpServers.studio` 声明 6 个工具和 3 个 UI 资源（`ui://pxs-gen/preview-card.html`、`ui://pxs-gen/studio.html` 和 `ui://pxs-gen/file-viewer.html`）。

| 工具 | 可见性 | UI 资源 | 用途 |
| --- | --- | --- | --- |
| `pxs_preview_rig` | 用户 | `ui://pxs-gen/preview-card.html` | 在对话内打开精简预览卡片。 |
| `pxs_open_studio` | 用户 | `ui://pxs-gen/studio.html` | 按 `displayMode`、`viewportWidth` 和聊天能力路由至 PXS 全局工具箱或空间画布工作台。 |
| `pxs_view_rig_file` | 用户 | `ui://pxs-gen/file-viewer.html` | 打开 `.pxsrig` 文件查看器（仅接受 `.pxsrig`，不接受 `.json`）。 |
| `pxs_read_rig` | `visibility: ["app"]` | 无 | 读取并校验工作区角色包（对工作区路径返回 `sha256`）、`builtin:<id>` 或实时编译的 `modular:<recipeId>` / `builtin:modular:<recipeId>` 引用，并可在 `includeVfxBank: true` 时按需返回规范 `vfx-bank/1`（可单独调用或与角色同传；完整 JSON 仅返回给 UI 调用方）。 |
| `pxs_list_rigs` | `visibility: ["app"]` | 无 | 供工作台切换器列出内置示例角色（`builtinRigs`）、实时模块化配方（`modularRigs`）和工作区角色（`workspaceRigs`）。 |
| `pxs_save_rig_overrides` | `visibility: ["app"]` | 无 | 校验并将 `pxs-slot-overrides/1` 写入工作区角色文件（`target: "rig"`）或 slots 文件或存储（`target: "slots_file"`），并强制执行路径限制、`O_NOFOLLOW`、大小上限和可选 SHA-256 乐观并发控制。 |

所有 Pixel Atelier v2 视图都会自动跟随宿主语言（优先 `hostContext.locale`，其次 `navigator.languages[0]` 或 `navigator.language`），`zh*` 映射为 `zh-CN`，其余映射为 `en-US`，并在 `ui/notifications/host-context-changed` 时实时更新。

### 内嵌预览卡片（`pxs_preview_rig`）

内嵌卡片高度为 `346px`，不包含 `vfx-bank.json` 和 GIF89a 编码器，默认保持界面简洁。

![深色中文内嵌预览卡片](../assets/studio-inline-card-zh.png)

- 悬停或聚焦舞台时显示「播放」或「暂停」以及「水平翻转」按钮。
- 点击「集成到项目」可将角色路径（`./<path>` 或 `builtin:<id>`）发回对话。
- 点击「微调…」会展开微调输入框，提供「轮廓」「动作」「配色」和「装扮」快捷标签，仅在提交非空文本时发送请求。
- 展开「获取代码」可复制与当前动作、方向、调色板、装扮和缩放同步的 `HTML <pxs-rig>`、JavaScript 或 React 代码片段。

### 双管线 PXS 全局工具箱（`pxs_open_studio`）

当 `displayMode` 为 `global` 或 `fullscreen`，或 `viewportWidth >= 800` 且无聊天能力，或未指定 `displayMode` 且 `viewportWidth >= 800` 时，`pxs_open_studio` 会进入双管线 PXS 全局工具箱（`data-mode="global"`）。顶部提供两个标签页：默认打开**全局资产**（跨项目共享资产与技能），右侧**当前项目**用于浏览当前仓库发现的角色资产。它在空工作区下也可正常使用，展示以下内容。

![AGY Desktop App 中运行的中文版 PXS 全局工具箱](../assets/studio-global-hub-live-zh.png)

- 两条创作管线并列对比（**AIGC 原生 NB3** 与**零 AIGC `64×64` 模块化及 `base-dress`**），附 CLI 命令与起手 Prompt。
- 2 套通过 `pxs_read_rig` 实时编译的模块化配方（`modular:base_female`、`modular:base_male`，11 项清单 → 编译 13 个动作）。
- 9 套 AIGC 原生内置模板，按方向模式分为「横版两向」「四向」「八向」三组，通过 `pxs_read_rig` 按需加载动态缩略图，提供选型参考弹窗、Prompt 或 `--id <id> --out ... --with-vfx` CLI 命令复制按钮，以及一键「在工作台试玩」（`#tmpl-open-wb`）。
- 4 个技能及可一键复制的起手 Prompt。
- 19 个通过 `pxs_read_rig({ includeVfxBank: true })` 按需加载的公共特效实时预览，支持「全部」「循环」「单次」「战斗斩击」「移动与环境」筛选、`4x` 慢放弹窗，以及「复制 ID」或「复制绑定 JSON」。
- 14 类动作分类说明和 4 条共享配色 LUT 色带。

在任意模块化配方或内置模板上点击「在工作台试玩」（`#tmpl-open-wb`），会直接切换到空间画布工作台并开启操控模式，顶部同时显示「← 返回总控台」（`#back-to-hub`）按钮。

### 空间画布工作台（`pxs_open_studio`）

在侧栏（`aux_pane`）、较窄面板中，或从 PXS 全局工具箱点选试玩时，`pxs_open_studio` 会进入空间画布工作台（`data-mode="aux_pane"`）。

![深色中文空间画布工作台展示 heroic_128_pilot 圣骑士铠甲、外观面板与公共特效库](../assets/studio-workbench-vfx-zh.png)

- 「详情」浮层提供「生产管线」行，用于区分「零 AIGC 模块化 64×64」角色与「PXS-Rig（AIGC 原生 / 内置模板）」角色，并与「标识 ID」「规格档位」「单格尺寸」「视口尺寸」「动作数量」「装扮数量」「格式版本」「文件路径」并列展示。
- 按 `P` 或点击舞台 HUD 上的「操控关 (P)」/「操控 (P)」按钮进入操控模式。舞台按需显示最多 6 组可点击按键提示：`A/D`「移动」（`>= 4` 方向角色同时支持 `W`/`S`）、`Shift`「疾跑」（持续 `>= 260 ms` 松开可触发 `skid`）、`J`「攻击」（支持连击与舞台左键点击）、`Space`「翻滚」（`Space` 或 `L`）、`W/K`「跳跃」（`K`，侧视角色也可用 `W`）和 `Ctrl`「防御」（按住 `Ctrl` 或舞台右键按住）。
- 支持 `1x` 至 `6x` 缩放，以及「暗房背景」「暖纸草稿背景」和「透明棋盘格」切换（快捷键 `B`）。
- 左下角提供动作菜单和 8 方向罗盘。
- 底部播放栏支持 `0.25x`、`0.5x`、`1x`、`1.5x`、`2x` 播放倍速、循环播放开关和拖拽搓帧时间轴。
- 右侧工具栏提供「公共特效库」抽屉（`studio.html` 中通过 `pxs_read_rig({ includeVfxBank: true })` 按需加载 19 个叠加特效，支持挂点、层级、触发帧、`dx` 和 `dy` 控制）和「组件微调」抽屉（目标组件选择、`±32px` 微调、「后层」或「前层」切换、`1px 外描边` 预设「自适应深色」「炭黑」「深褐」「浅粉笔色」以及 `hairLayers` 状态提示）。
- 点击「公共特效库」或「组件微调」抽屉内的「保存」按钮，可通过 `pxs_save_rig_overrides` 将 `slotOverrides` 直接写回工作区角色文件，并携带 `pxs_read_rig` 返回的 `expectedSha256`。内置示例（`builtin:<id>`）与模块化配方（`modular:<recipeId>`）为只读，「保存」保持禁用。
- 如果文件在保存前已被磁盘上的其他修改更新，`pxs_save_rig_overrides` 不会修改磁盘，而是返回携带 `currentSha256` 的 `CONFLICT`，工作台会显示冲突提示并提供「重新加载」。
- 支持「洋葱皮」、「审片辅助」叠加层（挂点引线标注、`≥4×` 像素网格和基准线），以及在「导出 PNG 与透明 GIF」弹窗中导出 `1x`、`2x`（默认）或 `4x` 的「PNG 条带」或「透明 GIF」（动态 `GIF89a`，保留透明背景、帧时长、循环模式、`1px` 外描边预设和水平翻转状态）。

| 操控模式（`P` / 舞台 HUD） | 一键工作台试玩（`modular:base_female`） |
| --- | --- |
| ![深色中文空间画布工作台开启操控模式并显示舞台按键提示栏](../assets/studio-play-mode-zh.png) | ![深色中文空间画布工作台对 modular:base_female 开启操控模式并显示返回总控台按钮](../assets/studio-modular-play-zh.png) |

| 透明 GIF89a 与 PNG 导出 | 洋葱皮与审片辅助叠加层 |
| --- | --- |
| ![深色中文工作台导出 PNG 与透明 GIF 弹窗选择透明 GIF 并显示 2 倍缩放预览](../assets/studio-export-gif-zh.png) | ![深色中文工作台开启洋葱皮、挂点引线标注与像素网格](../assets/studio-workbench-inspect-zh.png) |

**组件微调（`quad_pet_64_shiba`）**：支持在画布上调整已装备组件的偏移、「后层」/「前层」顺序与 `1px` 外描边预设。

![四足柴犬 8 方向罗盘与组件微调抽屉及 1px 外描边](../assets/studio-workbench-tweak-shiba-zh.png)

### `.pxsrig` 文件查看器（`pxs_view_rig_file`）

在 AGY Desktop App 中双击 `.pxsrig` 文件会打开 `pxs_view_rig_file`。它复用空间画布工作台（包含操控模式与透明动态 GIF89a 导出），并通过 `resources/write` 直接保存具名 `defaultOutfit` 与 `slotOverrides`。

![深色中文文件查看器展示 heroic_128_pilot.pxsrig 与 8 方向罗盘](../assets/studio-file-viewer-zh.png)

- 选中与 `defaultOutfit` 不同的具名装扮且宿主授予写入权限时，可点击「设为默认装扮」更新文件。
- 在「组件微调」或「公共特效库」抽屉中调整装备偏移、层级或 VFX 绑定后，点击「保存」即可通过 `com.google.antigravity/resources/write` 将 `slotOverrides` 写回该 `.pxsrig` 文件。
- 选中基础素体（`""`）时禁用默认装扮保存并显示「基础素体不可设为默认装扮」，防止基础素体被写入 `defaultOutfit`（包括保存 `slotOverrides` 时）。
- 如果磁盘上的文件在保存前发生并发修改，查看器会重新读取文件并检测冲突，随后隐藏保存栏、显示冲突提示，并提供「重新加载」按钮恢复最新文件。

### 直接写回安全契约（`pxs_save_rig_overrides`）

`pxs_save_rig_overrides` 是仅限应用内部调用的工具（`_meta.ui.visibility: ["app"]`），要求调用方协商 `io.modelcontextprotocol/ui` 扩展，非 UI 调用方会收到 `FORBIDDEN`。

- 接收 `target`（`"rig"` 或 `"slots_file"`）、工作区相对路径 `path`、可选 `rigId`（仅多角色 `slots_file` 存储使用）、`overrides`（`pxs-slot-overrides/1` 对象）和可选 `expectedSha256`（64 位十六进制摘要）。
- 拒绝 `builtin:<id>` 路径、超出已授权工作区根目录的绝对路径（调用方应传入工作区相对路径）、`..` 穿越、控制字符、NUL 字节、祖先目录或目标文件为符号链接（`SYMLINK_ESCAPE`），以及 `realpath` 后逃逸工作区根目录的路径（`OUT_OF_BOUNDS`）。
- 严格通过 `validateSlotOverrides` 校验数据（当 `target` 为 `"rig"` 时同时校验角色包的 `actionIds` 与 `itemIds`）。
- 限制文件大小上限，单角色 `pxs-slot-overrides/1` 文件为 `64 KiB`，多角色 `pxs-slot-overrides-store/1` 文件（传入 `rigId`）为 `1 MiB`，`pxs-rig-character/1` 角色包为 `10 MiB`。
- 在重新校验 `realpath` 后以 `O_NOFOLLOW` 打开文件。当 `expectedSha256` 不匹配时，不修改磁盘，直接返回 `isError: true`，并在 `structuredContent.error` 中提供 `{ code: "CONFLICT", message, currentSha256 }`。

### 快捷键

- 通用视图：`Space`（播放或暂停）、`ArrowLeft` 与 `ArrowRight`（逐帧）、`F`（水平翻转）、`B`（切换背景）、`Esc`（关闭浮层），以及在「组件微调」中使用方向键微调。
- 工作台操控模式：`P` 开关操控模式。开启后，`A`/`D` 或 `ArrowLeft`/`ArrowRight` 移动（`>= 4` 方向角色同时支持 `W`/`S` 或 `ArrowUp`/`ArrowDown`），`Shift` 疾跑，`J` 或左键点击攻击，`Space` 或 `L` 翻滚，`K`（侧视角色也可用 `W`/`ArrowUp`）跳跃，`Ctrl` 或右键按住防御。

## 使用 CLI 回退

没有 MCP App 宿主时，改用由 `packages/studio/` 统一构建的 Pixel Atelier v2 CLI 预览。

启动包含主角色和可选目录的回环 PXS Studio 服务器。

```bash
npx -y @pxs-gen/cli preview --bundle path/to/rig.json --dir path/to/rigs
```

或者生成不占端口、无外部网络请求的单文件交互式 HTML 预览。

```bash
npx -y @pxs-gen/cli preview --bundle path/to/rig.json --out-html preview.html --with-default-vfx
```

不要把 `--out-html` 相关参数（`--vfx`、`--with-default-vfx`、`--title`）与服务器参数（`--port`、`--dist`、`--slots-file`、`--dir`）混用。更多预览选项见《[Character Studio](./character-studio.md)》。
