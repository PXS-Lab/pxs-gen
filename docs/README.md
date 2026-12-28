# Documentation

This documentation follows the Diátaxis structure so each page serves one purpose.

Read this page in [简体中文](./zh-CN/README.md).

## Fastest start

If you use Antigravity, start with [Antigravity plugin](./antigravity-plugin.md) to install the plugin, create or preview characters in PXS Studio, and integrate rigs with one prompt.

## Tutorial

Learn by building one working browser page from scratch without Antigravity.

- [Getting started](./getting-started.md) walks through installing `pxs-gen`, exporting a starter rig, inspecting it, rendering it with `<pxs-rig>`, switching palettes, and previewing it in Character Studio.

## How-to guides

Solve one specific task with direct steps.

- [Antigravity plugin](./antigravity-plugin.md) covers installing the AGY plugin, choosing among the 4 skills, using the 6-tool Pixel Atelier v2 PXS Studio MCP App with direct `slotOverrides` writeback, and running the CLI fallback.
- [Integration](./integration.md) covers embedding `<pxs-rig>`, typing TSX with `pxs-gen/render-canvas2d`, mounting in vanilla JavaScript, React, Next.js, Vue, Node.js, Phaser, PixiJS, and game loops.
- [Character Studio](./character-studio.md) covers running the unified Pixel Atelier v2 loopback preview server (built from `packages/studio/`), loading local `.pxsrig` files, calibrating slots with `--slots-file`, copying integration snippets, and exporting portless HTML previews.

## Reference

Look up exact contracts, flags, tables, and shipped assets.

- [Runtime API](./runtime-api.md) documents the 3 package entry points, loaders, `createRigPlayer`, `mountRig`, `RigController`, `drawRigFrame`, the 19 `<pxs-rig>` attributes, properties, methods, events, `resolveSlotSchema`, `evaluateActionAvailability`, and `PROFILE_DIRECTIONS`.
- [CLI reference](./cli-reference.md) documents every `@pxs-gen/cli` (`pxs-gen`) command, flag, exit code, and all 10 export formats.
- [Catalog](./catalog.md) documents the 8 shipped rigs, 10 `RIG_PROFILES`, the 14 actions on `side_chibi_64_mvp`, 19 VFX assets, 4 quadruped species, and the command that regenerates the counts.

## Explanation

Understand why `pxs-gen` is designed the way it is.

- [Architecture](./architecture.md) explains `complete` versus `layered` `Z0` to `Z8` compositing, `rle-b64/1` versus `raw-b64/1`, `slotSchema` and `full_head` suppression, `MountKind` and VFX binding, the `pnpm` v12 build and release flow, and planned roadmap items.

## Specifications

Engineering contracts live in [current-state specifications](../.agents/specs/README.md).

For AI agents, use [llms.txt](../llms.txt) for a concise index of docs, skills, specs, and MCP Studio tools.
