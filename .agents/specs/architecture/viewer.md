# Architecture: Drag-and-drop Viewer

## Scope

The standalone static and loopback Viewer for inspecting `pxs-gen/2.0` bundles.

## Current state

`@pxs-gen/viewer` serves a token-free page through a loopback static server launched by `pxs-gen preview`. Browser loaders accept JSON, folder, ZIP and extension drops; the page includes action deck playback controls, comparison modes, guides, slot try-on and machine diagnostics. `SHOWCASE_ENTRIES` is an empty stub in this baseline, so bundles load through drops or file input.

## Invariants

- Character parsing and compilation stay in the browser through core APIs.
- ZIP intake validates paths, methods and declared/streamed size caps before allocation; CRCs are checked on final payloads, and the extension count limit is enforced during deterministic extension merge.
- Viewer code never writes pixels directly; comparison uses the core compositor.

## Where it lives

- `packages/viewer/src/server.ts`, `packages/viewer/src/static-server.ts`
- `packages/viewer/assets/`
- `packages/cli/src/preview.ts`
- `packages/viewer/test/server.test.ts`

## Change obligations

Changes to loaders, deck behavior, static serving, comparison or security checks must update this page, Viewer tests and `README.md` in the same change.
