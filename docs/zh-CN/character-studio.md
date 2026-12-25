# Character Studio

本指南说明如何启动回环 Character Studio Viewer、加载本地 `.pxsrig` 或 `.rig.json` 角色包、查看装备与调色板、使用 `--slots-file` 保存插槽校准、复制集成代码片段以及导出无端口 HTML 预览。

## 启动回环 Viewer

运行 `preview` 启动监听 `127.0.0.1:4173` 的本地服务器。

```bash
npx -y @pxs-gen/cli@next preview
```

通过 `--port <n>` 修改端口。服务器仅绑定 `127.0.0.1`，对非本地 `Host`、`Origin` 或跨站请求返回 `403`。

## 加载本地角色包与 `.pxsrig` 文件

通过 `--bundle` 指定主角色包，通过 `--dir` 扫描目录（根目录及其下一级子目录）中的 `rig.json`、`*.rig.json` 和 `*.pxsrig`。

```bash
npx -y @pxs-gen/cli@next preview --bundle ./rigs/hero.pxsrig --dir ./rigs
```

服务器通过 `/api/rigs` 和 `/api/rigs/<id>` 提供用户角色，把主 `--bundle` 默认排在 8 套内置示例之前，并以 `Content-Type: application/json; charset=utf-8` 返回 `.pxsrig` 文件。

也可以在不重启服务器的情况下直接加载本地文件。点击 **Open .rig.json / .pxsrig**，或将 `.json`、`.rig.json`、`.pxsrig` 文件拖放到舞台区域。Studio 会校验 `schemaVersion === 'pxs-rig-character/1'` 并检查可挂载性，随后将其加入切换器，不会修改磁盘原文件。

## 使用 Wardrobe、Palette 和 Slot Editor

右侧边栏包含 3 个标签页，支持通过 URL 参数直接打开（`?tab=palette`、`?tab=slots` 或 `?editor=1`）。

- **Wardrobe** 根据 `slotSchema.equipmentSlots` 和 `compatibleSlots` 动态生成装备分组，不存在的插槽会自动隐藏。全头装扮会显示 `Suppressed by helmeted outfit` 并隐藏头饰，但不会清除已选头饰 ID。
- **Palette** 提供 `original`、`ember`、`frost`、`forest` 四个调色板预设和搜索过滤。
- **Slot Editor** 提供当前插槽选择、**All** 与 **Frame** 作用域切换、方向键微调（步长 `1px`，按住 `Shift` 为 `5px`，范围 `±32px`）、十字准星、当角色包含 `hairLayers` 时的发层开关，以及默认折叠的 **Advanced · Edit target / Pivot / Scale**（含 **Copy JSON** 与 **Download JSON**）。

当前动作分类为 `combat` 时，Studio 会显示 **Combat Loadout** 工具栏、仅含已解锁动作的动作树，以及默认折叠的 **Show locked actions (N)** 抽屉，列出不可点击的锁定动作及缺失槽位原因。

URL 参数会同步当前选择，包括 `action`、`hat`、`outfit`、`palette`、`zoom`、`rig`、`dir`（仅多方向角色包）、`mainHand`、`offHand`、`floatWeapon`、`backItem`、`outline=1`、`flip=1`、`crosshair=1`、`bangs=0`、`back=0`（控制 `hair_back` 显示，与 `backItem` 无关）、`top=0`、`tab`、`slot`、`target` 和 `scope`。

## 使用 `--slots-file` 保存插槽校准

Character Studio 默认只读。未指定 `--slots-file` 时，`GET /api/slots` 和 `PUT /api/slots` 均返回 `403 VIEWER_SLOTS_READ_ONLY`，状态徽章显示 `read-only`，**Save** 按钮保持禁用。

传入 `--slots-file <path>` 即可开启经校验的回环写入。

```bash
npx -y @pxs-gen/cli@next preview --bundle ./rigs/hero.pxsrig --slots-file ./rigs/hero.slots.json
```

父目录必须已存在，目标路径不能是符号链接或目录。Studio 使用 `?rig=<rig-id>` 在 `/api/slots` 中按角色保存为 `pxs-slot-overrides-store/1`（上限 1 MiB）；不带 `?rig=` 时保存为普通 `pxs-slot-overrides/1` JSON（`PUT` 请求体上限 64 KiB）。状态徽章显示 `unsaved` 时，点击 **Save** 会将规范化后的覆盖数据原地写入该文件。

## 复制集成代码片段

点击 **Copy Integration Snippet** 展开实时代码面板。Studio 会根据当前角色、动作、方向、调色板、装扮和缩放同步生成两段代码。

- **Copy HTML** 复制带当前属性的 `<pxs-rig>` 标签。
- **Copy JS** 复制相同参数的 `mountRig` 代码。

当浏览器禁止访问剪贴板时，页面会提示手动选中并复制文本。

## 导出无端口 HTML 预览

当环境无法监听本地端口，或需要在 AGY Auxiliary Pane 中预览角色时，可导出单个自包含的交互式 HTML 文件。

```bash
npx -y @pxs-gen/cli@next preview --bundle ./rigs/hero.pxsrig --out-html ./hero-preview.html --with-default-vfx --title "Hero preview"
```

使用 `--vfx <vfx-bank.json>` 代替 `--with-default-vfx` 可嵌入自定义 VFX 库。输出文件内置 Canvas 2D 播放器、角色包和可选 VFX 库，不发出任何外部请求。不要将 `--out-html`、`--vfx`、`--with-default-vfx` 或 `--title` 与 `--port`、`--dist`、`--slots-file`、`--dir` 混用。
