# pxs-gen

<p align="center">
  <a href="./README.zh-CN.md">简体中文</a> | <strong>English</strong>
</p>

Source-preserving `Z0–Z8` pixel-art character rigs and runtime (`PXS-Rig`), shipping complete-skin 24-color characters with zero-ghosting playback plus full backward compatibility for multi-layer, multi-slot gear, LUT, and VFX compositing in browsers (Canvas 2D) or headless Node.js. Zero-DOM player core · synchronous `mountRig` · `<pxs-rig>` custom element · pure PXS-Rig CLI · Character Studio Viewer.

![Character Studio showing side_chibi_64_mvp in complete-skin Adventurer Tunic casting with floating Spirit Grimoire and cast VFX beside the Combat Loadout bar and Wardrobe](./docs/assets/studio-complete-showcase.png)

## Quick Start

```bash
npm install pxs-gen
```

`pxs-gen` ships runtime code, not rig JSON files. Host a `pxs-rig-character/1` bundle (repo example: [`side_chibi_64_mvp/rig.json`](./packages/workspace/rigs/side_chibi_64_mvp/rig.json)) and optionally a `vfx-bank/1` bank ([`vfx-bank.json`](./packages/viewer/assets/vfx-bank.json)) at URLs your app can fetch.

- **Runtime environments:** `pxs-gen`, `pxs-gen/runtime`, and `pxs-gen/render-canvas2d` are Node/SSR-safe to import — module evaluation never touches `window`, `document`, or `customElements`.
- **Headless / Node-safe:** `createRigPlayer`, `composeRigFrame`, and `evaluateActionAvailability` run without DOM; `loadRig` and `loadVfxBank` need only `fetch` (built into Node.js, or pass `fetchImpl`).
- **Browser-only at call time:** `mountRig` needs a `<canvas>` (and `requestAnimationFrame` unless `paused: true`); `definePxsRig()` and `<pxs-rig>` need DOM `customElements`. Call them in client lifecycles (`useEffect`, `onMounted`).

**Declarative `<pxs-rig>`:** register once with `definePxsRig()`, then load from URLs. Bundlers resolve subpaths from `package.json` `exports`; native browser ESM without a bundler uses an import map for `pxs-gen`, `pxs-gen/runtime`, and `pxs-gen/render-canvas2d` (see [`examples/rig-canvas2d/index.html`](./examples/rig-canvas2d/index.html)).

```html
<script type="module">
  import { definePxsRig } from 'pxs-gen/render-canvas2d';
  definePxsRig();
</script>
<pxs-rig src="/rigs/side_chibi_64_mvp/rig.json" vfx-src="/vfx/vfx-bank.json" action="cast" direction="R" scale="4" float-weapon="spirit_grimoire"></pxs-rig>
```

- `src` loads via `loadRig` and `vfx-src` via `loadVfxBank`; changing either reloads it, and disconnecting aborts pending requests and stops playback. Events: `pxs-load` (`detail: { rig, vfxBank }`) and `pxs-error` (`detail: { error, source: 'rig' | 'vfx' }`). Handles: `.rig`, `.vfxBank`, `.player`, `.controller`, `.frame`.
- Assigning `.rig` swaps atomically: the new bundle is built, attributes are replayed, `scale` is parsed, and the initial frame is rendered before the active controller and bundle are replaced.
- Attributes cover URLs (`src`, `vfx-src`), state (`action`, `direction`, `outfit`, `palette`), slots (`weapon`, `hat`, `main-hand`, `off-hand`, `float-weapon`, `back`), and display (`scale`, `flip`, `paused`, `show-vfx`, `hair-mode`, `carry-mode`, `unified-outline`). Absent slot attributes are skipped on init so `weapon` (`primaryWeaponSlot`) and `hat` (`headgear`) apply.

**Vanilla JavaScript:** `mountRig(canvas, bundle, options?)` synchronously sizes the canvas to `bundle.cell`, enables pixelated rendering, starts a `RigController` (or paints one frame when `paused: true`), and returns `{ player, controller, setScale, setFlip, destroy }`. Pre-parsed bundle JSON can be passed directly without `loadRig`.

```js
import { loadRig, mountRig } from 'pxs-gen';
const bundle = await loadRig('/rigs/side_chibi_64_mvp/rig.json');
const rig = mountRig(document.querySelector('canvas'), bundle, { scale: 4, action: 'cast' });
rig.player.setLoadout({ weapon_float: 'spirit_grimoire' });
// On teardown: rig.destroy() stops the animation loop.
```

<details>
<summary>React and Vue examples (<code>mountRig</code>)</summary>

**React**

```tsx
import { useEffect, useRef } from 'react';
import { loadRig, mountRig, type MountedRig } from 'pxs-gen';
export function CharacterCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let cancelled = false, mounted: MountedRig | undefined;
    loadRig('/rigs/side_chibi_64_mvp/rig.json').then((bundle) => {
      if (!cancelled && canvasRef.current) mounted = mountRig(canvasRef.current, bundle, { scale: 4, action: 'idle' });
    });
    return () => { cancelled = true; mounted?.destroy(); };
  }, []);
  return <canvas ref={canvasRef} />;
}
```

**Vue**

```vue
<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { loadRig, mountRig, type MountedRig } from 'pxs-gen';
const canvasRef = ref<HTMLCanvasElement | null>(null);
let mounted: MountedRig | undefined;
onMounted(async () => {
  const bundle = await loadRig('/rigs/side_chibi_64_mvp/rig.json');
  if (canvasRef.value) mounted = mountRig(canvasRef.value, bundle, { scale: 4, action: 'idle' });
});
onBeforeUnmount(() => mounted?.destroy());
</script>
<template><canvas ref={canvasRef} /></template>
```
</details>

**Headless:** `createRigPlayer(bundle, options?)` returns a zero-DOM player producing `RgbaSprite` (`{ width, height, rgba }`) from `renderFrame()`, with time driven by `step(dtMs)` in browsers, workers, and Node.js.

```ts
import { createRigPlayer } from 'pxs-gen/runtime';
const player = createRigPlayer(bundle, { action: 'cast', direction: 'R', loadout: { weapon_float: 'spirit_grimoire' } });
player.setPalette('ember'); // chainable setters return the player
player.step(100);          // advance 100 ms
const sprite = player.renderFrame(); // { width, height, rgba }
```

## Visual Showcase

**14 actions on `side_chibi_64_mvp`** — 56 frames across weapon-independent locomotion, defense, reaction, and combat actions with floating `spirit_grimoire` and cast VFX.

![Matrix of side_chibi_64_mvp showing all 14 actions across 4 frames each with 24-color adventurer_tunic, spirit_grimoire, and action VFX](./docs/assets/mvp-14-actions-matrix.png)

| `full_head` suppression — `paladin_helm_armor` suppresses `paladin_circlet` without clearing the selected id | Quadruped three-slot loadout — `quad_pet_64_shiba` equipped on `weapon_float`, `back`, and `head_top` |
|---|---|
| ![Character Studio showing heroic_128_pilot in complete-skin Paladin Helm Armor facing S with headgear suppression notice and the 19-asset VFX Gallery](./docs/assets/studio-heroic-full-head.png) | ![Character Studio showing quad_pet_64_shiba facing SE with Spirit Bell, Mini Pack, Tiny Crown, and Adventure Bandana](./docs/assets/studio-quadpet-3slot.png) |

| Quadruped 8-direction matrix — `quad_pet_64_shiba` across Base, Bandana, and 3-slot full loadouts | Isometric 8-direction showcase — `studio_64_iso8` in Character Studio |
|---|---|
| ![Eight-direction matrix of quad_pet_64_shiba across S, SE, E, NE, N, NW, W, and SW comparing Base, adventure_bandana, and 3-slot full](./docs/assets/quadpet-8dir-matrix.png) | ![Character Studio showcasing studio_64_iso8 facing S with Jade Sword, Jade Crown, and complete-skin Xianxia Robe](./docs/assets/studio-iso8-showcase.png) |

## Shipped Catalog & Compression

Eight rigs ship in `rigs-manifest.json` (`side_chibi_64_mvp` is default) using eight shipped profiles, while `RIG_PROFILES` defines ten profiles: `side_chibi_64`, `chibi_32`, `chibi_32_iso8`, `cozy_48`, `cozy_48_iso8`, `studio_64`, `studio_64_iso8`, `heroic_128`, `heroic_128_iso8`, `quad_pet_64`. Every shipped bundle uses `composition: 'complete'` skins with 24-color outfit palettes, omitted `hairLayers`, and explicit `slotSchema` (`base` strip palette is 24 colors on `side_chibi_64_mvp` and `quad_pet_64_shiba`, and 16 colors on the other six rigs). Direction modes: `side2` (`R`/`L`), `topdown4` (`S`/`E`/`N`/`W`), `iso8`, and `quad_iso8` (eight directions, mirrored from five canonical directions). The Character Studio bank [`vfx-bank.json`](./packages/viewer/assets/vfx-bank.json) ships 19 `rle-b64/1` VFX assets (50,024 bytes).

| Rig id | Profile | Cell | Layers | `rle-b64/1` bytes | Actions | Explicit `slotSchema` sockets |
|---|---|---|---:|---:|---:|---|
| `side_chibi_64_mvp` | `side_chibi_64` | `64×64` | 71 | 251,976 | 14 | `weapon_float` |
| `cozy_48_pilot` | `cozy_48` | `48×48` | 28 | 56,818 | 1 | `back`, `head_top` |
| `studio_64_pilot` | `studio_64` | `64×64` | 29 | 104,192 | 1 | `weapon_float`, `back`, `head_top` |
| `cozy_48_iso8` | `cozy_48_iso8` | `48×48` | 46 | 92,218 | 1 | `back`, `head_top` |
| `studio_64_iso8` | `studio_64_iso8` | `64×64` | 47 | 159,350 | 1 | `weapon_float`, `back`, `head_top` |
| `chibi_32_iso8` | `chibi_32_iso8` | `32×32` | 47 | 71,362 | 1 | `weapon_float`, `back`, `head_top` |
| `heroic_128_pilot` | `heroic_128` | `128×128` | 52 | 234,496 | 1 | `back`, `head_top` |
| `quad_pet_64_shiba` | `quad_pet_64` | `64×64` | 48 | 141,885 | 1 | `weapon_float`, `back`, `head_top` |
| **Total** | **8 rigs / 8 shipped profiles** | — | **368** | **1,112,297** | — | — |

- **`side_chibi_64_mvp`:** outfit `adventurer_tunic` (default, `composition: 'complete'`, `body`); floating weapon `spirit_grimoire` (`socket: 'weapon_float'`, `mount: 'weapon_float'`, `grip: 'float'`, `weaponClass: 'any'`); hatless (`hats: {}`); 14 weapon-independent actions (56 frames): `idle`, `walk`, `run`, `walk_exhausted`, `skid`, `jump`, `fall`, `roll`, `guard`, `parry_recoil`, `hit`, `death`, `attack_unarmed`, and `cast`. Six actions carry `taxonomy.vfxRefs` (`run`, `walk_exhausted`, `skid`, `roll`, `attack_unarmed`, `cast`).
- **Other shipped rigs (all `walk`):** `cozy_48_pilot`/`cozy_48_iso8` (`cozy_tunic`, `cozy_hat` `accessory`, no weapon), `studio_64_pilot`/`studio_64_iso8` (`xianxia_robe`, `jade_sword` on `weapon_float`, `jade_crown` `accessory`), `chibi_32_iso8` (`urban_jacket`, `chibi_wand` on `weapon_float`, `chibi_beret` `accessory`), `heroic_128_pilot` (`paladin_armor` default and `paladin_helm_armor` `full_head`, `paladin_circlet` `accessory`, no weapon), and `quad_pet_64_shiba` (`adventure_bandana`, `mini_pack` on `back`, `spirit_bell` on `weapon_float`, `tiny_crown` `accessory`).
- **`rle-b64/1` codec:** zero-dependency and synchronous, encoding palette index bytes as base64 of `[run 1..255, value]` byte pairs with no `Buffer`, zlib, or `CompressionStream`. `raw-b64/1` is supported for decode/transcode via `decodeRigIndices`, `encodeRigIndices`, `transcodeRigBundle`, or `pxs-gen rig transcode`. All **368** layers use `rle-b64/1`; the byte column is each `rig.json` size reported by `rig stats` (`bytes`), totaling **1,112,297 bytes** on disk.

## Runtime Architecture & API

`pxs-gen` supports two outfit composition modes. All shipped bundles use **`composition: 'complete'`**, where each outfit layer is a full zero-ghosting character frame (body, hair, and outfit baked together with a 24-color palette; `hairLayers` omitted) so the compositor skips `base_body` and split hair layers for that outfit. Custom rigs can still use the backward-compatible **`'layered'`** mode (`Z0` back attachments, `Z1` `hair_back`, `Z2` `base_body`, `Z3` outfit, `Z4` `hair_bangs`, `Z5` `hair_top`, `Z6` headgear/front attachments, `Z7` hand weapon, optional `Z8` unified outline), where `base_body` pixels stay intact when hair or gear is hidden. For full contracts, see [`.agents/specs/`](./.agents/specs/README.md).

| Import | Exports | Environment |
|---|---|---|
| `pxs-gen` (root) | All of `pxs-gen/runtime` + `mountRig`, `definePxsRig`, `RigController`, `drawRigFrame`, Canvas types | Safe to import in Node/SSR |
| `pxs-gen/runtime` | `createRigPlayer`, `loadRig`, `loadVfxBank`, `resolveSlotSchema`, `evaluateActionAvailability`, compositor/codec/taxonomy helpers and types | Safe to import and run headless |
| `pxs-gen/render-canvas2d` | `mountRig`, `RigController`, `drawRigFrame`, `definePxsRig`, Canvas types | Safe to import; call in browser only |

- **Loaders:** `loadRig(input, init?, fetchImpl?)` validates `schemaVersion === 'pxs-rig-character/1'`, required fields (`id`, `profile`, `cell`, `viewport`, `actions`, `weapons`, `hats`, `outfits`, `telemetry`), and non-empty `actions`. `loadVfxBank` validates `schemaVersion === 'vfx-bank/1'`, `assets`, and each `vfx-asset/1` entry with an `rle-b64/1` strip.
- **Options:** `createRigPlayer(bundle, options?)` accepts `action`, `direction`, `outfit`, `loadout`, `weapon`, `hat`, `palette`, `hairMode`, `carryMode`, `unifiedOutline`, `vfxBank`, `showVfx`, `speed`, and `slotOverrides`.

| Method group | Methods |
|---|---|
| Playback | `play(actionId)` (alias-aware switch; throws on unknown id), `playIntent(intent, opts?)` (unlocked-first, `attack` excludes `cast`), `step(dtMs)`, `renderFrame()` |
| Equipment (chainable) | `setSlot`, `setLoadout` (partial patch of given slot keys), `setMainHand`, `setOffHand`, `setFloatWeapon`, `setBack`, `setWeapon` (`primaryWeaponSlot`), `setHat` (`headgear`) |
| Appearance/VFX (chainable) | `setDirection`, `setOutfit`, `setPalette`, `setHairMode`, `setCarryMode`, `setUnifiedOutline`, `setVfxBank`, `setShowVfx`, `setSpeed` |
| Introspection | `getState()`, `getSlots()`, `getSchema()`, `getDirections()`, `getPalettes()`, `getAvailableActions()` |

- **`slotSchema`:** `resolveSlotSchema(bundle)` / `player.getSchema()` returns the bundle's `slotSchema` (`sockets`, `equipmentSlots`, `primaryWeaponSlot`, `supportsSwappableHead`) or a five-socket humanoid fallback (`LEGACY_SLOT_SCHEMA`). All eight shipped bundles declare `slotSchema` explicitly; `primaryWeaponSlot` is `'weapon_float'` on `side_chibi_64_mvp`, `studio_64_pilot`, `studio_64_iso8`, `chibi_32_iso8`, and `quad_pet_64_shiba`, and `null` on `cozy_48_pilot`, `cozy_48_iso8`, and `heroic_128_pilot`.
- **Custom multi-slot & DNF support:** custom bundles retain full support for simultaneous `hand_R`/`hand_L`/`weapon_float`/`back`/`headgear` sockets, `2h` slot clearing (`reservedByTwoHand` on `hand_L`, never clearing `weapon_float`), `dual`-class gear, and DNF `taxonomy.requirements` via `evaluateActionAvailability(bundle, loadout)`. None of the eight shipped bundles set `taxonomy.requirements`, so all shipped actions are unlocked under every loadout.
- **`full_head` & hair modes:** outfits with `coverage: 'full_head'` default to `headOcclude: 'full'` and `suppressesHeadgear: true` — not clipped at `neckY`, suppressing headgear (such as `paladin_circlet` under `paladin_helm_armor`) while preserving the selected id. All five shipped hats use `hairMode: 'accessory'`; `'hat'` and deprecated `'helmet'` remain supported for custom bundles and overrides.
- **VFX Bank:** `vfx-bank/1` `assets` store `vfx-asset/1` entries (`rle-b64/1` strip, `frameDurationMs`, `cell`, `loop`, palette/LUTs). Bindings resolve from `action.taxonomy.vfxRefs` (slot override `vfx[actionId]` wins); `showVfx` defaults to `bundle.showVfx ?? true`. `MountKind` includes `'weapon_grip' | 'weapon_float' | 'headwear' | 'back'`.

## Character Studio Viewer

Run `npx -y @pxs-gen/cli preview` (or `pxs-gen preview` after a global install) — default port `4173` on loopback `127.0.0.1`, with a VFX gallery over the 19 shipped assets.

- **Rigs & actions:** eight-rig switcher from `rigs-manifest.json` (default `side_chibi_64_mvp`) and grouped Action Browser across five taxonomy categories (social groups folded; combat driven by the Combat Loadout Bar and unlocked-only tree with a collapsed locked-action drawer).
- **Directions, palettes & tabs:** per-action direction modes (`side2` with `Flip L`, `topdown4` `S`/`E`/`N`/`W`, `iso8`/`quad_iso8` eight directions), searchable LUT swatches (`original`, `ember`, `frost`, `forest`), and Wardrobe / Palette / Slot Editor tabs (`?tab=palette`, `?tab=slots` deep links).
- **Wardrobe & Slot Editor:** dynamic slot groups from `slotSchema.equipmentSlots` and `compatibleSlots`, `none` (Base only) outfit, unified outline toggle, `full_head` suppression notice preserving selected headgear, and hidden headgear/hand/hair-calibration controls whenever a bundle omits those slots or `hairLayers`.
- **URL & persistence:** shareable URL state for rig, action, equipment slots, outfit, palette, view/zoom, and tab (`mainHand` overrides `weapon` on read; `back=0` hides `hair_back`, not the `back` slot). Read-only by default: `/api/slots` returns `403 VIEWER_SLOTS_READ_ONLY`; `--slots-file <path>` on `127.0.0.1` enables checked `GET`/`PUT` persistence.

## CLI

Pure PXS-Rig CLI: package `@pxs-gen/cli`, binary `pxs-gen`.

| Command | Flags |
|---|---|
| `preview` | `--port <n>` (default `4173`), `--dist <dir>`, `--slots-file <path>` |
| `ref` | `--list-profiles`; `--action <file> [--profile <id>] [--dir <dir>] --out <dir>`; `--id <id> --profile <id> [--dir <dir>] --out <dir>` |
| `extract` | `--input <file> --profile <id> [--layout <1x4\|2x4>] --out <dir> [--preserve-air-lift] [--auto-pitch] [--dir <dir>]` |
| `rig compile` | `--config <file> --out <file>` (output must differ from config; writes `rle-b64/1`) |
| `rig stats` | `<file>` (prints `layerCount`, `codecs`, `directions`, `actions`, `bytes` as JSON) |
| `rig transcode` | `<file> --codec <rle-b64/1\|raw-b64/1> --out <file>` (output must differ from input) |
| `export <dir\|rig.json>` | `--out <dir>` + optional `--formats`, `--actions`, `--scale 1\|2\|4`, `--padding 0..16`, `--facing e\|w`, `--bg transparent\|#rrggbb`, `--slots-file`, `--outfit <id\|none>` |

- **`ref` presets:** `--list-profiles` lists all ten `RIG_PROFILES` ids. `--action <file>` calls `emitAction` for all profiles except `quad_pet_64` (`1x4` needs 4 keyframes; `2x4` needs 8). `ref --id` accepts `SIDE_CHIBI_64_ACTION_PRESETS` ids and requires `--profile`.
- **`extract`:** `extract4FramesAutoPitch` with `--preserve-air-lift` samples each frame inside its own vertical bounding box before applying a clamped post-sample shift, avoiding pre-crop on tall airborne frames.
- **`export` formats:** `png`, `gif`, `frames`, `aseprite`, `texturepacker`, `godot`, `indexed`, `lut`, `manifest`, `zip` (default: `indexed,lut`; engine formats also emit PNG). `--hide-equipment` and `--extension` are accepted without changing rig export output.

## Packages & Roadmap

Two npm packages publish in lockstep; standalone eight-rig browser demo with import map and codec comparison: [`examples/rig-canvas2d/`](./examples/rig-canvas2d/).

| Package | Contents |
|---|---|
| `pxs-gen` | Library code in `dist/` exporting `.` (`pxs-gen`), `./runtime` (`pxs-gen/runtime`), and `./render-canvas2d` (`pxs-gen/render-canvas2d`). |
| `@pxs-gen/cli` | `pxs-gen` CLI binary and static Character Studio Viewer assets. |

**Planned future work (not yet shipped):** v0.2 Weapon-Baked Skins / Action Kits (tracked in `I-000137`) and v2 Independent Swappable Head Pipeline (`I-000131`).

## Development

```bash
npm install
npm run typecheck
npm run build
npm run build:packages
npm test
```

- Node.js version requirement: [`package.json`](./package.json) `engines.node`. `npm run build` writes `dist/`; `npm run build:packages` stages `@pxs-gen/cli` under `dist-packages/cli`.
- Release scripts: `npm run release:publish` (npm OIDC Trusted Publishing, lockstep) and `npm run release:bootstrap` (initial local publish). CI runs `npm run typecheck`, `npm run build`, and `npm test`.
- `skills/nb3-pixel-character-craft` is an optional, read-only git submodule with CC0 mannequins/starters (emitter/extractor are MIT ports); core packages and CLI build and run without it.

## License

Dual license: code, tools, Viewer, and documentation are MIT; original art assets, mannequins, and sample sprites are CC0 1.0 Universal. See [LICENSE](./LICENSE).
