# ADR: Single core NPM package with subpath exports and separate tool packages

Status: implemented — the `pxs-gen` root package builds and packs all four core subpaths, with external consumer, SSR and graph-boundary proofs
Date: 2026-12-14

## Problem

Seven independently versioned public packages would create version skew before the schema stabilizes. A flat barrel mixing CLI, MCP and renderer dependencies would break headless consumers and tree-shaking. Raw TypeScript exports would leave external users without compiled ESM and declarations.

## Decision

The repository publishes one private core `pxs-gen` package from the repo root with layered workspace modules for protocol, pixel, runtime and Canvas2D. Publishing remains out of scope, so `private: true` stays.

The root manifest declares no runtime dependencies, no `"."` export and `files: ["dist"]`, and exposes `./protocol`, `./pixel`, `./runtime` and `./render-canvas2d` as compiled ESM plus `.d.ts` entries. `scripts/build-package.ts` emits the four source trees through `tsconfig.build.json` and rewrites workspace specifiers to `pxs-gen/<name>` and relative `.ts` imports to `.js`.

`scripts/verify-external-consumer.ts` packs the tarball, installs it into a fresh temporary project, typechecks strict `NodeNext` consumers of all four subpaths, imports the subpaths in Node without DOM globals, and rejects CLI, MCP, Pixi, Three, migration, voxel-fixture, workspace-internal and package-root imports. Source workspaces keep `".": "./src/index.ts"` exports for repo tests.

Runtime and render-canvas2d are added only after their dependency edges are one-way: runtime imports protocol only, while the browser adapter imports protocol, pixel and runtime and keeps all DOM access inside browser-called functions. CLI, MCP, viewer and optional heavy renderers remain separate tool packages. React and Vue examples live under `examples/` as non-workspace projects consuming the root package via `file:../..`; framework and DOM packages stay example-only devDependencies.

## Alternatives considered

- Seven public packages from day one: rejected for release-matrix and peer-dependency overhead.
- One flat barrel: rejected because heavy tools/renderers would leak into headless bundles.
- Direct source exports: rejected because external consumers need compiled artifacts and declarations.
- Keeping runtime and browser adapters as source-only workspaces until a public release: rejected because packed-artifact and SSR proof caught specifier, declaration and dependency-boundary regressions early.

## Consequences

- Every new subpath requires build, export, dependency-direction, SSR and tarball-boundary updates in the same change.
- Workspace source imports use `@pxs-gen/<name>` while emitted artifacts use `pxs-gen/<name>`; the build rewrite is part of the contract and is verified by the packed-consumer proof.
- Framework examples need their own installs and devDependencies; they never enter core package manifests.
- The element adapter and controller are proven in headless lifecycle tests with injected schedules and synthetic DOM environments; real browser and npm publication remain outside current evidence.
