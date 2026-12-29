---
name: pxs-create
description: Use when a user wants a PXS-Rig pixel character created or integrated into a project end-to-end from one prompt in Antigravity (AGY), including the AGY Desktop App, OR driven step-by-step through the pxs-gen CLI — AIGC-Native NB3 (`ref`, `rig pack`, `image-generator`), Zero-AIGC `64×64` modular (`modular list`, `modular compile`, LLM-authored recipes/parts), or non-destructive `base-dress` overlays — for side-scroller, top-down, isometric, or quadruped rigs wired into HTML, React, Vue, or Node. Not for existing-rig integration alone (`pxs-use`), custom action authoring alone (`pxs-action-create`), or export formats alone (`pxs-character-export`).
---

# pxs-create

## Load Order

Dual-pipeline entry skill for creating a rigged `pxs-rig-character/1` character. Pick the track that matches the brief:

- **Track A (AIGC-Native NB3):** follow Steps 1–7 below (`ref`, `image-generator` / `gemini-api`, `rig pack`, preview, integration).
- **Track B1 (Zero-AIGC `64×64` Modular Compiler):** read `references/zero-aigc-modular-pipeline.md`, compile the recipe to `./.pxs-gen/<char-id>/<char-id>.pxsrig` with `pxs-gen modular compile`, then jump to Steps 6–7.
- **Track B2 (Zero-AIGC Base-Body Overlay `base-dress`):** read `references/base-body-dress-pipeline.md`, pack the dressed frames into `./.pxs-gen/<char-id>/<char-id>.pxsrig` over a shipped base body, then jump to Steps 6–7.

Other references (open only when needed):

- `references/advanced-cli-and-layered.md` — incremental `rig pack --base`, `rig stats`/`transcode`, `rig inspect` details, transparent gear cutouts (`extractGearSticker`), `Z0–Z8` compositing invariants, and the optional `layered` (`pxs-gen extract` + `pxs-gen rig compile`) compatibility path.
- `references/integration.md` — static-directory layout, package entry points and a post-write checklist; canonical per-project snippets live in `../pxs-use/SKILL.md` step 5.
- `../pxs-use/SKILL.md` — consumer integration skill: zero-image starters (`rig starter`), `.pxsrig` / `.json` / `.rig.json` dual compatibility, `rig inspect`, `<pxs-rig>` with TS/JSX types, `mountRig`, React, Next.js, Vue, Node headless `createRigPlayer`, and game-loop / engine bridges.
- `../pxs-action-create/SKILL.md` — authoring a custom `pxs-action/1` spec for an action no preset covers.
- `../pxs-character-export/SKILL.md` — PNG, GIF, sprite-sheet and engine-metadata export of the finished rig.

Command prefix: `pxs-gen` below means `npx -y @pxs-gen/cli`, plain `pxs-gen` when installed globally, or `node packages/cli/src/bin.ts` in a checkout. The runtime package is `pxs-gen`. Node `>= 22.18.0` is required, and every command runs from the project root.

Image channel (dual-channel routing):
- Default (zero key): AGY built-in `image-generator` (`generate_image`: `AspectRatio`, `ImageName`, `ImagePaths`, `Prompt`; `1K` cap, no `image_size`/`background`/`mime_type` args). **Prompt for a native transparent RGBA PNG (omit `#FF00FF` and checkerboard):** it returns a lossless 8-bit RGBA PNG (`1344x756` at `16:9`, `1152x864` at `4:3`; `backgroundMode: 'alpha'`, zero chroma-key leak, pink art preserved); `#FF00FF` opaque prompts fall back to lossy RGB JPEG. Prefer `studio_64`, `side_chibi_64`, `cozy_48`, or `chibi_32`; warn before `heroic_128*` (`~5.25x` pitch on `1x4`, `lowPitchAlert: true`) and `heroic_256*` default `1x2` (`4x` pitch on `1K` `1152x864`, `lowPitchAlert: true`).
- `gemini-api` CLI (`gemini-nano-banana-3` `v1beta`): run `settings.nb3.cliCommand` from `prompts.json` (default `--background transparent`) for lossless `image/png`, `2K`/`4K` (`4K` `4:3` for `heroic_128*` `--layout 2x4`), `--thinking-level` (`medium` for `ref1`, `high` for `action`/`part`), `--input-resolution ultra_high`, and `--previous-interaction-id` for Pilot Gate edits.
- Fallback: `#FF00FF` (`--background magenta`) only for opaque channels or manual Mode B uploads.

## Workflow

Each step ends at a stated criterion; start the next one only when it holds.

1. **Detect the environment and lock the brief.** Done when the project type is detected and the user has confirmed the `profile`, the action list and whether a reference image is supplied, answering only what the prompt left open.
   - Project type, from the project root: `*.vue` files or `vue` in `package.json` → Vue; `.jsx`/`.tsx` or `react` in `package.json` → React; a `package.json` with neither whose entry runs in Node → Node headless; otherwise plain HTML.
   - Run `pxs-gen ref --list-profiles`. Its JSON lists the twelve `RIG_PROFILES` with the preset action ids each supports and the quadruped species `["cat_chibi", "dog_shiba", "fox_spirit", "teacup_piggy"]`.
   - Propose the `profile` from the camera the project needs and ask only for what the prompt left open:

     | Need | `profile` | Cell | Canonical directions | Preset actions |
     |---|---|---|---|---|
     | Side-scroller hero | `side_chibi_64` | 64 | `R` (`L` mirrored) | the 14 below + `attack` |
     | Top-down hero | `chibi_32`, `cozy_48`, `studio_64` | 32 / 48 / 64 | `S`, `E`, `N` (`W` mirrored) | `idle`, `walk`, `run` |
     | Isometric 8-direction | `chibi_32_iso8`, `cozy_48_iso8`, `studio_64_iso8` | 32 / 48 / 64 | `S`, `SE`, `E`, `NE`, `N` (`SW`/`W`/`NW` mirrored) | `idle`, `walk`, `run` |
     | Heroic scale | `heroic_128` (top-down), `heroic_128_iso8` (isometric) | 128 | as the two rows above | `idle`, `walk`, `run` |
     | Fine heroic scale | `heroic_256` (top-down), `heroic_256_iso8` (isometric) | 256 | as the two rows above | `idle`, `walk`, `run` |
     | Quadruped pet | `quad_pet_64` | 64 | isometric 8-direction | `idle`, `walk`, `run` |

   - `side_chibi_64` presets: `idle`, `walk`, `run`, `walk_exhausted`, `skid`, `jump`, `fall`, `roll`, `guard`, `parry_recoil`, `hit`, `death`, `attack_unarmed`, `cast` (14 weapon-independent actions) plus the backward-compatible `attack`.
   - Reference image: in the AGY Desktop App the user can drag or paste one into the Chat Canvas; elsewhere ask for a file path. Save what arrives under `./.pxs-gen/<char-id>/ref/`.
2. **Isolate the workspace.** Done when `./.pxs-gen/<char-id>/` exists under the project root; `<char-id>` is a `snake_case` id the user recognizes (`ember_knight`, `shiba_scout`).
   - Every intermediate file goes there, in the layout the later steps write:

     ```
     .pxs-gen/<char-id>/
       ref/            optional user reference images
       ref1/           ref --ref1 output (prompts.json, ref1_pose.png)
       ref1.png        generated reference portrait — the Pilot Gate artifact
       cards/<DIR>/    ref --id output per canonical direction
       raw/            generated pixel sheets, one per action and direction
       rig.json        rig pack output
       preview.html    preview --out-html output
     ```

   - Treat the folder as scratch and keep it out of version control; the copies made in step 7 are what ships.
3. **Emit the reference card and pass the Pilot Gate.** Done when the user approves `ref1.png`.
   - `npx -y @pxs-gen/cli ref --ref1 --profile <id> [--species <species>] [--background <transparent|magenta>] --out ./.pxs-gen/<char-id>/ref1` writes `prompts.json` (`FACE_BUDGET` prompt; default `transparent`) and `ref1_pose.png` when available. `--species` requires `quad_pet_64`.
   - Generate `ref1.png` with `image-generator` (native transparent RGBA PNG prompt, plus `ref1_pose.png` and user reference if present) and save to `./.pxs-gen/<char-id>/ref1.png`.
   - **Pilot Gate (stop here).** Show `ref1.png` (Chat Canvas or path) and wait for approval or edits before generating action sheets. After edits, regenerate `ref1.png` (`--previous-interaction-id` on `gemini-api`) and ask again.
4. **Emit action cards and generate raw sheets.** Done when every approved action has one sheet per canonical direction under `raw/`.
   - `npx -y @pxs-gen/cli ref --id <actionId> --profile <id> [--dir <dir|all>] [--species <species>] [--layout <1x2|1x4|2x4>] [--background <transparent|magenta>] --out ./.pxs-gen/<char-id>/cards` emits grey-model card(s) and `prompts.json`. `--dir all` writes `cards/<DIR>/`; default is the profile's primary direction and `--background transparent`.
   - `--species` requires `quad_pet_64` (default `dog_shiba`). For `heroic_128*`, default `--layout 1x4` emits `ref2_h0.png` and `ref2_h1.png`; `--layout 2x4` emits one `320x240` (`3200x2400` @ `10x`, `4:3`, `4K`) `ref2.png`. For `heroic_256*`, default `--layout 1x2` emits 4 cards (`ref2_h0.png..ref2_h3.png`, `288x216`, `2880x2160` @ `10x`, `4:3`, `2K`; exact `4x` pitch on `1K` `1152x864`); `--layout 1x4` emits `ref2_h0.png` and `ref2_h1.png` (`512x288`, `4096x2304` @ `8x`, `16:9`, `4K`).
   - Generate each card with `image-generator` (native transparent RGBA PNG prompt) or `settings.nb3.cliCommand` via `gemini-api`, passing the card, prompt, and `ref1.png`. Keep grid, pose order, and cell size; warn before `1K` `1x4` `heroic_128*` (`~5.25x`, `lowPitchAlert: true`) and `1K` `1x2` `heroic_256*` (`4x`, `lowPitchAlert: true`; prefer `gemini-api` `2K`/`4K` for crisp fine pixels).
   - Save as `raw/<actionId>.png` (single direction), `raw/<actionId>_<DIR>.png` (multi-direction `2x4` or `heroic_128*` `2x4`), `raw/<actionId>_<DIR>_h0.png` / `_h1.png` (`heroic_128*` `1x4` / `heroic_256*` `1x4`), or `raw/<actionId>_<DIR>_h0.png`..`_h3.png` (`heroic_256*` `1x2`). Generate the approved set as one batch.
5. **Compile and check quality.** Done when one `rig pack` run reports zero `floatingFootAlerts` and a `maxLeakPct` within the extraction acceptance threshold.
   - `pxs-gen rig pack --id <charId> --profile <id> --action <spec> [--action <spec> ...] [--outfit-id <id>] [--outfit-label <label>] --out ./.pxs-gen/<char-id>/rig.json`
   - `--outfit-id` defaults to `outfit`, `--outfit-label` defaults to the id, and omitting both leaves the bundle without an outfit.
   - Pass one `--action <spec>` per action and canonical direction. A multi-direction action must supply every canonical direction of the profile; a missing direction fails the run. The four `<spec>` forms (`<ws>` below is `./.pxs-gen/<char-id>/`):

     | Form | Use it for | Example |
     |---|---|---|
     | `<actionId>=<rawPath>` | single-direction `side_chibi_64`; the preset keyframes, taxonomy and `preserveAirLift` load by themselves | `--action walk=<ws>/raw/walk.png` |
     | `<actionId>=<rawPath>@<action.json>` | a `side_chibi_64` action with a custom `pxs-action/1` spec | `--action slash=<ws>/raw/slash.png@<ws>/actions/slash.json` |
     | `<actionId>:<DIR>=<rawPath>` | multi-direction `2x4` profiles and `heroic_128*` `--layout 2x4` single-card cycle | `--action walk:S=<ws>/raw/walk_S.png` |
     | `<actionId>:<DIR>=<h0.png>,<h1.png>` | `heroic_128*` / `heroic_256*` dual-card `1x4` cycle (or `heroic_256*` 4-frame `1x2`) | `--action walk:S=<ws>/raw/walk_S_h0.png,<ws>/raw/walk_S_h1.png` |
     | `<actionId>:<DIR>=<h0.png>,<h1.png>,<h2.png>,<h3.png>` | `heroic_256` and `heroic_256_iso8` quad-card `1x2` 8-frame cycle | `--action walk:S=<ws>/raw/walk_S_h0.png,<ws>/raw/walk_S_h1.png,<ws>/raw/walk_S_h2.png,<ws>/raw/walk_S_h3.png` |

   - Card counts cannot be mixed across directions of one action.

   - The output is a `pxs-rig-character/1` bundle with `rle-b64/1` indices, compiled with `baseComposition: 'complete'` and `omitHairLayers: true`: each complete outfit (24 colors, or 48 colors on `heroic_256*`) carries zero-ghosting frames and the bundle reports `composition: 'complete'`.
   - Extraction inside `pxs-gen extract` and `rig pack` auto-detects native transparent RGBA PNGs (`backgroundMode: 'alpha'`) with `#FF00FF` fallback (`backgroundMode: 'magenta'`), tolerates `1px` idle bounce in `floatingFootAlert`, and emits `lowPitchAlert` when native pitch is `< 6.5`.
   - Stdout is the summary JSON `{ id, profile, out, bytes, layerCount, actions, directions, maxLeakPct, floatingFootAlerts }`. Read `maxLeakPct` and `floatingFootAlerts` before anything else.
   - On a failed check, redraw only the sheet behind each floating-foot alert and the sheet that drives `maxLeakPct`, then run `rig pack` again. Each sheet gets at most 2 redraw retries; a sheet that still fails ends the run, and the reply names its `<spec>` and metrics.
   - Use `pxs-gen rig pack --base <existing.rig.json|.pxsrig>` for incremental updates, `pxs-gen rig stats <file>` for codec/layer checks, and `references/advanced-cli-and-layered.md` for `rig transcode` and the optional `layered` (`pxs-gen extract` + `pxs-gen rig compile`) path.
6. **Preview.** Done when the user has seen every action play. Below, `<bundle>` is `./.pxs-gen/<char-id>/rig.json` (Track A) or `./.pxs-gen/<char-id>/<char-id>.pxsrig` (Track B1/B2).
   - MCP App (preferred in AGY Desktop App): call `pxs_preview_rig` for an inline card (**Use in Project**, **Refine…**, **Get Code**), or `pxs_open_studio` for PXS Studio (rig library, **Interactive Play Mode** via `P` or stage HUD, VFX and Socket & Layer Tweak drawers with `pxs_save_rig_overrides` writeback, onion skin, inspect overlay, **Export PNG & GIF** with transparent `GIF89a`, and **Get Code**). Double-clicking a `.pxsrig` file opens `pxs_view_rig_file` (`resources/write` saves named `defaultOutfit` and `slotOverrides`).
   - CLI portless fallback: `pxs-gen preview --bundle <bundle> --out-html ./.pxs-gen/<char-id>/preview.html [--vfx <vfx-bank.json>] [--with-default-vfx] [--title <str>]` writes one self-contained HTML file; open it in the Auxiliary Pane.
   - CLI live server: `pxs-gen preview --bundle <bundle> [--dir <dir>] [--port <n>] [--dist <dir>] [--slots-file <path>]` serves on `127.0.0.1` (default port `4173`), read-only unless `--slots-file` is passed.
   - `--vfx` and `--with-default-vfx` are mutually exclusive; `--out-html` cannot be combined with server flags (`--port`, `--dist`, `--slots-file`, `--dir`). Controls cover action, direction, 4 LUTs (`original`/`ember`/`frost`/`forest`), zoom, playback, outfit/weapon/headgear, VFX, and light/dark theme.
7. **Hand off integration.** Done when the bundle path is final and the user is pointed at the integration skill.
   - `<bundle>` is `./.pxs-gen/<char-id>/rig.json` (Track A) or `./.pxs-gen/<char-id>/<char-id>.pxsrig` (Track B1/B2). When the actions carry `vfxRefs` or the user wants VFX, run `pxs-gen rig vfx-bank --out public/vfx/vfx-bank.json` to write the bundled `vfx-bank/1` bank, then copy `<bundle>` to a static directory the app serves (`public/rigs/<charId>/rig.json` or `.pxsrig`; `.pxsrig`, `.json` and `.rig.json` are interchangeable).
   - Hand off to `../pxs-use/SKILL.md` for the full integration workflow: `rig inspect`, `<pxs-rig>` with `definePxsRig()` and TS/JSX types, `mountRig` for plain HTML, React, Next.js and Vue, Node headless `createRigPlayer`, and the game-loop / engine bridges. Install once with `npm install pxs-gen`.
   - `references/integration.md` keeps the static-directory layout and a short per-project checklist for an inline reply; the canonical snippets stay in `../pxs-use/SKILL.md` step 5.

## Decision Rules

- Workspace isolation is absolute: write only under `./.pxs-gen/<char-id>/` inside the user's workspace. Nothing goes to `~/.gemini/config/plugins/` or `/tmp` — the Desktop App Terminal Sandbox and workspace file-access policy block them, and the user could not find the files there.
- `ref1.png` is the single source of identity. Every action sheet is generated against it, and a change to it after the Pilot Gate restarts step 4.
- Raw sheets default to a native transparent RGBA PNG (`backgroundMode: 'alpha'`, no `#FF00FF` or checkerboard) and keep the card grid; `#FF00FF` (`--background magenta`, `backgroundMode: 'magenta'`) is strictly the opaque / Mode B fallback. Fix a sheet by regenerating it, not by editing its pixels.
- The default image channel is `image-generator` (`1K` cap, native transparent RGBA PNG); `gemini-api` (`settings.nb3.cliCommand`) and Mode B (`--background magenta`) are fallbacks. Name the channel that produced `ref1.png`.
- `rig pack` is the default compiler: 24-color zero-ghosting, `composition: 'complete'` + `omitHairLayers: true`. Use `layered` (`pxs-gen extract` + `pxs-gen rig compile`) only when swappable `hairLayers` are requested (`references/advanced-cli-and-layered.md`).
- **Zero-AIGC Base-Body Overlay (`base-dress`):** follow `references/base-body-dress-pipeline.md`:
  1. Never alter the base body (`action.strip`): preserve face, eyes, cheeks, ears, skin shading, stance, and all 14 animations.
  2. Protect eye whites (`y < chinY`) when recoloring torso/shorts `outfit` pixels; anchor gear per frame from `action.sockets`.
  3. Use organic Bezier clumps (`drawOrganicClump`), 1px arcs (`stripLCorners` / `drawPixelPerfectArc`), `pruneOrphanPixels`, and selective outlines (`compositeWithSelectiveOutline`) from `packages/pipeline/src/modular/pixel-craft.ts`; avoid raw triangles or hard ellipses.
  4. Pack as a named `composition: 'complete'` outfit inside `.pxsrig` (base `strip` toggleable) and verify with `pxs-gen preview --bundle ... --out-html ...`.
- Name the system `PXS-Rig` in code, ids and user-facing text.

### Frozen CLI contract

This workflow uses exactly these commands and flags; do not add a flag to any of them.

| Command | Produces |
|---|---|
| `pxs-gen ref --list-profiles` | JSON: all twelve `RIG_PROFILES` with their preset action ids, and species `["cat_chibi", "dog_shiba", "fox_spirit", "teacup_piggy"]` |
| `pxs-gen ref --ref1 --profile <id> [--species <species>] [--background <transparent\|magenta>] --out <dir>` | `prompts.json` (`FACE_BUDGET`-based `ref1` prompt; default `transparent`) and `ref1_pose.png` when a pose template exists |
| `pxs-gen ref --id <actionId> --profile <id> [--dir <dir\|all>] [--species <species>] [--layout <1x2\|1x4\|2x4>] [--background <transparent\|magenta>] --out <dir>` | Grey-model reference card(s) and `prompts.json`; `--dir all` writes `<out>/<DIR>/`; `heroic_128*` writes `ref2_h0.png` + `ref2_h1.png` by default or single `ref2.png` (`320x240` virtual grid, `3200x2400` PNG @ `10x`, `4K`) with `--layout 2x4`; `heroic_256*` writes `ref2_h0..h3.png` (`288x216`, `2880x2160` @ `10x`) by default or `ref2_h0..h1.png` (`512x288`, `4096x2304` @ `8x`, `4K`) with `--layout 1x4` |
| `pxs-gen rig pack --id <charId> --profile <id> --action <spec> [--action <spec> ...] [--outfit-id <id>] [--outfit-label <label>] [--out <rig.json>]` | `pxs-rig-character/1` bundle (`rle-b64/1`) and the summary JSON `{ id, profile, out, bytes, layerCount, actions, directions, maxLeakPct, floatingFootAlerts }` |
| `pxs-gen rig vfx-bank --out <file.json>` | The bundled `vfx-bank/1` JSON written to the target path |
| `pxs-gen modular list [--assets-dir <dir>]` | JSON: built-in recipes (`base_female`, `base_male`), 28 animations, 2 palettes, and body/equipment/VFX part IDs |
| `pxs-gen modular compile --recipe <id\|path.json> [--assets-dir <dir>] [--id <charId>] [--palette <id>] [--actions <a,b,c>] [--outfit-id <id>] [--outfit-label <label>] [--hide-equipment] --out <file.pxsrig>` | `pxs-rig-character/1` bundle (`rle-b64/1`) compiled locally with Zero-AIGC summary JSON |
| `pxs-gen preview --bundle <rig.json> --out-html <file.html> [--vfx <vfx-bank.json>] [--with-default-vfx] [--title <str>]` | One self-contained interactive HTML file |
| `pxs-gen preview --bundle <rig.json> [--dir <dir>] [--port <n>] [--dist <dir>] [--slots-file <path>]` | Local PXS Studio server on `127.0.0.1:4173` with the user rig loaded |

## Evidence

Report the confirmed brief (project type, `profile`, actions, reference image), track evidence, preview path (`pxs_preview_rig`, `pxs_open_studio`, `preview --bundle ... --dir ...`, or `preview.html`), copied bundle and integration file paths (or hand-off to `../pxs-use/SKILL.md`), and render confirmation:

- **Track A (AIGC-Native):** image channel, user approval of `ref1.png`, and `rig pack` summary JSON (`maxLeakPct`, `floatingFootAlerts`, `actions`, `directions`), plus redraw retries.
- **Track B1 (`modular`):** `modular compile` summary JSON (`actions`, `bytes`, `maxLeakPct`, `floatingFootAlerts`).
- **Track B2 (`base-dress`):** outfit ID, `.pxsrig` path, and preview audit.

Errors print canonical JSON `{ code, message, details }` to stderr; exit codes are `0` success, `1` usage, `2` input error, `3` validation failure (`VALIDATION_FAILED`) and `4` other workspace failures.

## References

- `references/advanced-cli-and-layered.md` — incremental `rig pack --base`, `rig stats`/`transcode`, `rig inspect`, gear cutouts, `Z0–Z8` invariants, and the optional `layered` path.
- `references/zero-aigc-modular-pipeline.md` — Track B1 Zero-AIGC `64×64` modular compiler, built-in inventory, `RecipeBundleInput`, ASCII symbols, and anchors.
- `references/base-body-dress-pipeline.md` — Track B2 Zero-AIGC base-body overlay (`base-dress`) pipeline and pixel-perfect organic craft rules.
- `references/integration.md` — static-directory layout, package entry points and post-write checklist.
- Consumer integration: `../pxs-use/SKILL.md` and `../pxs-use/references/game-loop-and-engines.md`.
- Sibling skills: `../pxs-action-create/SKILL.md`, `../pxs-character-export/SKILL.md`.
- Specs inside the pxs-gen repository: `.agents/specs/architecture/nb3-production-workflow.md`, `.agents/specs/architecture/nb3-rig-protocol-and-layers.md`, `.agents/specs/architecture/export-adapters-and-release.md`, `.agents/specs/vfx-layer-protocol.md`.
- Runnable `<pxs-rig>` demo with import map: `examples/rig-canvas2d/index.html`; shipped rigs for comparison: `packages/pipeline/rigs/`.
