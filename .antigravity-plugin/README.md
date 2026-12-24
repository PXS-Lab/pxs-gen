# PXS-Gen

Single-repo Antigravity plugin for the PXS-Rig pixel character pipeline: generate layered pixel characters, compile rigs, preview them in the native PXS Studio MCP App, export sprite assets, and integrate them with the runtime SDK.

## Installation

```bash
agy plugin install https://github.com/PXS-Lab/pxs-gen
```

## Prerequisites

- Node.js `>= 22.18.0`
- An Antigravity runtime with the built-in `image-generator` provider (zero configuration; no API key required) for character generation; the `pxs-use` integration path needs no image provider

## Example Prompts

- "Create a side-scroller pixel character and integrate it into my game page"
- "Preview my .pxsrig character in the PXS Studio MCP App"
- "Use pxs-use to integrate my existing rig into React or a game loop"

## Skills

- `pxs-create` — end-to-end entry point from a one-line request to a character in the project
- `pxs-use` — consumer integration for an existing `rig.json`, `.rig.json` or `.pxsrig` bundle, or a 60-second zero-image built-in starter (`pxs-gen rig starter`): `rig inspect`, `<pxs-rig>` with TS/JSX types, `mountRig`, React, Next.js, Vue, Node headless `createRigPlayer`, and game-loop / engine bridges
- `pxs-character-gen` — build, compile, preview, and calibrate a `pxs-rig-character/1` bundle with the `pxs-gen` CLI, including `rig starter`, `rig inspect`, `rig pack --base`, and the optional `layered` path
- `pxs-action-create` — author `pxs-action/1` action keyframes and add them to a rig
- `pxs-character-export` — export rigs to palette-indexed PNGs, sprite sheets, GIFs, and engine metadata

All five skills share one bundle format: `.pxsrig`, `.json` and `.rig.json` are the same UTF-8 `pxs-rig-character/1` JSON and are accepted identically by the CLI, Studio, Export and `loadRig`.

## Native PXS Studio MCP App

In the AGY Desktop App, the plugin's `studio` MCP server provides a native preview surface:

- **Inline card** — `pxs_preview_rig` opens a preview card in the conversation with action, direction, LUT, outfit, zoom and play/pause/step controls.
- **Side panel or full page** — `pxs_open_studio` opens the PXS Studio workbench with the rig library, frame timeline, VFX toggle, loadout controls and a copyable Integration Snippet.
- **`.pxsrig` file viewer** — `pxs_view_rig_file` opens when double-clicking a `.pxsrig` file, showing the same playback controls, metadata summary and Integration Snippet.
- **Five-tool server** — the `studio` server declares these three user-facing tools plus the app-only helpers `pxs_read_rig` (bundle reader) and `pxs_list_rigs` (rig lister), both `_meta.ui.visibility: ["app"]`, with three `ui://pxs-gen/*` resources (`preview-card.html`, `studio.html`, `file-viewer.html`).

## CLI Fallback

When no MCP App host is available, preview with the CLI:

```bash
pxs-gen preview --bundle <rig.json> --dir <dir>      # live Studio on loopback; --dir scans for rig.json, *.rig.json and *.pxsrig
pxs-gen preview --bundle <rig.json> --out-html <file.html>   # single self-contained HTML preview, no server
```

`pxs-gen preview --bundle <rig.json> --dir <dir>` loads the primary bundle plus every bundle found under `--dir`; `--out-html` embeds the Canvas 2D player, bundle and optional VFX bank in one file. `pxs-gen preview --bundle <rig.json> --out-html <file.html>` cannot be mixed with the server flags.
