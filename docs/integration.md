# Integration

Use this guide to integrate an existing `pxs-rig-character/1` bundle into plain HTML, vanilla JavaScript, React, Next.js, Vue, Node.js, a game loop, Phaser, or PixiJS. All three extensions (`.pxsrig`, `.json`, and `.rig.json`) contain identical UTF-8 `pxs-rig-character/1` JSON and load through the same APIs.

## Install and inspect first

Install `pxs-gen` and inspect your bundle to confirm valid action IDs, direction codes, outfits, weapons, hats, and palettes.

```bash
npm install pxs-gen
npx -y @pxs-gen/cli@next rig inspect public/rigs/side_chibi_64_mvp/rig.json
```

All three entry points (`pxs-gen`, `pxs-gen/runtime`, and `pxs-gen/render-canvas2d`) are safe to import in Node.js and SSR because module evaluation touches no DOM globals. `mountRig` and `definePxsRig()` require a browser DOM only when called.

## Embed `<pxs-rig>` in HTML

Register the custom element once with `definePxsRig()` and place `<pxs-rig>` in markup. Without a bundler, map the three bare specifiers in an import map (see `examples/rig-canvas2d/index.html`).

```html
<script type="module">
	import { definePxsRig } from 'pxs-gen/render-canvas2d';
	definePxsRig();
</script>
<pxs-rig
	src="/rigs/side_chibi_64_mvp/rig.json"
	vfx-src="/rigs/side_chibi_64_mvp/vfx-bank.json"
	action="cast"
	direction="R"
	palette="original"
	scale="4"
	float-weapon="spirit_grimoire"
></pxs-rig>
```

Listen for `pxs-load` and `pxs-error` to handle asynchronous loading. To share one fetched bundle across multiple elements without redundant requests, load it once with `loadRig` and assign `element.rig = bundle` on elements that do not have a `src` attribute (or remove `src` first).

```js
import { definePxsRig, loadRig } from 'pxs-gen';

definePxsRig();
const bundle = await loadRig('/rigs/side_chibi_64_mvp/rig.json');
for (const element of document.querySelectorAll('pxs-rig')) {
	element.removeAttribute('src');
	element.rig = bundle;
	element.player.setLoadout({ weapon_float: 'spirit_grimoire' });
}
```

## Add TypeScript and JSX types

`pxs-gen/render-canvas2d` exports `PxsRigElement`, `PxsRigElementAttributes`, and `PxsRigIntrinsicElements`, and augments `HTMLElementTagNameMap['pxs-rig']` automatically when imported. Merge `PxsRigIntrinsicElements` into React's JSX namespace to type `<pxs-rig>` in TSX.

```tsx
import type { PxsRigIntrinsicElements } from 'pxs-gen/render-canvas2d';

declare module 'react' {
	namespace JSX {
		interface IntrinsicElements extends PxsRigIntrinsicElements {}
	}
}
```

## Mount in vanilla JavaScript

Call `mountRig(canvas, bundle, options?)` when you manage your own `<canvas>`. It sizes the backing buffer to `bundle.cell`, sets `imageRendering = 'pixelated'`, starts a `RigController` (or paints one frame if `paused: true`), and returns `{ player, controller, setScale, setFlip, destroy }`.

```js
import { loadRig, mountRig } from 'pxs-gen';

const bundle = await loadRig('/rigs/side_chibi_64_mvp/rig.json');
const rig = mountRig(document.querySelector('canvas'), bundle, {
	scale: 4,
	action: 'cast',
	direction: 'R',
});
rig.player.setLoadout({ weapon_float: 'spirit_grimoire' });

// Stop animation and release the frame loop when done.
rig.destroy();
```

## Mount in React or Next.js

Call `mountRig` inside `useEffect` and call `destroy()` in the cleanup function. Guard the async load so an unmounted component never mounts a stale canvas.

```tsx
import { useEffect, useRef } from 'react';
import { loadRig, mountRig, type MountedRig } from 'pxs-gen';

export function CharacterCanvas() {
	const ref = useRef<HTMLCanvasElement>(null);
	useEffect(() => {
		let cancelled = false;
		let mounted: MountedRig | undefined;
		loadRig('/rigs/side_chibi_64_mvp/rig.json').then((bundle) => {
			if (!cancelled && ref.current) {
				mounted = mountRig(ref.current, bundle, { scale: 4, action: 'idle' });
			}
		});
		return () => {
			cancelled = true;
			mounted?.destroy();
		};
	}, []);
	return <canvas ref={ref} />;
}
```

For Next.js App Router, add `'use client'` at the top of the component file and never call `mountRig` or `definePxsRig()` at module top level. The server renders the empty `<canvas>`, and loading runs only in the browser.

## Mount in Vue

Call `mountRig` in `onMounted` and tear it down in `onBeforeUnmount`.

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

onBeforeUnmount(() => mounted?.destroy());
</script>

<template><canvas ref="canvasRef" /></template>
```

## Render headless in Node.js

Use `pxs-gen/runtime` for server rendering, build scripts, or automated tests. `createRigPlayer` requires no DOM.

```ts
import { readFile } from 'node:fs/promises';
import { createRigPlayer, type RigCharacterBundle } from 'pxs-gen/runtime';

const raw = await readFile('./public/rigs/side_chibi_64_mvp/rig.json', 'utf8');
const bundle = JSON.parse(raw) as RigCharacterBundle;
const player = createRigPlayer(bundle, {
	action: 'cast',
	direction: 'R',
	loadout: { weapon_float: 'spirit_grimoire' },
});
player.setPalette('ember').step(100);
const sprite = player.renderFrame(); // { width, height, rgba }
```

## Wire a game loop

Use `resolveActionId`, `evaluateActionAvailability`, and `getComboChain` from `pxs-gen` to drive locomotion, equipment-gated actions, and one-shots. See the runnable demo in `examples/game-loop-canvas2d/`.

```js
import { evaluateActionAvailability, resolveActionId } from 'pxs-gen';

function selectIntent(bundle, loadout, candidates) {
	const { unlocked } = evaluateActionAvailability(bundle, loadout);
	const unlockedIds = new Set(unlocked.map((entry) => entry.id));
	for (const intent of candidates) {
		const id = resolveActionId(bundle, intent);
		if (id !== null && unlockedIds.has(id)) return id;
	}
	return null;
}

const nextAction = selectIntent(bundle, player.getSlots(), ['cast', 'attack', 'attack_unarmed']);
if (nextAction !== null) player.play(nextAction);
```

In `examples/game-loop-canvas2d/`, `W`, `A`, `S`, `D` or arrow keys play `run`, `L` and `R` toggle `flip`, `Space` plays the first unlocked one-shot and returns to `run` or `idle`, `1` to `4` switch LUT presets, and `E` toggles `spirit_grimoire` in `weapon_float`. Keep `direction="R"` on `side_chibi_64` bundles and toggle `flip` to face left.

## Bridge to Phaser or PixiJS

Create one offscreen `<canvas>` per actor at `bundle.cell` by `bundle.cell`, draw frames with `createRigPlayer` and `drawRigFrame`, and scale inside the engine sprite so pixels stay crisp.

```js
import { createRigPlayer } from 'pxs-gen/runtime';
import { drawRigFrame } from 'pxs-gen/render-canvas2d';

export function createOffscreenActor(bundle, { action = 'idle', direction = 'R' } = {}) {
	const canvas = document.createElement('canvas');
	canvas.width = bundle.cell;
	canvas.height = bundle.cell;
	const ctx = canvas.getContext('2d');
	const player = createRigPlayer(bundle, { action, direction });
	const paint = () => drawRigFrame(ctx, player.renderFrame());
	paint();
	return {
		canvas,
		player,
		step(dtMs) {
			player.step(dtMs);
			paint();
		},
	};
}
```

In **Phaser 3**, register the canvas once and refresh after each step.

```js
// In scene.create()
this.actor = createOffscreenActor(bundle);
const texture = this.textures.addCanvas('pxs-actor', this.actor.canvas);
this.sprite = this.add.image(320, 240, 'pxs-actor').setScale(3);

// In scene.update(time, delta)
this.actor.step(delta);
texture.refresh();
```

In **PixiJS**, update the texture source after each tick (`texture.source.update()` in v8, `texture.baseTexture.update()` in v7).

```js
const actor = createOffscreenActor(bundle);
const texture = PIXI.Texture.from(actor.canvas);
const sprite = new PIXI.Sprite(texture);
sprite.scale.set(3);

app.ticker.add((ticker) => {
	actor.step(ticker.deltaMS);
	texture.source.update();
});
```
