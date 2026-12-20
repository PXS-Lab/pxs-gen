# pxs-gen

<p align="center">
  <a href="./README.zh-CN.md">简体中文</a> | <strong>English</strong>
</p>

![Dark Studio Viewer switcher displaying the three shipped rigs: side_chibi_64, cozy_48 and studio_64](./docs/assets/hero-3-rigs.png)

Pixel-art character rigs on a Live2D-style, non-destructive `Z0–Z8` layered pipeline (`NB3-Rig`), with a deterministic runtime, Canvas 2D adapter, CLI, exporter and dark Studio Viewer. Three rigs ship: `side_chibi_64`, `cozy_48` and `studio_64`.

## Shipped pipeline

`NB3-Rig` compiles layered pixel art through a non-destructive `Z0–Z8` pipeline. Each rig keeps its indexed layers and its outfit, weapon, hat and LUT slots separate, so equipment, palette, direction and action changes composite at runtime instead of rewriting source art. The shipped manifest contains three rigs: `side_chibi_64`, `cozy_48` and `studio_64`.

## Rig catalog

| Field | `side_chibi_64` | `cozy_48` | `studio_64` |
|---|---|---|---|
| Bundle id | `side_chibi_64_mvp` | `cozy_48_pilot` | `studio_64_pilot` |
| Cell / viewport | 64×64 / 64×80 | 48×48 / 48×60 | 64×64 / 64×80 |
| Perspective | `side2` | `topdown4` | `topdown4` |
| Directions | `R`; `L` mirrors `R` | `S/E/N`; `W` mirrors `E` | `S/E/N`; `W` mirrors `E` |
| Actions | `idle`, `walk`, `run`, `jump`, `attack`, `hit`, `cast` (4 frames each) | `walk` | `walk` |
| Outfits | `adventurer_tunic`, `mage_robe` | `cozy_tunic` | `xianxia_robe` |
| Weapons | `iron_sword`, `crystal_staff` | `cozy_blade` | `jade_sword` |
| Hats | `knight_helm`, `wizard_hat` | `cozy_hat` | `jade_crown` |
| LUT presets | `original`, `ember`, `frost`, `forest` | same four | same four |
| Indexed layers | 151 | 101 | 101 |
| File bytes | 170,039 | 71,951 | 117,144 |

`studio_64` is the Xianxia-style flagship with a 2×3 jewel-eye treatment; screenshots show teal-green eyes. The Viewer adds a `none` (Base only) outfit selector option in addition to each rig's outfits.

![Studio Viewer showing studio_64 across S, E, N and W directions](./docs/assets/studio64-directions.png)

![Technical attack/cast comparison across base-body and outfit layers](./docs/assets/cast-vs-attack.png)

## Compression

Rig bundles serialize indices with zero-dependency, synchronous `rle-b64/1` compact JSON by default. All 353 shipped layers use it. Legacy `raw-b64/1` bundles remain read-compatible.

| Rig | Previous raw file bytes | After `rle-b64/1` bytes |
|---|---:|---:|
| `side_chibi_64_mvp` | 1,217,582 | 170,039 |
| `cozy_48_pilot` | 516,609 | 71,951 |
| `studio_64_pilot` | 803,618 | 117,144 |
| Total | 2,537,809 (2.54 MB) | 359,134 (359.13 KB) |

The reduction is 85.85% versus the previously shipped raw files, or 82.70% codec-only against compact raw.

![Studio Viewer showing studio_64 with the Ember LUT and Xianxia equipment](./docs/assets/studio64-ember.png)

## Runtime adapter

`pxs-gen/render-canvas2d` exports `definePxsRig`, which registers the `<pxs-rig>` custom element over `pxs-gen/runtime`. The standalone demo in `examples/rig-canvas2d/` mounts all three shipped rigs and compares `raw-b64/1` against `rle-b64/1` with pixel-parity readouts.

The excerpt below uses the import map and bundle paths from `examples/rig-canvas2d/index.html`.

```html
<script type="importmap">
{
  "imports": {
    "pxs-gen/protocol": "../../dist/protocol/src/index.js",
    "pxs-gen/pixel": "../../dist/pixel/src/index.js",
    "pxs-gen/runtime": "../../dist/runtime/src/index.js",
    "pxs-gen/render-canvas2d": "../../dist/render-canvas2d/src/index.js"
  }
}
</script>
<pxs-rig id="stage" action="idle" direction="R" palette="original" scale="4"></pxs-rig>
<script type="module">
  import { transcodeRigBundle } from 'pxs-gen/runtime';
  import { definePxsRig } from 'pxs-gen/render-canvas2d';

  definePxsRig();
  const rigBundle = await (await fetch('../../packages/workspace/rigs/side_chibi_64_mvp/rig.json')).json();
  const stage = document.getElementById('stage');
  stage.rig = transcodeRigBundle(rigBundle, 'rle-b64/1');
</script>
```

`<pxs-rig>` maps `action`, `direction`, `outfit`, `weapon`, `hat`, `palette`, `scale`, `flip` and `paused` to attributes. Run the demo from the repository root after `npm run build`; see [examples/rig-canvas2d/](./examples/rig-canvas2d/index.html).

![Historical adapter demo capture from the two-rig rollout](./docs/assets/adapter-demo.png)

*Historical adapter capture from the two-rig rollout; the current manifest ships three rigs.*

## Studio Viewer

The dark Studio Viewer ships with the CLI (`pxs-gen preview`, default port 4173, loopback `127.0.0.1`):

- Multi-template switcher across the shipped rigs.
- Adaptive direction controls: `Flip L` for side-view rigs and an `S/E/N/W` compass for top-down rigs.
- Live LUT swatches over each rig's `original`, `ember`, `frost` and `forest` presets.
- Unified outer-outline toggle.
- Collapsed Slot Editor with pivot, scale, slot-base and per-frame controls.
- Optional loopback persistence via `--slots-file <path>` on `127.0.0.1`.

## CLI

| Command | Flags |
|---|---|
| `init <dir>` | `--template humanoid-64` |
| `validate <dir>` | `--strict` |
| `render <dir>` | `--action <id> --frame <n> --out <file>` |
| `build <dir>` | `--out <dir>` |
| `preview` | `--port <n>` (default 4173), `--dist <dir>`, `--slots-file <path>` |
| `simulate` | `--bundle` or `--workspace`, `--ticks`, `--action`, `--dt`, `--speed 0.25\|0.5\|1\|2`, `--facing e\|w`, `--hide-equipment`, `--seed`, `--strict` |
| `export <dir\|bundle.json>` | `--out`, `--formats`, `--actions`, `--scale 1\|2\|4`, `--padding 0..16`, `--facing e\|w`, `--hide-equipment`, `--bg transparent\|#rrggbb`, `--extension`, `--slots-file`, `--outfit <id\|none>` |

Export formats: `png`, `gif`, `frames`, `indexed`, `lut`, `aseprite`, `texturepacker`, `godot`, `manifest`, `zip`. Rig exports include `indexed` and `lut` by default; `zip` is never a default. Aseprite, TexturePacker and Godot exports also emit PNG.

## Release packages

The release pipeline publishes two npm packages:

| Package | Contents |
|---|---|
| `pxs-gen` | Core subpaths `pxs-gen/protocol`, `pxs-gen/pixel`, `pxs-gen/runtime` and `pxs-gen/render-canvas2d`. |
| `@pxs-gen/cli` | `pxs-gen` CLI binary and the static Viewer assets. |

Workspace modules under `packages/` are internal build inputs; only the two packages above are release outputs.

## Roadmap (upcoming, not shipped)

The following items are planned for Release Cut and are not part of the current release:

- New rigs: `chibi_32`, `heroic_128` and `quad_pet_64`.
- `iso8` perspectives for `cozy_48` and `studio_64`.
- Four-axis Action Taxonomy including `social`.
- PA 35-action migration and VFX expansion.

## Development

Requires Node.js `>=22.18.0`.

```bash
npm install
npm run typecheck
npm run build
npm test
```

- `npm run build` emits `dist/`; `npm run build:packages` stages `@pxs-gen/cli` under `dist-packages/cli` with compiled output and Viewer assets.
- `npm run release:publish` publishes `pxs-gen` and `@pxs-gen/cli` in lockstep via npm OIDC Trusted Publishing; `npm run release:bootstrap` handles initial local publishing.
- `node scripts/release-version.ts --bump patch --json` computes the next lockstep version without modifying files (`--apply` writes).
- CI runs `npm run typecheck`, `npm run build` and `npm test`.
- `skills/nb3-pixel-character-craft` is a git submodule that provides CC0 mannequins and starters; the emitter and extractor are an MIT port. Core packages and the CLI build and run without the submodule checkout. Fetch it with `git clone --recurse-submodules` or `git submodule update --init --recursive`.

## License

Dual license: code, tools, Viewer and documentation are MIT; original art assets, mannequins and sample sprites are CC0 1.0 Universal. See [LICENSE](./LICENSE).
