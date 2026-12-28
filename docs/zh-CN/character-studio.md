# Character Studio

本指南说明如何启动由 `packages/studio/` 统一构建的 Pixel Atelier v2 PXS Studio CLI 预览、加载本地 `.pxsrig` 或 `.rig.json` 角色包、在操控模式下测试动作、查看装备与调色板和特效叠加、使用 `--slots-file` 保存插槽校准、复制集成代码片段，以及导出透明动态 GIF89a、PNG 条带或无端口 HTML 预览。

## 启动回环 Studio

运行 `preview` 启动监听 `127.0.0.1:4173` 的本地 Pixel Atelier v2 服务器。

```bash
npx -y @pxs-gen/cli preview
```

通过 `--port <n>` 修改端口。服务器仅绑定 `127.0.0.1`，对非本地 `Host`、`Origin`、跨站请求、符号链接以及超过 `10 MiB` 的载荷予以拒绝。

## 加载本地角色包与 `.pxsrig` 文件

通过 `--bundle` 指定主角色包，通过 `--dir` 扫描目录（根目录及其下一级子目录）中的 `rig.json`、`*.rig.json` 和 `*.pxsrig`。

```bash
npx -y @pxs-gen/cli preview --bundle ./rigs/hero.pxsrig --dir ./rigs
```

服务器通过 `/api/rigs` 和 `/api/rigs/<id>` 提供用户角色，把主 `--bundle` 默认排在 8 套内置示例之前，并以 `Content-Type: application/json; charset=utf-8` 返回 `.pxsrig` 文件。

## 使用 Pixel Atelier v2 工作台

CLI `preview` 渲染与 AGY Desktop App MCP App 相同的空间画布工作台（源自 `packages/studio/src/ui/`）。

- 「外观」面板提供调色板色块（`original`、`ember`、`frost`、`forest`）、装扮选择、武器与头饰下拉框（全头盔装扮会隐藏头饰而不清除已选头饰 ID），以及特效开关。
- 背景与缩放支持在「暗房背景」「暖纸草稿背景」和「透明棋盘格」间切换（快捷键 `B`），并提供 `1x` 至 `6x` 缩放。
- 动作与播放栏包含动作菜单、多方向角色的 8 方向罗盘、播放倍速（`0.25x` 至 `2x`）、循环开关、水平翻转（`F`）、逐帧步进（`ArrowLeft` 与 `ArrowRight`）及可拖拽时间轴。
- 右侧工具栏包含「公共特效库」抽屉（19 个叠加特效，支持挂点、层级、触发帧、`dx` 和 `dy` 控制）、「组件微调」抽屉（目标组件选择、`±32px` 拖拽或方向键微调、「后层」或「前层」切换、`1px 外描边` 预设和 `hairLayers` 状态）、「洋葱皮」、「审片辅助」（引线标注、`≥4×` 像素网格和基准线），以及「导出 PNG 与透明 GIF」。

![深色中文工作台展示 heroic_128_pilot 圣骑士铠甲、外观面板与公共特效库](../assets/studio-workbench-vfx-zh.png)

## 操控模式

按 `P` 或点击舞台 HUD 上的「操控关 (P)」/「操控 (P)」按钮，即可直接在画布上测试移动与战斗动作。关闭操控模式会停止播放循环并将角色复位到初始位置。

舞台 HUD 会根据当前角色的动作和方向数量按需显示最多 6 组可点击按键提示。

| HUD 按键 | 键盘或鼠标输入 | 行为 |
| --- | --- | --- |
| `A/D`「移动」 | `A`/`D` 或 `ArrowLeft`/`ArrowRight`（`>= 4` 方向角色同时支持 `W`/`S` 或 `ArrowUp`/`ArrowDown`） | 行走与转向；多方向角色自动切换朝向。 |
| `Shift`「疾跑」 | 移动时按住 `Shift` | 高速奔跑；持续奔跑 `>= 260 ms` 后松开且存在 `skid` 时触发急停。 |
| `J`「攻击」 | `J` 或在舞台空白处左键单击 | 存在多段连击时按 `attack_sword_*`、`attack_heavy_*` 或 `attack_bow_*` 顺序连段；否则回退至 `attack_unarmed`、`attack` 或任意可用的 `attack*` 动作。 |
| `Space`「翻滚」 | `Space` 或 `L` | 触发 `roll`（无 `roll` 动作时回退为跳跃）。 |
| `W/K`「跳跃」 | `K`，或在侧视（`< 4` 方向）角色上按 `W`/`ArrowUp` | 带重力弧线跳跃并切换至 `jump` / `fall` 帧。 |
| `Ctrl`「防御」 | 按住 `Ctrl` 或在舞台空白处右键按住 | 存在 `guard` 动作时保持防御，并可取消当前攻击。 |

## 导出 PNG 条带与透明动态 GIF89a

点击右侧工具栏的「导出 PNG 与透明 GIF」打开弹窗，即可在浏览器端直接导出当前动作，不依赖外部库（编码器位于 `packages/studio/src/ui/gif-export.ts`，不包含在 `preview-card.html` 中）。

- 在「格式」中切换「PNG 条带」和「透明 GIF」（动态 `GIF89a`）。
- 「导出倍率」支持 `1x`、`2x`（默认）和 `4x`。
- 导出结果保留透明背景、当前 `1px` 外描边预设和水平翻转状态。GIF 导出同时保留帧时长（`frameDurationMs` 随播放倍速调整）与循环模式（无限循环或单次播放）。
- 点击「下载 PNG 条带」或「下载透明 GIF」，保存为 `<rig>-<action>-<scale>x.png` 或 `<rig>-<action>[-<DIR>]-<scale>x.gif`。

## 使用 `--slots-file` 保存插槽校准

回环 PXS Studio 默认只读。未指定 `--slots-file` 时，`GET /api/slots` 和 `PUT /api/slots` 均返回 `403`，保存按钮保持禁用。

传入 `--slots-file <path>` 即可开启经校验的回环写入。

```bash
npx -y @pxs-gen/cli preview --bundle ./rigs/hero.pxsrig --slots-file ./rigs/hero.slots.json
```

父目录必须已存在，目标路径不能是符号链接或目录。Studio 使用 `?rig=<rig-id>` 在 `/api/slots` 中按角色保存为 `pxs-slot-overrides-store/1`（上限 `1 MiB`）。不带 `?rig=` 时保存为普通 `pxs-slot-overrides/1` JSON（`PUT` 请求体上限 `64 KiB`）。在 AGY Desktop App MCP App 中，点击「保存」会通过 `pxs_save_rig_overrides`（工作台）或 `resources/write`（`.pxsrig` 文件查看器）直接写回工作区文件，并提供 SHA-256 或重读冲突恢复。安全契约详见《[Antigravity 插件](./antigravity-plugin.md)》。

## 复制集成代码片段

点击「获取代码」打开代码抽屉。Studio 会根据当前角色、动作、方向、调色板、装扮和缩放同步生成三段代码。

- `HTML <pxs-rig>` 复制带当前属性的自定义元素标签。
- `JavaScript` 复制相同参数的 `mountRig` 代码。
- `React` 复制带 `destroy()` 清理函数的 `useEffect` 包装代码。

当浏览器禁止访问剪贴板时，页面会输出文本或提示手动复制。

## 导出无端口 HTML 预览

当环境无法监听本地端口，或需要在 AGY Auxiliary Pane 中预览角色时，可导出单个自包含的 Pixel Atelier v2 HTML 文件。

```bash
npx -y @pxs-gen/cli preview --bundle ./rigs/hero.pxsrig --out-html ./hero-preview.html --with-default-vfx --title "Hero preview"
```

使用 `--vfx <vfx-bank.json>` 代替 `--with-default-vfx` 可嵌入自定义 VFX 库。输出文件基于 `packages/studio/dist/standalone-template.html` 构建，内置 Pixel Atelier v2 播放器、角色包和可选 VFX 库，不发出任何外部请求。不要将 `--out-html`、`--vfx`、`--with-default-vfx` 或 `--title` 与 `--port`、`--dist`、`--slots-file`、`--dir` 混用。
