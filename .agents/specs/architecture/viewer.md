# Architecture: lightweight read-only viewer

## Scope

This page describes the `@pxs-gen/viewer` server, security gate, monotonic live reload and browser panels, plus the `pxs-gen preview` command that starts it. Workspace state reads come from [character-workspace-and-tools.md](character-workspace-and-tools.md); runtime/renderer contracts come from [deterministic-runtime.md](deterministic-runtime.md).

## Current state

`@pxs-gen/viewer` exports `createViewerServer`, `isAllowedRequest`, `ReloadPush`, `ViewerOptions` and `ViewerServer`:

- The HTTP server binds only `127.0.0.1` (no host option); `port` defaults to 4173 and `0` selects a free port. A missing built `dist/runtime/src/index.js` refuses before listening (`VIEWER_DIST_MISSING`). `close()` resolves after closing the listener, pending long-polls and watchers.
- Each server start generates a random per-session token (`crypto.randomBytes`, base64url). The printed URL is `http://127.0.0.1:<port>/#token=<token>`; the fragment stays client-side and the page copies it into `sessionStorage` and sends `Authorization: Bearer <token>` on `/api/*` requests.
- Request gate order: `Host` must be `127.0.0.1:<port>` or `localhost:<port>` (`403 VIEWER_HOST`); a cross-site `Sec-Fetch-Site` or foreign present `Origin` is `403 VIEWER_ORIGIN`; only `/`, `/assets/*`, `/vendor/*`, `/api/state`, `/api/events` are routed (`404` otherwise); only GET (plus HEAD on static routes, `405` otherwise); `/api/*` requires the constant-time bearer token (`401 VIEWER_TOKEN`). Static routes need no token. Responses are `Cache-Control: no-store` with no CORS headers.
- Routes: `/` serves `assets/index.html`; `/assets/*` serves other assets; `/vendor/<subpath>/src/*` serves the built `dist/<subpath>/src/*` for the four core subpaths so the page resolves `pxs-gen/*` via an import map; `/api/state` returns `{ revision, workspaceRevision, bundle, tree, diagnostics, projection, actions, admittedFacings }`; `/api/events?sinceRevision=<n>` long-polls up to `longPollMs` (default 25000) and returns the latest push above `n` or a timeout push with the current revision and empty `changedIds`.
- Live reload: a debounced watcher (default 150 ms) tracks `character.json`, `parts/*.json`, `bt.json` and `.pxs-gen/revision.json` contents, assigns a strictly increasing server session revision independent of the kernel revision, maps changed paths to ids (`character`, `part:<id>`, `bt`, none for other `.pxs-gen` paths) and pushes `{ revision, workspaceRevision, changedIds, diagnostics }`. Unchanged tracked content (utimes or duplicate events) advances neither revision nor push; revision-only changes push with empty `changedIds` and updated `workspaceRevision`. `fs.watch` is supplemented by a 250 ms stat fallback. A malformed workspace scan emits an error diagnostic push while preserving the last valid state and recovers on the next valid edit; initial scan failure still refuses server startup. Action metadata resolution imports the canonical `resolveClipId` from `@pxs-gen/protocol`, tolerating malformed clip rules.
- Browser assets are framework-free vanilla HTML/CSS/JS. `index.html` carries the import map for the four built subpaths, reads the token fragment into `sessionStorage`, and provides four panels: Live Stage (canvas via `CharacterController` + `drawFrame`, play/step/speed/facing/hide-equipment/overlay controls), Inspect Sheet (action/frame rows), Read-Only Spec (bundle/tree/sample JSON and viewer-local try-on), and BT Live Sandbox (tree layout, active-node highlight, both blackboard scopes, sensor inputs including click/hit pulses driven by the runtime runner in the page). `store.js` exports DOM-free `createRevisionStore`, which ignores pushes at or below the applied revision; `sandbox.js` exports DOM-free `layoutTree` and `createSandboxDriver`. The server renders nothing and exposes no write route; `drawFrame` is the only pixel writer.
- `pxs-gen preview <workspace> [--port <n>]` in `@pxs-gen/cli` starts the server, prints the tokenized loopback URL on stdout, and closes cleanly on `SIGINT`/`SIGTERM`. The viewer package depends only on `@pxs-gen/*` packages (`workspace`, `protocol`) and contains no Vue, PixiJS, Three.js or pixel-editor code.

## Invariants

- The viewer is read-only: no route or panel writes character files; the server holds no workspace state across requests and runs no simulation server-side.
- Binding is loopback-only; foreign Host/Origin/Sec-Fetch-Site and missing/invalid tokens on API routes are refused.
- Live reload revisions are strictly increasing; a delayed or duplicate lower push never overwrites newer client state.
- No Vue, PixiJS, Three.js or pixel-editor dependency or code enters the viewer; the page loads only the built core subpaths and has no external URLs.
- `@pxs-gen/viewer` remains outside the core `pxs-gen` package graph, which keeps exactly four subpaths.

## Where it lives

- Server/security/watcher: `packages/viewer/src/` (`server.ts`, `security.ts`, `watcher.ts`, `index.ts`)
- Browser assets: `packages/viewer/assets/` (`index.html`, `app.js`, `store.js`, `sandbox.js`, `styles.css`)
- CLI wiring: `packages/cli/src/preview.ts`, `packages/cli/src/cli.ts`
- Tests: `packages/viewer/test/` (`server.test.ts`, `security.test.ts`, `watch.test.ts`, `panels.test.ts`), `packages/cli/test/preview.test.ts`
- Decision rationale: `.agents/adr/implemented/architecture/2026-12-14-agent-control-plane-lightweight-viewer-and-skill-gates.md`

## Change obligations

A change to server binding, request gating, token/Origin handling, route shapes, reload push fields or revision ordering, watcher tracked paths/polling, panel structure, sandbox driver API or the `preview` command must update the viewer and CLI tests, the zero-bloat/static assertions, this page and the ADR. Any route serving `dist/` must keep the built-subpath assumption explicit and preserve the Viewers' no-server-render/no-write boundary.
