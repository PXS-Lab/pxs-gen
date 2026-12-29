# 快速开始

> 如果使用 Antigravity，建议先看《[Antigravity 插件](./antigravity-plugin.md)》，通过一句话生成角色并在原生 PXS Studio MCP App 中预览。

本教程演示如何在本地搭建一个网页，渲染带 VFX 的 `side_chibi_64_mvp` 角色，切换调色板，并在 Character Studio 中查看效果。整个过程不需要图像模型或 API Key。

## 前置条件

安装 Node.js `>= 22.18.0` 和 npm，然后确认版本。

```bash
node --version
```

终端应输出 `v22.18.0` 或更高版本。

## 1. 创建项目并安装 `pxs-gen`

创建新目录，初始化 `package.json`，并安装运行时包。

```bash
mkdir pxs-demo
cd pxs-demo
npm init -y
npm install pxs-gen
```

完成后，目录中会出现 `package.json`、`package-lock.json` 和 `node_modules/pxs-gen/`。

## 2. 导出内置模板角色

列出 9 套无需生图的内置预构建模板。

```bash
npx -y @pxs-gen/cli rig starter --list
```

终端会输出 JSON 数组，包含 `side_chibi_64_mvp`、`cozy_48_pilot`、`studio_64_pilot`、`cozy_48_iso8`、`studio_64_iso8`、`chibi_32_iso8`、`heroic_128_pilot`、`heroic_256_pilot` 和 `quad_pet_64_shiba`。

导出 `side_chibi_64_mvp` 和内置 VFX 库。

```bash
npx -y @pxs-gen/cli rig starter --id side_chibi_64_mvp --out public/rigs/side_chibi_64_mvp --with-vfx
```

检查输出目录，里面应包含 `public/rigs/side_chibi_64_mvp/rig.json` 和 `public/rigs/side_chibi_64_mvp/vfx-bank.json`。该文件使用 `pxs-rig-character/1` JSON 格式，与 `.pxsrig` 和 `.rig.json` 完全相同。

## 3. 检查角色包内容

编写 HTML 前先检查角色包清单，确保只引用真实存在的动作和装备名称。

```bash
npx -y @pxs-gen/cli rig inspect public/rigs/side_chibi_64_mvp/rig.json
```

输出 JSON 中可以看到 `cell: 64`、`defaultOutfit: "adventurer_tunic"`、14 个 `actions`、`directions.all: ["R", "L"]`、`weapons: ["spirit_grimoire"]`、`palettes: ["original", "ember", "frost", "forest"]`，以及可直接复制的 `snippet` 对象。

## 4. 在 HTML 中渲染角色

创建 `public/index.html`，通过 import map 指向 `node_modules/` 中的 `pxs-gen` 构建产物。

```html
<!doctype html>
<html lang="zh-CN">
	<head>
		<meta charset="utf-8" />
		<title>PXS-Rig 快速开始</title>
		<script type="importmap">
			{
				"imports": {
					"pxs-gen": "../node_modules/pxs-gen/dist/index.js",
					"pxs-gen/runtime": "../node_modules/pxs-gen/dist/runtime/src/index.js",
					"pxs-gen/render-canvas2d": "../node_modules/pxs-gen/dist/render-canvas2d/src/index.js"
				}
			}
		</script>
	</head>
	<body>
		<pxs-rig
			id="hero"
			src="./rigs/side_chibi_64_mvp/rig.json"
			vfx-src="./rigs/side_chibi_64_mvp/vfx-bank.json"
			action="cast"
			direction="R"
			scale="4"
			float-weapon="spirit_grimoire"
		></pxs-rig>
		<p>
			<button type="button" data-palette="original">Original</button>
			<button type="button" data-palette="ember">Ember</button>
			<button type="button" data-palette="frost">Frost</button>
			<button type="button" data-palette="forest">Forest</button>
		</p>
		<script type="module">
			import { definePxsRig } from 'pxs-gen/render-canvas2d';
			definePxsRig();
			const hero = document.querySelector('#hero');
			for (const button of document.querySelectorAll('[data-palette]')) {
				button.addEventListener('click', () => {
					hero.setAttribute('palette', button.dataset.palette);
				});
			}
		</script>
	</body>
</html>
```

浏览器会拦截 `file://` 协议下的模块脚本与 `fetch` 请求，因此在项目根目录启动本地 HTTP 服务。

```bash
python3 -m http.server 4180 --bind 127.0.0.1
```

在浏览器中打开 `http://127.0.0.1:4180/public/`。页面会显示放大到 `256×256` 像素的 `side_chibi_64_mvp`，手持悬浮的 `spirit_grimoire` 并播放带 VFX 的 `cast` 动画。点击 **Ember**、**Frost** 或 **Forest** 即可通过调色板查找表换色，具体机制见《[架构说明](./architecture.md)》。

## 5. 在 PXS Studio 中打开角色

按 `Ctrl+C` 停止 HTTP 服务，然后在由 `packages/studio/` 统一提供的回环 PXS Studio（Pixel Atelier v2）中打开导出的角色包。

```bash
npx -y @pxs-gen/cli preview --bundle public/rigs/side_chibi_64_mvp/rig.json
```

命令会打印 `http://127.0.0.1:4173/`。在浏览器中打开该地址，你的角色会默认排在 9 套内置示例之前，界面进入统一的 Pixel Atelier v2 空间画布工作台，包含「外观」面板（配色、装扮、武器、头饰、特效）、背景与缩放控制、底部播放栏，以及右侧工具栏的「公共特效库」「组件微调」「洋葱皮」「审片辅助」和「导出 PNG 与透明 GIF」。

![深色中文空间画布工作台展示 heroic_128_pilot 圣骑士铠甲、外观面板与公共特效库](../assets/studio-workbench-vfx-zh.png)

## 后续步骤

- 参考《[项目接入](./integration.md)》将角色接入 React、Next.js、Vue、Node.js 或游戏循环。
- 参考《[Character Studio](./character-studio.md)》了解插槽校准和无端口 HTML 预览。
- 参考《[Antigravity 插件](./antigravity-plugin.md)》在 Antigravity 中生成自定义角色。
