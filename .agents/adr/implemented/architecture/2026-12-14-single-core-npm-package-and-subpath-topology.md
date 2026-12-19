# ADR: Single core NPM package with subpath exports and separate tool packages

Status: implemented — the publishable `pxs-gen` root package exposes four compiled core subpaths and `@pxs-gen/cli` ships the CLI and Viewer in lockstep
Date: 2026-12-14

## Problem

Seven independently versioned public packages would create version skew before the schema stabilizes. A flat barrel mixing CLI, Viewer and renderer dependencies would break headless consumers and tree-shaking. Raw TypeScript exports would leave external users without compiled ESM and declarations.

## Decision

The repository publishes two packages in lockstep: the root core package `pxs-gen` and the companion tool package `@pxs-gen/cli`.

The root manifest is publishable (`publishConfig.access: "public"`, `files: ["dist"]`), declares no runtime dependencies, no `"."` export, and exposes `./protocol`, `./pixel`, `./runtime` and `./render-canvas2d` as compiled ESM plus `.d.ts` entries. `scripts/build-package.ts` compiles the four source trees through `tsconfig.build.json` into `dist/`, rewrites workspace specifiers to `pxs-gen/<name>` and relative `.ts` imports to `.js`, copies protocol V2 assets, and stages the Viewer static distribution from `packages/viewer/assets/` with the four core subpaths under `vendor/`. Source workspaces keep `".": "./src/index.ts"` exports for repo tests.

`scripts/build-release-packages.ts` stages `@pxs-gen/cli` under `dist-packages/cli` with compiled ESM and declarations, rewritten internal specifiers, the Viewer distribution under `dist/viewer`, the starter template under `templates/starter-humanoid`, a `pxs-gen` binary entry and a lockstep `pxs-gen` dependency. `scripts/publish-release.ts` publishes `pxs-gen` first and `@pxs-gen/cli` second through npm OIDC Trusted Publishing, driven by `.github/workflows/release-cut.yml` and `.github/workflows/release-publish.yml`; prerelease versions map to the `next` dist-tag and stable versions to `latest`.

Internal workspace packages (`@pxs-gen/protocol`, `@pxs-gen/pixel`, `@pxs-gen/runtime`, `@pxs-gen/render-canvas2d`, `@pxs-gen/workspace`, `@pxs-gen/viewer`, `@pxs-gen/cli`) stay private source workspaces. Dependency edges remain one-way: `runtime` imports `protocol` only; `render-canvas2d` imports `protocol`, `pixel` and `runtime` and keeps DOM access inside browser-called functions; `workspace` imports `pixel` and `protocol`; `viewer` imports `protocol` and `workspace`; `cli` imports `pixel`, `protocol`, `runtime` and `workspace` and loads `viewer` lazily for `preview`. There is no MCP package in the topology. React and Vue examples live under `examples/` as non-workspace projects consuming the root package via `file:../..`; framework and DOM packages stay example-only devDependencies.

## Alternatives considered

- Seven public packages from day one: rejected for release-matrix and peer-dependency overhead.
- One flat barrel: rejected because heavy tools and renderers would leak into headless bundles.
- Direct source exports: rejected because external consumers need compiled artifacts and declarations.
- Keeping runtime and browser adapters as source-only workspaces until a public release: rejected because build and release staging checks catch specifier, declaration and dependency-boundary regressions early.
- Keeping a separate MCP tool package: rejected because the CLI, Viewer and exporter cover the shipped workflow and the extra package added maintenance without a current consumer.

## Consequences

- Every new core subpath requires build, export, dependency-direction and release-staging updates in the same change.
- Workspace source imports use `@pxs-gen/<name>` while emitted artifacts use `pxs-gen/<name>`; the build and release-stage rewrites are part of the contract and are verified by the release build checks.
- Framework examples need their own installs and devDependencies; they never enter workspace package manifests.
- The element adapter and controller are proven in headless lifecycle tests with injected schedules and synthetic DOM environments; real browser execution and npm publication remain outside the unit-test evidence and run through the release workflows.
