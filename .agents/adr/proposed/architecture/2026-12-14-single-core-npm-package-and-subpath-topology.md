# ADR: Single core NPM package with subpath exports and separate tool packages

Status: proposed — package distribution is scaffolded for protocol/pixel, while runtime and browser subpaths remain Slice C work
Date: 2026-12-14

## Problem

Seven independently versioned public packages would create version skew before the schema stabilizes. A flat barrel mixing CLI, MCP and renderer dependencies would break headless consumers and tree-shaking. Raw TypeScript exports would leave external users without compiled ESM and declarations.

## Proposal

Publish one core `pxs-gen` package with layered workspace modules and subpath exports for protocol, pixel, runtime and Canvas2D. Keep CLI, MCP, viewer and heavy optional renderers/plugins in separate packages. Build ESM plus TypeScript declarations, with zero top-level DOM access in SSR-sensitive entry points.

## Alternatives considered

- Seven public packages from day one: rejected for release-matrix and peer-dependency overhead.
- One flat barrel: rejected because heavy tools/renderers would leak into headless bundles.
- Direct source exports: rejected because external consumers need compiled artifacts and declarations.

## Acceptance criteria

- A clean external project imports core subpaths with full types and no CLI/MCP/Pixi/Three code.
- Browser adapter import is SSR-safe.
- React/Vue examples survive StrictMode double mount and clean teardown.

## Risks

Subpath boundaries need dependency-direction and SSR tests. The current iteration establishes only the protocol/pixel/migration workspaces; runtime and browser distribution acceptance remains Slice C.
