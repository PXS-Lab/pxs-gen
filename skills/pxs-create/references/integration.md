# Integration patterns

Open from `../SKILL.md` step 7. Install with `npm install pxs-gen@next` (plain `pxs-gen` after GA). `package.json` `exports` exposes three entry points:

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

The `src`, `vfx-src` and the `loadRig` URLs below are root-relative and must match these paths. `<charId>` is the `--id` passed to `rig pack`; `direction` is one of the profile's direction codes (`R` for `side_chibi_64`; `S`, `E`, `N` for top-down and `S`, `SE`, `E`, `NE`, `N` for isometric profiles, each with its mirrored codes). Gear ids (`outfit`, `float-weapon`, `hat`) are the ones compiled into the bundle.

## Plain HTML — `<pxs-rig>`

Register once, then declare the character as markup. With a bundler (Vite, Next) import the bare specifier. Without one, map the specifiers to the installed package's ESM files — the `exports` targets are `./dist/index.js`, `./dist/runtime/src/index.js` and `./dist/render-canvas2d/src/index.js`; a runnable import map is in the pxs-gen repository at `examples/rig-canvas2d/index.html`.

```html
<script type="importmap">
{
  "imports": {
    "pxs-gen": "./node_modules/pxs-gen/dist/index.js",
    "pxs-gen/runtime": "./node_modules/pxs-gen/dist/runtime/src/index.js",
    "pxs-gen/render-canvas2d": "./node_modules/pxs-gen/dist/render-canvas2d/src/index.js"
  }
}
</script>
<script type="module">
  import { definePxsRig } from 'pxs-gen/render-canvas2d';
  definePxsRig();
</script>
<pxs-rig src="/rigs/<charId>/rig.json" vfx-src="/vfx/vfx-bank.json" action="idle" direction="R" scale="4"></pxs-rig>
```

- `src`/`vfx-src` load through `loadRig`/`loadVfxBank` with abort-on-disconnect. Events: `pxs-load`, `pxs-error`. Handles on the element: `.rig`, `.vfxBank`, `.player`, `.controller`, `.frame`.
- Attributes: `src`, `vfx-src`, `action`, `direction`, `outfit`, `palette`, `weapon`, `hat`, `main-hand`, `off-hand`, `float-weapon`, `back`, `scale`, `flip`, `paused`, `show-vfx`, `hair-mode`, `carry-mode`, `unified-outline`.
- Drive state from code by setting an attribute (`el.setAttribute('action', 'run')`) or through the player (`el.player.setPalette('ember')`).
- `palette` is one of the four LUTs `original`, `ember`, `frost`, `forest`.

## Hand-managed `<canvas>` — `mountRig`

```js
import { loadRig, mountRig } from 'pxs-gen';
const bundle = await loadRig('/rigs/<charId>/rig.json');
const rig = mountRig(document.querySelector('canvas'), bundle, { scale: 4, action: 'idle' });
// Optional: set gear ids compiled into this bundle (only when the bundle defines them).
// rig.destroy() stops playback.
```

`mountRig(canvas, bundle, options?)` sizes the canvas to `bundle.cell`, starts a `RigController` (or paints one frame when `paused: true`) and returns `{ player, controller, setScale, setFlip, destroy }`.

## React

```tsx
import { useEffect, useRef } from 'react';
import { loadRig, mountRig, type MountedRig } from 'pxs-gen';
export function CharacterCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let off = false, m: MountedRig | undefined;
    loadRig('/rigs/<charId>/rig.json').then((b) => {
      if (!off && ref.current) m = mountRig(ref.current, b, { scale: 4, action: 'idle' });
    });
    return () => { off = true; m?.destroy(); };
  }, []);
  return <canvas ref={ref} />;
}
```

In an SSR framework (Next) the component is a client component; `mountRig` runs only inside `useEffect`.

## Vue

```vue
<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { loadRig, mountRig, type MountedRig } from 'pxs-gen';
const canvasRef = ref<HTMLCanvasElement | null>(null);
let m: MountedRig | undefined;
onMounted(async () => {
  const b = await loadRig('/rigs/<charId>/rig.json');
  if (canvasRef.value) m = mountRig(canvasRef.value, b, { scale: 4, action: 'idle' });
});
onBeforeUnmount(() => m?.destroy());
</script>
<template><canvas ref="canvasRef" /></template>
```

## Node headless — `createRigPlayer`

```ts
import { readFileSync } from 'node:fs';
import { createRigPlayer } from 'pxs-gen/runtime';
const bundle = JSON.parse(readFileSync(new URL('./public/rigs/<charId>/rig.json', import.meta.url), 'utf8'));
const player = createRigPlayer(bundle, { action: 'idle', direction: 'R' });
player.setPalette('ember').step(100);
const sprite = player.renderFrame(); // { width, height, rgba }
```

`createRigPlayer(bundle, options?)` is zero-DOM: `step(dtMs)` advances playback and `renderFrame()` returns the composed `RgbaSprite`. A bundle reached over HTTP loads with `await loadRig(url)` from `pxs-gen` instead of `readFileSync`.

## What to check after writing

- The bundle and, when used, `vfx-bank.json` are reachable at the URLs in the code (request them once).
- The page or process renders the character in its default outfit; switching `action` and `direction` plays every entry from the `rig pack` summary.
- `mountRig`/`definePxsRig()` calls sit inside a browser-only lifecycle hook, and every mount has a matching `destroy()`.
