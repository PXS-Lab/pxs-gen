# Character Studio

Use this guide to run the unified Pixel Atelier v2 PXS Studio CLI preview (built from `packages/studio/`), load local `.pxsrig` or `.rig.json` bundles, test characters in Interactive Play Mode, inspect equipment, palettes, and VFX overlays, calibrate slot overrides with `--slots-file`, copy integration snippets, and export transparent animated GIF89a files, PNG sprite strips, or portless HTML previews.

## Start the loopback Studio

Run `preview` to start the local Pixel Atelier v2 server on `127.0.0.1:4173`.

```bash
npx -y @pxs-gen/cli preview
```

Pass `--port <n>` to change the port. The server binds only to `127.0.0.1` and rejects foreign `Host`, `Origin`, cross-site requests, symlinks, and payloads over `10 MiB`.

## Load local rigs and `.pxsrig` files

Pass `--bundle` to load a primary user rig and `--dir` to scan a folder (root and one directory level down) for `rig.json`, `*.rig.json`, and `*.pxsrig`.

```bash
npx -y @pxs-gen/cli preview --bundle ./rigs/hero.pxsrig --dir ./rigs
```

The server exposes user rigs through `/api/rigs` and `/api/rigs/<id>`, places your primary `--bundle` first as the default selection ahead of the 9 built-in demos, and serves `.pxsrig` with `Content-Type: application/json; charset=utf-8`.

## Use the Pixel Atelier v2 Workbench

CLI `preview` renders the same Spatial Canvas Workbench from `packages/studio/src/ui/` as the AGY Desktop App MCP App.

- **Appearance panel** provides palette swatches (`original`, `ember`, `frost`, `forest`), outfit selection, weapon and headgear pickers (full-head outfits hide headgear without clearing your selected item ID), and the VFX toggle.
- **Backdrop and zoom** switches between **Darkroom**, **Warm Paper**, and **Alpha Grid** (shortcut `B`) with `1x` to `6x` zoom.
- **Motion and transport** offers the action menu, an 8-direction compass on multi-direction bundles, playback speeds (`0.25x` to `2x`), loop mode, flip (`F`), frame stepping (`ArrowLeft` and `ArrowRight`), and a scrubbable timeline.
- **Right tool rail** opens the **Shared VFX Library** drawer (19 overlays with socket, layer, trigger, `dx`, and `dy` controls), the **Socket & Layer Tweak** drawer (gear selector, `±32px` drag or arrow-key nudge, `back` or `front` layer toggle, `1px` outline presets, and `hairLayers` status), **Onion Skin**, **Inspect Overlay** (leader lines, pixel grid at `>= 4x`, ground line), and **Export PNG & GIF**.

![PXS Studio dark-theme Spatial Canvas Workbench displaying heroic_128_pilot in Paladin Armor with Appearance panel and Shared VFX Library](./assets/studio-workbench-en.png)

## Interactive Play Mode

Press `P` or click the **Play Off (P)** / **Play (P)** pill on the stage HUD to test movement and combat directly on the canvas. Leaving Play Mode stops the loop and resets the character position.

Up to 6 clickable action chip groups appear in the stage HUD based on the active rig's available actions and direction count:

| HUD chip | Keyboard / mouse input | Behavior |
| --- | --- | --- |
| `A/D` **Move** | `A`/`D` or `ArrowLeft`/`ArrowRight` (plus `W`/`S` or `ArrowUp`/`ArrowDown` on rigs with `>= 4` directions) | Walks and turns; switches facing on 4- or 8-direction rigs. |
| `Shift` **Run** | Hold `Shift` while moving | Runs at higher speed; releasing after `>= 260 ms` triggers `skid` when present. |
| `J` **Attack** | `J` or left-click on the empty stage | Cycles combo steps (`attack_sword_*`, `attack_heavy_*`, `attack_bow_*`) when multiple steps exist, or falls back to `attack_unarmed`, `attack`, or any available `attack*` action. |
| `Space` **Roll** | `Space` or `L` | Triggers `roll` (falls back to jump if `roll` is unavailable). |
| `W/K` **Jump** | `K`, or `W`/`ArrowUp` on side-view (`< 4`-direction) rigs | Jumps with gravity arc and switches to `jump` / `fall` frames. |
| `Ctrl` **Guard** | Hold `Ctrl` or right-click on the empty stage | Holds `guard` when present and cancels out of an active attack. |

## Export PNG strips and transparent animated GIF89a

Open the **Export PNG & GIF** dialog from the right tool rail to export the active action directly in the browser without external dependencies (`packages/studio/src/ui/gif-export.ts`, excluded from `preview-card.html`).

- Switch **Format** between **PNG Strip** and **Transparent GIF** (animated `GIF89a`).
- Choose an **Export scale** of `1x`, `2x` (default), or `4x`.
- Exports preserve alpha transparency, active `1px` outline preset, and horizontal flip. GIF exports also encode frame duration (`frameDurationMs` adjusted by playback speed) and loop mode (`infinite` or `once`).
- Click **Download PNG Strip** or **Download GIF** to save `<rig>-<action>-<scale>x.png` or `<rig>-<action>[-<DIR>]-<scale>x.gif`.

## Save slot overrides with `--slots-file`

By default, loopback PXS Studio is read-only. Both `GET /api/slots` and `PUT /api/slots` return `403`, and saves remain disabled.

Pass `--slots-file <path>` to enable validated loopback saves.

```bash
npx -y @pxs-gen/cli preview --bundle ./rigs/hero.pxsrig --slots-file ./rigs/hero.slots.json
```

The parent directory must already exist, and the target cannot be a symlink or directory. Studio uses `?rig=<rig-id>` on `/api/slots` to store per-rig entries under `pxs-slot-overrides-store/1` (`1 MiB` cap). Without `?rig=`, the file stores plain `pxs-slot-overrides/1` JSON (`64 KiB` `PUT` body limit). In the AGY Desktop App MCP App, **Save** writes directly to workspace files through `pxs_save_rig_overrides` (Workbench) or `resources/write` (`.pxsrig` File Viewer) with SHA-256 or re-read conflict recovery. See [Antigravity plugin](./antigravity-plugin.md) for the writeback security contract.

## Copy integration snippets

Click **Get Code** to open the code drawer. Studio keeps three snippets synchronized with the selected rig, action, direction, palette, outfit, and zoom scale.

- **HTML `<pxs-rig>`** copies a custom element tag pre-filled with the current attributes.
- **JavaScript** copies a `mountRig` snippet using the same options.
- **React** copies a `useEffect` hook wrapper with `destroy()` cleanup.

If clipboard access is blocked, Studio prints the text or prompts you to copy it directly.

## Export a portless HTML preview

Generate one self-contained Pixel Atelier v2 HTML file when you cannot bind a localhost port or want to open the rig in the AGY Auxiliary Pane.

```bash
npx -y @pxs-gen/cli preview --bundle ./rigs/hero.pxsrig --out-html ./hero-preview.html --with-default-vfx --title "Hero preview"
```

Pass `--vfx <vfx-bank.json>` instead of `--with-default-vfx` to embed a custom VFX bank. Built from `packages/studio/dist/standalone-template.html`, the output file embeds the Pixel Atelier v2 player, rig bundle, and optional VFX bank with zero external requests. Do not combine `--out-html`, `--vfx`, `--with-default-vfx`, or `--title` with `--port`, `--dist`, `--slots-file`, or `--dir`.
