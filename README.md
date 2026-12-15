# pxs-gen
A Pixel/Voxel generation protocol with toolkits

## Optional packages

The core `pxs-gen` package exposes exactly four subpaths: `pxs-gen/protocol`, `pxs-gen/pixel`, `pxs-gen/runtime` and `pxs-gen/render-canvas2d`. Optional extension packages remain separate workspaces outside that core dependency graph:

- `@pxs-gen/voxel` — Three.js voxel scene graph and MagicaVoxel `.vox` importer
- `@pxs-gen/render-pixi` — PixiJS 2D renderer adapter over the shared compiled bank and runtime loop
- `@pxs-gen/matter` — optional `pxs.matter` validator registration and runtime plugin

## Verification

Framework lifecycle examples live under `examples/react` and `examples/vue` and consume the built package subpaths. Install the root dependencies first, then each example's example-only dependencies, before running the example tests:

```sh
npm install
npm install --prefix examples/react
npm install --prefix examples/vue
```

CI-facing checks:

```sh
npm run build
npm run verify:package
npm run test:examples
```
