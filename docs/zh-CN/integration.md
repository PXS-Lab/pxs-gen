# 项目接入

本指南说明如何将已有的 `pxs-rig-character/1` 角色包接入原生 HTML、JavaScript、React、Next.js、Vue、Node.js、游戏循环、Phaser 或 PixiJS。`.pxsrig`、`.json` 和 `.rig.json` 都是同一种 UTF-8 `pxs-rig-character/1` JSON 文件，通过相同接口加载。

## 安装并检查角色包

先安装 `pxs-gen`，再用 `rig inspect` 查看可用的动作 ID、方向代码、装扮、武器、头饰和调色板。

```bash
npm install pxs-gen
npx -y @pxs-gen/cli@next rig inspect public/rigs/side_chibi_64_mvp/rig.json
```

`pxs-gen`、`pxs-gen/runtime` 和 `pxs-gen/render-canvas2d` 这 3 个入口都可以在 Node.js 和 SSR 中安全导入，模块求值阶段不会访问 DOM 全局对象。只有调用 `mountRig` 或 `definePxsRig()` 时才需要浏览器 DOM。

## 在 HTML 中嵌入 `<pxs-rig>`

调用一次 `definePxsRig()` 注册自定义元素，然后在页面中写入 `<pxs-rig>`。不使用打包工具时，可通过 import map 映射这 3 个模块标识符（示例见 `examples/rig-canvas2d/index.html`）。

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

通过监听 `pxs-load` 和 `pxs-error` 处理异步加载结果。如果多个元素共享同一个角色包，先用 `loadRig` 加载一次，再把结果赋值给未设置 `src` 属性的元素 `element.rig = bundle`（或先移除 `src`）。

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

## 添加 TypeScript 与 JSX 类型

`pxs-gen/render-canvas2d` 导出 `PxsRigElement`、`PxsRigElementAttributes` 和 `PxsRigIntrinsicElements`，并在导入时自动扩充 `HTMLElementTagNameMap['pxs-rig']`。在 TSX 项目中将 `PxsRigIntrinsicElements` 并入 React 的 JSX 命名空间即可获得 `<pxs-rig>` 类型检查。

```tsx
import type { PxsRigIntrinsicElements } from 'pxs-gen/render-canvas2d';

declare module 'react' {
	namespace JSX {
		interface IntrinsicElements extends PxsRigIntrinsicElements {}
	}
}
```

## 在原生 JavaScript 中挂载

需要自行管理 `<canvas>` 时，调用 `mountRig(canvas, bundle, options?)`。它会把画布缓冲区设为 `bundle.cell`，设置 `imageRendering = 'pixelated'`，启动 `RigController`（当 `paused: true` 时仅绘制一帧），并返回 `{ player, controller, setScale, setFlip, destroy }`。

```js
import { loadRig, mountRig } from 'pxs-gen';

const bundle = await loadRig('/rigs/side_chibi_64_mvp/rig.json');
const rig = mountRig(document.querySelector('canvas'), bundle, {
	scale: 4,
	action: 'cast',
	direction: 'R',
});
rig.player.setLoadout({ weapon_float: 'spirit_grimoire' });

// 停止动画并释放帧循环。
rig.destroy();
```

## 在 React 或 Next.js 中挂载

在 `useEffect` 内调用 `mountRig`，在清理函数中调用 `destroy()`，并增加取消标记避免组件卸载后挂载过期画布。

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

在 Next.js App Router 中，在组件文件顶部添加 `'use client'`，不要在模块顶层调用 `mountRig` 或 `definePxsRig()`。服务端只渲染空的 `<canvas>`，加载逻辑只在浏览器执行。

## 在 Vue 中挂载

在 `onMounted` 中挂载，在 `onBeforeUnmount` 中销毁。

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

## 在 Node.js 中无头渲染

服务端渲染、构建脚本或自动化测试可直接使用 `pxs-gen/runtime`。`createRigPlayer` 不依赖 DOM。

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

## 接入游戏循环

使用 `pxs-gen` 导出的 `resolveActionId`、`evaluateActionAvailability` 和 `getComboChain` 处理移动动作、装备解锁条件和单次动作。可运行示例见 `examples/game-loop-canvas2d/`。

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

在 `examples/game-loop-canvas2d/` 中，`W`、`A`、`S`、`D` 或方向键播放 `run`，`L` 和 `R` 切换 `flip`，`Space` 播放首个已解锁的单次动作并在结束后回到 `run` 或 `idle`，`1` 至 `4` 切换 LUT 预设，`E` 切换 `weapon_float` 上的 `spirit_grimoire`。对于 `side_chibi_64` 角色包，请保持 `direction="R"` 并通过 `flip` 控制朝左。

## 接入 Phaser 或 PixiJS

为每个角色创建一个尺寸为 `bundle.cell` 乘 `bundle.cell` 的离屏 `<canvas>`，使用 `createRigPlayer` 和 `drawRigFrame` 绘制像素，再由引擎精灵负责缩放，以保持像素清晰。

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

在 **Phaser 3** 中注册一次画布，并在每次步进后刷新纹理。

```js
// 在 scene.create() 中
this.actor = createOffscreenActor(bundle);
const texture = this.textures.addCanvas('pxs-actor', this.actor.canvas);
this.sprite = this.add.image(320, 240, 'pxs-actor').setScale(3);

// 在 scene.update(time, delta) 中
this.actor.step(delta);
texture.refresh();
```

在 **PixiJS** 中每帧更新纹理源（v8 使用 `texture.source.update()`，v7 使用 `texture.baseTexture.update()`）。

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
