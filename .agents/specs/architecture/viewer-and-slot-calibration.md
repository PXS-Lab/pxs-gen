# Architecture: Character Studio Viewer and slot calibration

## Scope

This page covers the shipped loopback Character Studio Viewer, its live rig controls, the Slot Editor UI and the `/api/slots` persistence contract, including the read-only default and the opt-in `--slots-file` mode. It does not cover character bundle schemas or export formats.

## Current state

### Viewer server and security boundary

`@pxs-gen/viewer` exports `createViewerServer` and `isAllowedRequest`. `pxs-gen preview [--port <n>] [--dist <dir>] [--slots-file <path>]` loads the server lazily and prints the bound URL; default port is 4173. The server binds only `127.0.0.1`; requesting any other host fails with `VIEWER_HOST_INVALID`.

Every request is gated before serving:

- `Host` must equal `127.0.0.1:<port>` or `localhost:<port>`, otherwise `403 VIEWER_HOST`.
- `Sec-Fetch-Site: cross-site` or a foreign `Origin` returns `403 VIEWER_ORIGIN`.
- Only known safe paths are served: `/`, `/favicon.ico`, `/api/slots`, `/assets/*` and `/vendor/<protocol|pixel|runtime|render-canvas2d>/*`; encoded traversal, backslashes and NUL bytes are rejected and unknown paths return `404 VIEWER_NOT_FOUND`.
- Static routes allow only `GET` and `HEAD` (`405 VIEWER_METHOD` otherwise); `/api/slots` allows only `GET` and `PUT`.
- Startup resolves `distDir` from the explicit option or `resolveDefaultDistDir`, which probes the Viewer package `vendor/`, the staged Viewer `dist/`, the monorepo `dist/`, and the installed `pxs-gen/runtime` package dist before falling back to the monorepo `dist/`. `createViewerServer` checks only for the runtime entry (`runtime/src/index.js` or `vendor/runtime/src/index.js`) and throws `VIEWER_DIST_MISSING` before listening when that entry is absent.
- `resolveLayout` serves `index.html`, `assets/` and `vendor/` from `distDir` only when `vendor/runtime/src/index.js` exists there; when those `index.html`/`assets/` files are missing, or when the runtime entry sits directly under `distDir` (such as the monorepo `dist/`), it falls back to the source Viewer assets in `packages/viewer/assets/` for the page and assets. The exact four-subpath `vendor/` tree and byte-equality with source assets are enforced separately by release staging in `scripts/build-release-packages.ts`, not by server startup.

### Character Studio page

`packages/viewer/assets/` is a token-free static page (no external network or framework runtime). The page loads `./assets/rigs-manifest.json`, which registers the eight shipped rigs (`side_chibi_64_mvp` default, `cozy_48_pilot`, `studio_64_pilot`, `cozy_48_iso8`, `studio_64_iso8`, `chibi_32_iso8`, `heroic_128_pilot`, `quad_pet_64_shiba`) with their data paths, and renders the layered character with independent base, hair, outfit and gear palettes.

The Character Studio page provides:

- A grouped Action Browser instead of a flat action deck: actions are grouped by taxonomy category (`locomotion`, `combat`, `defense`, `reaction`, `social`), combat expands into weapon-family groups, and combo and social sub-groups are folded. The browser resolves optional action `taxonomy` fields (`category`, `weaponClass`, `combo`, `socialGroup`, `vfxRefs`) and falls back to id inference; see [Action taxonomy and social sub-taxonomy](../action-taxonomy-and-social.md) and [VFX layer protocol](../vfx-layer-protocol.md).
- Stage transport for the active action: play/pause, frame step, `Flip L` mirror, direction strip, slot/crosshair overlay toggle, VFX toggle, timeline scrubber, frame readout, zoom selection and a `Sheet PNG` download for the current composed strip.
- Per-action direction modes: `side2` shows `Flip L`; `topdown4` shows `S`/`E`/`N`/`W`; `iso8` (including `quad_iso8`) shows `S`/`SE`/`E`/`NE`/`N`/`NW`/`W`/`SW`. The mode is derived per action from its direction views, so one bundle can mix single-direction and multi-direction actions.
- Three sidebar tabs labeled `Wardrobe | Palette | Slot Editor`. `Wardrobe` holds the weapon, outfit and headgear item grids (including the `none` Base-only outfit) and the unified outer outline toggle; headgear controls are hidden when the active bundle's `hats` is empty (`hats: {}`). `Palette` holds palette LUT selection across `original`, `ember`, `frost` and `forest` with a search filter. `Slot Editor` holds calibration controls.
- URL query synchronization for `rig`, `action`, `weapon`, `outfit`, `hat`, `palette`, `zoom`, `outline`, `flip`, `dir`, `crosshair`, `bangs`, `back`, `top`, `tab` (including `?tab=palette` and `?tab=slots`), `slot`, `target` and `scope`; keyboard shortcuts include Space (play/pause), `S` (step), `F` (flip) and `Q`/`E` (cycle weapon).

The rendered layer order is `Z0` back attachments, `Z1` hair_back, `Z2` base_body, `Z3` outfit, `Z4` hair_bangs, `Z5` hair_top, `Z6` headgear, `Z7` hand weapon, with optional outline pass (`Z8`) and mirror. Weapon placement follows action-aware carry and slot overrides; headgear occlusion modes hide hair layers per the rig contract.

### Slot Editor

The Slot Editor tab (also reachable with `?tab=slots` or `?editor=1`) exposes a simplified calibration surface:

- Equipment selects for Weapon (`Bare hand` plus the bundle's weapons) and Headgear (`Bare head` plus the bundle's hats). The Headgear picker is hidden when `bundle.hats` is empty (`hats: {}`). A weapon carry-mode selector (`float`, `back`, `hand`) is shown for weapons, and a headgear hair-occlusion selector (`helmet`, `hat`, `accessory`) is shown for headgear.
- Active slot selector (`weapon`, `weapon_float`, `headgear`, `hair_top`) and Scope selector (`All` frames or current frame) outside the Advanced section, above the primary nudge controls in `#slot-controls`; arrow keys nudge the active target by 1px (Shift ±5px) while the Slot Editor tab is active and the event target is not an editable control.
- A collapsed `<details id="slot-advanced">` section labeled Advanced containing the edit-target selector (`item`, `slot`, `hair`), advanced pivot/scale/slot-base/per-frame controls, and `Copy JSON`/`Download JSON` actions.
- Layer visibility toggles for bangs, back hair and top hair, socket crosshair overlay toggle, a hair-status readout, `Reset`, and `Save`.

The editor manipulates only `pxs-slot-overrides/1` data in browser state until saved. Local JSON download works regardless of server write mode; `Save` is enabled only when the server reports writable slot state and the overrides are dirty.

### `/api/slots` and read-only default

Without `--slots-file`, the server keeps `slotsFile` state null and `GET`/`PUT /api/slots` return `403` with `code: 'VIEWER_SLOTS_READ_ONLY'`; other HTTP methods are rejected earlier by the request gate with `405 VIEWER_METHOD`. Preview is strictly read-only. The page shows a `read-only` badge, disables `Save`, and still composes live overrides from its in-memory baseline.

With `--slots-file <path>`:

- On startup the path's parent directory must exist, the target must not be a symlink or directory (a missing file is allowed and created on first save), and the parent real path is recorded.
- `GET /api/slots` reads the file (or returns `emptySlotOverrides()` when missing), validates it with `validateSlotOverrides`, and returns the normalized JSON. Invalid files fail with `400 VIEWER_SLOTS_INVALID`.
- `PUT /api/slots` requires `Content-Type: application/json` (`415 VIEWER_SLOTS_CONTENT_TYPE` otherwise), rejects bodies over 64 KiB (`413 VIEWER_SLOTS_TOO_LARGE`), parses and strictly validates JSON (`400 VIEWER_SLOTS_INVALID`), re-checks file/parent identity, and rewrites the regular file in place with normalized JSON opened `O_WRONLY | O_CREAT | O_TRUNC | O_NOFOLLOW` (no temp-file rename; `403 VIEWER_SLOTS_PATH_INVALID` on path identity/symlink violations).
- The Viewer addresses per-rig calibration with `?rig=<rig-id>` (at most one id; `[a-z0-9_]{1,64}`, non-reserved). Without `rig`, the file holds plain `pxs-slot-overrides/1`; with `rig`, `GET` returns that rig's overrides (or empty overrides when the file is missing or single-rig) and `PUT` stores the normalized overrides under `{ schemaVersion: 'pxs-slot-overrides-store/1', rigs }` with a 1 MiB file limit.
- Writes are confined to the configured file on the loopback server; no other workspace paths are written.

## Invariants

- The server binds `127.0.0.1` only and rejects foreign `Host`/`Origin`/cross-site requests before routing.
- Default `pxs-gen preview` is read-only: `GET`/`PUT /api/slots` return `403 VIEWER_SLOTS_READ_ONLY` (other methods return `405 VIEWER_METHOD`), and no file is created or modified.
- Slot saving requires both `--slots-file` on loopback and valid `pxs-slot-overrides/1` payloads; symlinks and directory targets are rejected throughout the file's lifetime.
- The VIEWER never mutates the character bundle or repository assets; UI state is reflected through URL query parameters and optional slot JSON.
- Layer composition in the browser follows the same Z-order, occlusion, carry and LUT rules as the workspace compositor; overrides use the same schema and validation limits (coordinates ≤ 64, angles ≤ 360, scale 0.25–4, frame index ≤ 63).
- Static assets are served with path allowlisting and no directory traversal; core vendor trees are exactly the four published subpaths.

## Where it lives

- `packages/viewer/src/static-server.ts` — loopback server, request gate, static serving, `/api/slots` handling and path validation.
- `packages/viewer/src/server.ts`, `packages/viewer/src/index.ts` — server exports.
- `packages/viewer/assets/index.html` — Character Studio layout, grouped Action Browser, `Wardrobe | Palette | Slot Editor` tabs, collapsed Advanced `<details>`.
- `packages/viewer/assets/app.js` — composition, wardrobe/palette/layer controls, action grouping and per-action direction modes, Slot Editor bindings, slot API client and URL sync.
- `packages/viewer/assets/styles.css`, `packages/viewer/assets/rigs-manifest.json` and the eight rig data assets (`mvp-data.json`, `cozy48-pilot-data.json`, `studio64-pilot-data.json`, `cozy48-iso8-data.json`, `studio64-iso8-data.json`, `chibi32-iso8-data.json`, `heroic128-pilot-data.json`, `quadpet64-shiba-data.json`) — Viewer styling, eight-rig manifest and shipped rig bundle data.
- `packages/cli/src/preview.ts` — `pxs-gen preview` flags including `--slots-file`.
- `packages/viewer/test/server.test.ts`, `packages/viewer/test/rle-decode.test.ts`, `packages/workspace/test/studio64.test.ts`, `packages/workspace/test/rig.test.ts` — server security, manifest/asset, decode and slot calibration tests.

## Change obligations

Changes to server routes, request guards, `/api/slots` behavior, Slot Editor controls, Action Browser grouping or direction modes, URL parameters, `rigs-manifest.json`, default rig data or preview flags must update this page and the Viewer/workspace tests in the same change. Any change that makes preview writable by default contradicts this spec and the read-only preview invariant.
