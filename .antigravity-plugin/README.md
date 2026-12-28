# PXS-Gen

PXS-Gen is a single-repo Antigravity (AGY) plugin for creating, previewing, exporting, and integrating `PXS-Rig` pixel characters.

## Installation

Install the plugin from GitHub with the `agy` CLI.

```bash
agy plugin install https://github.com/PXS-Lab/pxs-gen
```

## Prerequisites

- Node.js `>= 22.18.0`.
- The built-in AGY `image-generator` provider for character generation. The `pxs-use` integration skill needs no image provider and no API key.

## Suggested prompts

- "Create a side-scroller pixel character and integrate it into my game page"
- "Preview my .pxsrig character in the PXS Studio MCP App"
- "Use pxs-use to integrate my existing rig into React or a game loop"

## Skills

Four skills cover the full pipeline.

- `pxs-create` runs one-prompt character creation and project integration, plus the step-by-step CLI authoring pipeline (`ref` with `--background transparent` default, `rig pack`, `rig pack --base`, `rig stats`/`transcode`, zero-AI `modular` recipes, non-destructive `base-dress` overlays, and optional `layered` `extract` + `rig compile`).
- `pxs-use` integrates an existing `rig.json`, `.rig.json`, or `.pxsrig` bundle, or a zero-image starter from `pxs-gen rig starter`, into HTML, React, Next.js, Vue, Node.js, Phaser, PixiJS, or a game loop.
- `pxs-action-create` authors custom `pxs-action/1` keyframe specs and integrates them through `rig pack` or `rig compile`.
- `pxs-character-export` exports rigs to palette-indexed PNGs, LUTs, sprite sheets, GIFs, frame sequences, Aseprite, TexturePacker, Godot, manifests, and ZIP archives.

All four skills use the same UTF-8 `pxs-rig-character/1` JSON format regardless of whether the file ends in `.pxsrig`, `.json`, or `.rig.json`.

## PXS Studio MCP App

In the AGY Desktop App, root `mcp_config.json` registers `mcpServers.studio` (`command: "node"`, `args: ["${PLUGIN_ROOT}/scripts/pxs-mcp-studio.mjs"]`). It declares 6 tools and 3 UI resources (`ui://pxs-gen/preview-card.html`, `ui://pxs-gen/studio.html`, and `ui://pxs-gen/file-viewer.html`).

The Pixel Atelier v2 design drives all four host views and follows host locale automatically (`en-US` and `zh-CN`).

- **Inline card.** `pxs_preview_rig` renders `ui://pxs-gen/preview-card.html` with a clean preview stage, hover transport controls, **Use in Project**, **Refine…**, and collapsed **Get Code** (HTML, JavaScript, and React tabs with relative paths or `builtin:<id>`).
- **Global Hub.** `pxs_open_studio` routes `ui://pxs-gen/studio.html` to Global Hub in wide panes without chat or when `displayMode` is `global` or `fullscreen`. It works in empty workspaces and displays 4 skills, 19 live VFX previews, 8 animated starter templates, 14 action category descriptions, and 4 palette strips.
- **Spatial Canvas Workbench.** `pxs_open_studio` routes `ui://pxs-gen/studio.html` to the workbench in side panels (`aux_pane`). It adds **Interactive Play Mode** (`P` / stage HUD with clickable action chips and keyboard/mouse controls), `1x` to `6x` zoom, **Darkroom**, **Warm Paper**, and **Alpha Grid** backdrops, an 8-direction compass, transport speed controls, a **Shared VFX Library** drawer, a **Socket & Layer Tweak** drawer (`dx`/`dy` nudge, layer toggle, outline presets, and `hairLayers` status), direct **Save** writeback via `pxs_save_rig_overrides` for workspace rigs, onion skin, **Inspect Overlay**, and PNG sprite strip or transparent animated GIF89a export.
- **`.pxsrig` File Viewer.** `pxs_view_rig_file` renders `ui://pxs-gen/file-viewer.html` when you open a `.pxsrig` file. It shares the Spatial Canvas Workbench (including Interactive Play Mode and transparent GIF89a export), saves both named `defaultOutfit` (never the base body) and `slotOverrides` via `resources/write` when write access is available, and shows a conflict banner with **Reload File** after concurrent disk changes.
- **App-only helpers.** `pxs_read_rig` reads and validates a workspace bundle (returning `sha256` for workspace paths) or `builtin:<id>` reference, `pxs_list_rigs` lists built-in and workspace rigs, and `pxs_save_rig_overrides` validates and persists `pxs-slot-overrides/1` to a workspace rig or slots file with containment, `O_NOFOLLOW`, size caps, and SHA-256 optimistic concurrency. All three declare `visibility: ["app"]`.

## CLI fallback

When no MCP App host is available, run the unified Pixel Atelier v2 Studio loopback server or export a portless HTML preview, both built from `packages/studio/`.

```bash
pxs-gen preview --bundle <rig.json> --dir <dir>
pxs-gen preview --bundle <rig.json> --out-html <file.html> --with-default-vfx
```

The `--bundle` and `--dir` mode starts a local loopback server that scans for `rig.json`, `*.rig.json`, and `*.pxsrig`. The `--out-html` mode writes one self-contained HTML file with no localhost port and no external requests. HTML flags cannot be mixed with server flags.
