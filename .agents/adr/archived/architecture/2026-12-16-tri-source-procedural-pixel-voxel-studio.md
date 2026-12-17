# ADR: Tri-source procedural pixel/voxel aesthetic studio

Status: implemented — craft/import, multi-tier flagship templates, structural bakery, motion/VFX, aseprite bridge and skill/showcase shipped across iter-5 layers s1–s7
Date: 2026-12-16
Archived: 2026-12-17 — superseded by pixel-only fixed 64x64 humanoid convergence
Superseded-by: .agents/adr/implemented/architecture/2026-12-17-pixel-only-fixed-64x64-humanoid-convergence.md

## Problem

The original authoring toolchain topped out at a `16×16` `starter-humanoid` ASCII sprite with four flat-shaded slots and no outline, motion arcs or resolution tiers, forcing creators and agents to hand-author chunky toy sprites. Raising the visual ceiling to indie-game-shippable pixel/voxel characters while keeping semantic `pxs-gen/1.0` bundles, runtime recoloring/equipment/anchor contracts, and a zero-DOM dependency-free core required choosing which rendering approach actually produces top-tier pixel art at `48/72/128/256`.

## Decision

Use a tri-source creation model with flagship ordering:

1. **Multi-tier flagship layered templates** (`pro-vanguard-{48,72,128,256}`, 13 slots, authored native pixels, `sel_out_unified`, 5-tier hue-shifted ramps, dynamic poses + slash VFX, runtime recolor/equipment swap) as the primary hero asset path.
2. **Concept-to-semantic pixel import** (`@pxs-gen/craft` + `import-png --mode concept --color-mode adaptive`): MIT two-stage pixel-grid restoration, contrast-aware downscale to target tier, CIELAB 5-tier quantization preserving source color clusters tagged with nearest semantic `(slot, shade)`, 1px Sel-Out / L-corner / orphan normalization and mandatory craft gates. `faceGuard` defaults to `none` at every tier; the naive bounding-box face template was rejected visually.
3. **Parametric structural bakery** (`@pxs-gen/bakery`): deterministic semantic-voxel/SDF rig + 4-direction orthographic pose rasterizer emitting clean cel-band `vox-3d` multi-pose parts, `composeProceduralMotion` secondary lag/integer arcs, `slashArc` VFX parts and hitstop/shake events — explicitly a **structural under-drawing / drafting base**, not the final hero pixel renderer. Parametric voxel-normal baking as a primary hero renderer was killed after Checkpoint 1 (static capsule pose, procedural speckle noise at 128/256, worse than 2D concept/crafted art). Bakery craft gates cover sequence/static checks; non-canonical tier detail gaps are residual I-000035; secondary-lag silhouette L-corners are residual I-000041.
4. **MIT-native `.aseprite` round-trip bridge** (`@pxs-gen/craft` binary core + workspace/CLI/MCP) for lossless external pixel-art toolchain interop.
5. **Skill & showcase refresh**: `skills/pxs-character-gen/SKILL.md` around six-pillar grammar, tier choice, flagship workflow and mandatory craft QA gates; four MIT examples + seven Git LFS showcase assets + bilingual READMEs; showcase-report schema `pxs-gen/showcase-report/1`; independent blind rating `4.51/5.0` on revised Checkpoint 2 assets.

Git LFS is restricted to binary PNG/VOX assets; template JSON stays plain Git and is compacted (omit inline parts, crop part canvases with 1px outline padding and base-anchor shift, omit redundant variants with verified pixel identity: 74.4 MB → 7.88 MB, compiled frames bit-for-bit identical).

Resolution tiers are `48×48` (min), `72×72`, `128×128`, `256×256` (max). Scaling ratios are evaluated against the normative 48 `TIER_DETAIL` table minimums (D23), because bounded detail metrics (e.g. `headShadePairs` ~40-pair ceiling) saturate and cannot support unbounded relative ratios.

## Alternatives considered

- **Keep `16×16` starter-humanoid as the primary authoring path**: rejected — cannot express readable faces, drapery, trim or multi-slot staging; user goal explicitly required 48–256 tiers.
- **Use POC A parametric voxel-normal baking as the flagship renderer**: rejected after Killing Experiment/Checkpoint 1 (static Playmobil pose, 3D-plastic/speckle artifacts at high tiers, craft failures; lost blind test badly to 2D concept/crafted art). Retained only as deterministic structural under-drawing/multi-pose rig.
- **Rely on PixelAlchemist or GPL/CC-BY-SA workflows**: rejected — strict MIT license hygiene; zero third-party restricted code/assets.
- **Put template JSON in Git LFS**: rejected by owner D21 — breaks clone/tests for users without git-lfs, burns LFS quota, blinds review bots. Compaction + owner size exception D22 instead.
- **Keep semantic `FACE_TEMPLATE_48` stamping via `--face-guard semantic`**: visually rejected at Checkpoint 1 (wiped hair/helmet/chin outlines); `faceGuard: none` chosen for all tiers.
- **Block on strict per-frame lag-spec craft at every tier**: adjudicated D24 — base+VFX composition must pass craft gates; lag-induced silhouette corner junctions tracked as residual rather than relaxing thresholds.

## Consequences

- Two flagship aesthetic paths (authored templates and adaptive concept import) pass 100% craft gates across all four tiers; concept import default `colorMode: 'adaptive'` preserves richer source palettes than strict `palette`.
- `@pxs-gen/craft` and `@pxs-gen/bakery` become new package layers with zero impact on the four core subpaths' zero-DOM/dependency-free/deterministic contracts.
- Template packs are 7.88 MB plain JSON (owner size exception D22 for the 101k compacted grid lines; code/test diff 2,251 lines); future templates should follow D21 compaction from the start.
- Residual debt captured as store issues: bakery structural refinements (I-000035), secondary-lag silhouette cleanup (I-000041), aseprite edge parities (I-000039), showcase helper/doc polish (I-000042), plus per-layer bot may-fix issues I-000028–I-000040.
- Public `skills/pxs-character-gen` workflow now mandates craft audits (`outer2pxPct <= 5%`, `lCornerDoubles == 0`, `orphanColorPct <= 2%`, `flatBlobPct <= 35%`, `>= 3` shades per primary material, non-static frame-delta) and documents all CLI/MCP surfaces.
- Independent blind rating of revised showcase assets scored 4.51/5.0 (owner Checkpoint 2 approval D25), versus baseline `starter-humanoid`/Starlight Scout quality; craft-gate pass rate 100% on showcase examples; template 128 bake under 5s.
