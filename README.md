# pxs-gen

<p align="center">
  <a href="./README.zh-CN.md">简体中文</a> | <strong>English</strong>
</p>

Source-preserving `Z0–Z8` pixel-art character rigs and runtime (`PXS-Rig`), shipping complete-skin 24-color characters with zero-ghosting playback plus backward-compatible multi-layer, multi-slot gear, LUT, and VFX compositing for browsers (Canvas 2D) and Node.js. Zero-DOM player · `mountRig` · `<pxs-rig>` · pure PXS-Rig CLI · Character Studio Viewer.

![Character Studio showing side_chibi_64_mvp casting with Spirit Grimoire and VFX](./docs/assets/studio-complete-showcase.png)

## Antigravity (AGY) Plugin

This repository is also a single-repo Antigravity plugin ([`.antigravity-plugin/`](./.antigravity-plugin/README.md)) with AGY Desktop App support.

```bash
agy plugin install https://github.com/PXS-Lab/pxs-gen
```

- **Prerequisites:** Node `>= 22.18.0` and the AGY built-in `image-generator` provider (zero configuration, no API key). Outside AGY, fall back to the `gemini-api` CLI or Mode B manual image upload.
- **Skills (five):** `pxs-create` (master entry from one prompt to a character in your project), `pxs-use` (consumer integration for existing rigs and 60-second zero-image starters), `pxs-character-gen`, `pxs-action-create`, and `pxs-character-export`.
- **Native PXS Studio MCP App:** in the AGY Desktop App, `pxs_preview_rig` opens an inline preview card, `pxs_open_studio` opens the PXS Studio workbench in the side panel or full page, and double-clicking a `.pxsrig` file opens its viewer. The `studio` server declares five tools: those three plus the app-only helpers `pxs_read_rig` and `pxs_list_rigs` (`visibility: ["app"]`). `.pxsrig`, `.json` and `.rig.json` are the same `pxs-rig-character/1` JSON across the CLI, Studio, Export and `loadRig`.
- **Desktop App workflow:** intermediates stay in `./.pxs-gen/<char-id>/` inside the project workspace. The CLI fallback is `pxs-gen preview --bundle <rig.json> --dir <dir>` for the live Studio, or `pxs-gen preview --bundle <rig.json> --out-html <file.html>` for a single-file preview in the Auxiliary Pane with no localhost port.

## Quick Start

```bash
npm install pxs-gen
```

Zero-image start from a built-in starter, then inspect the bundle before integrating:

```bash
npx -y @pxs-gen/cli@next rig starter --list
npx -y @pxs-gen/cli@next rig starter --id side_chibi_64_mvp --out public/rigs/side_chibi_64_mvp --with-vfx
npx -y @pxs-gen/cli@next rig inspect public/rigs/side_chibi_64_mvp/rig.json
```

`.pxsrig`, `.json` and `.rig.json` are interchangeable `pxs-rig-character/1` bundles: `loadRig`, the CLI, Studio and Export accept all three, and `.pxsrig` is only an extension.

Host a `pxs-rig-character/1` bundle ([`side_chibi_64_mvp/rig.json`](./packages/workspace/rigs/side_chibi_64_mvp/rig.json)) and optional `vfx-bank/1` bank ([`vfx-bank.json`](./packages/viewer/assets/vfx-bank.json)).

- **Environments:** `pxs-gen`, `pxs-gen/runtime`, and `pxs-gen/render-canvas2d` are Node/SSR-safe to import. `createRigPlayer`, `composeRigFrame`, and `evaluateActionAvailability` are zero-DOM; `loadRig`/`loadVfxBank` need only `fetch`. `mountRig` and `definePxsRig()`/`<pxs-rig>` are browser-only at call time (`useEffect`, `onMounted`).

**Declarative `<pxs-rig>`:** register once with `definePxsRig()` (native ESM import map example: [`examples/rig-canvas2d/index.html`](./examples/rig-canvas2d/index.html)).

```html
<script type="module">
  import { definePxsRig } from 'pxs-gen/render-canvas2d';
  definePxsRig();
</script>
<pxs-rig src="/rigs/side_chibi_64_mvp/rig.json" vfx-src="/vfx/vfx-bank.json" action="cast" direction="R" scale="4" float-weapon="spirit_grimoire"></pxs-rig>
```

- `src`/`vfx-src` load via `loadRig`/`loadVfxBank` with abort-on-disconnect; events: `pxs-load`, `pxs-error`; handles: `.rig`, `.vfxBank`, `.player`, `.controller`, `.frame`. Assigning `.rig` swaps atomically (builds controller, replays attributes, validates `scale`, renders first frame before replacing the active controller).
- Attributes: `src`, `vfx-src`, `action`, `direction`, `outfit`, `palette`, `weapon`, `hat`, `main-hand`, `off-hand`, `float-weapon`, `back`, `scale`, `flip`, `paused`, `show-vfx`, `hair-mode`, `carry-mode`, `unified-outline`. Absent slot attributes are skipped on init so `weapon`/`hat` apply.

**Vanilla JavaScript:** `mountRig(canvas, bundle, options?)` sizes the canvas to `bundle.cell`, starts a `RigController` (or one frame if `paused: true`), and returns `{ player, controller, setScale, setFlip, destroy }`.

```js
import { loadRig, mountRig } from 'pxs-gen';
const bundle = await loadRig('/rigs/side_chibi_64_mvp/rig.json');
const rig = mountRig(document.querySelector('canvas'), bundle, { scale: 4, action: 'cast' });
rig.player.setLoadout({ weapon_float: 'spirit_grimoire' });
// rig.destroy() stops playback.
```

<details>
<summary>React and Vue examples (<code>mountRig</code>)</summary>

**React**

```tsx
import { useEffect, useRef } from 'react';
import { loadRig, mountRig, type MountedRig } from 'pxs-gen';
export function CharacterCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let off = false, m: MountedRig | undefined;
    loadRig('/rigs/side_chibi_64_mvp/rig.json').then((b) => {
      if (!off && ref.current) m = mountRig(ref.current, b, { scale: 4, action: 'idle' });
    });
    return () => { off = true; m?.destroy(); };
  }, []);
  return <canvas ref={ref} />;
}
```

**Vue**

```vue
<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { loadRig, mountRig, type MountedRig } from 'pxs-gen';
const canvasRef = ref<HTMLCanvasElement | null>(null);
let m: MountedRig | undefined;
onMounted(async () => {
  const b = await loadRig('/rigs/side_chibi_64_mvp/rig.json');
  if (canvasRef.value) m = mountRig(canvasRef.value, b, { scale: 4, action: 'idle' });
});
onBeforeUnmount(() => m?.destroy());
</script>
<template><canvas ref="canvasRef" /></template>
```
</details>

**Headless:** `createRigPlayer(bundle, options?)` returns a zero-DOM player yielding `RgbaSprite` (`{ width, height, rgba }`).

```ts
import { createRigPlayer } from 'pxs-gen/runtime';
const player = createRigPlayer(bundle, { action: 'cast', direction: 'R', loadout: { weapon_float: 'spirit_grimoire' } });
player.setPalette('ember').step(100);
const sprite = player.renderFrame();
```

## Visual Showcase

**14 actions on `side_chibi_64_mvp`** — 56 frames with `spirit_grimoire` and cast VFX.

![side_chibi_64_mvp 14-action matrix](./docs/assets/mvp-14-actions-matrix.png)

| `full_head` suppression (`paladin_helm_armor`) | Quadruped 3-slot loadout (`quad_pet_64_shiba`) |
|---|---|
| ![heroic_128_pilot in Paladin Helm Armor with headgear suppressed](./docs/assets/studio-heroic-full-head.png) | ![quad_pet_64_shiba equipped on weapon_float, back, and head_top](./docs/assets/studio-quadpet-3slot.png) |

| Quadruped 8-direction matrix (`quad_pet_64_shiba`) | Isometric 8-direction (`studio_64_iso8`) |
|---|---|
| ![quad_pet_64_shiba 8-direction matrix](./docs/assets/quadpet-8dir-matrix.png) | ![studio_64_iso8 in Character Studio](./docs/assets/studio-iso8-showcase.png) |

## Shipped Catalog & Compression

Eight shipped rigs (`side_chibi_64_mvp` default) ship eight profiles (`side_chibi_64`, `cozy_48`, `studio_64`, `cozy_48_iso8`, `studio_64_iso8`, `chibi_32_iso8`, `heroic_128`, `quad_pet_64`); `RIG_PROFILES` defines two additional profiles with no shipped rig (`chibi_32`, `heroic_128_iso8`). All use `composition: 'complete'` (24-color outfits, omitted `hairLayers`, explicit `slotSchema`, `rle-b64/1`); `base` is 24 colors on `side_chibi_64_mvp`/`quad_pet_64_shiba` and 16 on the other six. Directions: `side2` (`R`/`L`), `topdown4` (`S`/`E`/`N`/`W`), `iso8`/`quad_iso8` (8 dirs from 5 canonical). [`vfx-bank.json`](./packages/viewer/assets/vfx-bank.json) ships 19 `rle-b64/1` VFX assets (50,024 B).

| Rig id | Profile | Cell | Layers | `rle-b64/1` bytes | Actions | Outfits / Gear / `slotSchema` sockets |
|---|---|---|---:|---:|---:|---|
| `side_chibi_64_mvp` | `side_chibi_64` | `64×64` | 71 | 251,976 | 14 | `adventurer_tunic`, `spirit_grimoire` · `weapon_float` |
| `cozy_48_pilot` | `cozy_48` | `48×48` | 28 | 56,818 | 1 | `cozy_tunic`, `cozy_hat` · `back`, `head_top` |
| `studio_64_pilot` | `studio_64` | `64×64` | 29 | 104,192 | 1 | `xianxia_robe`, `jade_sword`, `jade_crown` · `weapon_float`, `back`, `head_top` |
| `cozy_48_iso8` | `cozy_48_iso8` | `48×48` | 46 | 92,218 | 1 | `cozy_tunic`, `cozy_hat` · `back`, `head_top` |
| `studio_64_iso8` | `studio_64_iso8` | `64×64` | 47 | 159,350 | 1 | `xianxia_robe`, `jade_sword`, `jade_crown` · `weapon_float`, `back`, `head_top` |
| `chibi_32_iso8` | `chibi_32_iso8` | `32×32` | 47 | 71,362 | 1 | `urban_jacket`, `chibi_wand`, `chibi_beret` · `weapon_float`, `back`, `head_top` |
| `heroic_128_pilot` | `heroic_128` | `128×128` | 52 | 234,496 | 1 | `paladin_armor`, `paladin_helm_armor` (`full_head`), `paladin_circlet` · `back`, `head_top` |
| `quad_pet_64_shiba` | `quad_pet_64` | `64×64` | 48 | 141,885 | 1 | `adventure_bandana`, `mini_pack`, `spirit_bell`, `tiny_crown` · `weapon_float`, `back`, `head_top` |
| **Total** | **8 rigs / 8 profiles** | — | **368** | **1,112,297** | — | — |

- **`side_chibi_64_mvp` actions (56 frames):** `idle`, `walk`, `run`, `walk_exhausted`, `skid`, `jump`, `fall`, `roll`, `guard`, `parry_recoil`, `hit`, `death`, `attack_unarmed`, `cast`; 6 carry `vfxRefs` (`run`, `walk_exhausted`, `skid`, `roll`, `attack_unarmed`, `cast`).
- **`rle-b64/1`:** synchronous `[run 1..255, value]` base64 codec (zero deps); `raw-b64/1` supported via `decodeRigIndices`/`encodeRigIndices`/`transcodeRigBundle` or `pxs-gen rig transcode`. Byte column = `rig.json` size (`rig stats` `bytes`).

## Runtime Architecture & API

All shipped bundles use **`composition: 'complete'`** (full zero-ghosting character frames baked into each 24-color outfit; `hairLayers` omitted). Custom rigs keep backward-compatible **`'layered'`** compositing (`Z0` back, `Z1` `hair_back`, `Z2` intact `base_body`, `Z3` outfit, `Z4` `hair_bangs`, `Z5` `hair_top`, `Z6` headgear/front, `Z7` hand weapon, optional `Z8` unified outline). Full contracts: [`.agents/specs/`](./.agents/specs/README.md).

| Import | Exports | Environment |
|---|---|---|
| `pxs-gen` | `pxs-gen/runtime` + `mountRig`, `definePxsRig`, `RigController`, `drawRigFrame`, Canvas types | Node/SSR import-safe |
| `pxs-gen/runtime` | `createRigPlayer`, `loadRig`, `loadVfxBank`, `resolveSlotSchema`, `evaluateActionAvailability`, compositor/codec/taxonomy | Headless / Node-safe |
| `pxs-gen/render-canvas2d` | `mountRig`, `RigController`, `drawRigFrame`, `definePxsRig`, Canvas types | Browser call only |

| Method group | Methods |
|---|---|
| Playback | `play(actionId)`, `playIntent(intent, opts?)` (unlocked-first, `attack` excludes `cast`), `step(dtMs)`, `renderFrame()` |
| Equipment (chainable) | `setSlot`, `setLoadout` (partial patch), `setMainHand`, `setOffHand`, `setFloatWeapon`, `setBack`, `setWeapon`, `setHat` |
| Appearance/VFX | `setDirection`, `setOutfit`, `setPalette`, `setHairMode`, `setCarryMode`, `setUnifiedOutline`, `setVfxBank`, `setShowVfx`, `setSpeed` |
| Introspection | `getState()`, `getSlots()`, `getSchema()`, `getDirections()`, `getPalettes()`, `getAvailableActions()` |

- **Loaders & options:** `loadRig` checks `pxs-rig-character/1` and non-empty `actions`; `loadVfxBank` checks `vfx-bank/1` (`rle-b64/1` strips). `createRigPlayer` accepts `action`, `direction`, `outfit`, `loadout`, `weapon`, `hat`, `palette`, `hairMode`, `carryMode`, `unifiedOutline`, `vfxBank`, `showVfx`, `speed`, `slotOverrides`.
- **Slots, DNF & `full_head`:** `resolveSlotSchema(bundle)` falls back to 5-socket humanoid `LEGACY_SLOT_SCHEMA` for custom rigs. All 8 shipped bundles omit `taxonomy.requirements`, though inferred combat rules still apply (on `side_chibi_64_mvp`, `cast` unlocks with `weapon_float` equipped); `primaryWeaponSlot` is `'weapon_float'` on 5 rigs, `null` on `cozy_48_*` and `heroic_128_pilot`. Custom rigs retain simultaneous `hand_R`/`hand_L`/`weapon_float`, `2h` clearing (`reservedByTwoHand`, never clears `weapon_float`), `dual`, and DNF `evaluateActionAvailability`. `coverage: 'full_head'` defaults `headOcclude: 'full'` and `suppressesHeadgear: true` (preserving selected id). Shipped hats all use `hairMode: 'accessory'`; `'hat'` and deprecated `'helmet'` stay supported.
- **VFX & `MountKind`:** `vfxRefs` come from `action.taxonomy.vfxRefs` (override `vfx[actionId]` wins); `showVfx` defaults to `bundle.showVfx ?? true`. `MountKind` = `'weapon_grip' | 'weapon_float' | 'headwear' | 'back'`.

## Character Studio Viewer

Run `npx -y @pxs-gen/cli preview` (default `127.0.0.1:4173`), with an 8-rig switcher (`rigs-manifest.json`), grouped Action Browser (5 categories, Combat Loadout Bar, unlocked-only tree, locked drawer), direction strips, searchable LUTs (`original`, `ember`, `frost`, `forest`), 19-asset VFX gallery, and `Wardrobe | Palette | Slot Editor` tabs (`?tab=palette`, `?tab=slots`). Unavailable slots and hair-calibration controls hide automatically when omitted. URL sync keeps rig, action, slots, outfit, palette, zoom, and tab (`mainHand` overrides `weapon`; `back=0` hides `hair_back`). Read-only by default (`403 VIEWER_SLOTS_READ_ONLY`); `--slots-file <path>` enables checked loopback `GET`/`PUT`.

## CLI

Package `@pxs-gen/cli`, binary `pxs-gen`:

| Command | Flags |
|---|---|
| `preview` | `--port <n>` (`4173`), `--dist <dir>`, `--slots-file <path>`; `--bundle <rig.json> [--dir <dir>]` (live Studio; `--dir` scans for `rig.json`, `*.rig.json` and `*.pxsrig`); `--bundle <rig.json> --out-html <file.html> [--vfx <vfx-bank.json>] [--with-default-vfx] [--title <str>]` |
| `ref` | `--list-profiles`; `--ref1 --profile <id> [--species <species>] --out <dir>`; `--id <actionId> --profile <id> [--dir <code\|all>] [--species <species>] --out <dir>`; `--action <file> [--profile <id>] [--dir <dir>] --out <dir>` |
| `extract` | `--input <file> --profile <id> [--layout <1x4\|2x4>] --out <dir> [--preserve-air-lift] [--auto-pitch] [--dir <dir>]` |
| `rig compile` | `--config <file> --out <file>` (writes `rle-b64/1`; `out` ≠ `config`) |
| `rig stats` | `<file>` (JSON: `layerCount`, `codecs`, `directions`, `actions`, `bytes`) |
| `rig transcode` | `<file> --codec <rle-b64/1\|raw-b64/1> --out <file>` (`out` ≠ input) |
| `rig starter` | `--list`; `--id <id> --out <dir> [--with-vfx]` |
| `rig inspect` | `<file>` (JSON: `schemaVersion`, `id`, `profile`, `cell`, `outfits`, `actions`, `directions`, `weapons`, `hats`, `palettes`, `codecs`, `bytes`, and an integration `snippet`) |
| `rig pack` | `--id <charId> --profile <id> --action <spec> [--action <spec> ...] [--outfit-id <id>] [--outfit-label <label>] [--out <rig.json>]`; `--base <existing.rig.json\|.pxsrig> --action <spec> [...]` (incremental add or update) |
| `rig vfx-bank` | `--out <file.json>` |
| `export <dir\|rig.json\|.pxsrig>` | `--out <dir>`, `--formats`, `--actions`, `--scale 1\|2\|4`, `--padding 0..16`, `--facing e\|w`, `--bg`, `--slots-file`, `--outfit <id\|none>` |

- `ref --list-profiles` returns all ten `RIG_PROFILES`, per-profile preset actions, and the quadruped `--species` list (`cat_chibi`, `dog_shiba`, `fox_spirit`, `teacup_piggy`; `quad_pet_64` defaults to `dog_shiba`). `ref --id` runs all ten profiles without the submodule or Python (`side_chibi_64` presets plus `attack`; other profiles `idle`, `walk`, `run`), `--dir all` writes `<DIR>/` subdirectories, and `heroic_128*` emits `ref2_h0.png` + `ref2_h1.png`; `ref --action` supports all `RIG_PROFILES` except `quad_pet_64` (`1x4`: 4 keyframes, `2x4`: 8).
- `rig pack` compiles `baseComposition: 'complete'` + `omitHairLayers: true` from four `--action <spec>` forms (`<actionId>=<rawPath>`, `<actionId>=<rawPath>@<action.json>`, `<actionId>:<DIR>=<rawPath>`, `<actionId>:<DIR>=<h0.png>,<h1.png>`) and prints `{ id, profile, out, bytes, layerCount, actions, directions, maxLeakPct, floatingFootAlerts }`; `rig pack --base` adds or updates only the supplied actions and outfits in an existing `.rig.json` or `.pxsrig` bundle, leaving untouched entries byte-identical; `rig starter` exports a bundled zero-image starter and `rig inspect` prints the bundle inventory and integration snippet; `rig vfx-bank` exports the bundled `vfx-bank/1` JSON.
- `extract4FramesAutoPitch` (`--preserve-air-lift`) samples each frame inside its own vertical bbox before a clamped post-sample shift.
- `export` formats: `png`, `gif`, `frames`, `aseprite`, `texturepacker`, `godot`, `indexed`, `lut`, `manifest`, `zip` (default `indexed,lut`; engine formats also emit PNG). `--hide-equipment`/`--extension` are no-ops on rig export.

## Packages & Roadmap

Lockstep npm packages (`examples/rig-canvas2d/` hosts the standalone 8-rig import-map demo; `examples/game-loop-canvas2d/` is a playable Canvas 2D game loop with WASD movement, `Space` one-shots and LUT switching):

| Package | Contents |
|---|---|
| `pxs-gen` | `dist/` library exporting `.`, `./runtime`, and `./render-canvas2d` |
| `@pxs-gen/cli` | `pxs-gen` binary and static Character Studio Viewer assets |

**Planned (not yet shipped):** v0.2 Weapon-Baked Skins / Action Kits (`I-000137`) and v2 Independent Swappable Head Pipeline (`I-000131`).

## Development

```bash
npm install && npm run typecheck && npm run build && npm run build:packages && npm test
```

Node requirement: [`package.json`](./package.json) `engines.node`. Releases use `npm run release:publish` (OIDC Trusted Publishing) and `npm run release:bootstrap`; `scripts/release-version.ts` bumps `package.json`, `package-lock.json`, and `.antigravity-plugin/plugin.json` in lockstep. Optional read-only submodule `skills/nb3-pixel-character-craft` provides CC0 mannequins/starters (emitter/extractor are MIT ports); core builds run without it.

## License

MIT for code, tools, Viewer, and docs; CC0 1.0 Universal for original art, mannequins, and sample sprites. See [LICENSE](./LICENSE).
