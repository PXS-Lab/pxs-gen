# pxs-gen

<p align="center">
  <a href="./README.zh-CN.md">简体中文</a> | <strong>English</strong>
</p>

Source-preserving `Z0–Z8` layered pixel-art character rigs and runtime (`PXS-Rig`), with runtime outfit, multi-slot gear, LUT, and VFX compositing in browsers (Canvas 2D) or headless Node.js. Zero-DOM player core · synchronous `mountRig` · `<pxs-rig>` custom element · pure PXS-Rig CLI · Character Studio Viewer.

![Character Studio showing side_chibi_64 holding an Iron Sword, Silver Rapier and floating Spirit Grimoire beside the Combat Loadout Bar](./docs/assets/studio-combat-loadout.png)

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
<pxs-rig src="/rigs/side_chibi_64_mvp/rig.json" vfx-src="/vfx/vfx-bank.json" action="idle" direction="R" scale="4" main-hand="iron_sword" off-hand="silver_rapier" float-weapon="spirit_grimoire"></pxs-rig>
```

- `src` loads via `loadRig` and `vfx-src` via `loadVfxBank`; changing either reloads it, and disconnecting aborts pending requests and stops playback. Events: `pxs-load` (`detail: { rig, vfxBank }`) and `pxs-error` (`detail: { error, source: 'rig' | 'vfx' }`). Handles: `.rig`, `.vfxBank`, `.player`, `.controller`, `.frame`.
- Attributes cover URLs (`src`, `vfx-src`), state (`action`, `direction`, `outfit`, `palette`), slots (`weapon`, `hat`, `main-hand`, `off-hand`, `float-weapon`, `back`), and display (`scale`, `flip`, `paused`, `show-vfx`, `hair-mode`, `carry-mode`, `unified-outline`). Absent slot attributes are skipped on init so `weapon` (`primaryWeaponSlot`) and `hat` (`headgear`) apply.

**Vanilla JavaScript:** `mountRig(canvas, bundle, options?)` synchronously sizes the canvas to `bundle.cell`, enables pixelated rendering, starts a `RigController` (or paints one frame when `paused: true`), and returns `{ player, controller, setScale, setFlip, destroy }`. Pre-parsed bundle JSON can be passed directly without `loadRig`.

```js
import { loadRig, mountRig } from 'pxs-gen';
const bundle = await loadRig('/rigs/side_chibi_64_mvp/rig.json');
const rig = mountRig(document.querySelector('canvas'), bundle, { scale: 4, action: 'attack_sword_1' });
rig.player.setLoadout({ hand_R: 'iron_sword', hand_L: 'silver_rapier', weapon_float: 'spirit_grimoire' });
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
<template><canvas ref="canvasRef" /></template>
```
</details>

**Headless:** `createRigPlayer(bundle, options?)` returns a zero-DOM player producing `RgbaSprite` (`{ width, height, rgba }`) from `renderFrame()`, with time driven by `step(dtMs)` in browsers, workers, and Node.js.

```ts
import { createRigPlayer } from 'pxs-gen/runtime';
const player = createRigPlayer(bundle, { action: 'attack_sword_1', direction: 'R', loadout: { hand_R: 'iron_sword', hand_L: 'silver_rapier', weapon_float: 'spirit_grimoire' } });
player.setHat(null).setPalette('ember'); // chainable setters return the player
player.step(100);                        // advance 100 ms
const sprite = player.renderFrame();     // { width, height, rgba }
```

## Visual Showcase

**11 weapons on `side_chibi_64_mvp`** — one body rig across eleven weapon loadouts.

![Weapon matrix of side_chibi_64_mvp holding its eleven shipped weapons](./docs/assets/mvp-11-weapons-matrix.png)

| `full_head` suppression — `paladin_helm_armor` hides hair and suppresses headgear without clearing it | Quadruped three-slot loadout — `quad_pet_64_shiba` gear on non-hand sockets |
|---|---|
| ![Character Studio showing heroic_128_pilot in paladin_helm_armor with headgear suppression notice](./docs/assets/studio-heroic-full-head.png) | ![Character Studio showing quad_pet_64_shiba equipped on its three equipment slots](./docs/assets/studio-quadpet-3slot.png) |

| Quadruped 8-direction matrix — `quad_pet_64_shiba` across all eight directions | Isometric 8-direction showcase — `studio_64_iso8` in Character Studio |
|---|---|
| ![Eight-direction sprite matrix of quad_pet_64_shiba](./docs/assets/quadpet-8dir-matrix.png) | ![Character Studio showcasing studio_64_iso8](./docs/assets/studio-iso8-showcase.png) |

## Shipped Catalog & Compression

Eight rigs ship in `rigs-manifest.json` (`side_chibi_64_mvp` is default) using eight shipped profiles, while `RIG_PROFILES` defines ten profiles: `side_chibi_64`, `chibi_32`, `chibi_32_iso8`, `cozy_48`, `cozy_48_iso8`, `studio_64`, `studio_64_iso8`, `heroic_128`, `heroic_128_iso8`, `quad_pet_64`. Direction modes: `side2` (`R`/`L`), `topdown4` (`S`/`E`/`N`/`W`), `iso8` and `quad_iso8` (eight directions, mirrored from five canonical directions). The Character Studio bank [`vfx-bank.json`](./packages/viewer/assets/vfx-bank.json) ships 19 `rle-b64/1` VFX assets.

| Rig id | Profile | Layers | `rle-b64/1` bytes | Actions |
|---|---|---:|---:|---:|
| `side_chibi_64_mvp` | `side_chibi_64` | 704 | 782,465 | 33 |
| `cozy_48_pilot` | `cozy_48` | 101 | 72,031 | 1 |
| `studio_64_pilot` | `studio_64` | 101 | 117,328 | 1 |
| `cozy_48_iso8` | `cozy_48_iso8` | 167 | 118,018 | 1 |
| `studio_64_iso8` | `studio_64_iso8` | 167 | 182,116 | 1 |
| `chibi_32_iso8` | `chibi_32_iso8` | 167 | 88,519 | 1 |
| `heroic_128_pilot` | `heroic_128` | 125 | 255,627 | 1 |
| `quad_pet_64_shiba` | `quad_pet_64` | 168 | 149,300 | 1 |
| **Total** | **8 rigs / 8 shipped profiles** | **1,700** | **1,765,404** | |

- **`side_chibi_64_mvp`:** outfits `adventurer_tunic` (default) and `mage_robe`; 11 weapons (`iron_sword`, `crystal_staff`, `twin_dagger`, `knight_greatsword`, `hunter_bow`, `steel_halberd`, `silver_rapier`, `crescent_scythe`, `silver_whip`, `soul_lantern`, plus floating `spirit_grimoire` with `weaponClass: 'any'`, `grip: 'float'`); hatless (`hats: {}`); 21 combat actions with explicit `taxonomy.requirements`. `heroic_128_pilot` has `paladin_armor` and `paladin_helm_armor`; on `quad_pet_64_shiba`, `mini_pack` mounts on `back` and `spirit_bell` floats on `weapon_float` (both in `weapons`).
- **`rle-b64/1` codec:** zero-dependency and synchronous, encoding palette index bytes as base64 of `[run 1..255, value]` byte pairs with no `Buffer`, zlib, or `CompressionStream`. `raw-b64/1` (plain base64 of indices) is also supported for decode/transcode via `decodeRigIndices`, `encodeRigIndices`, `transcodeRigBundle`, or `pxs-gen rig transcode`. All **1,700** layers use `rle-b64/1`; the byte column is each `rig.json` size reported by `rig stats` (`bytes`), totaling **1,765,404 bytes** on disk — not unpacked RGBA memory or npm tarball size.

## Runtime Architecture & API

Non-destructive `Z0–Z8` compositing keeps indexed base and outfit layers separate from gear and hair: `Z0` back attachments, `Z1` `hair_back`, `Z2` `base_body`, `Z3` outfit, `Z4` `hair_bangs`, `Z5` `hair_top`, `Z6` headgear/front attachments, `Z7` hand weapon, optional `Z8` unified outline. Base body pixels are never dug out when hair or gear is hidden. For full protocol, slot, taxonomy, VFX, and CLI contracts, see the [`.agents/specs/`](./.agents/specs/README.md) specifications.

| Import | Exports | Environment |
|---|---|---|
| `pxs-gen` (root) | All of `pxs-gen/runtime` + `mountRig`, `definePxsRig`, `RigController`, `drawRigFrame`, Canvas types | Safe to import in Node/SSR |
| `pxs-gen/runtime` | `createRigPlayer`, `loadRig`, `loadVfxBank`, `resolveSlotSchema`, `evaluateActionAvailability`, compositor/codec/taxonomy helpers and types | Safe to import and run headless |
| `pxs-gen/render-canvas2d` | `mountRig`, `RigController`, `drawRigFrame`, `definePxsRig`, Canvas types | Safe to import; call in browser only |

- **Loaders:** `loadRig(input, init?, fetchImpl?)` checks `schemaVersion === 'pxs-rig-character/1'`, required fields (`id`, `profile`, `cell`, `viewport`, `actions`, `weapons`, `hats`, `outfits`, `telemetry`), and non-empty `actions`; non-2xx or bad shapes reject with `Error`. `loadVfxBank` checks `schemaVersion === 'vfx-bank/1'`, an `assets` object, and each `vfx-asset/1` entry with an `rle-b64/1` strip.
- **Options:** `createRigPlayer(bundle, options?)` accepts `RigPlayerOptions`: `action`, `direction`, `outfit`, `loadout`, `weapon`, `hat`, `palette`, `hairMode`, `carryMode`, `unifiedOutline`, `vfxBank`, `showVfx`, `speed`, `slotOverrides`. `getAvailableActions()` returns `Record<string, { available, matchedBySlots, missingReason? }>`.

| Method group | Methods |
|---|---|
| Playback | `play(actionId)` (alias-aware direct switch; throws on unknown id), `playIntent(intent, opts?)` (unlocked-first, `attack` excludes `cast`), `step(dtMs)`, `renderFrame()` |
| Equipment (chainable) | `setSlot`, `setLoadout` (partial patch of given slot keys), `setMainHand`, `setOffHand`, `setFloatWeapon`, `setBack`, `setWeapon` (`primaryWeaponSlot`), `setHat` (`headgear`) |
| Appearance/VFX (chainable) | `setDirection`, `setOutfit`, `setPalette`, `setHairMode`, `setCarryMode`, `setUnifiedOutline`, `setVfxBank`, `setShowVfx`, `setSpeed` |
| Introspection | `getState()` (`actionId`, `direction`, `frameIndex`, `frameCount`, `elapsedMs`, `finished`), `getSlots()` (copy), `getSchema()`, `getDirections()`, `getPalettes()`, `getAvailableActions()` |

- **`slotSchema`:** `resolveSlotSchema(bundle)` / `player.getSchema()` returns the bundle's `slotSchema` (`sockets`, `equipmentSlots`, `primaryWeaponSlot`, `supportsSwappableHead`) or a five-socket humanoid fallback (three bundles declare it explicitly; five use the fallback). `side_chibi_64_mvp` and `heroic_128_pilot` expose sockets `hand_R`, `hand_L`, `weapon_float`, `back`, `head_top`, equipment slots `hand_R`, `hand_L`, `weapon_float`, `headgear` (`head_top`), `back`, and `primaryWeaponSlot: 'hand_R'`; `quad_pet_64_shiba` exposes sockets `weapon_float`, `back`, `head_top`, equipment slots `weapon_float`, `back`, `headgear`, and `primaryWeaponSlot: 'weapon_float'`.
- **Three-weapon concurrency & `2h`:** `hand_R`, `hand_L`, and `weapon_float` composite simultaneously at their socket poses. `2h` in `hand_R` clears `reservedByTwoHand` slots (`hand_L`) but not `weapon_float`; a `2h` item in `hand_L` (or equipping to `hand_L` while `hand_R` holds `2h`) clears `hand_R`.
- **DNF availability:** `ActionSlotRequirement` is an OR of AND-clauses over equipment slots; the first satisfied inner clause supplies `matchedBySlots`. Explicit `taxonomy.requirements` win over `inferActionRequirements` inference; actions with no requirement are unlocked. `evaluateActionAvailability(bundle, loadout)` returns `{ unlocked: [{ id, matchedBySlots }], locked: [{ id, missingReason }] }`. `playIntent` prefers unlocked candidates (locked only if all matching are locked); `play(actionId)` bypasses gating, so gate UI buttons yourself.
- **`full_head` & hair modes:** outfits with `coverage: 'full_head'` default `headOcclude: 'full'` and `suppressesHeadgear: true` — not clipped at `neckY`, hair hidden, headwear (`paladin_circlet`) suppressed while the selected id is preserved; `suppressesHeadgear: false` opts out. Shipped headgear uses `hairMode` `'hat'` or `'accessory'` only; `'helmet'` decodes for older bundles/overrides but has no Slot Editor button.
- **VFX Bank:** `vfx-bank/1` `assets` hold `vfx-asset/1` entries (`rle-b64/1` strip, `frameDurationMs`, `cell`, `loop`, palette/LUTs). Wire via `loadVfxBank`, `createRigPlayer` options, `player.setVfxBank`/`setShowVfx`, `mountRig` options, or `<pxs-rig vfx-src show-vfx>`. Bindings come from `action.taxonomy.vfxRefs` (slot override `vfx[actionId]` wins); `resolveActiveVfx` is exported from `pxs-gen/runtime`; `showVfx` defaults to `bundle.showVfx ?? true`.

## Character Studio Viewer

Run `npx -y @pxs-gen/cli preview` (or `pxs-gen preview` after a global CLI install) — default port `4173` on loopback `127.0.0.1`, with a VFX gallery and per-action binder over the 19 shipped VFX assets.

- **Rigs & actions:** eight-rig switcher from `rigs-manifest.json` (default `side_chibi_64_mvp`) and grouped Action Browser over five taxonomy categories (social groups folded; combat grouped by weapon family and combos).
- **Combat loadout:** Combat Loadout Bar synced with Wardrobe, unlocked-only combat buttons with slot badges (`R`, `R+L`, `Float`, `Unarmed`), and a collapsed drawer of locked actions with `missingReason`. Losing the playing action switches to the first unlocked combat action (fallback: unlocked `attack_unarmed` or `idle`); `2h` in `hand_R` disables off-hand selection.
- **Directions, palettes & tabs:** per-action direction modes (`side2` with `Flip L`, `topdown4` `S`/`E`/`N`/`W`, `iso8`/`quad_iso8` eight directions), searchable LUT swatches (`original`, `ember`, `frost`, `forest`), and Wardrobe / Palette / Slot Editor tabs (`?tab=palette`, `?tab=slots` deep links).
- **Wardrobe & Slot Editor:** dynamic slot groups from `slotSchema.equipmentSlots` and `compatibleSlots`, `none` (Base only) outfit, unified outline toggle, `full_head` notice with headgear preserved, and no headgear controls on hatless rigs. Equipment pickers for available slots, `Hair top` only on schemas with `hand_R`/`hand_L`, `Hat`/`Accessory` hair modes, carry-mode only with `hand_R`, and pivot/scale/slot-base/per-frame controls under Advanced.
- **URL & persistence:** shareable URL state for rig, action, equipment slots, outfit, palette, view/zoom, and tab (`mainHand` overrides `weapon` on read; `back=0` hides `hair_back`, not the `back` slot). Read-only by default: `/api/slots` returns `403 VIEWER_SLOTS_READ_ONLY`; `--slots-file <path>` on `127.0.0.1` enables checked `GET`/`PUT` persistence.

## CLI

Pure PXS-Rig CLI: package `@pxs-gen/cli`, binary `pxs-gen`. Run via `npx -y @pxs-gen/cli <command>` or `npm install -g @pxs-gen/cli` then `pxs-gen <command>`.

| Command | Flags |
|---|---|
| `preview` | `--port <n>` (default `4173`), `--dist <dir>`, `--slots-file <path>` |
| `ref` | `--list-profiles`; `--action <file> [--profile <id>] [--dir <dir>] --out <dir>`; `--id <id> --profile <id> [--dir <dir>] --out <dir>` |
| `extract` | `--input <file> --profile <id> [--layout <1x4\|2x4>] --out <dir> [--preserve-air-lift] [--auto-pitch] [--dir <dir>]` |
| `rig compile` | `--config <file> --out <file>` (output must differ from config; writes `rle-b64/1`) |
| `rig stats` | `<file>` (prints `layerCount`, `codecs`, `directions`, `actions`, `bytes` as JSON) |
| `rig transcode` | `<file> --codec <rle-b64/1\|raw-b64/1> --out <file>` (output must differ from input) |
| `export <dir\|rig.json>` | `--out <dir>` + optional `--formats`, `--actions`, `--scale 1\|2\|4`, `--padding 0..16`, `--facing e\|w`, `--bg transparent\|#rrggbb`, `--slots-file`, `--outfit <id\|none>` |

- **`ref` presets:** `--list-profiles` lists all ten `RIG_PROFILES` ids. `--action <file>` calls `emitAction` for all profiles except `quad_pet_64` (`--profile` defaults to `action.profile`); `1x4` profiles (`side_chibi_64`, `heroic_128`, `heroic_128_iso8`) need 4 keyframes and `2x4` profiles (`chibi_32`, `chibi_32_iso8`, `cozy_48`, `cozy_48_iso8`, `studio_64`, `studio_64_iso8`) need 8.
- **`ref --id <id>`:** accepts only `SIDE_CHIBI_64_ACTION_PRESETS` ids and still requires `--profile`. `--dir` defaults to `action.direction` or `R` and accepts profile codes plus `R`/`S`/`E`/`N`. For `quad_pet_64` cards use `composeActionCard` from internal `packages/workspace` or the optional nb3-pixel-character-craft submodule.
- **`export` formats:** `png`, `gif`, `frames`, `aseprite`, `texturepacker`, `godot`, `indexed`, `lut`, `manifest`, `zip`. Default: `indexed,lut`. Aseprite, TexturePacker, and Godot also emit PNG. The CLI accepts `--hide-equipment` and `--extension <list>`, but neither has any effect on rig export output.

## Packages

The release pipeline publishes two npm packages in lockstep; `packages/*` modules are internal build inputs. Standalone eight-rig browser demo with import map and codec comparison: [`examples/rig-canvas2d/`](./examples/rig-canvas2d/).

| Package | Contents |
|---|---|
| `pxs-gen` | Library code in `dist/` with exports `.` (`pxs-gen`), `./runtime` (`pxs-gen/runtime`), and `./render-canvas2d` (`pxs-gen/render-canvas2d`). |
| `@pxs-gen/cli` | `pxs-gen` CLI binary and static Character Studio Viewer assets (workspace and viewer modules bundled in). |

## Development

```bash
npm install
npm run typecheck
npm run build
npm run build:packages
npm test
```

- Node.js version requirement: [`package.json`](./package.json) `engines.node`. `npm run build` writes `dist/`; `npm run build:packages` stages `@pxs-gen/cli` under `dist-packages/cli`. Run `npm pack --dry-run` at the root and in `dist-packages/cli` to inspect publish tarballs.
- Release scripts: `npm run release:publish` (npm OIDC Trusted Publishing, lockstep) and `npm run release:bootstrap` (initial local publish). CI runs `npm run typecheck`, `npm run build`, `npm test`.
- `skills/nb3-pixel-character-craft` is an optional, read-only git submodule with CC0 mannequins/starters (emitter/extractor are MIT ports); core packages and CLI build and run without it. Fetch with `git clone --recurse-submodules` or `git submodule update --init --recursive`.

## License

Dual license: code, tools, Viewer, and documentation are MIT; original art assets, mannequins, and sample sprites are CC0 1.0 Universal. See [LICENSE](./LICENSE).
