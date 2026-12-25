# Character Studio

本指南说明如何启动由 `packages/studio/` 统一构建的 Pixel Atelier v2 PXS Studio CLI 预览、加载本地 `.pxsrig` 或 `.rig.json` 角色包、查看装备、调色板与特效叠加、使用 `--slots-file` 保存插槽校准、复制集成代码片段以及导出无端口 HTML 预览。旧版独立 Viewer 应用与旧版 CLI HTML 渲染器已退役。

## 启动回环 Studio

运行 `preview` 启动监听 `127.0.0.1:4173` 的本地 Pixel Atelier v2 服务器。

```bash
npx -y @pxs-gen/cli@next preview
```

通过 `--port <n>` 修改端口。服务器仅绑定 `127.0.0.1`，对非本地 `Host`、`Origin`、跨站请求、符号链接以及超过 `10 MiB` 的载荷予以拒绝。

## 加载本地角色包与 `.pxsrig` 文件

通过 `--bundle` 指定主角色包，通过 `--dir` 扫描目录（根目录及其下一级子目录）中的 `rig.json`、`*.rig.json` 和 `*.pxsrig`。

```bash
npx -y @pxs-gen/cli@next preview --bundle ./rigs/hero.pxsrig --dir ./rigs
```

服务器通过 `/api/rigs` 和 `/api/rigs/<id>` 提供用户角色，把主 `--bundle` 默认排在 8 套内置示例之前，并以 `Content-Type: application/json; charset=utf-8` 返回 `.pxsrig` 文件。

## 使用 Pixel Atelier v2 工作台

CLI `preview` 渲染与 AGY Desktop App MCP App 相同的空间画布工作台（源自 `packages/studio/src/ui/`）。

- 「外观」面板提供调色板色块（`original`、`ember`、`frost`、`forest`）、装扮选择、武器与头饰下拉框（全头盔装扮会隐藏头饰而不清除已选头饰 ID），以及特效开关。
- 背景与缩放支持在「暗房背景」「暖纸草稿背景」和「透明棋盘格」间切换（快捷键 `B`），并提供 `1x` 至 `6x` 缩放。
- 动作与播放栏包含动作菜单、多方向角色的 8 方向罗盘、播放倍速（`0.25x` 至 `2x`）、循环开关、水平翻转（`F`）、逐帧步进（`ArrowLeft` 与 `ArrowRight`）及可拖拽时间轴。
- 右侧工具栏包含「公共特效库」抽屉（19 个叠加特效，支持挂点、层级、触发帧、`dx` 和 `dy` 控制）、「组件微调」抽屉（目标组件选择、`±32px` 拖拽或方向键微调、「后层」或「前层」切换、`1px 外描边` 预设和 `hairLayers` 状态）、「洋葱皮」、「审片辅助」（引线标注、`≥4×` 像素网格和基准线），以及 `1x`、`2x`、`4x` 的「PNG 导出」。

![深色中文工作台展开公共特效库并实时叠加斩击弧光](../assets/studio-workbench-vfx-zh.png)

## 使用 `--slots-file` 保存插槽校准

回环 PXS Studio 默认只读。未指定 `--slots-file` 时，`GET /api/slots` 和 `PUT /api/slots` 均返回 `403`，保存按钮保持禁用。

传入 `--slots-file <path>` 即可开启经校验的回环写入。

```bash
npx -y @pxs-gen/cli@next preview --bundle ./rigs/hero.pxsrig --slots-file ./rigs/hero.slots.json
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
npx -y @pxs-gen/cli@next preview --bundle ./rigs/hero.pxsrig --out-html ./hero-preview.html --with-default-vfx --title "Hero preview"
```

使用 `--vfx <vfx-bank.json>` 代替 `--with-default-vfx` 可嵌入自定义 VFX 库。输出文件基于 `packages/studio/dist/standalone-template.html` 构建，内置 Pixel Atelier v2 播放器、角色包和可选 VFX 库，不发出任何外部请求。不要将 `--out-html`、`--vfx`、`--with-default-vfx` 或 `--title` 与 `--port`、`--dist`、`--slots-file`、`--dir` 混用。
