# Antigravity plugin

Use this guide to install the `pxs-gen` Antigravity (AGY) plugin, pick the right skill, preview and save rigs in the Pixel Atelier v2 PXS Studio MCP App, and fall back to the CLI when no MCP App host is connected.

## Install the plugin

Check these prerequisites before installing.

- Node.js `>= 22.18.0`.
- The built-in AGY `image-generator` provider if you plan to generate custom characters (native transparent RGBA PNG output, zero API key required). You do not need an image provider for `pxs-use` or the Zero-AIGC `modular` pipeline.

Install the single-repo plugin from GitHub.

```bash
agy plugin install https://github.com/PXS-Lab/pxs-gen
```

Try this prompt after installing.

```text
Create a side-scroller pixel character and integrate it into my game page
```

The plugin manifest lives in `.antigravity-plugin/plugin.json` and registers `mcpServers.studio` from root `mcp_config.json` (`command: "node"`, `args: ["${PLUGIN_ROOT}/scripts/pxs-mcp-studio.mjs"]`). No `sidecars/` directory is declared.

## Choose a skill

The plugin ships 4 skills. Each skill reads and writes the same UTF-8 `pxs-rig-character/1` JSON whether the file ends in `.pxsrig`, `.json`, or `.rig.json`.

| Skill | When to use it |
| --- | --- |
| `pxs-create` | Create a custom character from one prompt and integrate it into your project, or drive the step-by-step CLI authoring pipeline (`ref` with `--background transparent` default, `rig pack`, `rig pack --base`, `rig stats`/`transcode`, Zero-AIGC `modular` recipes, non-destructive `base-dress` overlays, and optional `layered` `extract` + `rig compile`). |
| `pxs-use` | Integrate an existing `rig.json`, `.rig.json`, or `.pxsrig` bundle, or a zero-image built-in starter, into HTML, React, Next.js, Vue, Node.js, Phaser, PixiJS, or a game loop. |
| `pxs-action-create` | Author a custom `pxs-action/1` keyframe spec and merge it with `rig pack` or `rig compile`. |
| `pxs-character-export` | Export a rig bundle to palette-indexed PNGs, LUTs, sprite sheets, GIFs, frame sequences, Aseprite, TexturePacker, Godot, manifests, or ZIP archives. |

During character generation inside AGY Desktop App, intermediate files stay in `./.pxs-gen/<char-id>/` inside your workspace. Outside AGY, generate images with the `gemini-api` CLI or supply sheets manually through Mode B.

## Use the PXS Studio MCP App

In the AGY Desktop App, `mcpServers.studio` exposes 6 tools and 3 UI resources (`ui://pxs-gen/preview-card.html`, `ui://pxs-gen/studio.html`, and `ui://pxs-gen/file-viewer.html`).

| Tool | Visibility | UI resource | Purpose |
| --- | --- | --- | --- |
| `pxs_preview_rig` | User | `ui://pxs-gen/preview-card.html` | Opens the inline preview card inside the conversation. |
| `pxs_open_studio` | User | `ui://pxs-gen/studio.html` | Routes to Global Hub or Spatial Canvas Workbench based on `displayMode`, `viewportWidth`, and chat availability. |
| `pxs_view_rig_file` | User | `ui://pxs-gen/file-viewer.html` | Opens `.pxsrig` files with the file viewer workbench (`.pxsrig` only, never `.json`). |
| `pxs_read_rig` | `visibility: ["app"]` | None | Reads and validates a workspace bundle (returning `sha256` for workspace paths), `builtin:<id>`, or live-compiled `modular:<recipeId>` / `builtin:modular:<recipeId>` reference, and loads canonical `vfx-bank/1` on demand when `includeVfxBank: true` (alone or with a rig; full JSON returned to UI peers only). |
| `pxs_list_rigs` | `visibility: ["app"]` | None | Lists built-in demo rigs (`builtinRigs`), live modular recipes (`modularRigs`), and workspace rigs (`workspaceRigs`) for the studio switcher. |
| `pxs_save_rig_overrides` | `visibility: ["app"]` | None | Validates and persists `pxs-slot-overrides/1` to a workspace rig file (`target: "rig"`) or slots file/store (`target: "slots_file"`) with containment, `O_NOFOLLOW`, size caps, and optional SHA-256 optimistic concurrency. |

All Pixel Atelier v2 views follow the host locale automatically (`hostContext.locale`, then `navigator.languages[0]` or `navigator.language`), mapping `zh*` to `zh-CN` and everything else to `en-US`. Updates arrive live on `ui/notifications/host-context-changed`.

### Inline preview card (`pxs_preview_rig`)

The inline card renders a `346px` preview without embedding `vfx-bank.json` or the GIF89a encoder and keeps resting controls minimal.

![Inline chat preview card in dark English mode](./assets/studio-inline-card-en.png)

- Hover or focus the stage to reveal **Play** or **Pause** and **Flip**.
- Click **Use in Project** to send the rig path (`./<path>` or `builtin:<id>`) back to the chat.
- Click **Refine…** to expand the intent popover with quick tags (**Silhouette**, **Motion**, **Colors**, **Outfit**) and send a non-empty edit request.
- Expand **Get Code** to copy `<pxs-rig>` HTML, JavaScript, or React snippets synchronized to the current action, direction, palette, outfit, and scale.

### Dual-Pipeline Global Hub (`pxs_open_studio`)

`pxs_open_studio` routes to the Dual-Pipeline Global Hub (`data-mode="global"`) when `displayMode` is `global` or `fullscreen`, when `viewportWidth >= 800` and chat messaging is unavailable, or when `displayMode` is omitted and `viewportWidth >= 800`. The Hub is split into two top-level tabs — **Global Hub** (default) for cross-project shared assets and **Your Project** (right tab) for rigs discovered in the active workspace — and works in empty workspaces:

![Dark-theme PXS Studio Global Hub displaying 4 skills and 19 live VFX previews](./assets/studio-global-hub-en.png)

- Both creation pipelines side-by-side (**AIGC-Native NB3** and **Zero-AIGC `64×64` Modular & `base-dress`**) with CLI commands and starter prompts.
- 2 live-compiled modular recipes (`modular:base_female`, `modular:base_male`, listing 11 animations and compiling to 13 actions) loaded through `pxs_read_rig`.
- 9 AIGC-Native starter templates grouped by direction mode (**Side-View 2-Way**, **4-Way Top-Down**, **8-Way Isometric & Quadruped**), with lazy animated thumbnails loaded through `pxs_read_rig`, reference modal, Prompt or `--id <id> --out ... --with-vfx` CLI copy, and one-click **Playtest in Workbench** (`#tmpl-open-wb`).
- The 4 skills with copyable starter prompts.
- All 19 live VFX previews loaded on demand via `pxs_read_rig({ includeVfxBank: true })`, with filter pills (`all`, `loop`, `once`, `combat`, `move`), a `4x` slow-motion modal, and copy buttons for `vfxId` or bind JSON.
- Descriptions for 14 action categories and 4 shared RGB palette LUT strips.

Clicking **Playtest in Workbench** (`#tmpl-open-wb`) on any modular recipe or starter template switches directly into the Spatial Canvas Workbench with Interactive Play Mode enabled and reveals the **← Global Hub** return button (`#back-to-hub`).

### Spatial Canvas Workbench (`pxs_open_studio`)

In side panels (`aux_pane`), narrow panes, or when launched from the Global Hub, `pxs_open_studio` routes to the Spatial Canvas Workbench (`data-mode="aux_pane"`).

![PXS Studio dark-theme Spatial Canvas Workbench displaying heroic_128_pilot in Paladin Armor with Appearance panel and Shared VFX Library](./assets/studio-workbench-en.png)

- The **Details** popover displays a `Pipeline` row distinguishing `Zero-AIGC Modular 64×64` rigs from `PXS-Rig (AIGC-Native / Starter)` rigs alongside `ID`, `Profile`, `Cell`, `Viewport`, `Actions`, `Outfits`, `Format`, and `Path`.
- Press `P` or click **Play Off (P)** / **Play (P)** on the stage HUD to enter **Interactive Play Mode**. Up to 6 clickable action chip groups appear conditionally for the active rig: `A/D` **Move** (plus `W`/`S` on `>= 4`-direction rigs), `Shift` **Run** (triggers `skid` on release after `>= 260 ms`), `J` **Attack** (combo cycling and left-click on stage), `Space` **Roll** (`Space` or `L`), `W/K` **Jump** (`K`, or `W` on side-view rigs), and `Ctrl` **Guard** (hold `Ctrl` or right-click on stage).
- Zoom from `1×` to `6×` and switch backdrops between **Darkroom**, **Warm Paper**, and **Alpha Grid** (shortcut `B`).
- Switch actions and directions with the bottom-left action menu and 8-direction compass.
- Adjust playback speed (`0.25x`, `0.5x`, `1x`, `1.5x`, `2x`), loop mode, and timeline scrubbing.
- Open the right vertical tool rail for the **Shared VFX Library** drawer (19 overlays loaded on demand in `studio.html` via `pxs_read_rig({ includeVfxBank: true })`, with socket, layer, trigger, `dx`, and `dy` controls) or the **Socket & Layer Tweak** drawer (multi-weapon selector, `±32px` nudge, `back` or `front` layer toggle, `1px` outline presets `auto`, `charcoal`, `umber`, `chalk`, and `hairLayers` status).
- Click **Save** inside the **Shared VFX Library** or **Socket & Layer Tweak** drawer to persist `slotOverrides` directly into a workspace rig file through `pxs_save_rig_overrides` with `expectedSha256` from `pxs_read_rig`. Built-in demo rigs (`builtin:<id>`) and modular recipes (`modular:<recipeId>`) are read-only and keep **Save** disabled.
- If the file changes on disk before you save, `pxs_save_rig_overrides` returns `CONFLICT` with `currentSha256` without modifying disk, and the workbench displays a conflict banner with **Reload File**.
- Toggle **Onion Skin**, open the **Inspect Overlay** (leader-line capsules, pixel grid at `>= 4x`, foot ground line), and open the **Export PNG & GIF** dialog to download `1x`, `2x` (default), or `4x` **PNG Strip** or **Transparent GIF** (`GIF89a`, preserving alpha, frame delay, loop mode, `1px` outline preset, and horizontal flip).

| Interactive Play Mode (`P` / stage HUD) | One-click Playtest (`modular:base_female`) |
| --- | --- |
| ![Dark-theme PXS Studio Spatial Canvas Workbench with Interactive Play Mode HUD chips active](./assets/studio-play-mode-en.png) | ![Dark-theme PXS Studio Spatial Canvas Workbench running live Play Mode on modular:base_female with back-to-hub button](./assets/studio-modular-play-en.png) |

| Transparent GIF89a and PNG export | Onion Skin and **Inspect Overlay** |
| --- | --- |
| ![Dark-theme PXS Studio Export PNG & GIF dialog set to Transparent GIF with 2x scale preview](./assets/studio-export-gif-en.png) | ![Dark-theme Spatial Canvas Workbench showing Onion Skin, leader-line capsules, and pixel grid](./assets/studio-workbench-inspect-en.png) |

**Socket & Layer Tweak (`quad_pet_64_shiba`)** — adjust equipped gear offsets, `back`/`front` layer order, and `1px` outline presets directly on the stage.

![Dark-theme quadruped Shiba 8-direction compass and Socket & Layer Tweak drawer with 1px outline](./assets/studio-workbench-tweak-shiba-en.png)

### `.pxsrig` File Viewer (`pxs_view_rig_file`)

Double-click a `.pxsrig` file in the AGY Desktop App to open `pxs_view_rig_file`. It shares the Spatial Canvas Workbench (including Interactive Play Mode and transparent animated GIF89a export) and saves both named `defaultOutfit` values and `slotOverrides` via `resources/write`.

![Dark-theme file viewer displaying heroic_128_pilot.pxsrig with 8-direction compass](./assets/studio-file-viewer-en.png)

- When you select a named outfit different from `defaultOutfit` and the host grants write access, click **Save as Default Outfit** to update the file.
- When you adjust gear offsets, layer order, or VFX bindings in the **Socket & Layer Tweak** or **Shared VFX Library** drawer, click **Save** to write `slotOverrides` back to the `.pxsrig` file through `com.google.antigravity/resources/write`.
- Selecting the base body (`""`) disables default-outfit saving and displays `Base body cannot be saved as default` so the base sprite is never written as `defaultOutfit` (even during a `slotOverrides` save).
- If the file changes on disk before you save, the viewer re-reads the file, detects the mismatch, hides the save bar, displays a conflict banner, and offers **Reload File** to recover cleanly.

### Direct writeback security contract (`pxs_save_rig_overrides`)

`pxs_save_rig_overrides` runs as an app-only tool (`_meta.ui.visibility: ["app"]`) for UI-capable peers that negotiate `io.modelcontextprotocol/ui`. Non-UI peers receive `FORBIDDEN`.

- Accepts `target` (`"rig"` or `"slots_file"`), workspace-relative `path`, optional `rigId` (for multi-rig `slots_file` stores only), `overrides` (`pxs-slot-overrides/1` object), and optional `expectedSha256` (64-character hex digest).
- Rejects `builtin:<id>` paths, absolute paths outside authorized workspace roots (callers should pass workspace-relative paths), `..` traversal, control characters, NUL bytes, symlinks on ancestor segments or the target itself (`SYMLINK_ESCAPE`), and post-realpath escapes outside the workspace root (`OUT_OF_BOUNDS`).
- Enforces strict `validateSlotOverrides` schema checks (including rig `actionIds` and `itemIds` when `target` is `"rig"`).
- Caps file sizes at `64 KiB` for a single-rig `pxs-slot-overrides/1` file, `1 MiB` for a multi-rig `pxs-slot-overrides-store/1` file (when `rigId` is given), and `10 MiB` for a `pxs-rig-character/1` bundle.
- Opens files with `O_NOFOLLOW` after realpath re-verification and, when `expectedSha256` does not match, returns `isError: true` with `structuredContent.error = { code: "CONFLICT", message, currentSha256 }` without modifying disk.

### Keyboard shortcuts

- Global views: `Space` (play or pause), `ArrowLeft` and `ArrowRight` (step frames), `F` (flip), `B` (cycle backdrop), `Esc` (close drawer or popover), and Arrow keys to nudge gear in Tweak.
- Workbench Play Mode: `P` toggles Play Mode on or off. When active, `A`/`D` or `ArrowLeft`/`ArrowRight` move (plus `W`/`S` or `ArrowUp`/`ArrowDown` on `>= 4`-direction rigs), `Shift` runs, `J` or left-click attacks, `Space` or `L` rolls, `K` (or `W`/`ArrowUp` on side-view rigs) jumps, and `Ctrl` or right-click holds guard.

## Run the CLI fallback

If no MCP App host is available, preview rigs with the unified Pixel Atelier v2 UI built from `packages/studio/`.

Start the loopback PXS Studio server with your primary rig and an optional folder of additional rigs.

```bash
npx -y @pxs-gen/cli preview --bundle path/to/rig.json --dir path/to/rigs
```

Or generate a single self-contained HTML preview with no localhost port and no external network requests.

```bash
npx -y @pxs-gen/cli preview --bundle path/to/rig.json --out-html preview.html --with-default-vfx
```

Do not mix `--out-html` flags (`--vfx`, `--with-default-vfx`, `--title`) with server flags (`--port`, `--dist`, `--slots-file`, `--dir`). See [Character Studio](./character-studio.md) for all preview options.
