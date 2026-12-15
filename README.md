# pxs-gen
A Pixel/Voxel generation protocol with toolkits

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
