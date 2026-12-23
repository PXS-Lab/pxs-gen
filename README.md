# pxs-gen

<p align="center">
  <a href="./README.zh-CN.md">简体中文</a> | <strong>English</strong>
</p>

Source-preserving `Z0–Z8` layered pixel-art character rigs and runtime (`PXS-Rig`), with runtime outfit, multi-slot gear, LUT, and VFX compositing in browsers (Canvas 2D) or headless Node.js.

![Character Studio showing side_chibi_64 holding an Iron Sword, Silver Rapier and floating Spirit Grimoire beside the Combat Loadout Bar](./docs/assets/studio-combat-loadout.png)

Zero-DOM player core · synchronous `mountRig` · `<pxs-rig>` custom element · pure PXS-Rig CLI · Character Studio Viewer.

## Quick Start

```bash
npm install pxs-gen
```

`pxs-gen` ships runtime code, not rig JSON files. Host a `pxs-rig-character/1` bundle (repo examples: [`side_chibi_64_mvp/rig.json`](./packages/workspace/rigs/side_chibi_64_mvp/rig.json)) and optionally a `vfx-bank/1` bank ([`vfx-bank.json`](./packages/viewer/assets/vfx-bank.json)) at URLs your app can fetch.

**Runtime environments:** `pxs-gen`, `pxs-gen/runtime`, and `pxs-gen/render-canvas2d` are all Node/SSR-safe to import — module evaluation never touches `window`, `document`, or `customElements`.

- **Headless / Node-safe:** `createRigPlayer`, `composeRigFrame`, and `evaluateActionAvailability` run without DOM. `loadRig` and `loadVfxBank` only need `fetch` (built into Node.js, or pass `fetchImpl`).
- **Browser-only at call time:** `mountRig` needs a `<canvas>` (and `requestAnimationFrame` unless `paused: true`); `definePxsRig()` and `<pxs-rig>` need DOM `customElements`. Call them in client lifecycles (`useEffect`, `onMounted`).

### Declarative: `<pxs-rig src vfx-src>`

Register `<pxs-rig>` once, then load from URLs. Bundlers resolve subpaths from `package.json` `exports`; native browser ESM without a bundler uses an import map for `pxs-gen`, `pxs-gen/runtime`, and `pxs-gen/render-canvas2d` (see [`examples/rig-canvas2d/index.html`](./examples/rig-canvas2d/index.html)).

```html
<script type="module">
  import { definePxsRig } from 'pxs-gen/render-canvas2d';
  definePxsRig();
</script>

<pxs-rig
  src="/rigs/side_chibi_64_mvp/rig.json"
  vfx-src="/vfx/vfx-bank.json"
  action="idle"
  direction="R"
  main-hand="iron_sword"
  off-hand="silver_rapier"
  float-weapon="spirit_grimoire"
  scale="4"
></pxs-rig>
```

- `src` loads via `loadRig`; `vfx-src` loads via `loadVfxBank`. Changing `src`/`vfx-src` reloads them; disconnecting the element aborts pending requests and stops playback.
- Events: `pxs-load` (`detail: { rig, vfxBank }`) and `pxs-error` (`detail: { error, source: 'rig' | 'vfx' }`).
- Handles: `.rig`, `.vfxBank`, `.player`, `.controller`, `.frame`, `play(actionId)`, `playIntent(intent, opts?)`, `setLoadout(loadout)`.
- Attributes: URLs `src`, `vfx-src`; state `action`, `direction`, `outfit`, `palette`; slots `weapon`, `hat`, `main-hand`, `off-hand`, `float-weapon`, `back`; display `scale`, `flip`, `paused`, `show-vfx`, `hair-mode`, `carry-mode`, `unified-outline`. Absent `main-hand`/`off-hand`/`float-weapon`/`back` are skipped on init so `weapon` and `hat` apply; `weapon` targets `primaryWeaponSlot` and `hat` targets `headgear`.

### Vanilla JavaScript: `loadRig` + synchronous `mountRig`

`mountRig(canvas, bundle, options?)` synchronously sizes the canvas to `bundle.cell`, enables pixelated rendering, starts a `RigController` (or paints one frame when `paused: true`), and returns `{ player, controller, setScale, setFlip, destroy }`. Pre-parsed bundle JSON can be passed directly without `loadRig`.

```js
import { loadRig, mountRig } from 'pxs-gen';

const bundle = await loadRig('/rigs/side_chibi_64_mvp/rig.json');
const rig = mountRig(document.querySelector('canvas'), bundle, { scale: 4, action: 'attack_sword_1' });
rig.player.setLoadout({ hand_R: 'iron_sword', hand_L: 'silver_rapier', weapon_float: 'spirit_grimoire' });
// On teardown: rig.destroy() stops the animation loop.
```

### React (`mountRig`)

```tsx
import { useEffect, useRef } from 'react';
import { loadRig, mountRig, type MountedRig } from 'pxs-gen';

export function CharacterCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let cancelled = false;
    let mounted: MountedRig | undefined;

    loadRig('/rigs/side_chibi_64_mvp/rig.json').then((bundle) => {
      if (!cancelled && canvasRef.current) {
        mounted = mountRig(canvasRef.current, bundle, { scale: 4, action: 'idle' });
      }
    });

    return () => {
      cancelled = true;
      mounted?.destroy();
    };
  }, []);

  return <canvas ref={canvasRef} />;
}
```

### Vue (`mountRig`)

```vue
<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { loadRig, mountRig, type MountedRig } from 'pxs-gen';

const canvasRef = ref<HTMLCanvasElement | null>(null);
let mounted: MountedRig | undefined;

onMounted(async () => {
  const bundle = await loadRig('/rigs/side_chibi_64_mvp/rig.json');
  if (canvasRef.value) {
    mounted = mountRig(canvasRef.value, bundle, { scale: 4, action: 'idle' });
  }
});

onBeforeUnmount(() => {
  mounted?.destroy();
});
</script>

<template>
  <canvas ref="canvasRef" />
</template>
```

### Headless: `createRigPlayer(bundle, options?)`

Zero-DOM player returning `RgbaSprite` (`{ width, height, rgba }`) from `renderFrame()`; drive time with `step(dtMs)`. Works in browsers, workers, and Node.js.

```ts
import { createRigPlayer } from 'pxs-gen/runtime';

const player = createRigPlayer(bundle, {
  action: 'attack_sword_1',
  direction: 'R',
  loadout: { hand_R: 'iron_sword', hand_L: 'silver_rapier', weapon_float: 'spirit_grimoire' },
});

player.setHat(null).setPalette('ember'); // chainable setters return the player
player.step(100);                        // advance 100 ms
const sprite = player.renderFrame();     // { width, height, rgba }
```

## Visual Showcase

**11 weapons on `side_chibi_64_mvp`** — one body rig across eleven weapon loadouts.

![Weapon matrix of side_chibi_64_mvp holding its eleven shipped weapons](./docs/assets/mvp-11-weapons-matrix.png)

**`full_head` outfit suppression** — `paladin_helm_armor` hides hair and suppresses headgear without clearing it.

![Character Studio showing heroic_128_pilot in paladin_helm_armor with headgear suppression notice](./docs/assets/studio-heroic-full-head.png)

**Quadruped three-slot loadout** — `quad_pet_64_shiba` gear on non-hand sockets.

![Character Studio showing quad_pet_64_shiba equipped on its three equipment slots](./docs/assets/studio-quadpet-3slot.png)

**Quadruped 8-direction matrix** — `quad_pet_64_shiba` across all eight directions.

![Eight-direction sprite matrix of quad_pet_64_shiba](./docs/assets/quadpet-8dir-matrix.png)

**Isometric 8-direction showcase** — `studio_64_iso8` in Character Studio.

![Character Studio showcasing studio_64_iso8](./docs/assets/studio-iso8-showcase.png)

**Combat loadout** — three weapons drawn simultaneously at `hand_R`, `hand_L`, and `weapon_float`.

![Character Studio side-view combat loadout with three weapons equipped](./docs/assets/studio-combat-loadout.png)

## Shipped Catalog & Compression

Eight rigs ship in `rigs-manifest.json` (`side_chibi_64_mvp` is default) across ten `RIG_PROFILES`: `side_chibi_64`, `chibi_32`, `chibi_32_iso8`, `cozy_48`, `cozy_48_iso8`, `studio_64`, `studio_64_iso8`, `heroic_128`, `heroic_128_iso8`, `quad_pet_64`. Direction modes: `side2` (`R`/`L`), `topdown4` (`S`/`E`/`N`/`W`), `iso8` and `quad_iso8` (eight directions, mirrored from five canonical directions).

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
| **Total** | **8 rigs / 10 profiles** | **1,700** | **1,765,404** | |

- **`side_chibi_64_mvp`:** outfits `adventurer_tunic` (default) and `mage_robe`; 11 weapons (`iron_sword`, `crystal_staff`, `twin_dagger`, `knight_greatsword`, `hunter_bow`, `steel_halberd`, `silver_rapier`, `crescent_scythe`, `silver_whip`, `soul_lantern`, plus floating `spirit_grimoire` with `weaponClass: 'any'`, `grip: 'float'`); hatless (`hats: {}`); 21 combat actions with explicit `taxonomy.requirements`.
- **Other gear notes:** `heroic_128_pilot` has outfits `paladin_armor` and `paladin_helm_armor`. In `quad_pet_64_shiba`, `mini_pack` mounts on socket `back` and `spirit_bell` floats on `weapon_float`; both live in `weapons`.
- **VFX:** the Character Studio bank [`vfx-bank.json`](./packages/viewer/assets/vfx-bank.json) ships 19 `rle-b64/1` VFX assets.

### `rle-b64/1` format

`rle-b64/1` is a zero-dependency, synchronous codec encoding palette index bytes as base64 of `[run 1..255, value]` byte pairs — no `Buffer`, zlib, or `CompressionStream`, so it runs in browsers and Node.js. `raw-b64/1` (plain base64 of indices) is also supported for decode/transcode via `decodeRigIndices`, `encodeRigIndices`, `transcodeRigBundle`, or `pxs-gen rig transcode`.

All **1,700** shipped layers use `rle-b64/1`. The byte column is each `rig.json` file size reported by `rig stats` (`bytes`), totaling **1,765,404 bytes** on disk — not unpacked RGBA memory or npm tarball size.

## Runtime Architecture & API

Non-destructive `Z0–Z8` compositing keeps indexed base and outfit layers separate from gear and hair: `Z0` back attachments, `Z1` `hair_back`, `Z2` `base_body`, `Z3` outfit, `Z4` `hair_bangs`, `Z5` `hair_top`, `Z6` headgear/front attachments, `Z7` hand weapon, optional `Z8` unified outline. Base body pixels are never dug out when hair or gear is hidden.

### Entry points (`package.json` `exports`)

| Import | Exports | Environment |
|---|---|---|
| `pxs-gen` (root) | All of `pxs-gen/runtime` + `mountRig`, `definePxsRig`, `RigController`, `drawRigFrame`, Canvas types | Safe to import in Node/SSR |
| `pxs-gen/runtime` | `createRigPlayer`, `loadRig`, `loadVfxBank`, `resolveSlotSchema`, `evaluateActionAvailability`, compositor/codec/taxonomy helpers and types | Safe to import and run headless |
| `pxs-gen/render-canvas2d` | `mountRig`, `RigController`, `drawRigFrame`, `definePxsRig`, Canvas types | Safe to import; call in browser only |

### Loaders and `RigPlayer`

- `loadRig(input, init?, fetchImpl?)` fetches a URL/`URL` object and checks `schemaVersion === 'pxs-rig-character/1'`, required fields (`id`, `profile`, `cell`, `viewport`, `actions`, `weapons`, `hats`, `outfits`, `telemetry`), and non-empty `actions`. Non-2xx or bad shapes throw/reject with `Error`.
- `loadVfxBank(input, init?, fetchImpl?)` checks `schemaVersion === 'vfx-bank/1'`, an `assets` object, and each `vfx-asset/1` entry with an `rle-b64/1` strip.
- `createRigPlayer(bundle, options?)` takes `RigPlayerOptions`: `action`, `direction`, `outfit`, `loadout`, `weapon`, `hat`, `palette`, `hairMode`, `carryMode`, `unifiedOutline`, `vfxBank`, `showVfx`, `speed`.

| Method group | Methods |
|---|---|
| Playback | `play(actionId)` (alias-aware direct switch; throws on unknown id), `playIntent(intent, opts?)` (unlocked-first, `attack` excludes `cast`), `step(dtMs)`, `renderFrame()` |
| Equipment (chainable) | `setSlot`, `setLoadout` (partial patch of given slot keys), `setMainHand`, `setOffHand`, `setFloatWeapon`, `setBack`, `setWeapon` (`primaryWeaponSlot`), `setHat` (`headgear`) |
| Appearance/VFX (chainable) | `setDirection`, `setOutfit`, `setPalette`, `setHairMode`, `setCarryMode`, `setUnifiedOutline`, `setVfxBank`, `setShowVfx`, `setSpeed` |
| Introspection | `getState()` (`actionId`, `direction`, `frameIndex`, `frameCount`, `elapsedMs`, `finished`), `getSlots()` (copy), `getSchema()`, `getDirections()`, `getPalettes()`, `getAvailableActions()` |

`getAvailableActions()` returns `Record<string, { available, matchedBySlots, missingReason? }>`.

### `slotSchema` and three-weapon concurrency

`resolveSlotSchema(bundle)` / `player.getSchema()` returns the bundle's `slotSchema` (`sockets`, `equipmentSlots`, `primaryWeaponSlot`, `supportsSwappableHead`) or a five-socket humanoid fallback. Three bundles declare `slotSchema` explicitly; the other five use the humanoid fallback.

| Bundles | Sockets | Equipment slots | `primaryWeaponSlot` |
|---|---|---|---|
| `side_chibi_64_mvp`, `heroic_128_pilot` | `hand_R`, `hand_L`, `weapon_float`, `back`, `head_top` | `hand_R`, `hand_L`, `weapon_float`, `headgear` (`head_top`), `back` | `'hand_R'` |
| `quad_pet_64_shiba` | `weapon_float`, `back`, `head_top` | `weapon_float`, `back`, `headgear` | `'weapon_float'` |

- **Three-weapon concurrency:** `hand_R`, `hand_L`, and `weapon_float` composite simultaneously at their socket poses, so three weapons draw at once.
- **Two-handed rules:** `2h` in `hand_R` clears `reservedByTwoHand` slots (`hand_L`) but not `weapon_float`. A `2h` item in `hand_L` — or equipping to `hand_L` while `hand_R` holds `2h` — clears `hand_R`.

### DNF combat availability

`ActionSlotRequirement` is Disjunctive Normal Form: an OR of AND-clauses over equipment slots. The first satisfied inner clause list wins and supplies `matchedBySlots`.

- **Precedence:** explicit `taxonomy.requirements` first; otherwise `inferActionRequirements` infers from taxonomy/weapon class. Actions with no requirement evaluate as unlocked.
- **APIs:** `evaluateActionAvailability(bundle, loadout)` returns `{ unlocked: [{ id, matchedBySlots }], locked: [{ id, missingReason }] }`. `playIntent` prefers unlocked matching candidates (falls back to matching locked ones only if all are locked). `play(actionId)` switches directly without gating — check availability in your UI.

### `full_head` suppression

Outfits with `coverage: 'full_head'` (e.g. `paladin_helm_armor`) default `headOcclude: 'full'` and `suppressesHeadgear: true`: not clipped at `neckY`, hair hidden, and headwear (`paladin_circlet`) suppressed while the selected headgear id is preserved. Set `suppressesHeadgear: false` to opt out.

Shipped headgear uses `hairMode` `'hat'` or `'accessory'` only. `'helmet'` stays decodable for older bundles and slot overrides, but has no Slot Editor button.

### VFX Bank

- **Format:** `vfx-bank/1` JSON whose `assets` map holds `vfx-asset/1` entries (`rle-b64/1` strip, `frameDurationMs`, `cell`, `loop`, palette/LUTs).
- **Wiring:** load with `loadVfxBank`, pass via `createRigPlayer(bundle, { vfxBank, showVfx })`, `player.setVfxBank` / `setShowVfx`, `mountRig(canvas, bundle, { vfxBank })`, or `<pxs-rig vfx-src="..." show-vfx="true">`.
- **Bindings & default:** bindings come from `action.taxonomy.vfxRefs` (overridden by slot overrides `vfx[actionId]` when present); `resolveActiveVfx` is exported from `pxs-gen/runtime`. `showVfx` defaults to `bundle.showVfx ?? true`.

## Character Studio Viewer

Run `npx -y @pxs-gen/cli preview` (or `pxs-gen preview` after a global CLI install) — default port `4173` on loopback `127.0.0.1`.

- **Eight-rig switcher** from `rigs-manifest.json` (default `side_chibi_64_mvp`) and a grouped Action Browser over the five taxonomy categories (social groups folded; combat grouped by weapon family and combos).
- **Slot-driven combat loadout:** Combat Loadout Bar synced with Wardrobe, unlocked-only combat buttons with slot badges (`R`, `R+L`, `Float`, `Unarmed`), and a collapsed drawer listing locked actions with their `missingReason`. Losing the playing action switches to the first unlocked combat action (fallback: unlocked `attack_unarmed` or `idle`); a `2h` weapon in `hand_R` disables off-hand selection.
- **Directions and palettes:** per-action direction modes (`side2` with `Flip L`, `topdown4` `S`/`E`/`N`/`W`, `iso8`/`quad_iso8` eight directions) and searchable LUT swatches (`original`, `ember`, `frost`, `forest`).
- **Wardrobe / Palette / Slot Editor tabs** (`?tab=palette`, `?tab=slots` deep links): dynamic slot groups from `slotSchema.equipmentSlots` and `compatibleSlots`, `none` (Base only) outfit option, unified outline toggle, `full_head` suppression notice with headgear preserved, and no headgear controls on hatless rigs.
- **Slot calibration:** equipment pickers for available slots, `Hair top` only on schemas with `hand_R`/`hand_L`, `Hat`/`Accessory` hair modes, carry-mode only with `hand_R`, and pivot/scale/slot-base/per-frame controls under Advanced.
- **Shareable URL state** for rig, action, equipment slots, outfit, palette, view/zoom, and active tab (`mainHand` overrides `weapon` on read; `back=0` hides `hair_back`, not the `back` slot).
- **Read-only by default:** `/api/slots` returns `403 VIEWER_SLOTS_READ_ONLY`; `--slots-file <path>` on `127.0.0.1` enables checked `GET`/`PUT` persistence.
- **VFX gallery and per-action binder** over the 19 shipped VFX assets.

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
| `export <dir\|rig.json>` | `--out <dir>` + optional `--formats`, `--actions`, `--scale 1\|2\|4`, `--padding 0..16`, `--facing e\|w`, `--hide-equipment`, `--bg transparent\|#rrggbb`, `--extension`, `--slots-file`, `--outfit <id\|none>` |

- **`ref --list-profiles`:** lists all ten `RIG_PROFILES` ids.
- **`ref --action <file>`:** calls `emitAction` for all profiles except `quad_pet_64` (`--profile` defaults to `action.profile`). `1x4` profiles (`side_chibi_64`, `heroic_128`, `heroic_128_iso8`) need 4 keyframes; `2x4` profiles (`chibi_32`, `chibi_32_iso8`, `cozy_48`, `cozy_48_iso8`, `studio_64`, `studio_64_iso8`) need 8.
- **`ref --id <id>`:** accepts only `SIDE_CHIBI_64_ACTION_PRESETS` ids and still requires `--profile`. `--dir` defaults to `action.direction` or `R` and accepts profile codes plus `R`/`S`/`E`/`N`. For `quad_pet_64` cards use `composeActionCard` from internal `packages/workspace` or the NB3 skill submodule.
- **`export` formats:** `png`, `gif`, `frames`, `aseprite`, `texturepacker`, `godot`, `indexed`, `lut`, `manifest`, `zip`. Default: `indexed,lut`. Aseprite, TexturePacker, and Godot also emit PNG.

## Packages

Two npm packages are published in lockstep; `packages/*` modules are internal build inputs.

| Package | Contents |
|---|---|
| `pxs-gen` | Library code in `dist/` with exports `.` (`pxs-gen`), `./runtime` (`pxs-gen/runtime`), and `./render-canvas2d` (`pxs-gen/render-canvas2d`). |
| `@pxs-gen/cli` | `pxs-gen` CLI binary and static Character Studio Viewer assets (workspace and viewer modules bundled in). |

Standalone eight-rig browser demo with import map and codec comparison: [`examples/rig-canvas2d/`](./examples/rig-canvas2d/).

## Development

Node.js version requirement: see [`package.json`](./package.json) `engines.node`.

```bash
npm install
npm run typecheck
npm run build
npm run build:packages
npm test
```

- `npm run build` writes `dist/`; `npm run build:packages` stages `@pxs-gen/cli` under `dist-packages/cli`. Run `npm pack --dry-run` at the root and in `dist-packages/cli` to inspect publish tarballs.
- Release scripts: `npm run release:publish` (npm OIDC Trusted Publishing, lockstep) and `npm run release:bootstrap` (initial local publish). CI runs `npm run typecheck`, `npm run build`, `npm test`.
- `skills/nb3-pixel-character-craft` is an optional, read-only git submodule with CC0 mannequins/starters (emitter/extractor are MIT ports); core packages and CLI build and run without it. Fetch with `git clone --recurse-submodules` or `git submodule update --init --recursive`.

## License

Dual license: code, tools, Viewer, and documentation are MIT; original art assets, mannequins, and sample sprites are CC0 1.0 Universal. See [LICENSE](./LICENSE).
