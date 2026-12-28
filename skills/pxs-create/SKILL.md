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
- Zero-key default: the AGY built-in `image-generator` (`generate_image`, exposing only `AspectRatio`, `ImageName`, `ImagePaths`, `Prompt`; `1K` cap — `1344x756` at `16:9`, `1152x864` at `4:3`, no `image_size`/`background`/`mime_type` args). **Prompt for a native transparent RGBA PNG (omit `#FF00FF` and checkerboard):** it natively returns a lossless 8-bit RGBA PNG at the requested aspect's `1K` size (`1344x756` at `16:9`, `1152x864` at `4:3`; `backgroundMode: 'alpha'`, zero chroma-key leak, pink/magenta art preserved), whereas `#FF00FF` opaque prompts fall back to lossy RGB JPEG. Prefer `studio_64`, `side_chibi_64`, `cozy_48`, or `chibi_32`; warn before picking `heroic_128` or `heroic_128_iso8` (`~5.25x` pitch on `1x4`, triggers `lowPitchAlert: true`).
- `gemini-api` CLI (`gemini-nano-banana-3` `v1beta`): when available, run `settings.nb3.cliCommand` from `prompts.json` (defaults to `--background transparent` across `ref1`, `part`, and `action`) for lossless `image/png`, `2K`/`4K` (`4K` `4:3` for `heroic_128*` `--layout 2x4`), `--thinking-level` (`medium` for `ref1`, `high` for `action`/`part`), `--input-resolution ultra_high`, and `--previous-interaction-id` for Pilot Gate `ref1` edits.
- Fallback: `#FF00FF` (`--background magenta`) strictly for opaque channels or manual Mode B chat-UI uploads.

## Workflow

Each step ends at a stated criterion; start the next one only when it holds.

1. **Detect the environment and lock the brief.** Done when the project type is detected and the user has confirmed the `profile`, the action list and whether a reference image is supplied, answering only what the prompt left open.
   - Project type, from the project root: `*.vue` files or `vue` in `package.json` → Vue; `.jsx`/`.tsx` or `react` in `package.json` → React; a `package.json` with neither whose entry runs in Node → Node headless; otherwise plain HTML.
   - Run `pxs-gen ref --list-profiles`. Its JSON lists the ten `RIG_PROFILES` with the preset action ids each supports and the quadruped species `["cat_chibi", "dog_shiba", "fox_spirit", "teacup_piggy"]`.
   - Propose the `profile` from the camera the project needs and ask only for what the prompt left open:

     | Need | `profile` | Cell | Canonical directions | Preset actions |
     |---|---|---|---|---|
     | Side-scroller hero | `side_chibi_64` | 64 | `R` (`L` mirrored) | the 14 below + `attack` |
     | Top-down hero | `chibi_32`, `cozy_48`, `studio_64` | 32 / 48 / 64 | `S`, `E`, `N` (`W` mirrored) | `idle`, `walk`, `run` |
     | Isometric 8-direction | `chibi_32_iso8`, `cozy_48_iso8`, `studio_64_iso8` | 32 / 48 / 64 | `S`, `SE`, `E`, `NE`, `N` (`SW`/`W`/`NW` mirrored) | `idle`, `walk`, `run` |
     | Heroic scale | `heroic_128` (top-down), `heroic_128_iso8` (isometric) | 128 | as the two rows above | `idle`, `walk`, `run` |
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
3. **Emit the reference card and pass the Pilot Gate.** Done when the user has approved `ref1.png`.
   - `npx -y @pxs-gen/cli ref --ref1 --profile <id> [--species <species>] [--background <transparent|magenta>] --out ./.pxs-gen/<char-id>/ref1` writes `prompts.json` (`FACE_BUDGET`-based `ref1` prompt; `--background` defaults to `transparent`) and, when the profile or species has a pose template, `ref1_pose.png`. `--species` is accepted only with `quad_pet_64`; any other profile rejects it.
   - Generate the `ref1` portrait with `image-generator`: pass the `ref1` prompt requesting a native transparent RGBA PNG (no `#FF00FF`, no checkerboard), plus `ref1_pose.png` and the user's reference image as references when present. Save the result as `./.pxs-gen/<char-id>/ref1.png`.
   - **Pilot Gate (stop here).** Show the portrait (inline in the Chat Canvas, or its path), ask for approval or edits, and wait. No action sheet is generated before this approval, because every sheet inherits `ref1.png` as its identity and style reference. After an edit, regenerate `ref1.png` (passing `--previous-interaction-id` when using `gemini-api`) and ask again.
4. **Emit action cards and generate the raw sheets.** Done when every approved action has one sheet per canonical direction under `raw/`.
   - Per action: `npx -y @pxs-gen/cli ref --id <actionId> --profile <id> [--dir <dir|all>] [--species <species>] [--layout <1x4|2x4>] [--background <transparent|magenta>] --out ./.pxs-gen/<char-id>/cards` emits the grey-model reference card(s) and `prompts.json`. `--dir all` writes each canonical direction to `cards/<DIR>/`; without it only the default direction is emitted. `--background` defaults to `transparent`.
   - `--species` is accepted only with `quad_pet_64` (which defaults to `dog_shiba`); any other profile rejects it. For `heroic_128` and `heroic_128_iso8`, omitted/`--layout 1x4` emits two cards per direction (`ref2_h0.png`, `ref2_h1.png`) for `1K` compatibility; `--layout 2x4` emits a single `320x240` (`3200x2400` @ `10x`, `80x120` slots, `4:3`, `4K`) `ref2.png` + `prompts.json`.
   - Per card, call `image-generator` (requesting a native transparent RGBA PNG, omitting `#FF00FF` and checkerboard) or run `settings.nb3.cliCommand` via `gemini-api` (defaults to `--background transparent` across `ref1`, `part`, and `action`; `4K` `4:3` for `heroic_128*` `--layout 2x4`), passing the grey-model card, the card's prompt and `ref1.png`. Keep the card's `1x4` or `2x4` grid, pose order and cell size; use `#FF00FF` (`--background magenta`) only for opaque channels or manual Mode B uploads. For `heroic_128` / `heroic_128_iso8`, warn before using `1K` `1x4` outputs (`~5.25x` pitch triggers `lowPitchAlert: true`) and prefer `gemini-api` `--layout 2x4` at `4K`.
   - Save as `raw/<actionId>.png` (single direction), `raw/<actionId>_<DIR>.png` (multi-direction, including `heroic_128*` `2x4`) or `raw/<actionId>_<DIR>_h0.png` / `_h1.png` (`heroic_128*` dual-card `1x4`). The look is already approved, so generate the set as one batch and check quality in step 5.
5. **Compile and check quality.** Done when one `rig pack` run reports zero `floatingFootAlerts` and a `maxLeakPct` within the extraction acceptance threshold.
   - `pxs-gen rig pack --id <charId> --profile <id> --action <spec> [--action <spec> ...] [--outfit-id <id>] [--outfit-label <label>] --out ./.pxs-gen/<char-id>/rig.json`
   - `--outfit-id` defaults to `outfit`, `--outfit-label` defaults to the id, and omitting both leaves the bundle without an outfit.
   - Pass one `--action <spec>` per action and canonical direction. A multi-direction action must supply every canonical direction of the profile; a missing direction fails the run. The four `<spec>` forms (`<ws>` below is `./.pxs-gen/<char-id>/`):

     | Form | Use it for | Example |
     |---|---|---|
     | `<actionId>=<rawPath>` | single-direction `side_chibi_64`; the preset keyframes, taxonomy and `preserveAirLift` load by themselves | `--action walk=<ws>/raw/walk.png` |
     | `<actionId>=<rawPath>@<action.json>` | a `side_chibi_64` action with a custom `pxs-action/1` spec | `--action slash=<ws>/raw/slash.png@<ws>/actions/slash.json` |
     | `<actionId>:<DIR>=<rawPath>` | multi-direction `2x4` profiles and `heroic_128*` `--layout 2x4` single-card cycle | `--action walk:S=<ws>/raw/walk_S.png` |
     | `<actionId>:<DIR>=<h0.png>,<h1.png>` | `heroic_128` and `heroic_128_iso8` dual-card `1x4` cycle | `--action walk:S=<ws>/raw/walk_S_h0.png,<ws>/raw/walk_S_h1.png` |

   - Single-card and dual-card specs cannot be mixed across directions of one action.

   - The output is a `pxs-rig-character/1` bundle with `rle-b64/1` indices, compiled with `baseComposition: 'complete'` and `omitHairLayers: true`: each 24-color outfit carries complete zero-ghosting frames and the bundle reports `composition: 'complete'`.
   - Extraction inside `pxs-gen extract` and `rig pack` auto-detects native transparent RGBA PNGs (`backgroundMode: 'alpha'`) with `#FF00FF` fallback (`backgroundMode: 'magenta'`), tolerates `1px` idle bounce in `floatingFootAlert`, and emits `lowPitchAlert` when native pitch is `< 6.5`.
   - Stdout is the summary JSON `{ id, profile, out, bytes, layerCount, actions, directions, maxLeakPct, floatingFootAlerts }`. Read `maxLeakPct` and `floatingFootAlerts` before anything else.
   - On a failed check, redraw only the sheet behind each floating-foot alert and the sheet that drives `maxLeakPct`, then run `rig pack` again. Each sheet gets at most 2 redraw retries; a sheet that still fails ends the run, and the reply names its `<spec>` and metrics.
   - Use `pxs-gen rig pack --base <existing.rig.json|.pxsrig>` for incremental updates, `pxs-gen rig stats <file>` for codec/layer checks, and `references/advanced-cli-and-layered.md` for `rig transcode` and the optional `layered` (`pxs-gen extract` + `pxs-gen rig compile`) path.
6. **Preview.** Done when the user has the interactive preview open and has seen every action play. Below, `<bundle>` is `./.pxs-gen/<char-id>/rig.json` (Track A) or `./.pxs-gen/<char-id>/<char-id>.pxsrig` (Track B1/B2).
   - Preferred in the AGY Desktop App when the plugin's `studio` MCP server is connected: call `pxs_preview_rig` on `<bundle>` for an inline preview card (**Use in Project**, **Refine…**, **Get Code**; accepts `.json`, `.rig.json` and `.pxsrig`), or `pxs_open_studio` for the Pixel Atelier v2 PXS Studio workbench in the side panel or Global Hub (rig library, live VFX and Socket & Layer Tweak drawers with direct **Save** via `pxs_save_rig_overrides` for workspace rigs, onion skin, inspect overlay, Export PNG & GIF, and **Get Code**). Double-clicking a `.pxsrig` file opens `pxs_view_rig_file`, saving both named `defaultOutfit` (never Base body) and `slotOverrides` via `resources/write`.
   - CLI fallback when no MCP App host is available (unified Pixel Atelier v2 UI built from `packages/studio/`): `pxs-gen preview --bundle <bundle> --out-html ./.pxs-gen/<char-id>/preview.html [--vfx <vfx-bank.json>] [--with-default-vfx] [--title <str>]` writes one self-contained HTML file (embedded Canvas 2D player, bundle and optional VFX bank, no external request); open `preview.html` in the AGY Desktop App Auxiliary Pane. It needs no port or server, so it opens without the sandbox friction a localhost server causes.
   - Live Studio with the user rig loaded: `pxs-gen preview --bundle <bundle> [--dir <dir>] [--port <n>] [--dist <dir>] [--slots-file <path>]` runs on loopback `127.0.0.1` (default port `4173`); `--dir` is scanned for `rig.json`, `*.rig.json` and `*.pxsrig`. Read-only unless `--slots-file` is passed.
   - Controls: action, direction, the 4 LUTs `original`/`ember`/`frost`/`forest`, zoom, play/pause/step, outfit/weapon/headgear toggles and a VFX toggle; the theme follows light/dark.
   - `--with-default-vfx` embeds the bundled `vfx-bank/1`; `--vfx` embeds a bank of the user's choosing; the two are mutually exclusive. `--title` labels the page. The `--out-html` form cannot be mixed with the server flags (`--port`, `--dist`, `--slots-file`, `--dir`).
7. **Hand off integration.** Done when the bundle path is final and the user is pointed at the integration skill.
   - `<bundle>` is `./.pxs-gen/<char-id>/rig.json` (Track A) or `./.pxs-gen/<char-id>/<char-id>.pxsrig` (Track B1/B2). When the actions carry `vfxRefs` or the user wants VFX, run `pxs-gen rig vfx-bank --out public/vfx/vfx-bank.json` to write the bundled `vfx-bank/1` bank, then copy `<bundle>` to a static directory the app serves (`public/rigs/<charId>/rig.json` or `.pxsrig`; `.pxsrig`, `.json` and `.rig.json` are interchangeable).
   - Hand off to `../pxs-use/SKILL.md` for the full integration workflow: `rig inspect`, `<pxs-rig>` with `definePxsRig()` and TS/JSX types, `mountRig` for plain HTML, React, Next.js and Vue, Node headless `createRigPlayer`, and the game-loop / engine bridges. Install once with `npm install pxs-gen`.
   - `references/integration.md` keeps the static-directory layout and a short per-project checklist for an inline reply; the canonical snippets stay in `../pxs-use/SKILL.md` step 5.

## Decision Rules

- Workspace isolation is absolute: write only under `./.pxs-gen/<char-id>/` inside the user's workspace. Nothing goes to `~/.gemini/config/plugins/` or `/tmp` — the Desktop App Terminal Sandbox and workspace file-access policy block them, and the user could not find the files there.
- `ref1.png` is the single source of identity. Every action sheet is generated against it, and a change to it after the Pilot Gate restarts step 4.
- Raw sheets default to a native transparent RGBA PNG (`backgroundMode: 'alpha'`, no `#FF00FF` or checkerboard) and keep the card grid; `#FF00FF` (`--background magenta`, `backgroundMode: 'magenta'`) is strictly the opaque / Mode B fallback. Fix a sheet by regenerating it, not by editing its pixels.
- The default image channel is `image-generator` (`1K` cap, native transparent RGBA PNG via prompt; prefer `studio_64`, `side_chibi_64`, `cozy_48`, or `chibi_32`; warn on `heroic_128*` due to `~5.25x` pitch on `1x4`); when available, `gemini-api` uses `settings.nb3` in `prompts.json` (`cliCommand` defaults to `--background transparent` across `ref1`/`part`/`action`, lossless PNG, `4K` `4:3` for `heroic_128*` `--layout 2x4`, `--previous-interaction-id` for `ref1` edits); Mode B is the final fallback. Name the channel that produced `ref1.png` in the reply.
- `rig pack` is the default compiler: 24-color zero-ghosting, `composition: 'complete'` + `omitHairLayers: true`. Take the `layered` path (`pxs-gen extract` + `pxs-gen rig compile`, `hairLayers`) only when the user asks for swappable hair layers, and read `references/advanced-cli-and-layered.md` first.
- **Zero-AIGC Base-Body Overlay Pipeline (`base-dress`, fixed pipeline):** When the user wants a zero-image-generation character built on a shipped base body (e.g., `side_chibi_64_mvp` 64×64 Q-version, 14 actions / 56 frames), follow `references/base-body-dress-pipeline.md`:
  1. **Never alter the original base body (`action.strip`)** — preserve the original face, eyes, cheeks, ears, skin shading, 3/4 stance, and all 14 animations verbatim.
  2. **Protect eye whites (`y < chinY`)** when recoloring torso/shorts `outfit` pixels into undersuits, and anchor hair/headgear (`head_top`), chestplate/pauldrons (`back` + torso `outfit` bbox), gauntlets (`hand_R`/`hand_L`), greaves (lower-leg `skin` mask), and strike VFX (`hand_R`) per frame from `action.sockets`.
  3. **Strict Pixel-Perfect Organic Styling Constraints:** Never build hair, bangs, wings, capes, or curved armor by pasting raw sharp triangles or hard geometric ellipses. Use continuous tapered Bezier clumps (`drawOrganicClump`), 1px pixel-perfect arcs with L-corner removal (`stripLCorners` / `drawPixelPerfectArc`), smooth monotonic step-progression (zero jaggies), cohesive cluster shading (`pruneOrphanPixels`), and 1px selective colored outer outlines (`compositeWithSelectiveOutline`) from `packages/pipeline/src/modular/pixel-craft.ts`.
  4. Pack as a named `composition: 'complete'` outfit inside `.pxsrig` (keeping the untouched base `strip` toggleable) and verify via `pxs-gen preview --bundle ... --out-html ...`.
- Name the system `PXS-Rig` in code, ids and user-facing text.

### Frozen CLI contract

This workflow uses exactly these commands and flags; do not add a flag to any of them.

| Command | Produces |
|---|---|
| `pxs-gen ref --list-profiles` | JSON: all ten `RIG_PROFILES` with their preset action ids, and species `["cat_chibi", "dog_shiba", "fox_spirit", "teacup_piggy"]` |
| `pxs-gen ref --ref1 --profile <id> [--species <species>] [--background <transparent\|magenta>] --out <dir>` | `prompts.json` (`FACE_BUDGET`-based `ref1` prompt; default `transparent`) and `ref1_pose.png` when a pose template exists |
| `pxs-gen ref --id <actionId> --profile <id> [--dir <dir\|all>] [--species <species>] [--layout <1x4\|2x4>] [--background <transparent\|magenta>] --out <dir>` | Grey-model reference card(s) and `prompts.json`; `--dir all` writes `<out>/<DIR>/`; `heroic_128*` writes `ref2_h0.png` + `ref2_h1.png` by default or single `ref2.png` (`320x240` virtual grid, `3200x2400` PNG @ `10x`, `4K`) with `--layout 2x4` |
| `pxs-gen rig pack --id <charId> --profile <id> --action <spec> [--action <spec> ...] [--outfit-id <id>] [--outfit-label <label>] [--out <rig.json>]` | `pxs-rig-character/1` bundle (`rle-b64/1`) and the summary JSON `{ id, profile, out, bytes, layerCount, actions, directions, maxLeakPct, floatingFootAlerts }` |
| `pxs-gen rig vfx-bank --out <file.json>` | The bundled `vfx-bank/1` JSON written to the target path |
| `pxs-gen modular list [--assets-dir <dir>]` | JSON: built-in recipes (`base_female`, `base_male`), 28 animations, 2 palettes, and body/equipment/VFX part IDs |
| `pxs-gen modular compile --recipe <id\|path.json> [--assets-dir <dir>] [--id <charId>] [--palette <id>] [--actions <a,b,c>] [--outfit-id <id>] [--outfit-label <label>] [--hide-equipment] --out <file.pxsrig>` | `pxs-rig-character/1` bundle (`rle-b64/1`) compiled locally with Zero-AIGC summary JSON |
| `pxs-gen preview --bundle <rig.json> --out-html <file.html> [--vfx <vfx-bank.json>] [--with-default-vfx] [--title <str>]` | One self-contained interactive HTML file |
| `pxs-gen preview --bundle <rig.json> [--dir <dir>] [--port <n>] [--dist <dir>] [--slots-file <path>]` | Local PXS Studio server on `127.0.0.1:4173` with the user rig loaded |

## Evidence

The final reply reports: the confirmed brief (project type, `profile`, actions, reference image); the image channel and the user's approval of `ref1.png`; the `rig pack` summary JSON with `maxLeakPct`, `floatingFootAlerts`, `actions` and `directions`, plus every redraw retry; the preview path used (MCP App card or Studio, `preview --bundle ... --dir ...`, or the `preview.html` file); and the paths of the copied bundle and the written integration files (or the hand-off to `../pxs-use/SKILL.md`), with confirmation that the page renders the character.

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
