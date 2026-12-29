# 内置目录

本参考文档列出 9 套内置角色、12 个已定义的 `RIG_PROFILES`、`side_chibi_64_mvp` 的 14 个动作、19 个内置 VFX 资产以及 4 种四足物种。所有内置角色均采用 `composition: 'complete'`、省略 `hairLayers`、显式 `slotSchema` 和 `rle-b64/1` 压缩（8 套带装扮角色使用 24 色装扮，`heroic_256_pilot` 基于 CC0 细像素灰模以素体模式编译）。

## 内置角色

基础图条在 `side_chibi_64_mvp` 和 `quad_pet_64_shiba` 上使用 24 色，其余 6 套带装扮角色使用 16 色，CC0 灰模 `heroic_256_pilot` 使用 8 色。字节数列为完整 `rig.json` 文件大小。

| 角色 ID | Profile | 单元格 | 图层数 | `rle-b64/1` 字节数 | 动作数 | 装扮与装备 | `slotSchema` 插槽 |
| --- | --- | --- | ---: | ---: | ---: | --- | --- |
| `side_chibi_64_mvp` | `side_chibi_64` | `64x64` | 71 | 251,976 | 14 | `adventurer_tunic`、`spirit_grimoire` | `weapon_float` |
| `cozy_48_pilot` | `cozy_48` | `48x48` | 28 | 56,818 | 1 | `cozy_tunic`、`cozy_hat` | `back`、`head_top` |
| `studio_64_pilot` | `studio_64` | `64x64` | 29 | 104,192 | 1 | `xianxia_robe`、`jade_sword`、`jade_crown` | `weapon_float`、`back`、`head_top` |
| `cozy_48_iso8` | `cozy_48_iso8` | `48x48` | 46 | 92,218 | 1 | `cozy_tunic`、`cozy_hat` | `back`、`head_top` |
| `studio_64_iso8` | `studio_64_iso8` | `64x64` | 47 | 159,350 | 1 | `xianxia_robe`、`jade_sword`、`jade_crown` | `weapon_float`、`back`、`head_top` |
| `chibi_32_iso8` | `chibi_32_iso8` | `32x32` | 47 | 71,362 | 1 | `urban_jacket`、`chibi_wand`、`chibi_beret` | `weapon_float`、`back`、`head_top` |
| `heroic_128_pilot` | `heroic_128` | `128x128` | 52 | 234,496 | 1 | `paladin_armor`、`paladin_helm_armor`（`full_head`）、`paladin_circlet` | `back`、`head_top` |
| `heroic_256_pilot` | `heroic_256` | `256x256` | 3 | 83,141 | 1 | 无（CC0 灰模） | `back`、`head_top` |
| `quad_pet_64_shiba` | `quad_pet_64` | `64x64` | 48 | 141,885 | 1 | `adventure_bandana`、`mini_pack`、`spirit_bell`、`tiny_crown` | `weapon_float`、`back`、`head_top` |
| **合计** | **9 套角色** |  | **371** | **1,195,438** |  |  |  |

![side_chibi_64_mvp 14 动作矩阵](../assets/mvp-14-actions-matrix.png)

## 已定义的 `RIG_PROFILES`

`RIG_PROFILES` 共定义 12 个 profile，其中 `chibi_32`、`heroic_128_iso8` 和 `heroic_256_iso8` 尚未随包提供示例角色。

| Profile | 方向模式 | 内置角色 |
| --- | --- | --- |
| `side_chibi_64` | `side2`（`R`、`L`） | `side_chibi_64_mvp` |
| `chibi_32` | `topdown4`（`S`、`E`、`N`、`W`） | 无 |
| `chibi_32_iso8` | `iso8`（5 规范方向镜像 8 方向） | `chibi_32_iso8` |
| `cozy_48` | `topdown4`（`S`、`E`、`N`、`W`） | `cozy_48_pilot` |
| `cozy_48_iso8` | `iso8`（5 规范方向镜像 8 方向） | `cozy_48_iso8` |
| `studio_64` | `topdown4`（`S`、`E`、`N`、`W`） | `studio_64_pilot` |
| `studio_64_iso8` | `iso8`（5 规范方向镜像 8 方向） | `studio_64_iso8` |
| `heroic_128` | `topdown4`（`S`、`E`、`N`、`W`） | `heroic_128_pilot` |
| `heroic_128_iso8` | `iso8`（5 规范方向镜像 8 方向） | 无 |
| `heroic_256` | `topdown4`（`S`、`E`、`N`、`W`） | `heroic_256_pilot` |
| `heroic_256_iso8` | `iso8`（5 规范方向镜像 8 方向） | 无 |
| `quad_pet_64` | `quad_iso8`（5 规范方向镜像 8 方向） | `quad_pet_64_shiba` |

## `side_chibi_64_mvp` 动作清单

`side_chibi_64_mvp` 包含 14 个动作，每个动作 4 帧（共 56 帧），其中 6 个动作配置了 `vfxRefs`。

| 动作 | 帧数 | 单帧 ms | 循环 | `vfxRefs` |
| --- | ---: | ---: | --- | --- |
| `idle` | 4 | 220 | `true` | 无 |
| `walk` | 4 | 180 | `true` | 无 |
| `run` | 4 | 120 | `true` | `vfx_sprint_legs`、`vfx_sprint_wind` |
| `walk_exhausted` | 4 | 240 | `true` | `vfx_exhaust_sweat` |
| `skid` | 4 | 140 | `false` | `vfx_skid_dust` |
| `jump` | 4 | 140 | `false` | 无 |
| `fall` | 4 | 150 | `false` | 无 |
| `roll` | 4 | 130 | `false` | `vfx_roll_ball` |
| `guard` | 4 | 220 | `true` | 无 |
| `parry_recoil` | 4 | 110 | `false` | 无 |
| `hit` | 4 | 120 | `false` | 无 |
| `death` | 4 | 180 | `false` | 无 |
| `attack_unarmed` | 4 | 103 | `true` | `vfx_punch_burst` |
| `cast` | 4 | 170 | `false` | `vfx_cast_charge`、`vfx_cast_burst` |

## 内置 VFX 库

`packages/pipeline/vfx/vfx-bank.json` 包含 19 个 `rle-b64/1` VFX 资产，总大小为 50,024 字节。

| 资产 ID | 单元格 | 帧数 | 单帧 ms | 循环 |
| --- | --- | ---: | ---: | --- |
| `vfx_slash_arc` | `32x32` | 4 | 70 | `true` |
| `vfx_slash_after` | `32x32` | 3 | 60 | `false` |
| `vfx_cast_charge` | `32x32` | 5 | 90 | `true` |
| `vfx_cast_burst` | `32x32` | 5 | 55 | `false` |
| `vfx_roll_ball` | `32x32` | 4 | 80 | `true` |
| `vfx_skid_dust` | `32x32` | 4 | 70 | `true` |
| `vfx_arrow_shot` | `32x32` | 4 | 60 | `false` |
| `vfx_dual_cross` | `32x32` | 4 | 55 | `false` |
| `vfx_exhaust_sweat` | `32x32` | 4 | 90 | `true` |
| `vfx_heavy_smash` | `32x32` | 4 | 70 | `false` |
| `vfx_lance_thrust` | `32x32` | 4 | 55 | `false` |
| `vfx_punch_burst` | `32x32` | 4 | 55 | `false` |
| `vfx_sprint_legs` | `32x32` | 4 | 80 | `true` |
| `vfx_sprint_wind` | `32x32` | 4 | 70 | `true` |
| `vfx_torch_flame_stk` | `32x32` | 5 | 100 | `true` |
| `vfx_silver_rapier_thrust` | `32x32` | 4 | 55 | `false` |
| `vfx_silver_scythe_cleave` | `32x32` | 4 | 70 | `false` |
| `vfx_silver_whip_arc` | `32x32` | 4 | 65 | `false` |
| `vfx_silver_reabsorb` | `32x32` | 4 | 70 | `true` |

## 四足物种

`pxs-gen ref --ref1` 与 `pxs-gen ref --id` 在 `quad_pet_64` 下接受 `--species` 参数。

| 物种 ID | 默认值 |
| --- | --- |
| `cat_chibi` | 否 |
| `dog_shiba` | 是 |
| `fox_spirit` | 否 |
| `teacup_piggy` | 否 |

![quad_pet_64_shiba 八方向矩阵](../assets/quadpet-8dir-matrix.png)

## 重新生成统计数据

在仓库根目录运行以下命令，核对每套角色的字节数、图层数、动作数以及 VFX 库大小。

```bash
node -e '
const fs = require("node:fs");
const path = require("node:path");
const rigs = ["side_chibi_64_mvp","cozy_48_pilot","studio_64_pilot","cozy_48_iso8","studio_64_iso8","chibi_32_iso8","heroic_128_pilot","heroic_256_pilot","quad_pet_64_shiba"];
const countLayers = (o) => {
	if (!o || typeof o !== "object") return 0;
	if (typeof o.indices === "string" && typeof o.width === "number" && typeof o.height === "number") return 1;
	return Object.values(o).reduce((n, v) => n + countLayers(v), 0);
};
let totalLayers = 0, totalBytes = 0;
for (const id of rigs) {
	const buf = fs.readFileSync(path.join("packages/pipeline/rigs", id, "rig.json"));
	const j = JSON.parse(buf.toString("utf8"));
	const layers = countLayers(j.actions) + countLayers(j.weapons) + countLayers(j.hats);
	totalLayers += layers;
	totalBytes += buf.byteLength;
	console.log(`${id}: profile=${j.profile} cell=${j.cell} layers=${layers} bytes=${buf.byteLength} actions=${Object.keys(j.actions).length}`);
}
const vfx = fs.readFileSync("packages/pipeline/vfx/vfx-bank.json");
const vj = JSON.parse(vfx.toString("utf8"));
console.log(`total: layers=${totalLayers} bytes=${totalBytes}`);
console.log(`vfx-bank: assets=${Object.keys(vj.assets).length} bytes=${vfx.byteLength}`);
'
```
