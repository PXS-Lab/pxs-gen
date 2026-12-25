# Architecture

This page explains the core design choices behind `pxs-gen`, including compositing modes, index compression, slot schemas and headgear suppression, VFX binding, the monorepo build pipeline, and planned work.

## `complete` versus `layered` compositing

Pixel-art character animation breaks down when an outfit layer tries to cover a separately drawn body sprite across twisting silhouettes. Any single-pixel offset leaves stray hair, shoulder, or limb pixels peeking out behind the costume.

`pxs-gen` solves this by making `composition: 'complete'` the default for all 8 shipped rigs and for `rig pack`. In `complete` mode, each outfit frame holds the full 24-color character silhouette and omits `hairLayers`. When `outfitComposition(outfitInfo) === 'complete'` and the frame exists, the compositor skips `hair_back`, `base_body`, `hair_bangs`, and `hair_top`. Playback has zero ghosting while keeping palette LUTs, gear attachments, and VFX dynamic.

Custom rigs still support backward-compatible `composition: 'layered'` compositing across `DEFAULT_Z_ORDER`:

1. `Z0` (`back`) holds back accessories and rear-layered weapons.
2. `Z1` (`hair_back`) holds rear hair strips.
3. `Z2` (`base_body`) holds the intact base character silhouette.
4. `Z3` (`outfit`) holds clothing overlays.
5. `Z4` (`hair_bangs`) holds front bangs.
6. `Z5` (`hair_top`) holds top hair volume.
7. `Z6` (`front`) holds headgear and foreground attachments.
8. `Z7` holds hand-mounted weapons drawn over the foreground.
9. `Z8` (`outline`) runs an optional unified outer outline pass.

Keeping both modes lets teams ship clean generated characters through `complete` mode without abandoning older hand-layered assets or experiments.

## `rle-b64/1` versus `raw-b64/1`

Every character frame and gear sprite stores palette indices instead of baked RGBA pixels. Palette indexing enables instant recoloring across `original`, `ember`, `frost`, and `forest` LUTs without duplicating image assets.

Because pixel-art sprites contain large runs of transparent background and flat color blocks, `pxs-gen` defaults to `rle-b64/1`. It encodes indices as synchronous `[run 1..255, value]` byte pairs in base64 with zero external dependencies. The alternative `raw-b64/1` codec stores uncompressed palette bytes directly in base64 for debugging or tooling interoperability. You can convert between both codecs with `transcodeRigBundle` or `pxs-gen rig transcode`.

## `slotSchema` and `full_head` suppression

Different character archetypes have different attachment points. A floating-weapon chibi needs `weapon_float`, whereas a quadruped pet has `weapon_float`, `back`, and `head_top` but no hands.

Each bundle declares an explicit `slotSchema` listing its `sockets`, `equipmentSlots`, and `primaryWeaponSlot`. Custom bundles that omit `slotSchema` fall back to the 5-socket humanoid `LEGACY_SLOT_SCHEMA` via `resolveSlotSchema`. This single source of truth keeps the runtime player, Character Studio Wardrobe, Combat Loadout Bar, and Slot Editor aligned so unsupported slots disappear automatically.

Two-handed (`2h`) weapons follow strict mutual-exclusion rules. Equipping a `2h` item in `hand_R` clears `reservedByTwoHand` slots, and assigning `hand_L` clears `hand_R` when either item is `2h`. Floating weapons in `weapon_float` are never cleared by two-handed rules.

Full-head armor uses the same principle of non-destructive state. An outfit with `coverage: 'full_head'` (such as `paladin_helm_armor` on `heroic_128_pilot`) defaults to `headOcclude: 'full'` and `suppressesHeadgear: true`. The compositor hides the equipped hat and Studio displays a suppression badge, while keeping `loadout.headgear` intact. Switching back to a `body` outfit or `none` restores the hat without forcing the player to re-equip it.

![heroic_128_pilot wearing paladin_helm_armor with headgear suppressed in PXS Studio (Chinese UI)](./assets/studio-workbench-fullhead-zh.png)

## `MountKind` and VFX binding

Gear items declare a `MountKind` (`'weapon_grip'`, `'weapon_float'`, `'headwear'`, or `'back'`) so the compositor and export tools know how to anchor and orient sprites relative to frame sockets.

VFX overlays decouple spell and motion effects from character frames. Actions declare optional `taxonomy.vfxRefs` pointing into a shared `vfx-bank/1` file. Slot overrides under `vfx[actionId]` take precedence over bundle defaults, and `showVfx` defaults to `bundle.showVfx ?? true`. Keeping VFX in a separate bank lets 19 shared animations serve all characters without bloating individual rig bundles, and lets inline chat previews (`pxs_preview_rig`) omit the VFX bank to stay fast and compact.

## Monorepo packages and `pnpm` v12 build pipeline

The repository uses `pnpm` v12 (`pnpm-workspace.yaml` and `pnpm-lock.yaml`) to organize internal packages while publishing exactly two lockstep npm packages:

- `pxs-gen` (root) compiles `packages/index.ts`, `packages/runtime/src/**/*.ts`, and `packages/render-canvas2d/src/**/*.ts` into `dist/` via `pnpm run build`.
- `@pxs-gen/cli` stages compiled `workspace`, `viewer`, and `cli` modules plus the copied Viewer dist under `dist-packages/cli` via `pnpm run build:packages`.

`scripts/build-mcp-studio.ts` separately bundles `packages/mcp-studio/**` into the zero-runtime-dependency stdio server `scripts/pxs-mcp-studio.mjs`, importing only `node:` builtins so the AGY plugin runs directly with Node.js without installing `node_modules`. Build splitting excludes the workbench code and `vfx-bank.json` from `preview-card.html`.

Release automation computes the next version with `scripts/release-version.ts`, updating `package.json` and `.antigravity-plugin/plugin.json` in lockstep. Publishing runs through `pnpm run release:publish` with npm OIDC Trusted Publishing, publishing `pxs-gen` before `@pxs-gen/cli`. `pnpm run release:bootstrap` covers initial local publishing.

## Roadmap

Two planned capabilities are tracked outside the current shipped release:

- v0.2 Weapon-Baked Skins and Action Kits (`I-000137`).
- v2 Independent Swappable Head Pipeline (`I-000131`).
