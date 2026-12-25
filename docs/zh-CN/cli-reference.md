# CLI 参考

本参考文档覆盖 `@pxs-gen/cli` 发布的 `pxs-gen` 命令行工具。可通过 `npx -y @pxs-gen/cli@next <command>` 运行，也可全局安装 `@pxs-gen/cli`。所有加载角色包的命令都等价接受 `.json`、`.rig.json` 和 `.pxsrig` 格式的 UTF-8 `pxs-rig-character/1` JSON。

执行成功时，`preview` 向 stdout 输出回环 URL（服务器模式）或 `{ out, bytes, title }` JSON（`--out-html` 模式），其余命令输出规范 JSON。执行失败时，CLI 向 stderr 输出 `{ code, message, details }` JSON。

## 退出码

| 退出码 | 含义 |
| --- | --- |
| `0` | 成功。 |
| `1` | `USAGE` 错误（缺少命令、未知命令或参数、重复参数、参数值非法，或 Studio 启动失败）。 |
| `2` | `INPUT_INVALID` 或输入错误（`WORKSPACE_INVALID`、`PNG_INVALID`、`TEMPLATE_UNKNOWN`、`EXTENSION_INVALID`、`ACTION_UNKNOWN`、`EXPORT_OUT_NOT_EMPTY`、`GIF_PALETTE_EXCEEDED`、`ZIP_TOO_LARGE`），或 `INTERNAL_ERROR`。 |
| `3` | 工作区校验返回 `VALIDATION_FAILED`。 |
| `4` | 其他 `WorkspaceError`。 |

## 命令列表

### `preview`

启动由 `packages/studio/` 构建的统一 Pixel Atelier v2 PXS Studio 回环服务器，或写出无端口单文件 HTML 预览。旧版独立 Viewer 应用与旧版 CLI HTML 渲染器已退役。HTML 参数（`--out-html`、`--vfx`、`--with-default-vfx`、`--title`）不能与服务器参数（`--port`、`--dist`、`--slots-file`、`--dir`）混用。

```bash
pxs-gen preview [--port <n>] [--dist <dir>] [--slots-file <path>] [--bundle <file>] [--dir <dir>]
pxs-gen preview --bundle <rig.json|file.pxsrig> --out-html <file.html> [--vfx <vfx-bank.json>] [--with-default-vfx] [--title <str>]
```

| 参数 | 默认值 | 说明 |
| --- | --- | --- |
| `--port <n>` | `4173` | 回环端口，范围 `0` 至 `65535`。 |
| `--dist <dir>` | 自动探测 | 包含已构建 HTML 与运行时资源的 Studio 构建目录。 |
| `--slots-file <path>` | 只读 | 开启经过校验的 `/api/slots` `GET` 与 `PUT`。 |
| `--bundle <file>` | 无 | 主用户角色包（`.json`、`.rig.json` 或 `.pxsrig`）；`--out-html` 模式必填。 |
| `--dir <dir>` | 无 | 扫描目录根层和一级子目录中的 `rig.json`、`*.rig.json` 与 `*.pxsrig`。 |
| `--out-html <file.html>` | 无 | 输出单文件自包含交互式 HTML，不监听端口。 |
| `--vfx <vfx-bank.json>` | 无 | 嵌入自定义 `vfx-bank/1` 文件；与 `--with-default-vfx` 互斥。 |
| `--with-default-vfx` | `false` | 嵌入内置 19 资产 `vfx-bank.json`。 |
| `--title <str>` | 自动生成 | 设置 HTML 预览标题。 |

### `ref`

列出 profile 目录，或在无需 Python 和可选子模块的情况下生成参考图与提示词。

```bash
pxs-gen ref --list-profiles
pxs-gen ref --ref1 --profile <id> [--species <species>] --out <dir>
pxs-gen ref --id <actionId> --profile <id> [--dir <code|all>] [--species <species>] --out <dir>
pxs-gen ref --action <file> [--profile <id>] [--dir <dir>] --out <dir>
```

- `--list-profiles` 输出全部 10 个 `RIG_PROFILES` 和 4 种四足物种（`cat_chibi`、`dog_shiba`、`fox_spirit`、`teacup_piggy`）的 `{ profiles, actions, species }`。
- `--ref1` 写出 `prompts.json`，以及在存在模板时写出 `ref1_pose.png`。`--species` 仅适用于 `quad_pet_64`，默认 `dog_shiba`。
- `--id` 支持全部 10 个 profile（`side_chibi_64` 为预设动作加 `attack`，其余 9 个为 `idle`、`walk`、`run`）。`heroic_128` 与 `heroic_128_iso8` 输出 `ref2_h0.png` 和 `ref2_h1.png`。`--dir all` 会把所有规范方向输出到 `<out>/<DIR>/`。
- `--action` 读取 `pxs-action/1` JSON 规格，支持除 `quad_pet_64` 外的所有 profile。`1x4` 需要 4 个关键帧，`2x4` 需要 8 个关键帧。

### `extract`

将原始精灵图提取为 `strip.png` 和 `telemetry.json`。

```bash
pxs-gen extract --input <file> --profile <id> [--layout <1x4|2x4>] --out <dir> [--preserve-air-lift] [--auto-pitch] [--dir <dir>]
```

| 参数 | 默认值 | 说明 |
| --- | --- | --- |
| `--input <file>` | 必填 | 生成的原始精灵图 PNG。 |
| `--profile <id>` | 必填 | 任意受支持的 `RIG_PROFILES` ID。 |
| `--layout <1x4\|2x4>` | `auto` | 网格布局。`2x4` 需存在 `ARCH_GRID_2X4` 配置；`quad_pet_64` 不支持 `1x4`。 |
| `--out <dir>` | 必填 | `strip.png` 与 `telemetry.json` 输出目录。 |
| `--preserve-air-lift` | `false` | 先在每帧自身纵向包围盒内采样，再施加受钳制的采样后偏移。 |
| `--auto-pitch` | `false` | 开启自动纵移校准。 |
| `--dir <dir>` | `R` | profile 方向代码或旧版 `R`、`S`、`E`、`N`。 |

### `rig compile`

将 JSON 配置编译为 `rle-b64/1` 编码的 `pxs-rig-character/1` 角色包。输出路径不能与 `--config` 相同。

```bash
pxs-gen rig compile --config <file> --out <file>
```

### `rig stats`

校验角色包并输出 `{ schemaVersion, id, profile, codecs, layerCount, directions, actions, bytes }`。`bytes` 为输入文件完整字节长度。

```bash
pxs-gen rig stats <file>
```

### `rig inspect`

输出角色包清单（`schemaVersion`、`id`、`profile`、`cell`、`viewport`、`defaultOutfit`、`outfits`、`actions`、`directions`、`weapons`、`hats`、`palettes`、`codecs`、`bytes`）以及集成代码 `snippet`（`{ html, js }`）。

```bash
pxs-gen rig inspect <file>
```

### `rig transcode`

在 `rle-b64/1` 与 `raw-b64/1` 之间转换索引图层编码。输出路径不能与输入路径相同。

```bash
pxs-gen rig transcode <file> --codec <rle-b64/1|raw-b64/1> --out <file>
```

### `rig pack`

编译完整皮肤角色包（`baseComposition: 'complete'`、`omitHairLayers: true`、`rle-b64/1`），或配合 `--base` 向已有角色包增量合并动作与装扮。

```bash
pxs-gen rig pack --id <charId> --profile <id> --action <spec> [--action <spec> ...] [--base <file>] [--outfit-id <id>] [--outfit-label <label>] [--out <rig.json>]
```

`--action <spec>` 支持 4 种写法：`<actionId>=<rawPath>`、`<actionId>=<rawPath>@<action.json>`、`<actionId>:<DIR>=<rawPath>` 与 `<actionId>:<DIR>=<h0.png>,<h1.png>`（仅限 `heroic_128` 和 `heroic_128_iso8`）。`--out` 默认 `<id>.rig.json`。使用 `--base` 时，未涉及的动作和装扮保持字节不变；新增装扮时必须为已有每个动作提供 `--action`。

stdout 输出 `{ id, profile, out, bytes, layerCount, actions, directions, maxLeakPct, floatingFootAlerts }`。

### `rig vfx-bank`

将内置 `vfx-bank/1` JSON 写入 `--out` 并输出 `{ out, bytes, schemaVersion, assetCount }`。

```bash
pxs-gen rig vfx-bank --out <file.json>
```

### `rig starter`

列出内置零生图模板，或导出单个模板角色包（及可选的 `vfx-bank.json`）。

```bash
pxs-gen rig starter --list
pxs-gen rig starter --id <rigId> --out <file-or-dir> [--with-vfx]
```

`--list` 不能与 `--id`、`--out` 或 `--with-vfx` 同用。当 `--out` 以 `.json` 或 `.pxsrig` 结尾时直接写入该文件，否则写入 `<out>/rig.json`。

### `export`

将角色包文件（`.json` 或 `.pxsrig`）或包含 `rig.json`（或单个顶层 `*.pxsrig`）的目录导出到空的 `--out` 目录。

```bash
pxs-gen export <dir|rig.json|.pxsrig> --out <dir> [--formats <list>] [--actions <list>] [--scale 1|2|4] [--padding 0..16] [--facing e|w] [--bg <transparent|#rrggbb>] [--slots-file <path>] [--outfit <id|none>] [--hide-equipment] [--extension <list>]
```

| 参数 | 默认值 | 说明 |
| --- | --- | --- |
| `--out <dir>` | 必填 | 空输出目录；非空时以 `EXPORT_OUT_NOT_EMPTY` 失败。 |
| `--formats <list>` | `indexed,lut` | 从下方 10 种导出格式中逗号分隔选择。 |
| `--actions <list>` | 全部 | 逗号分隔的动作 ID 过滤列表。 |
| `--scale <1\|2\|4>` | `1` | 最近邻缩放倍率。 |
| `--padding <0..16>` | `0` | 图集动作行之间的像素间距。 |
| `--facing <e\|w>` | `e` | 导出图条的水平朝向。 |
| `--bg <value>` | `transparent` | `transparent` 或 `#rrggbb`。 |
| `--slots-file <path>` | 角色包覆盖值 | 经校验的 `pxs-slot-overrides/1` JSON 文件。 |
| `--outfit <id\|none>` | 默认装扮 | 装扮 ID，或传 `none` 仅导出基础素体。 |
| `--hide-equipment` | `false` | 写入 `ExportOptions`，当前在角色导出中不生效。 |
| `--extension <list>` | `[]` | 写入 `ExportOptions`，当前在角色导出中不生效。 |

#### 10 种导出格式

| 格式 | 输出文件 | 说明 |
| --- | --- | --- |
| `png` | `<rig>-<action><dirTag>.png`、`<rig><dirTag>-sheet.png`、`gear/<id>.png` | 视口图条、纵向图集与 `original` 调色板装备精灵。 |
| `gif` | `<rig>-<action><dirTag>.gif` | 每个动作生成一个 GIF 动画。 |
| `frames` | `<action><dirTag>/000.png` | 帧索引补零至 3 位的逐帧视口 PNG。 |
| `indexed` | `<rig>-<action><dirTag>-<preset>-indexed.png` 及装备与发层索引 PNG | 4 个预设的真索引 PNG。 |
| `lut` | `<rig>-palette<dirTag>-<preset>.png`、动作发层 LUT、装备 LUT | 1D 调色板 LUT PNG。 |
| `aseprite` | `<rig><dirTag>.aseprite.json` | 帧矩形、时长与动作标签；自动包含 `png`。 |
| `texturepacker` | `<rig><dirTag>.texturepacker.json` | 帧矩形与动画列表；自动包含 `png`。 |
| `godot` | `<rig><dirTag>.godot.tres` | 引用图集 PNG 的 `SpriteFrames` 资源；自动包含 `png`。 |
| `manifest` | `<rig><dirTag>.export.json` | `pxs-gen/rig-export-manifest/1` 清单，包含文件字节数与 sha256。 |
| `zip` | `<rig><dirTag>.zip` | 包含规范 `rig.json` 和其余全部输出文件。 |

当存在生效的 `slotOverrides` 时，导出目录还会包含 `slot-overrides.json`。
