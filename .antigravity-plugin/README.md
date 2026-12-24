# PXS-Gen

Single-repo Antigravity plugin for the PXS-Rig pixel character pipeline: generate layered pixel characters, compile rigs, export sprite assets, and integrate them with the runtime SDK.

## Installation

```bash
agy plugin install https://github.com/PXS-Lab/pxs-gen
```

## Prerequisites

- Node.js `>= 22.18.0`
- An Antigravity runtime with the built-in `image-generator` provider (zero configuration; no API key required)

## Example Prompts

- "Create a side-scroller pixel character and integrate it into my game page"
- "Generate an 8-direction quadruped pet sprite character"
- "Export my existing character and integrate it into the current project"

## Skills

- `pxs-create` — end-to-end entry point from a one-line request to a character in the project
- `pxs-character-gen` — build, compile, preview, and calibrate a `pxs-rig-character/1` bundle with the `pxs-gen` CLI
- `pxs-action-create` — author `pxs-action/1` action keyframes and add them to a rig
- `pxs-character-export` — export rigs to palette-indexed PNGs, sprite sheets, GIFs, and engine metadata
