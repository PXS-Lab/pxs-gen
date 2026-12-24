# Integration patterns

Open from `../SKILL.md` step 7. This reference holds the static-directory layout, the package entry points and a short post-write checklist; the canonical integration snippets for every project type live in `../../pxs-use/SKILL.md` step 5 and are not duplicated here.

## Entry points

Install with `npm install pxs-gen@next` (plain `pxs-gen` after GA). `package.json` `exports` exposes three entry points:

| Import | Used here | Environment |
|---|---|---|
| `pxs-gen` | `loadRig`, `mountRig`, `type MountedRig` | Node/SSR import-safe |
| `pxs-gen/runtime` | `createRigPlayer` | Headless / Node-safe |
| `pxs-gen/render-canvas2d` | `definePxsRig` | Browser call only |

`loadRig` and `loadVfxBank` need only `fetch`. `mountRig` and `definePxsRig()` need a DOM at call time.

## Static directory

Copy the compiled bundle next to the app's other static files and serve it from the site root:

```
public/
  rigs/<charId>/rig.json     copy of .pxs-gen/<char-id>/rig.json
  vfx/vfx-bank.json          pxs-gen rig vfx-bank --out public/vfx/vfx-bank.json   (optional)
```

The `src`, `vfx-src` and the `loadRig` URLs are root-relative and must match these paths. `<charId>` is the `--id` passed to `rig pack`; `direction` is one of the profile's direction codes (`R` for `side_chibi_64`; `S`, `E`, `N` for top-down and `S`, `SE`, `E`, `NE`, `N` for isometric profiles, each with its mirrored codes). Gear ids (`outfit`, `float-weapon`, `hat`) are the ones compiled into the bundle. `.pxsrig`, `.json` and `.rig.json` are interchangeable.

## Per-project-type snippets

Pick the surface from `../../pxs-use/SKILL.md` step 3 and copy its snippet from step 5:

- Plain HTML or static site: declarative `<pxs-rig>` after `definePxsRig()` (step 5 "Declarative `<pxs-rig>`" and the import-map note).
- Hand-managed `<canvas>`: `mountRig(canvas, bundle, options?)` (step 5 "Vanilla JS `mountRig`").
- React and Next.js: `mountRig` inside `useEffect` with `destroy()` cleanup; Next.js adds `'use client'` (step 5 "React" and "Next.js (SSR-safe)").
- Vue: `mountRig` in `onMounted`, `destroy()` in `onBeforeUnmount` (step 5 "Vue").
- Node headless: `createRigPlayer(bundle, options?)` with `step(dtMs)` and `renderFrame()` (step 5 "Node headless").
- Game loop, Phaser or PixiJS: `../../pxs-use/references/game-loop-and-engines.md`.

pxs-create-specific notes: the bundle written in step 5 is `./.pxs-gen/<char-id>/rig.json`; copy it as `public/rigs/<charId>/rig.json`, and write the VFX bank with `pxs-gen rig vfx-bank --out public/vfx/vfx-bank.json` when actions carry `vfxRefs`. Inspect the bundle with `pxs-gen rig inspect <file>` before wiring ids.

## What to check after writing

- The bundle and, when used, `vfx-bank.json` are reachable at the URLs in the code (request them once).
- The page or process renders the character in its default outfit; switching `action` and `direction` plays every entry from the `rig pack` summary.
- `mountRig`/`definePxsRig()` calls sit inside a browser-only lifecycle hook, and every mount has a matching `destroy()`.
