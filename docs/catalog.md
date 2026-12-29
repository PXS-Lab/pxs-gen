# Catalog

This reference lists the 9 shipped character rigs, 12 defined `RIG_PROFILES`, the 14 actions on `side_chibi_64_mvp`, the 19 bundled VFX assets, and the 4 quadruped species. All shipped rigs use `composition: 'complete'`, omitted `hairLayers`, explicit `slotSchema`, and `rle-b64/1` compression (with 24-color outfits on the 8 outfitted rigs; `heroic_256_pilot` is compiled base-only from the CC0 fine-pixel mannequin).

## Shipped rigs

Base strips use 24 colors on `side_chibi_64_mvp` and `quad_pet_64_shiba`, 16 colors on the other 6 outfitted rigs, and 8 colors on the CC0 `heroic_256_pilot` mannequin. Byte counts represent the full `rig.json` file size.

| Rig ID | Profile | Cell | Layers | `rle-b64/1` bytes | Actions | Outfits and gear | `slotSchema` sockets |
| --- | --- | --- | ---: | ---: | ---: | --- | --- |
| `side_chibi_64_mvp` | `side_chibi_64` | `64x64` | 71 | 251,976 | 14 | `adventurer_tunic`, `spirit_grimoire` | `weapon_float` |
| `cozy_48_pilot` | `cozy_48` | `48x48` | 28 | 56,818 | 1 | `cozy_tunic`, `cozy_hat` | `back`, `head_top` |
| `studio_64_pilot` | `studio_64` | `64x64` | 29 | 104,192 | 1 | `xianxia_robe`, `jade_sword`, `jade_crown` | `weapon_float`, `back`, `head_top` |
| `cozy_48_iso8` | `cozy_48_iso8` | `48x48` | 46 | 92,218 | 1 | `cozy_tunic`, `cozy_hat` | `back`, `head_top` |
| `studio_64_iso8` | `studio_64_iso8` | `64x64` | 47 | 159,350 | 1 | `xianxia_robe`, `jade_sword`, `jade_crown` | `weapon_float`, `back`, `head_top` |
| `chibi_32_iso8` | `chibi_32_iso8` | `32x32` | 47 | 71,362 | 1 | `urban_jacket`, `chibi_wand`, `chibi_beret` | `weapon_float`, `back`, `head_top` |
| `heroic_128_pilot` | `heroic_128` | `128x128` | 52 | 234,496 | 1 | `paladin_armor`, `paladin_helm_armor` (`full_head`), `paladin_circlet` | `back`, `head_top` |
| `heroic_256_pilot` | `heroic_256` | `256x256` | 3 | 83,141 | 1 | None (CC0 mannequin) | `back`, `head_top` |
| `quad_pet_64_shiba` | `quad_pet_64` | `64x64` | 48 | 141,885 | 1 | `adventure_bandana`, `mini_pack`, `spirit_bell`, `tiny_crown` | `weapon_float`, `back`, `head_top` |
| **Total** | **9 rigs** |  | **371** | **1,195,438** |  |  |  |

![side_chibi_64_mvp 14-action matrix](./assets/mvp-14-actions-matrix.png)

## Defined `RIG_PROFILES`

`RIG_PROFILES` defines 12 profiles. `chibi_32`, `heroic_128_iso8`, and `heroic_256_iso8` are defined without shipped starter rigs.

| Profile | Direction mode | Shipped rig |
| --- | --- | --- |
| `side_chibi_64` | `side2` (`R`, `L`) | `side_chibi_64_mvp` |
| `chibi_32` | `topdown4` (`S`, `E`, `N`, `W`) | None |
| `chibi_32_iso8` | `iso8` (8 dirs from 5 canonical) | `chibi_32_iso8` |
| `cozy_48` | `topdown4` (`S`, `E`, `N`, `W`) | `cozy_48_pilot` |
| `cozy_48_iso8` | `iso8` (8 dirs from 5 canonical) | `cozy_48_iso8` |
| `studio_64` | `topdown4` (`S`, `E`, `N`, `W`) | `studio_64_pilot` |
| `studio_64_iso8` | `iso8` (8 dirs from 5 canonical) | `studio_64_iso8` |
| `heroic_128` | `topdown4` (`S`, `E`, `N`, `W`) | `heroic_128_pilot` |
| `heroic_128_iso8` | `iso8` (8 dirs from 5 canonical) | None |
| `heroic_256` | `topdown4` (`S`, `E`, `N`, `W`) | `heroic_256_pilot` |
| `heroic_256_iso8` | `iso8` (8 dirs from 5 canonical) | None |
| `quad_pet_64` | `quad_iso8` (8 dirs from 5 canonical) | `quad_pet_64_shiba` |

## `side_chibi_64_mvp` actions

`side_chibi_64_mvp` ships 14 actions with 4 frames each (56 frames total). Six actions include `vfxRefs`.

| Action | Frames | Frame ms | Loop | `vfxRefs` |
| --- | ---: | ---: | --- | --- |
| `idle` | 4 | 220 | `true` | None |
| `walk` | 4 | 180 | `true` | None |
| `run` | 4 | 120 | `true` | `vfx_sprint_legs`, `vfx_sprint_wind` |
| `walk_exhausted` | 4 | 240 | `true` | `vfx_exhaust_sweat` |
| `skid` | 4 | 140 | `false` | `vfx_skid_dust` |
| `jump` | 4 | 140 | `false` | None |
| `fall` | 4 | 150 | `false` | None |
| `roll` | 4 | 130 | `false` | `vfx_roll_ball` |
| `guard` | 4 | 220 | `true` | None |
| `parry_recoil` | 4 | 110 | `false` | None |
| `hit` | 4 | 120 | `false` | None |
| `death` | 4 | 180 | `false` | None |
| `attack_unarmed` | 4 | 103 | `true` | `vfx_punch_burst` |
| `cast` | 4 | 170 | `false` | `vfx_cast_charge`, `vfx_cast_burst` |

## Bundled VFX bank

`packages/pipeline/vfx/vfx-bank.json` contains 19 `rle-b64/1` VFX assets totaling 50,024 bytes.

| Asset ID | Cell | Frames | Frame ms | Loop |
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

## Quadruped species

`pxs-gen ref --ref1` and `pxs-gen ref --id` accept `--species` for `quad_pet_64`.

| Species ID | Default |
| --- | --- |
| `cat_chibi` | No |
| `dog_shiba` | Yes |
| `fox_spirit` | No |
| `teacup_piggy` | No |

![quad_pet_64_shiba 8-direction matrix](./assets/quadpet-8dir-matrix.png)

## Regenerate counts

Run this command from the repository root to verify every rig byte size, layer count, frame total, and VFX bank total.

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
