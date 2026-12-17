# Architecture: lightweight read-only viewer

## Scope

This page describes the `@pxs-gen/viewer` static HTTP server, its request security gate, served assets and the `pxs-gen preview` command that starts it. Workspace reads and build outputs are described in [character-workspace-and-tools.md](character-workspace-and-tools.md); runtime/renderer contracts come from [deterministic-runtime.md](deterministic-runtime.md).

## Current state

`@pxs-gen/viewer` exports `createViewerServer`, `isAllowedRequest`, `ViewerServerOptions` and `ViewerServer`:

- The HTTP server binds only `127.0.0.1`; a `host` option other than `'127.0.0.1'` is refused with `VIEWER_HOST_INVALID`. `port` defaults to 4173 and `0` selects a free port. A missing built `dist/runtime/src/index.js` refuses before listening (`VIEWER_DIST_MISSING`); `distDir` overrides the default repository/package dist resolution. `close()` resolves after closing the listener and idle connections.
- The returned URL is `http://127.0.0.1:<port>/`. The server holds no session token and exposes only `{ url, port, close }`; browser assets are static files.
- Request gate order in `isAllowedRequest`: `Host` must be `127.0.0.1:<port>` or `localhost:<port>` (`403 VIEWER_HOST`); a cross-site `Sec-Fetch-Site` or foreign present `Origin` returns `403 VIEWER_ORIGIN`; only `/`, `/assets/*` and `/vendor/{protocol,pixel,runtime,render-canvas2d}/*` are known routes (`404 VIEWER_NOT_FOUND` for unknown paths, API paths, or path traversal); only `GET` and `HEAD` are served (`405 VIEWER_METHOD` otherwise). Responses use `Cache-Control: no-store`, no CORS headers, and JSON error bodies `{ code }`.
- Static routes serve `assets/index.html` at `/`, other files under `/assets/` from `packages/viewer/assets/`, and `/vendor/<subpath>/src/*` from the built four core subpaths in `distDir`. API routes are not served.
- Browser assets are framework-free static HTML/CSS/JS (`index.html`, `app.js`, `store.js`, `sandbox.js`, `styles.css`) with an import map for the four core subpaths (`pxs-gen/protocol`, `pxs-gen/pixel`, `pxs-gen/runtime`, `pxs-gen/render-canvas2d`).
- `pxs-gen preview [--port <n>] [--dist <dir>]` in `@pxs-gen/cli` starts the server, prints the loopback URL on stdout, and closes cleanly on `SIGINT`/`SIGTERM`. Positional workspace arguments and unknown flags are rejected with usage errors. The viewer package depends only on `@pxs-gen/*` packages and contains no third-party UI or rendering dependencies.

## Invariants

- The viewer is read-only: no route writes character files, and the server holds no workspace state across requests.
- Binding is loopback-only; foreign Host/Origin/Sec-Fetch-Site, encoded traversal and non-static paths are refused.
- No third-party UI or rendering dependency enters the viewer; the page loads only the built core subpaths and has no external URLs.
- `@pxs-gen/viewer` remains outside the core `pxs-gen` package graph, which keeps exactly four subpaths.

## Where it lives

- Server and security: `packages/viewer/src/` (`server.ts`, `security.ts`, `index.ts`)
- Browser assets: `packages/viewer/assets/` (`index.html`, `app.js`, `store.js`, `sandbox.js`, `styles.css`)
- CLI wiring: `packages/cli/src/preview.ts`, `packages/cli/src/cli.ts`
- Tests: `packages/viewer/test/server.test.ts`, `packages/viewer/test/security.test.ts`, `packages/cli/test/preview.test.ts`
- Decision rationale: `.agents/adr/implemented/architecture/2026-12-14-agent-control-plane-lightweight-viewer-and-skill-gates.md`

## Change obligations

A change to server binding, request gating, served routes, static assets, path safety or the `preview` command must update the viewer and CLI tests, this page and the ADR. Any route serving `dist/` must keep the built-subpath assumption explicit and preserve the viewer's no-write boundary.
