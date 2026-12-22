# Rig Canvas 2D demo

Standalone page for the built `pxs-gen/runtime` and `pxs-gen/render-canvas2d` subpaths. It mounts `<pxs-rig>`
with all eight shipped rigs (`side_chibi_64_mvp`, `cozy_48_pilot`, `studio_64_pilot`, `cozy_48_iso8`,
`studio_64_iso8`, `chibi_32_iso8`, `heroic_128_pilot` and `quad_pet_64_shiba`), exposes every player control,
and compares a legacy `raw-b64/1` bundle with a transcoded `rle-b64/1` bundle.

## Build

The page imports the emitted `dist/` modules through an import map, so build first from the repository root:

```sh
npm run build
```

## Serve

Serve the repository root from the worktree on a temporary port other than `4173`, then open the demo:

```sh
python3 -m http.server 4188 --bind 127.0.0.1
# http://127.0.0.1:4188/examples/rig-canvas2d/
```

The page fetches each shipped rig from `packages/workspace/rigs/<rig-id>/rig.json`, so the server root must be the
repository root.

## Controls

| Control | DOM id | Notes |
| --- | --- | --- |
| Rig | `#rig-select` | Lists all eight shipped rigs and switches profile, action list, direction set, catalog options and canvas size |
| Action | `#action-select` | Every `actions` key of the loaded rig (`idle`, `walk`, `run`, `jump`, `attack`, `cast`, `hit`, … for side); `walk` for the pilot, iso8 and quad-pet rigs |
| Direction | `#direction-select` | `R`/`L` for `side_chibi_64`; `S`/`E`/`N`/`W` for `chibi_32`, `cozy_48`, `studio_64` and `heroic_128`; `S`/`SE`/`E`/`NE`/`N`/`NW`/`W`/`SW` for the iso8 profiles and `quad_pet_64` |
| Outfit | `#outfit-select` | `none` plus the rig's outfit catalog; defaults to `defaultOutfit` |
| Weapon | `#weapon-select` | `none` plus the rig's weapon catalog |
| Hat | `#hat-select` | `none` plus the rig's hat catalog |
| Palette | `#palette-select` | `original` plus the LUT presets the rig provides (`ember`, `frost`, `forest`) |
| Hair mode | `#hair-mode-select` | `default`, `helmet`, `hat`, `accessory` |
| Carry mode | `#carry-mode-select` | `default`, `float`, `back`, `hand` |
| Unified outline | `#unified-outline` | Checkbox |
| Scale | `#scale-select` | `1×`–`8×` canvas CSS scale |
| Flip | `#flip` | Checkbox |
| Paused | `#paused` | Checkbox |
| Indices codec | `#codec-select` | `raw-b64/1` or `rle-b64/1`, transcoded with `transcodeRigBundle` |

`<pxs-rig>` maps `action`, `direction`, `outfit`, `weapon`, `hat`, `palette`, `scale`, `flip` and `paused` to
attributes. `hairMode`, `carryMode` and `unifiedOutline` are player-only options and are applied to the element's
controller player.

## Readouts and headless hooks

- `#state-readout` reflects the active controls and live player state in `data-rig`, `data-action`,
  `data-direction`, `data-player-action`, `data-player-direction`, `data-frame`, `data-codec`, `data-parity`,
  `data-canvas-width`, `data-canvas-height` and `data-errors`; `data-ready="true"` marks the first rendered frame.
- `#payload-sizes` reports pretty/compact/`raw-b64/1`/`rle-b64/1` byte sizes and the reduction versus pretty JSON in
  `data-pretty`, `data-compact`, `data-raw`, `data-rle` and `data-reduction-pct`.
- `#codec-parity` compares one deterministic frame (`step(0)` + `renderFrame()`) rendered from the raw and RLE
  bundles with identical controls and reports `data-parity="true"` with the compared RGBA byte count.
- `#demo-errors` lists page errors and unhandled rejections (`data-error-count`).
- `window.__rigDemo.snapshot()` returns the same state as JSON for headless checks.

## Headless proof

A headless proof run reads the public hooks above (`window.__rigDemo.snapshot()`, the `#state-readout` data
attributes and `#demo-errors`) and captures the rendered `#stage`.
