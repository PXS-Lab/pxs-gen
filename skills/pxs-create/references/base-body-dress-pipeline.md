# Base-Body Overlay Pipeline (`base-dress`) & Pixel-Perfect Craft Constraints

Use this fixed production pipeline whenever creating a **Zero-AIGC, non-destructive character outfit** on top of an existing built-in PXS-Rig bare base body (default: `packages/pipeline/rigs/side_chibi_64_mvp/rig.json`, 64×64 Q-version, 14 actions / 56 frames).

---

## 1. Fixed Production Pipeline (`base-dress`)

### Step 1 — Lock the Untouched Original Base Rig
- Start from a shipped bare base rig (`packages/pipeline/rigs/side_chibi_64_mvp/rig.json` or any `pxs-gen rig starter`).
- **Hard invariant:** NEVER redraw, reshape, or overwrite the original base body's face, eyes, cheeks, ears, skin shading, 3/4 side stance, or animation timing. Keep `action.strip` (the bare base body) intact inside the `.pxsrig` bundle so users can toggle between the original base body and the dressed outfit in `preview.html`.

### Step 2 — Head-Safe Masking & Undercloth Recoloring
- Read per-frame `sockets` from `action.sockets[frameIndex].sockets` (`head_top`, `back`, `hand_R`, `hand_L`, `weapon_float`).
- Compute `chinY = Math.max(28, Math.round(head_top.y) + 27)` for `side_chibi_64`.
- **Eye-white protection:** Pixels with `y < chinY` that share the `outfit` palette group (white specular catchlights in the eyes) MUST be preserved as pure white/ink — NEVER recolored as clothing and NEVER included in torso bounding-box scans.
- Recolor torso/shorts `outfit` pixels (`y >= chinY`) into the character's undersuit ramp, preserving 100% of the base body's original fold luminance and motion.
- Recolor lower-leg/foot `skin` pixels (`y >= kneeY`) into boots/greaves directly on the base mask so footwear tracks every walk, run, jump, roll, and attack frame with 0px drift.

### Step 3 — Per-Frame Socket-Anchored Equipment & VFX Layers
- **Hair & Headgear:** Anchor strictly to `head_top` `(hx, hy)` per frame. Keep bangs above `hy + 14` so the original eyes (`hy + 15 .. hy + 20`) remain 100% unobstructed.
- **Chestplate, Pauldrons & Belt:** Fit directly to the 3/4 side-facing torso `outfit` bounding box (`y >= chinY`) and `back` socket so the near shoulder is slightly wider and the far shoulder is foreshortened, matching the base rig's `72°` yaw.
- **Gauntlets / Bracers / Handhelds:** Anchor directly to `hand_R` and `hand_L` per frame.
- **Attack VFX:** Paint on top of the outline pass on strike frames (e.g., `attack_unarmed` frames 1–2) anchored ahead of `hand_R`, with no dark outline around glowing VFX.

### Step 4 — Compile into `.pxsrig` & Preview
- Pack the dressed 64×64 frames into `action.outfits.<outfitId>` using a unified 24-color palette (retaining the exact original skin/eye/outline RGBs), `rle-b64/1` codec, and 4 LUTs (`original`, `ember`, `frost`, `forest`).
- Register `<outfitId>` in `rig.outfits` with `composition: "complete"` and set `rig.defaultOutfit = "<outfitId>"`.
- Build playable preview via `pxs-gen preview --bundle <out.pxsrig> --out-html <preview.html>` and visually audit idle, walk, and attack frames before hand-off.

---

## 2. Pixel-Perfect Silhouette & Styling Constraints (造型语言约束)

Every custom equipment, hair, wing, armor, and cloth layer drawn on the base body MUST obey these five craft rules:

1. **No Raw Geometric Primitive Pasting (严禁生硬几何结构拼接)**
   - NEVER construct hair, bangs, wings, capes, or curved armor by stamping raw sharp triangles, unblended ellipses, or rigid polygons together.
   - Use smooth quadratic/cubic Bezier tapered clumps (`drawOrganicClump` in `packages/pipeline/src/modular/pixel-craft.ts`) so silhouettes flow as continuous, natural forms rather than pasted geometric stickers.

2. **Pixel-Perfect Continuous Lines & Zero L-Corners (连贯单像素线条，去除 L 角)**
   - Every 1px curved edge, hair tip, wing feather, or trim line MUST pass through `stripLCorners` / `drawPixelPerfectArc` so diagonal strokes never form redundant L-shaped double-pixel stairsteps.

3. **Monotonic Step-Progression (平滑步进曲线，消除锯齿 Jaggies)**
   - Curved contours must transition in smooth monotonic run lengths (e.g. `4-3-2-1-1` or `1-1-2-3`). Reject erratic jagged steps (e.g. `3-1-2-1`) on hair crowns, bangs, pauldrons, and tiaras.

4. **Organic Hair Clumps & Skull-Hugging Flow (有机发簇与顺势贴合)**
   - Model hair as 3–5 cohesive flowing clumps radiating from the crown whorl and hugging the original `side_chibi_64` skull curvature, tapering smoothly to crisp 1px tips.
   - Group forehead bangs into natural curved locks that frame the brow without cutting horizontally like a ruler or touching the eye pixels.

5. **Cluster Shading, Selective Outlines & Clean Anti-Aliasing (团块着色 + 选择性描边)**
   - Keep every color tone in cohesive connected pixel clusters; run `pruneOrphanPixels` to remove isolated 1px noise speckles.
   - Apply a 1px colored selective outline (`compositeWithSelectiveOutline`) ONLY on transparent pixels touching newly added overlay layers—never double-thickening or darkening the untouched original base silhouette.
   - Use intermediate ramp tones at high-contrast material junctions (e.g., hair highlight halo, silver armor specular rim) for soft internal pixel transitions that match `side_chibi_64_mvp`'s hand-crafted finish.
