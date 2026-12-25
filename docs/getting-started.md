# Getting started

> If you use Antigravity, start with [Antigravity plugin](./antigravity-plugin.md) instead for one-prompt character creation and the native PXS Studio MCP App.

In this tutorial, you build a local web page that renders an animated `side_chibi_64_mvp` character with VFX, switches its outfit palette, and opens it in Character Studio. You do not need an image model or an API key.

## Prerequisites

Install Node.js `>= 22.18.0` and npm.

Verify your Node.js version.

```bash
node --version
```

You should see `v22.18.0` or higher.

## 1. Create a project and install `pxs-gen`

Create a new directory, initialize `package.json`, and install the runtime package.

```bash
mkdir pxs-demo
cd pxs-demo
npm init -y
npm install pxs-gen
```

Your directory now contains `package.json`, `package-lock.json`, and `node_modules/pxs-gen/`.

## 2. Export a built-in starter rig

List the 8 built-in starters.

```bash
npx -y @pxs-gen/cli@next rig starter --list
```

You should see a JSON array listing `side_chibi_64_mvp`, `cozy_48_pilot`, `studio_64_pilot`, `cozy_48_iso8`, `studio_64_iso8`, `chibi_32_iso8`, `heroic_128_pilot`, and `quad_pet_64_shiba`.

Export `side_chibi_64_mvp` along with the bundled VFX bank.

```bash
npx -y @pxs-gen/cli@next rig starter --id side_chibi_64_mvp --out public/rigs/side_chibi_64_mvp --with-vfx
```

Check the output directory. You should see `public/rigs/side_chibi_64_mvp/rig.json` and `public/rigs/side_chibi_64_mvp/vfx-bank.json`. The starter uses the `pxs-rig-character/1` JSON format, which is identical to `.pxsrig` and `.rig.json`.

## 3. Inspect the bundle

Read the bundle inventory before writing HTML so you only reference action and gear names that exist.

```bash
npx -y @pxs-gen/cli@next rig inspect public/rigs/side_chibi_64_mvp/rig.json
```

You should see JSON describing `cell: 64`, `defaultOutfit: "adventurer_tunic"`, 14 entries in `actions`, `directions.all: ["R", "L"]`, `weapons: ["spirit_grimoire"]`, `palettes: ["original", "ember", "frost", "forest"]`, and a ready-to-paste `snippet` object.

## 4. Render the character in HTML

Create `public/index.html` using an import map that points at the installed `pxs-gen` build in `node_modules/`.

```html
<!doctype html>
<html lang="en">
	<head>
		<meta charset="utf-8" />
		<title>PXS-Rig tutorial</title>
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

Serve the project root over loopback HTTP because browsers block module scripts and `fetch` over `file://`.

```bash
python3 -m http.server 4180 --bind 127.0.0.1
```

Open `http://127.0.0.1:4180/public/` in your browser. You should see the `side_chibi_64_mvp` character scaled to `256` by `256` pixels, holding the floating `spirit_grimoire` book and playing the `cast` animation with spell VFX. Click **Ember**, **Frost**, or **Forest** to recolor the character through its palette lookup tables, as explained in [Architecture](./architecture.md).

## 5. Open the character in PXS Studio

Stop the HTTP server with `Ctrl+C`, then open the exported bundle in the loopback PXS Studio (Pixel Atelier v2), served from `packages/studio/`.

```bash
npx -y @pxs-gen/cli@next preview --bundle public/rigs/side_chibi_64_mvp/rig.json
```

The command prints `http://127.0.0.1:4173/`. Open that URL in your browser. You should see your character selected by default ahead of the 8 built-in demos inside the unified Pixel Atelier v2 Spatial Canvas Workbench, with the **Appearance** panel (palette, outfit, weapon, headgear, VFX), backdrop and zoom controls, playback transport bar, and the right tool rail for **Shared VFX Library**, **Socket & Layer Tweak**, **Onion Skin**, **Inspect Overlay**, and **PNG Export**.

![PXS Studio dark-theme Spatial Canvas Workbench displaying heroic_128_pilot in Paladin Armor with Appearance panel and Shared VFX Library](./assets/studio-workbench-en.png)

## Next steps

- Embed the character inside React, Next.js, Vue, Node.js, or a game loop with [Integration](./integration.md).
- Explore slot calibration and portless HTML previews in [Character Studio](./character-studio.md).
- Generate custom characters inside Antigravity with [Antigravity plugin](./antigravity-plugin.md).
