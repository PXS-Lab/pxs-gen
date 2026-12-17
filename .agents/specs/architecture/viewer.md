# Architecture: Drag-and-drop Viewer

## Scope

The standalone static and loopback Viewer for inspecting 2.0 character bundles.

## Current state

`@pxs-gen/viewer` serves a token-free page from a loopback static server or the CLI `preview` command. Browser loaders accept JSON, folder, ZIP and extension drops; the deck exposes 28 actions plus extensions, playback controls, auto-cycle QA, whitebox comparison, guides/overflow, slot try-on and diagnostics.

## Invariants

- Character parsing and compilation stay in the browser through core APIs.
- ZIP intake validates paths, methods and declared/streamed size caps before allocation; CRCs are checked on final payloads, and the extension-count limit is enforced during deterministic extension merge.
- Viewer code never writes pixels directly; comparison uses the core compositor.

## Where it lives

- `packages/viewer/src/`
- `packages/viewer/assets/`
- `packages/cli/src/preview.ts`

## Change obligations

Changes to loaders, deck behavior, static serving, comparison or security checks must update this page, Viewer tests and the public protocol guide in the same change.