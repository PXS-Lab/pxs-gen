---
version: 0.1.0
name: Pixel Atelier
description: Pixel Atelier is the calm, precise design system for the PXS Studio MCP App inside Antigravity Desktop. This is the Light theme; the Dark theme uses the same token names with different values and lives at /DESIGN.dark.md.

colors:
  # Semantic tokens are the contract the implementation maps to CSS custom properties (--canvas, --ink, ...).
  # Alpha tokens are 8-digit hex; the inline comment keeps the prototype's rgba() spelling.
  canvas: #f6f5f2
  shell: #ffffff
  surface: #efede8
  surface-hover: #e6e3dc
  surface-active: #dcd8cf
  line: #14161c17  # p1 rgba(20, 22, 28, 0.09)
  line-strong: #14161c29  # p1 rgba(20, 22, 28, 0.16)
  ink: #17191f
  ink-2: #5c6370
  ink-3: #7d8492
  accent: #b87014
  accent-hover: #9c5c0c
  accent-soft: #b870141a  # p1 rgba(184, 112, 20, 0.10)
  accent-ring: #b870145c  # p1 rgba(184, 112, 20, 0.36)
  on-accent: #ffffff
  ok: #267c4b
  ok-soft: #267c4b1a  # p1 rgba(38, 124, 75, 0.10)
  warn: #b87014
  warn-soft: #b870141a  # p1 rgba(184, 112, 20, 0.10)
  danger: #c0392b
  danger-soft: #c0392b17  # p1 rgba(192, 57, 43, 0.09)

  # Floating layer: translucent corner pills, capsules and Appearance panel that sit on the stage.
  float-bg: #ffffffdb  # p1 rgba(255, 255, 255, 0.86)
  float-line: #14161c1f  # p1 rgba(20, 22, 28, 0.12)
  float-ink: #17191f

  # Review overlay & onion skin tokens (Wave 16 Spatial Canvas Atelier v2).
  onion-prev: #0284c7  # p1 cold cyan previous frame
  onion-next: #d97706  # p1 warm amber next frame
  inspect-cyan: #0284c7  # p1 socket crosshair & leader cyan
  inspect-gold: #b87014  # p1 socket crosshair & leader gold

  # 1px unified outline presets (OD-001 Q3). outline-auto adapts per active backdrop
  # (#231a10 on paper, #090b10 on darkroom/alpha); charcoal, umber and chalk are
  # user-selected physical presets and share values across Light and Dark.
  outline-auto: #231a10
  outline-charcoal: #1c1f26
  outline-umber: #3b2616
  outline-chalk: #f1efe9

  # Stage materials. These are physical backdrops the user switches by hand, so they keep
  # the same values in DESIGN.dark.md; only alpha-a / alpha-b follow the theme.
  darkroom-center: #222735
  darkroom-mid: #141720
  darkroom-edge: #0c0e13
  darkroom-horizon: #ffffff38  # p1 rgba(255, 255, 255, 0.22)
  paper-base: #ebe1cd
  paper-center: #f4ecdc
  paper-mid: #e4d6bd
  paper-edge: #d8c7aa
  paper-grid: #5c432224  # p1 rgba(92, 67, 34, 0.14)
  paper-horizon: #5c43225c  # p1 rgba(92, 67, 34, 0.36)
  alpha-a: #f0eee9
  alpha-b: #dedad1

  # Scale-step aliases required by the mstar-design-md naming contract. Each equals the
  # semantic token it names; no colour exists only here.
  background-100: #ffffff
  background-200: #efede8
  background-300: #e6e3dc
  gray-1000: #17191f
  gray-900: #5c6370
  amber-700: #b87014
  red-700: #c0392b
  # No gray, gray-alpha or accent scale is derived beyond these aliases, and there is no
  # purple token: the confirmed prototype defines only the semantic colours above, and the
  # goal contract bans purple tones (F3). Inventing steps here would make this file a
  # second design source instead of a summary of the prototype.

typography:
  heading-15:
    fontFamily: ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif
    fontSize: 15px
    fontWeight: 600
    lineHeight: 1.45
    letterSpacing: 0
  heading-14:
    fontFamily: ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.45
    letterSpacing: -0.01em
  heading-11:
    fontFamily: ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif
    fontSize: 11px
    fontWeight: 600
    lineHeight: 1.45
    letterSpacing: 0
  copy-13:
    fontFamily: ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif
    fontSize: 13px
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: 0
  copy-12:
    fontFamily: ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: 0
  label-12:
    fontFamily: ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif
    fontSize: 12px
    fontWeight: 500
    lineHeight: 1.3
    letterSpacing: 0
  label-11:
    fontFamily: ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif
    fontSize: 11px
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: 0
  button-12:
    fontFamily: ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif
    fontSize: 12px
    fontWeight: 500
    lineHeight: 1.45
    letterSpacing: 0
  button-12-strong:
    fontFamily: ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif
    fontSize: 12px
    fontWeight: 600
    lineHeight: 1.45
    letterSpacing: 0
  copy-mono-12:
    fontFamily: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace
    fontSize: 11.5px
    lineHeight: 1.55
    fontWeight: 400
    letterSpacing: 0
  label-mono-10:
    fontFamily: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace
    fontSize: 10.5px
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: 0

spacing:
  base: 4px
  1: 4px
  2: 8px
  3: 12px
  4: 16px
  5: 20px

rounded:
  xs: 4px
  sm: 6px
  md: 8px
  lg: 12px
  pill: 999px

components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.on-accent}"
    typography: "{typography.button-12-strong}"
    rounded: "{rounded.sm}"
    padding: 0 12px
    height: 30px
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.button-12}"
    rounded: "{rounded.sm}"
    padding: 0 12px
    height: 30px
    borderColor: "{colors.line}"
  button-ghost:
    backgroundColor: transparent
    textColor: "{colors.ink-2}"
    typography: "{typography.button-12}"
    rounded: "{rounded.sm}"
    padding: 0 12px
    height: 30px
  button-accent-outline:
    backgroundColor: "{colors.accent-soft}"
    textColor: "{colors.accent}"
    typography: "{typography.button-12}"
    rounded: "{rounded.sm}"
    padding: 0 12px
    height: 30px
    borderColor: "{colors.accent-ring}"
  button-small:
    typography: "{typography.button-12}"
    rounded: "{rounded.sm}"
    padding: 0 8px
    height: 26px
  input:
    backgroundColor: "{colors.shell}"
    textColor: "{colors.ink}"
    typography: "{typography.copy-12}"
    rounded: "{rounded.sm}"
    padding: 0 8px
    height: 30px
    borderColor: "{colors.line}"
  pill-toggle:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink-2}"
    typography: "{typography.label-11}"
    rounded: "{rounded.pill}"
    padding: 0 8px
    height: 28px
    borderColor: transparent
  picker-button:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.button-12}"
    rounded: "{rounded.sm}"
    padding: 0 8px
    height: 28px
    borderColor: "{colors.line}"
  popover:
    backgroundColor: "{colors.shell}"
    rounded: "{rounded.lg}"
    borderColor: "{colors.line-strong}"
  menu-item:
    backgroundColor: transparent
    textColor: "{colors.ink}"
    typography: "{typography.copy-12}"
    rounded: "{rounded.xs}"
    padding: 4px 8px
  code-block:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.copy-mono-12}"
    rounded: "{rounded.md}"
    padding: 12px
    borderColor: "{colors.line}"
  conflict-banner:
    backgroundColor: "{colors.danger-soft}"
    textColor: "{colors.ink}"
    typography: "{typography.copy-12}"
    padding: 12px
    borderColor: "{colors.danger}"
  toast:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.canvas}"
    typography: "{typography.button-12}"
    rounded: "{rounded.pill}"
    padding: 8px 12px
  rail-button:
    backgroundColor: transparent
    textColor: "{colors.ink-2}"
    rounded: "{rounded.sm}"
    padding: 0px
    height: 30px
    borderColor: transparent
  float-capsule:
    backgroundColor: "{colors.float-bg}"
    textColor: "{colors.float-ink}"
    typography: "{typography.label-11}"
    rounded: "{rounded.pill}"
    padding: 0 8px
    height: 28px
    borderColor: "{colors.float-line}"
  drawer:
    backgroundColor: "{colors.shell}"
    textColor: "{colors.ink}"
    borderColor: "{colors.line}"
---

<!-- COMPLETENESS_LEVEL: 1 — last audited 2026-12-25 (Wave 16 Spatial Canvas Atelier v2 / p1) -->
<!-- Level 2 (Standard) is not reachable without inventing values. Its frontmatter items
     need a ten-step gray scale, a gray-alpha scale and blue/green/teal/purple/pink accent
     scales (the confirmed prototype p1 defines none of them, and purple is banned by the
     goal contract, F3), plus a nine-step spacing scale and a `full` radius (the prototype
     declares five spacing steps and `pill`). The body carries every Level 3 section;
     `mstar lint --type design-md` cannot certify them because it passes no body checklist. -->

# Pixel Atelier

## Overview

Pixel Atelier is the design system of PXS Studio, the MCP App that previews, inspects and integrates PXS-Rig pixel characters inside Antigravity Desktop. Its audience is creators and developers judging a sprite — silhouette, motion, palette — at a glance.

The aesthetic is a calm, precise pixel drafting room: flat tonal steps and a single hairline divide regions, so the eye stays on the character and on the three switchable stage backdrops. Nothing is nested in a card inside a card. Accent is one warm atelier brass, never purple.

All concrete token values live in the YAML frontmatter above (colors, typography, spacing, rounded, components). The sections below explain usage rules, design intent, and agent guidance.

This is the Light theme. The Dark theme uses the same token names with different values and lives at /DESIGN.dark.md. Dark is the default (`darkroom` backdrop); Light is the warm-paper drafting studio.

This document is a summary of the owner-confirmed prototypes (`p1` Wave 15 Pixel Atelier and `p1` Wave 16 Spatial Canvas Atelier v2, recorded under OD-001), not a second source. Where the prototype is silent the decision and its reason are recorded here.

## Colors

Token values are defined in the frontmatter `colors:` map. The semantic names are the contract; consumers reference them by name and map them one-to-one to CSS custom properties of the same name (`--canvas`, `--ink-2`, `--accent-soft`, …).

| Token | Role |
|-------|------|
| `canvas` | Outer canvas behind the shell, and the code-block background |
| `shell` | Workbench surface; the background of inputs |
| `surface` | Control fill, popover slot, static label, secondary button |
| `surface-hover` | Hover fill of controls |
| `surface-active` | Hover fill of the compact direction cells (compass, direction pills) |
| `line` | The single hairline that separates regions |
| `line-strong` | Hovered border and the one-pixel ring of a popover |
| `ink` / `ink-2` / `ink-3` | Primary text and titles / secondary text and unselected controls / de-emphasised metadata (file name, size) |
| `accent` | Primary call to action, current frame, active state; the focus ring |
| `accent-hover` | Primary button hover |
| `accent-soft` | Selected row and the fill of the accent-outline button |
| `accent-ring` | Soft accent border of a pressed or accent-outlined control |
| `on-accent` | Text on the accent fill |
| `ok` / `ok-soft`, `warn` / `warn-soft`, `danger` / `danger-soft` | Success, warning and destructive feedback with their tinted fills. `warn` shares the accent hue by prototype decision; never use `warn` where the brass accent alone already means "selected" |
| `float-bg` / `float-line` / `float-ink` | Translucent glass corner pills, scene capsule, Appearance panel and transport overlays that float on a stage |
| `onion-prev` / `onion-next` | Onion skin tint colours for the previous frame (cold cyan) and next frame (warm amber), rendered as real frame composites behind the active frame |
| `inspect-cyan` / `inspect-gold` | Review overlay crosshair and outer leader-line capsule label accents for sprite sockets |
| `outline-auto` / `outline-charcoal` / `outline-umber` / `outline-chalk` | 1px unified outline presets (OD-001 Q3): `outline-auto` defaults to an adaptive dark stroke per backdrop (`#090b10` on `darkroom`/`alpha`, `#231a10` on `paper`); `charcoal`, `umber` and `chalk` are physical user-selected presets shared across Light and Dark |
| `alpha-a` / `alpha-b` | The two checker squares of the alpha backdrop; they follow the theme |

Rules:

- Roughly 90% of any view is neutral (`canvas`, `shell`, `surface`, `ink`); accent covers about 10% and marks only the primary action or the one key value on the view.
- Zero purple. There is no purple token and no lavender value anywhere in either theme file. A new colour must come from the prototype first.
- No gradient outside the stage backdrops. No saturated fills, no neon, no decorative stacked shadows.
- The `background-*`, `gray-*`, `amber-700` and `red-700` keys are scale-step aliases of the semantic tokens with the same value. Use the semantic name in implementation; the aliases exist so tools that read the scale-step convention resolve the same colours.
- State never relies on colour alone: pair it with an icon, a dot or a text label.

### Stage backdrops

Every host view shares three backdrop materials, switched instantly by the corner control or by `B`:

| Material | Default in | Composition |
|----------|------------|-------------|
| `darkroom` | Dark | Radial spotlight: `darkroom-center` at 50% 48%, through `darkroom-mid` at 55%, to `darkroom-edge` at 100%. A soft 1px horizon (`darkroom-horizon`) fades out toward both ends |
| `paper` | Light | `paper-base` under a radial wash from `paper-center` at 50% 46% through `paper-mid` at 72% to `paper-edge` at 100%, a `paper-grid` dot every 12px, and a dashed `paper-horizon` line |
| `alpha` | never | `alpha-a` under an 8px checkerboard of `alpha-b` (16px repeat); no horizon line |

The sprite's boots or paws sit on the horizon. A manual switch is pinned for the session and survives theme changes until the user switches again.

## Typography

Token values are defined in the frontmatter `typography:` map. Token naming is `{role}-{size}`, where the role is `heading`, `label`, `copy` or `button` and the size is the approximate pixel size. One system sans stack serves Chinese and English with zero external font requests; no web font is ever loaded.

- **Headings**: `heading-15` for empty-state titles, `heading-14` for view, header and popover titles, `heading-11` for group labels in the library and in grouped menus.
- **Copy**: `copy-13` is the body default; `copy-12` is compact body text — menu items, spec labels, banner copy, empty-state description.
- **Labels**: `label-12` for single-line list item names; `label-11` for small control labels (palette buttons, intent chips, code meta line).
- **Buttons**: `button-12` for every button; `button-12-strong` only for the primary button.
- **Monospace**: `copy-mono-12` for code snippets, file names and spec values; `label-mono-10` for frame counts. Every monospace token is rendered with `font-variant-numeric: tabular-nums`.

Rules:

- Monospace is reserved for code, file names, frame counts and `Details` spec values. Everything else is sans.
- Half-pixel sizes in the prototype fold into the neighbouring whole-pixel role (`popover-title` into `heading-14`, the 12.5px description into `copy-12`, the 11.5px pills into `label-11`); the two monospace sizes keep the prototype's values because each is the only size for its role.
- The compass and direction pills are the one exception to the token scale: they use the monospace family at the prototype's micro sizes (8px compass cells, 10px direction pills, weight 600, tightened tracking) because the cells are 20×18px. Do not reuse those sizes elsewhere.
- Two font weights per view at most (400 and one of 500 / 600).
- Code identifiers and technical parameters are wrapped with `translate="no"` so the bilingual switch never touches them.

## Spacing & Layout

Token values are defined in the frontmatter `spacing:` and `rounded:` maps.

### Spacing scale

Everything sits on the 4px grid declared by `spacing.base`. A value that is not a whole multiple of it is a defect; the prototype's 6, 10 and 14px paddings round to the nearest step when implemented.

Keep a three-step rhythm:

- 4px inside a group (icon and text, dot and label, frame pips)
- 8–12px between related controls in one row
- 16–20px between regions and around a stage

### Host view layout

The MCP App renders in four host surfaces across five reference container widths. Their widths are the only breakpoints; there are no media-query breakpoints inside a view.

| View | Container | Layout | Stage / Canvas contract |
|------|-----------|--------|-------------------------|
| `global` (Global Hub) | `1240×760` | Workspace-independent hub: top brand bar (`0.1.0-rc.3`, zero-workspace note), 5-column skill quick cards, 5-column 19-VFX live grid, 4-column 8-starter-template grid, shared reference (14 action categories + 4 RGB LUT strips) | No project list, no project editor stage; fully usable at `cwd=/tmp` |
| `aux_pane` (wide) | `760×760` | Spatial Canvas Workbench: top-left glass Appearance panel (auto-collapses to capsule when a right drawer opens, OD-001 Q2), top-right scene capsule (`3` backdrops + `1×–6×` zoom), bottom-left stacked Action + 8-way compass directly above transport bar, `40px` right vertical tool rail + mutually exclusive `248px` docked drawer | Integer zoom cap `1×–6×` (scroll wheel + double-click auto-fit); zero sprite occlusion |
| `aux_pane` (narrow) | `480×760` | Same Spatial Canvas Workbench; `< 520px` width auto-collapses the top-left Appearance panel to a compact capsule; right drawer floats at `252px` wide anchored at `right: 40px` over the stage | Integer zoom cap `1×–6×`; zero horizontal overflow |
| `inline` | `420px` wide | Pure preview-first card (`420×346` outer / `344px` inner): `36px` header (friendly name + action switcher capsule + understated `Get Code`), `264px` dominant stage (hover/focus-enhanced `Play/Pause` + `Flip` capsule, single-button backdrop cycle, `frame i/n` badge), `44px` dual-button footer (`Use in Project` + `Refine…` anchored upward) | `<= 6` visible primary controls, `>= 74%` stage height share (`76.7%` in `p1`, default `3×`), `scrollHeight === clientHeight` zero overflow |
| `file` (`.pxsrig`) | `720×760` | Spatial Canvas Workbench (same HUD, `40px` tool rail and drawers as `aux_pane`) plus bottom smart dirty-state default-outfit save bar (R2-1 protected), read-only host note, or disk conflict `Reload File` banner | Integer zoom cap `1×–6×`; same rail & drawer rules as `aux_pane` |

- **Spatial Canvas HUD & Drawer Geometry (`aux_pane` & `file`)**:
  - **Zoom cap**: strictly `1×–6×` integer scale (replacing Wave 15's `8×` ceiling). Double-click the stage to auto-fit within the unobstructed viewport; scroll wheel steps integer zoom within `[1, 6]`.
  - **Top-left Appearance panel**: floating glass surface (`float-bg`, 1px `float-line`, `float-ink`, `backdrop-filter: blur(8px)`). Holds the `2×2` real RGB palette swatches, outfit picker, per-slot real weapon selector (e.g., all weapons on multi-weapon rigs), headgear picker (with visible disable reason on `full_head` coverage), and VFX toggle. Auto-collapses to a compact capsule at `< 520px` viewport width **and** whenever a right drawer opens on `760px` wide panes (OD-001 Q2).
  - **Top-right scene capsule**: `3` backdrop dots (`darkroom` / `paper` / `alpha`) plus `− N× +` integer zoom stepper capped at `6×`.
  - **Bottom-left stacked controls**: Action selector (paired beside the 8-way compass on multi-direction rigs) sits **directly above** the transport bar (`Play/Pause · ‹ · › · Flip · 0.25×–2× speed · Loop toggle` + clickable/draggable scrub timeline + `frame i/n`).
  - **Right vertical tool rail (`40px`) + mutually exclusive slide-out drawers**: one drawer open at a time; `Esc` closes the active drawer. On `760px` / `720px` wide panes the drawer docks at `248px` width beside the stage; on `< 520px` narrow panes it overlays the stage at `252px` width anchored at `right: 40px` with Level 1 elevation.
    - **Shared VFX Library drawer**: browse/filter all 19 real VFX, click to overlay live on the active character, adjust socket, back/front layer, trigger frame and `dx/dy`, copy or send binding JSON to chat.
    - **Component Tweak drawer**: select target weapon or headgear, tune `dx/dy` via sliders, `-1/+1` nudge buttons, direct canvas drag, or arrow keys (`±1px` / `Shift+Arrow` `±5px`), toggle `back/front` layer, pick a 1px unified outline preset, toggle `hairLayers` visibility when supported, hold to compare original state, reset, and copy or send structured delta JSON.
    - **Onion Skin toggle**: real previous-frame (`onion-prev`, cold cyan) and next-frame (`onion-next`, warm amber) tinted composites layered behind the active frame.
    - **Review Overlay toggle**: pixel grid enabled at zoom `>= 4×`, foot baseline locked to the stage horizon, and outward pill-backed capsule socket labels with hairline leader ticks (`inspect-cyan` / `inspect-gold`) positioned left and right with zero occlusion of sprite pixels and zero label overlap.
    - **PNG Strip Export**: modal rendering real `1× / 2× / 4×` sprite strips for PNG download.
- **Global Hub Layout Rhythm (`global`)**:
  - **Skill quick cards**: 5-column row (`pxs-create`, `pxs-character-gen`, `pxs-action-create`, `pxs-character-export`, `pxs-use`), each with one-click starter prompt copy.
  - **Public VFX Library (19)**: balanced 5-column grid (`5 + 5 + 5 + 4`, zero orphan tail row) with filters (`All 19`, `Loop`, `Once`, `Combat`, `Move & Env`) and an inspector modal (`4×` live preview, `0.5× / 1×` speed, backdrop switch, copy `vfxId`, copy binding JSON).
  - **Profiles & Built-in Templates (8)**: 4-column live-animated template grid (`S`-facing real pixel strips). Clicking opens a starter reference modal (clearly marked as reference, not a project editor) with one-click starter prompt copy and `npx -y @pxs-gen/cli rig starter --profile <id>`.
  - **Shared Reference**: 14 action categories (`pxs-action/1`) and 4 real RGB LUT palette strips (original, ember, frost, forest).
- **Pure Preview-First Inline Card (`inline`)**:
  - Explicitly omits palette swatches, outfit dropdown, weapon/headgear/VFX pills, zoom `−/+`, frame-step `‹/›` and the `Details` modal. Production `preview-card.html` excludes `vfx-bank.json` (`< 140 KB` target).
  - `global` has no chat bar. `inline` and `aux_pane` end with or expose the co-pilot action row.
  - The Inline transport capsule rests hidden (`opacity: 0; pointer-events: none`) for an unobstructed preview and reveals on hover, focus-within, or touch tap (`.is-controls-visible`).
  - `Refine…` on `inline` expands upward over the card anchored to the footer with zero container height jump (`scrollHeight === clientHeight`).

### Shapes

Radii come from the frontmatter `rounded:` map and form one family: `xs` for frame pips and menu items, `sm` for buttons, inputs and pickers, `md` for code blocks, `lg` for popovers and modals, `pill` for toggles, swatches and the toast. One radius family per view; never mix rounded and sharp corners. The pixel sprite itself is never rounded or scaled smoothly — `image-rendering: pixelated`.

## Icons

- One linear icon set: 16×16 inline SVG, `stroke: currentColor`, `fill: none`, `stroke-width: 1.5`, round caps and joins, `aria-hidden="true"`. No `xmlns` URL, no external sprite, no icon font.
- A 14×14 variant exists only inside 26px icon buttons.
- Icons share one optical size inside one square frame so a row of icons sits on one centre line. An icon that carries meaning gets a text label or an accessible name on its control; it is never the only carrier of state.

## Elevation & Depth

Hierarchy comes from tonal surfaces and the single hairline first. Shadows exist only on layers that float above the workbench.

| Level | Element | Light | Dark |
|-------|---------|-------|------|
| 0 | Every in-shell region | No shadow; a 1px `line` separates regions | Same |
| 1 | Popover, grouped menu, modal | `0 12px 28px rgba(20, 22, 28, 0.14), 0 0 0 1px` + `line-strong` | `0 12px 32px rgba(0, 0, 0, 0.5), 0 0 0 1px` + `line-strong` |
| 2 | Toast | `0 8px 24px rgba(0, 0, 0, 0.35)` | Same |

- Level 1 pairs with `rounded.lg`; the toast pairs with `rounded.pill`.
- The modal scrim is `rgba(0, 0, 0, 0.34)`.
- Stage corner pills, the scene capsule, the Appearance panel and the stacked motion/transport overlays use `float-bg`, a 1px `float-line` and `backdrop-filter: blur(8px)`; no shadow.
- A narrow-mode (`< 520px`) floating slide-out drawer takes Level 1 popover elevation so it separates cleanly from the stage beneath it.

## Motion

Motion clarifies a change; it never decorates. Backdrop, popover, menu and modal changes are instant (0ms).

### Easing

One curve for every transition: `cubic-bezier(0.22, 1, 0.36, 1)`.

### Durations

| Context | Duration |
|---------|----------|
| Fast feedback — frame pips, menu items | 110ms |
| Compass cells, direction pills, intent chips | 120ms |
| Buttons, icon buttons, pill toggles, pickers, backdrop dots, inline transport opacity | 140ms |
| Toast fade and slide | 160ms |

- Only named properties transition (`background-color`, `color`, `border-color`, `opacity`, `transform`). `transition: all` is forbidden.
- No looping or attention-seeking animation. Sprite playback is content, not UI motion.

### Reduced motion

```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    transition-duration: 0.01ms !important;
    animation-duration: 0.01ms !important;
  }
}
```

## Components

Component tokens are defined in the frontmatter `components:` map. They reference other frontmatter keys through `{colors.*}`, `{typography.*}` and `{rounded.*}`.

### Button

Variants: `button-primary` (accent fill), `button-secondary` (surface fill with a hairline), `button-ghost` (no fill), `button-accent-outline` (soft accent fill with an accent ring). `button-small` is the 26px size variant and overrides only typography, padding and height.

- **Hover**: primary → `accent-hover`; secondary and pickers → `surface-hover` + `line-strong`; ghost → `ink` on `surface`; accent-outline → border `accent`.
- **Pressed or selected** (`aria-pressed`, `aria-expanded`, `aria-current`): `accent-soft` fill, `accent` text, and an `accent-ring` border where the control has one. The current frame pip takes the full `accent` fill with `on-accent` text. The prototype defines no separate `:active` fill; a control keeps its hover fill while pressed.
- **Disabled**: `cursor: not-allowed`, opacity 0.42, no hover change. A control the asset cannot use is hidden, not disabled.
- **Focus**: the brass ring described under Accessibility.
- Icon buttons are square (30px, or 26px small) with no padding.

### Input

`input` is the Refine composer field and any single-line field. Placeholder text uses `ink-3`. Hover border `line-strong`; focus uses the brass ring; an invalid field gets a `danger` border and a message below it in `danger`.

### Pill toggle, picker and menu

- `pill-toggle` is the capsule for layers, palettes and single-action rigs. Pressed: `accent-soft` fill, `accent-ring` border, `accent` text, and a 6px dot that turns from `ink-3` to `accent`.
- `picker-button` opens a grouped menu (motions, outfit, character switcher). The menu shares the popover surface and lists `menu-item` rows under `heading-11` group labels; the selected row takes `accent-soft` and `accent` text.
- Swatches are three 8px overlapping RGB dots extracted from the rig — never a dropdown labelled "LUT".

### Spatial canvas rail, float capsule and drawer

- `rail-button` is the 30×30px icon button inside the `40px` right vertical tool rail. Hover → `surface` fill + `ink`; pressed (`aria-pressed="true"`) → `accent-soft` fill, `accent` text and `accent-ring` border. A 5px `accent` indicator dot marks an active try-on VFX or dirty tweak state even when its drawer is closed.
- `float-capsule` is the translucent pill surface used for the collapsed Appearance trigger, the top-right scene capsule and the inline frame badge. It pairs `float-bg`, 1px `float-line`, `float-ink` and `backdrop-filter: blur(8px)` with no shadow.
- `drawer` is the mutually exclusive slide-out panel (`248px` docked on wide panes, `252px` floating at `right: 40px` on `< 520px` narrow panes) with a `40px` head, scrolling body and anchored footer for JSON preview and copy/send actions. Inside the drawer, section groups use `surface` fill with a 1px `line` — never nest a second bordered card inside them.

### Review overlay, onion skin and 1px unified outline

- **Onion skin**: renders the previous frame tinted with `onion-prev` (cold cyan) and the next frame tinted with `onion-next` (warm amber) behind the active frame when frame count `> 1` and the surface is not `inline`.
- **Review overlay**: renders a pixel grid only when integer zoom `>= 4×`, a foot baseline locked to the stage horizon, socket crosshairs in `inspect-cyan` / `inspect-gold`, and outward pill-backed capsule labels joined by subtle hairline leader ticks along the left and right margins so sprite pixels are never occluded.
- **1px unified outline presets (OD-001 Q3)**: 4-neighbour alpha outline applied as a final composite pass. Presets are `outline-auto` (default adaptive dark per backdrop: `#090b10` on `darkroom`/`alpha`, `#231a10` on `paper`), `outline-charcoal` (charcoal black), `outline-umber` (deep brown) and `outline-chalk` (light chalk).

### Popover and modal

`popover` is the one floating surface: a 480px card (360px narrow, up to 620px wide) with a 44px head and a scrolling body. Grouped menus and the character switcher open as an anchored popover; `Get Code` and `Details` open as a centred modal over the scrim. One click opens; `Esc` or a backdrop click closes.

- `Get Code` offers three tabs — HTML `<pxs-rig>`, JavaScript, React — in a `code-block`. It follows the current motion, direction, palette, outfit and zoom, and prints real relative paths (`./public/rigs/hero.pxsrig`). It must never print `/api/rigs/...`.
- `Details` is a two-column monospace spec table plus the shortcut hints.

### Code block, banner, toast

- `code-block` wraps long lines and scrolls horizontally only inside its own box.
- `conflict-banner` sits at the top of the `file` view with a 1px `danger` top border, a `danger` warning icon and a `Reload File` action.
- `toast` is ink on canvas, pill-shaped, fixed at the bottom centre, and never blocks the pointer.

### Capability gating

A control appears only when the asset gives it something to do. No dead or disabled control is ever shown on first paint.

| Control | Rule |
|---------|------|
| Motion | More than 6 actions → grouped menu (Move / Battle / Guard / Hit). Exactly 1 action → static pill. None → hidden |
| Direction | Single direction → compass hidden. Otherwise an 8-cell compass: available cells highlighted, missing cells dimmed and disabled. No mirror-fill toggle |
| Palette | Workbench-only (`aux_pane` / `file`): always the live 3-swatch row (omitted on `inline`) |
| Outfit, Weapon, Headgear, VFX | Listed when the rig defines them, hidden otherwise. An outfit with `coverage: full_head` or `suppressesHeadgear` disables Headgear with a visible reason |
| Save | Only in the `file` view, only when the host grants write access and the outfit differs from `defaultOutfit` |

### Dirty state and conflict recovery (`file` view)

- **Clean** (outfit equals `defaultOutfit`): a quiet hint, no save button.
- **Dirty**: an accent dot lights up beside the status and `Save as Default Outfit` appears enabled as the primary action whenever the host grants write access, `chosen !== ""` and `chosen !== savedDefault` (a different named outfit); clicking Save writes the named outfit and returns to clean.
- **Base body** (`chosen === ""`): `defaultOutfit` stays a named outfit id and Base body is zero-write protected — `#dirty-dot` stays hidden, `#save-outfit` is hidden and disabled, and the save bar shows only the quiet secondary note `Base body cannot be saved as default` / `基础素体不可设为默认装扮`.
- **Conflict** (file changed on disk): the `conflict-banner` replaces the save bar and any stale `#save-status` is cleared. `Reload File` restores the file, clears the banner and shows a toast.

### Co-pilot composer (`inline`, `aux_pane`)

The primary action is `Use in Project`; the secondary is `Refine…`. `Refine…` expands one input row plus four intent chips (Silhouette, Motion, Colors, Outfit) in place above the action row. `Enter` or the send button posts one structured `ui/message`; nothing is sent without the user's text.

## Voice & Content

Copy is part of the design. It follows the host language (`zh-CN` / `en-US`, detected from `hostContext.locale`, then `navigator.languages[0]` / `navigator.language`) and switches live on `host-context-changed`.

- Title Case for English labels, buttons, titles and tabs (`Use in Project`, `Reload File`); sentence case for body text, helper text and toasts.
- Name actions with a verb and a noun. Never `Confirm` or `OK`.
- Errors say what happened and what to do next.
- Toasts name the specific thing that changed, drop the trailing period and never say "successfully".
- Empty states describe the first action.
- In-progress states use the present participle plus the ellipsis character (`Saving…`).
- Use numerals, curly quotes and the ellipsis character. Skip "please" and marketing superlatives.
- Fixed bilingual pairs: `Use in Project` / 集成到项目, `Refine…` / 微调…, `Get Code`, `Details`, `Save as Default Outfit` / 设为默认装扮, `Reload File` / 重新加载, `Shared VFX Library` / 公共特效库, `Socket & Layer Tweak` / 组件微调, `Onion Skin` / 洋葱皮, `Inspect Overlay` / 审片辅助, `PNG Snapshot & Sprite Strip` / PNG 快照与精灵条带, `Appearance` / 外观; intent chips `Silhouette` / 轮廓, `Motion` / 动作, `Colors` / 配色, `Outfit` / 装扮; outline presets `Auto` / 自适应深色, `Charcoal` / 炭黑, `Umber` / 深褐, `Chalk` / 浅粉笔色.
- Banned engineering noise: `Live preview`, the `schemaVersion` badge, `Bytes`, `LUT` (say Palette), raw schema dumps, and `Chat feedback is unavailable in this view.` Technical parameters belong in `Details`.

## Accessibility

- **Focus ring**: every interactive element shows `outline: 2px solid` in `accent` with a 2px offset on `:focus-visible`, in both themes.
- **Disabled**: `cursor: not-allowed` and 0.42 opacity; a visible reason whenever a control is disabled rather than hidden.
- **Icons** are `aria-hidden`; every icon-only button carries an `aria-label`; toggles expose `aria-pressed`; the selected menu row exposes `aria-selected`; the current frame exposes `aria-current="step"`.
- **Contrast**: `ink`, `ink-2` and `danger` on `shell` clear WCAG AA (4.5:1) in both themes. Below it by prototype decision: `ink-3` on `shell` (about 3.8:1 in both themes) and, in the Light theme only, text in `accent` — about 3.9:1 on `shell` and on the primary button, 3.5:1 on `accent-soft`. Keep `ink-3` to short metadata, never set body copy in those pairs, and pair Light accent-coloured text with a visible shape (a dot, an icon or a pressed fill). The Dark theme clears AA for the same accent pairs.
- **Keyboard**:

| Key | Action |
|-----|--------|
| `Space` | Play / pause |
| `←` / `→` | Step one frame back / forward (pauses playback); when the Component Tweak drawer has an active gear target, nudges `dx` by `±1px` |
| `↑` / `↓` | When the Component Tweak drawer has an active gear target, nudges `dy` by `±1px` |
| `Shift` + Arrow keys | When the Component Tweak drawer has an active gear target, nudges `dx` / `dy` by `±5px` |
| `F` | Flip horizontally |
| `B` | Cycle backdrop `darkroom` → `paper` → `alpha` |
| `Esc` | Close the modal, then the open menu, then the active right drawer, then the Refine composer |
| `Enter` | Send the Refine composer |

Shortcuts are ignored while focus is in a text field.

## Layout & Interaction

The default rules in the `mstar-design-md` layout discipline apply, with these recorded overrides:

| Default rule | Replacement | Reason |
|--------------|-------------|--------|
| No gradients | Radial gradients are allowed only inside the two stage backdrops | The backdrop is the surface the pixel character is judged on, not decoration |
| 18px glyph at 1.5px stroke in a 24px frame | 16px glyph at 1.5px stroke in a 16px frame | A dense workbench with 28–30px controls |
| Card padding 24 / 16 / 32px | Region padding 12 / 16 / 20px on the grid | Stage share targets (≥ 55–65%) leave no room for generous card padding |

Unchanged: no card inside a card and no extra divider — one surface level per block, separated by a single 1px `line`; no taglines or explanatory subtitles; accent at about 10%; secondary actions stay visible without a pointer; the rendered page is the acceptance standard, not the code values.

## Do's and Don'ts

- Do map frontmatter tokens to CSS custom properties of the same name and reference tokens only; never set a colour, font size or radius by hand.
- Do keep one hairline between regions and let tonal steps carry hierarchy.
- Do hide a control the asset cannot use instead of disabling it.
- Do switch backdrop instantly and keep the choice pinned.
- Do cap `aux_pane` and `.pxsrig` `file` zoom at `6×`, keep `inline ≥ 74%` stage height share, auto-collapse the Appearance panel on `< 520px` narrow panes and when a right drawer opens on `760px` wide panes, and place socket review labels outward on hairline leader lines with zero sprite occlusion.
- Do keep `inline` at `<= 6` visible primary controls, `>= 74%` stage height share, zero overflow, and free of `vfx-bank.json`.
- Don't use any purple or lavender value, in either theme.
- Don't nest a bordered or shadowed box inside another, and don't add a frame around the QuickLook preview.
- Don't let `global` render a project editor stage or fail on an empty workspace (`cwd=/tmp`).
- Don't allow zoom above `6×` on workbench panes or reintroduce dead controls into `inline`.
- Don't write `transition: all`, load a web font, or add an external URL to a stylesheet.
- Don't show raw schema, bytes or a code wall on first paint.
- Don't swap `accent` for `warn` to mean "selected", or signal state with colour alone.
- Don't mix rounded and sharp corners, or exceed two font weights in one view.
