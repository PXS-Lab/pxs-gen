---
name: pxs-use
description: Use when a user already has a PXS-Rig `rig.json` or `.pxsrig` bundle, or wants a 60-second zero-image built-in starter, and needs it inspected, previewed or integrated into plain HTML, React, Next.js, Vue, a Node process, Phaser, PixiJS or a playable game loop. Does not pull in the image-generation flow; use `pxs-create` when a character must be generated from scratch.
---

# pxs-use

## Load Order

Consumer and SDK integration skill for an existing `pxs-rig-character/1` bundle. Start here when the user already has a `rig.json`, `.rig.json` or `.pxsrig` file, or wants a playable character in under a minute with a built-in starter and zero image generation. This skill never calls an image model and never pulls in the generation workflow: when no bundle exists and the user wants a custom character, hand off to `../pxs-create/SKILL.md` (one-prompt or step-by-step CLI pipeline).

Read this file top to bottom, then open a reference only when a step names it:

- `references/game-loop-and-engines.md` — WASD / arrow-key movement, L/R flip, `Space` one-shot, `1-4` LUT switching, intent mapping (`resolveActionId`, `evaluateActionAvailability`, `getComboChain`), multi-rig shared bundles and Phaser / PixiJS offscreen-canvas bridges.
- `../pxs-character-export/SKILL.md` — PNG, GIF, sprite-sheet and engine-metadata export of the same bundle.
- `../pxs-create/references/advanced-cli-and-layered.md` — `pxs-gen rig pack --base` incremental adds and the optional `layered` (`extract` + `rig compile`) path.

Command prefix: `pxs-gen` below means `npx -y @pxs-gen/cli`, plain `pxs-gen` when installed globally, or `node packages/cli/src/bin.ts` in a checkout. The runtime package is `pxs-gen`. Node `>= 22.18.0` is required, and every command runs from the project root.

This skill generates no images. There is no image channel and no API key: every input is either an existing bundle or a bundled starter exported by `rig starter`.

## Workflow

Each step ends at a stated criterion; start the next one only when it holds.

1. **Get a bundle (60-second zero-image quickstart when the user has none).** Done when a `pxs-rig-character/1` bundle file exists at a known path.
   - List the built-in starters: `pxs-gen rig starter --list` prints a JSON array of `{ id, profile, label, cell, actions, directions }` for the nine bundled rigs (`side_chibi_64_mvp`, `cozy_48_pilot`, `studio_64_pilot`, `cozy_48_iso8`, `studio_64_iso8`, `chibi_32_iso8`, `heroic_128_pilot`, `heroic_256_pilot`, `quad_pet_64_shiba`). `--list` cannot be combined with `--id`, `--out` or `--with-vfx`.
   - Export one: `pxs-gen rig starter --id <id> --out <dir> --with-vfx` writes `<dir>/rig.json` plus `<dir>/vfx-bank.json`; drop `--with-vfx` for the bundle alone. When `--out` ends in `.json` or `.pxsrig` it is treated as the output file path instead of a directory. Stdout is `{ id, profile, out, bytes, vfxOut? }`.
   - Zero-AIGC modular quickstart: run `pxs-gen modular list` to inspect built-in recipes, animations, palettes, and parts, then compile a live `64×64` character locally with `pxs-gen modular compile --recipe base_female --out public/rigs/hero.pxsrig` (or `base_male`). PXS Studio also exposes `modular:base_female` and `modular:base_male` as live built-in recipes.
   - With an existing bundle, skip to step 2. Keep the file wherever the project serves static assets (`public/rigs/<charId>/rig.json`).
2. **Inspect before integrating.** Done when the available actions, directions, outfits, palettes, weapons, hats and the minimal snippet have been read from the bundle itself.
   - `pxs-gen rig inspect <file>` accepts `.json`, `.rig.json` and `.pxsrig` and prints JSON: `schemaVersion`, `id`, `profile`, `cell`, `viewport`, `defaultOutfit`, `outfits`, `actions`, `directions` (`{ canonical, all }`), `weapons`, `hats`, `palettes`, `codecs`, `bytes`, and `snippet` (`{ html, js }`).
   - Only use action ids present in `actions`, direction codes present in `directions.all` and gear ids present in `outfits`/`weapons`/`hats`; the `snippet` already pre-fills the bundle `id`, default action, canonical direction, default outfit and `scale: 4`.
   - `pxs-gen rig pack --base <existing.rig.json|.pxsrig> ...` adds or updates actions and new outfits in an existing bundle while leaving untouched actions and outfits byte-identical (`rle-b64/1`, `composition: 'complete'`, no `hairLayers`).
3. **Pick the integration surface.** Done when the project type maps to one of these and the matching section of step 5 is chosen.

   | Project | Surface | Notes |
   |---|---|---|
   | Plain HTML, static site, import map | `<pxs-rig>` after `definePxsRig()` | Declarative; attributes drive playback |
   | Vanilla JS with a hand-managed `<canvas>` | `mountRig(canvas, bundle, options?)` | Returns `{ player, controller, setScale, setFlip, destroy }` |
   | React / Next.js / Vue | `mountRig` inside `useEffect` / `onMounted` | Browser-only; call `destroy()` on cleanup |
   | Node, CLI, server-side renderer | `createRigPlayer(bundle, options?)` | Zero DOM; `step(dtMs)` then `renderFrame()` |
   | Game loop, Phaser, PixiJS | `createRigPlayer` + `drawRigFrame` or `<pxs-rig>` | See `references/game-loop-and-engines.md` |

   - Install once: `npm install pxs-gen`. Three entry points exist: `pxs-gen` (runtime plus Canvas 2D adapter), `pxs-gen/runtime` (headless), `pxs-gen/render-canvas2d` (browser adapter). All three are Node/SSR import-safe; `mountRig` and `definePxsRig()` need a DOM at call time.
   - Static layout: copy the bundle to `public/rigs/<charId>/rig.json` (or `.pxsrig`) and, when the bundle's actions carry `vfxRefs` or VFX is wanted, write the bank with `pxs-gen rig vfx-bank --out public/vfx/vfx-bank.json`. `src`, `vfx-src` and `loadRig` URLs are root-relative and must match.
4. **Preview.** Done when the user has seen the default outfit animate and every action listed by `rig inspect` play.
   - AGY Desktop App native MCP App (preferred when the plugin's `studio` MCP server is connected):
     - `pxs_preview_rig` opens an inline preview card in the conversation: clean stage, hover play/pause/flip controls, **Use in Project**, **Refine…**, and collapsed **Get Code** (`<pxs-rig>` HTML, JavaScript, and React snippets).
     - `pxs_open_studio` opens the Pixel Atelier v2 PXS Studio workbench in the side panel (`aux_pane`) or Dual-Pipeline Global Hub (`global`, listing 9 AIGC-Native starters grouped by direction mode plus 2 live Zero-AIGC modular recipes `modular:base_female` and `modular:base_male`): rig library switcher, appearance panel, 8-direction compass, playback speed and timeline scrubbing, **Interactive Play Mode** (`P` or stage HUD), **Shared VFX Library** and **Socket & Layer Tweak** drawers with direct **Save** writeback via `pxs_save_rig_overrides` for workspace rigs (using `expectedSha256` from `pxs_read_rig` with `CONFLICT` recovery), onion skin, inspect overlay, **Export PNG & GIF** (PNG sprite strip or transparent animated `GIF89a`), and **Get Code**.
     - Double-click a `.pxsrig` file to open the custom file viewer (`pxs_view_rig_file`): shares the workbench (including **Interactive Play Mode** and transparent `GIF89a` export) and saves both named `defaultOutfit` (never Base body) and `slotOverrides` via `resources/write` with conflict detection and **Reload File**.
     - The `studio` server declares six tools and three `ui://pxs-gen/*` resources in total: the three user-facing tools above plus the app-only helpers `pxs_read_rig` (reads workspace paths returning `sha256`, built-in rigs, or live `modular:<recipeId>` compilation, plus `includeVfxBank: true` on-demand VFX bank loading), `pxs_list_rigs` (returns `builtinRigs`, `modularRigs`, and `workspaceRigs`), and `pxs_save_rig_overrides` (validated writeback to workspace `rig` or `slots_file` with containment, `O_NOFOLLOW`, `64 KiB`/`1 MiB`/`10 MiB` caps, and SHA-256 optimistic concurrency), all `_meta.ui.visibility: ["app"]`.
   - CLI fallback when no MCP App host is available (unified Pixel Atelier v2 UI built from `packages/studio/`):
     - Live Studio: `pxs-gen preview --bundle <file> --dir <dir>` starts the local server on loopback `127.0.0.1` (default port `4173`, override with `--port <n>`). `--bundle` is the primary user rig; `--dir` is scanned at its root and one level down for `rig.json`, `*.rig.json` and `*.pxsrig`. Both are served through `/api/rigs` and `/api/rigs/<id>`. Preview stays read-only unless `--slots-file <path>` is passed.
     - Single file: `pxs-gen preview --bundle <file> --out-html <file.html> [--vfx <vfx-bank.json>] [--with-default-vfx] [--title <str>]` writes one self-contained HTML file (embedded Canvas 2D player, bundle and optional VFX bank, no port or external request). `--out-html` cannot be combined with server flags (`--port`, `--dist`, `--slots-file`, `--dir`), and `--vfx` and `--with-default-vfx` are mutually exclusive.
5. **Integrate.** Done when the character plays in the user's page or process with the default action, direction and outfit, and every mount has a matching teardown.
   - **Dual compatibility.** `.pxsrig`, `.json` and `.rig.json` are the same UTF-8 `pxs-rig-character/1` JSON and are accepted identically by `loadRig`, the CLI (`export`, `rig stats/transcode/pack/compile/inspect/starter`, `preview --bundle/--dir`), Studio and Export. `.pxsrig` is only an extension: `loadRig` parses the response body as JSON regardless of `Content-Type`; the Viewer serves `.pxsrig` as `application/json; charset=utf-8`; directory export picks `rig.json` first and otherwise a single top-level `*.pxsrig`. Serve any of them as JSON.
   - **Declarative `<pxs-rig>`.** Register once with `definePxsRig()` (idempotent; returns `false` when the element is already defined), then declare markup:

     ```html
     <script type="module">
       import { definePxsRig } from 'pxs-gen/render-canvas2d';
       definePxsRig();
     </script>
     <pxs-rig src="/rigs/<charId>/rig.json" vfx-src="/vfx/vfx-bank.json" action="cast" direction="R" palette="original" scale="4"></pxs-rig>
     ```

     - Without a bundler, map bare specifiers in an import map to `./node_modules/pxs-gen/dist/index.js`, `./dist/runtime/src/index.js` and `./dist/render-canvas2d/src/index.js`; a runnable map is in `examples/rig-canvas2d/index.html`.
     - Observed attributes (19): `src`, `vfx-src`, `action`, `direction`, `outfit`, `weapon`, `hat`, `main-hand`, `off-hand`, `float-weapon`, `back`, `palette`, `scale`, `flip`, `paused`, `show-vfx`, `hair-mode`, `carry-mode`, `unified-outline`. JSX-only props: `rig`, `class`, `className`, `style`, `role`, `id`, `children` (`rig` is a property only; `setAttribute('rig', ...)` is not observed).
     - Handles: `.rig`, `.vfxBank`, `.showVfx`, `.controller`, `.player`, `.frame`; methods `play(actionId)`, `playIntent(intent, opts?)`, `setLoadout(loadout)`. Events: `pxs-load`, `pxs-error`. Setting an attribute (`el.setAttribute('action', 'run')`) or calling `el.player.setPalette('ember')` both drive playback.
     - Assigning `el.rig = bundle` swaps the bundle atomically and replays attributes on assignment. It skips the `src` fetch only for elements without a `src` attribute: a `src` load already in flight re-mounts the fetched bundle when it resolves, so assign `.rig` only to elements without `src` or remove `src` first. This is the hook for sharing one loaded bundle across several elements.
   - **TS / JSX types.** `pxs-gen/render-canvas2d` exports `PxsRigElementAttributes` (props accepted by `<pxs-rig>`), `PxsRigElement` (the element instance type) and `PxsRigIntrinsicElements` (`{ 'pxs-rig': PxsRigElementAttributes }`); importing `pxs-gen/render-canvas2d` (or the `pxs-gen` root barrel, which loads its declarations) also augments the global `HTMLElementTagNameMap['pxs-rig']` so `document.querySelector('pxs-rig')` is typed `PxsRigElement | null` once the package is imported. Merge `PxsRigIntrinsicElements` into JSX to type the tag in TSX:

     ```tsx
     import type { PxsRigIntrinsicElements } from 'pxs-gen/render-canvas2d';

     declare module 'react' {
       namespace JSX {
         interface IntrinsicElements extends PxsRigIntrinsicElements {}
       }
     }
     ```

     For Vue or other non-React templates use `PxsRigElementAttributes` on a typed prop or cast, and `PxsRigElement` for template refs.
   - **Vanilla JS `mountRig`.** `mountRig(canvas, bundle, options?)` sizes the canvas to `bundle.cell`, sets `imageRendering = 'pixelated'`, starts a `RigController` (or paints one frame when `paused: true`), and returns `{ player, controller, setScale, setFlip, destroy }`. `options` accepts `scale`, `flip`, `paused`, `action`, `direction`, `outfit`, `loadout`, `palette`, `speed`, `vfxBank`, `showVfx`, `scheduler` and `onFrame`.

     ```js
     import { loadRig, mountRig } from 'pxs-gen';
     const bundle = await loadRig('/rigs/<charId>/rig.json');
     const rig = mountRig(document.querySelector('canvas'), bundle, { scale: 4, action: 'idle', direction: 'R' });
     rig.player.setLoadout({ weapon_float: 'spirit_grimoire' });
     // rig.destroy() stops playback.
     ```
   - **React.** `mountRig` runs inside `useEffect` and cleanup calls `destroy()`:

     ```tsx
     import { useEffect, useRef } from 'react';
     import { loadRig, mountRig, type MountedRig } from 'pxs-gen';

     export function CharacterCanvas() {
       const ref = useRef<HTMLCanvasElement>(null);
       useEffect(() => {
         let off = false;
         let mounted: MountedRig | undefined;
         loadRig('/rigs/<charId>/rig.json').then((bundle) => {
           if (!off && ref.current) mounted = mountRig(ref.current, bundle, { scale: 4, action: 'idle' });
         });
         return () => { off = true; mounted?.destroy(); };
       }, []);
       return <canvas ref={ref} />;
     }
     ```
   - **Next.js (SSR-safe).** Put `'use client'` at the top of the component file that calls `mountRig` or `definePxsRig()`, and never call either at module top level. The same `useEffect` pattern above is SSR-safe: the server renders `<canvas ref={ref} />`, and loading starts only in the browser. Importing `pxs-gen` at module scope is safe; only the mount call needs the DOM.
   - **Vue.** Mount in `onMounted`, tear down in `onBeforeUnmount`:

     ```vue
     <script setup lang="ts">
     import { onBeforeUnmount, onMounted, ref } from 'vue';
     import { loadRig, mountRig, type MountedRig } from 'pxs-gen';

     const canvasRef = ref<HTMLCanvasElement | null>(null);
     let rig: MountedRig | undefined;
     onMounted(async () => {
       const bundle = await loadRig('/rigs/<charId>/rig.json');
       if (canvasRef.value) rig = mountRig(canvasRef.value, bundle, { scale: 4, action: 'idle' });
     });
     onBeforeUnmount(() => rig?.destroy());
     </script>
     <template><canvas ref="canvasRef" /></template>
     ```
   - **Node headless.** `createRigPlayer(bundle, options?)` from `pxs-gen/runtime` is zero-DOM: `step(dtMs)` advances playback and returns the state, `renderFrame()` returns `{ width, height, rgba }`.

     ```ts
     import { readFileSync } from 'node:fs';
     import { createRigPlayer } from 'pxs-gen/runtime';

     const bundle = JSON.parse(readFileSync('./public/rigs/<charId>/rig.json', 'utf8'));
     const player = createRigPlayer(bundle, { action: 'idle', direction: 'R', palette: 'original' });
     player.setPalette('ember');
     const state = player.step(100); // { actionId, direction, frameIndex, frameCount, elapsedMs, finished }
     const sprite = player.renderFrame(); // { width, height, rgba }
     ```

     `createRigPlayer` options: `action`, `direction`, `outfit`, `loadout`, `weapon`, `hat`, `palette`, `hairMode`, `carryMode`, `unifiedOutline`, `vfxBank`, `showVfx`, `speed`, `slotOverrides`. A bundle reached over HTTP loads with `await loadRig(url)` instead of `readFileSync`.
6. **Game loop and engines.** Done when the bundle is driven by the game loop rather than a single element. Open `references/game-loop-and-engines.md` for the playable Canvas 2D reference (`examples/game-loop-canvas2d/`), keyboard controls (WASD / arrow keys, L/R flip, `Space` one-shot, `1-4` LUTs), intent mapping (`resolveActionId`, `evaluateActionAvailability`, `getComboChain`), multi-rig shared bundle loading and the Phaser / PixiJS offscreen-canvas texture bridge.

## Decision Rules

- This skill is zero-image: never call `image-generator`, `gemini-api`, `pxs-gen ref` or any generation tool. If the user has no bundle and wants a custom character, stop and hand off to `../pxs-create/SKILL.md`.
- Read `rig inspect` before writing integration code; never guess action ids, direction codes, outfit ids, weapon ids or palette names.
- `palette` is one of the four LUTs `original`, `ember`, `frost`, `forest`. Gear attributes (`outfit`, `weapon`, `hat`, `main-hand`, `off-hand`, `float-weapon`, `back`) only apply when the bundle declares that slot and item; absent slot attributes are skipped so legacy defaults survive.
- `mountRig`, `definePxsRig()` and `<pxs-rig>` are browser-only at call time (`useEffect`, `onMounted`, `'use client'`). `loadRig`, `loadVfxBank`, `createRigPlayer` and the taxonomy helpers are Node/SSR-safe. Every `mountRig` needs its `destroy()`, and `<pxs-rig>` stops its controller when disconnected.
- `.pxsrig`, `.json` and `.rig.json` are interchangeable; do not convert between them or add a second file just to change the extension.
- Name the system `PXS-Rig` in code, ids and user-facing text.
- `pxs-gen preview` stays on loopback `127.0.0.1`; the Studio is read-only unless started with `--slots-file`.

## Evidence

The final reply reports: the bundle source (starter id or existing path) and `rig inspect` summary (`id`, `profile`, `actions`, `directions`, `outfits`, `palettes`); the integration surface chosen and the files written; the preview path used (MCP App card, Studio side panel or full page, `.pxsrig` file viewer, `preview --bundle ... --dir ...` URL, or the `--out-html` file); and confirmation that the page or process renders the default outfit and that every mount has a matching `destroy()`.

Errors print canonical JSON `{ code, message, details }` to stderr; exit codes are `0` success, `1` usage, `2` input error, `3` validation failure (`VALIDATION_FAILED`) and `4` other workspace failures.

## References

- Game loop, intents and engine bridges: `references/game-loop-and-engines.md`.
- Runnable `<pxs-rig>` demo: `examples/rig-canvas2d/index.html`; runnable game loop: `examples/game-loop-canvas2d/`.
- Character creation and generation: `../pxs-create/SKILL.md`, `../pxs-create/references/zero-aigc-modular-pipeline.md`, and `../pxs-create/references/advanced-cli-and-layered.md`.
- Export formats: `../pxs-character-export/SKILL.md`; custom actions: `../pxs-action-create/SKILL.md`.
- Shipped rigs for comparison: `packages/pipeline/rigs/`.
