# ADR: Single core NPM package with subpath exports and separate tool packages

Status: proposed — sets the public NPM distribution and UI integration boundary before package scaffolding
Date: 2026-12-14

## Problem

`PixelAlchemist` splits its core across four internal workspace packages whose `package.json` entries point straight at raw `.ts` files with no compiled build output or `.d.ts` declarations, while `@pixel-engine/engine` mixes pure simulation math with PixiJS and DOM dependencies. For `pxs-gen`, publishing seven separate public packages (`@pxs-gen/protocol`, `@pxs-gen/pixel`, `@pxs-gen/runtime`, `@pxs-gen/render-canvas2d`, `@pxs-gen/cli`, `@pxs-gen/mcp`, `@pxs-gen/viewer`) before the schema stabilizes creates version-skew and release-matrix overhead; conversely, bundling CLI, MCP, or Pixi/Three dependencies into one monolithic entry breaks headless Node/Edge usage and inflates browser bundles.

## Proposal

Publish **one core public NPM package (`pxs-gen`)** organized internally as layered workspace modules and compiled to ESM plus TypeScript declarations (`.d.ts`) via clean `package.json` `exports` subpaths:

1. **Core public subpaths (`pxs-gen`)**:
   - `pxs-gen/protocol` — zero-dependency conceptual schemas, validators, and built-in rig presets.
   - `pxs-gen/pixel` — DOM-free 2D pixel compiler, `packPixelAtlas`, and optional subpaths for PNG codecs and PNG-to-PXS import.
   - `pxs-gen/runtime` — DOM-free slot manager, action controller, behavior tree runner, plugin registry, and deterministic stepping loop.
   - `pxs-gen/render-canvas2d` — dependency-free browser Canvas2D adapter and `<pxs-character>` Web Component.
2. **SSR-safe lifecycle and framework integration**: Keep React and Vue out of `pxs-gen` dependencies. `pxs-gen/render-canvas2d` performs zero top-level `window`/`document` access for SSR safety and exposes `mountCanvas2D(canvas, controller, options)` with incremental `update(options)` (allowing action/facing/scale changes without tearing down simulation clocks) and idempotent `destroy()`. `<pxs-character>` emits explicit `loading`, `ready`, and `error` lifecycle events. Ship thin reference wrappers in `examples/react` and `examples/vue` verified under React StrictMode double-mount and teardown.
3. **Separate packages for tools and heavy optional renderers**: Publish `@pxs-gen/cli`, `@pxs-gen/mcp`, and `@pxs-gen/viewer` separately from the runtime library, and keep heavy optional backends/plugins (`@pxs-gen/render-pixi`, `@pxs-gen/voxel`, optional `@pxs-gen/matter`) as independent peer packages so core consumers pay zero bundle or install cost for unused renderers.

## Alternatives considered

- **Seven independently versioned `@pxs-gen/*` packages from day one**: Rejected because premature package splitting multiplies cross-package version bumps and peer-dependency mismatches while the protocol is still maturing.
- **Single flat barrel entry exporting everything**: Rejected because mixing Node CLI/MCP tooling, PixiJS/Three.js, or DOM code into one entry breaks headless execution and tree-shaking.
- **Direct TypeScript source exports (copying `PixelAlchemist`)**: Rejected because external non-monorepo consumers require compiled ESM and `.d.ts` artifacts.

## Acceptance criteria

- A clean external project outside the monorepo installs `pxs-gen`, imports `pxs-gen/protocol`, `pxs-gen/pixel`, `pxs-gen/runtime`, and `pxs-gen/render-canvas2d` with full TypeScript types, and bundles zero CLI, MCP, PixiJS, or Three.js code.
- Importing `pxs-gen/render-canvas2d` in a Node SSR environment does not throw on module load.
- React StrictMode and Vue integration examples mount, update props without leaking animation clocks, and unmount cleanly.

## Risks

- **Accidental browser/DOM leak into headless subpaths**: A stray DOM import in `pixel` or `runtime` would break Node/Edge users. Mitigation: enforce subpath boundary tests in CI that import `protocol`, `pixel`, and `runtime` in a pure Node process and verify zero DOM globals.
- **Internal module coupling inside a single package**: Mitigation: keep strict layered folders (`packages/protocol`, `packages/pixel`, `packages/runtime`, `packages/render-canvas2d`) with dependency-direction checks before building into the unified `pxs-gen` distribution.
