---
version: 0.1.0
name: Pixel Atelier
description: Pixel Atelier is the calm, precise design system for the PXS Studio MCP App inside Antigravity Desktop. This is the Dark theme; the Light theme uses the same token names with different values and lives at /DESIGN.md.

colors:
  # Semantic tokens are the contract the implementation maps to CSS custom properties (--canvas, --ink, ...).
  # Alpha tokens are 8-digit hex; the inline comment keeps the prototype's rgba() spelling.
  canvas: #0d0f13
  shell: #13161c
  surface: #1a1e26
  surface-hover: #232833
  surface-active: #2a303d
  line: #ffffff14  # p1 rgba(255, 255, 255, 0.08)
  line-strong: #ffffff24  # p1 rgba(255, 255, 255, 0.14)
  ink: #eef0f4
  ink-2: #98a1b2
  ink-3: #697386
  accent: #e5a94c
  accent-hover: #f0be6e
  accent-soft: #e5a94c24  # p1 rgba(229, 169, 76, 0.14)
  accent-ring: #e5a94c6b  # p1 rgba(229, 169, 76, 0.42)
  on-accent: #181207
  ok: #5bbd82
  ok-soft: #5bbd8221  # p1 rgba(91, 189, 130, 0.13)
  warn: #e5a94c
  warn-soft: #e5a94c21  # p1 rgba(229, 169, 76, 0.13)
  danger: #e06c65
  danger-soft: #e06c6521  # p1 rgba(224, 108, 101, 0.13)

  # Floating layer: translucent corner pills, capsules and Appearance panel that sit on the stage.
  float-bg: #101319cc  # p1 rgba(16, 19, 25, 0.80)
  float-line: #ffffff1f  # p1 rgba(255, 255, 255, 0.12)
  float-ink: #eef0f4

  # Review overlay & onion skin tokens (Wave 16 Spatial Canvas Atelier v2).
  onion-prev: #38bdf8  # p1 cold cyan previous frame
  onion-next: #f59e0b  # p1 warm amber next frame
  inspect-cyan: #38bdf8  # p1 socket crosshair & leader cyan
  inspect-gold: #e5a94c  # p1 socket crosshair & leader gold

  # 1px unified outline presets (OD-001 Q3). outline-auto adapts per active backdrop
  # (#090b10 on darkroom/alpha, #231a10 on paper); charcoal, umber and chalk are
  # user-selected physical presets and keep the same values as DESIGN.md.
  outline-auto: #090b10
  outline-charcoal: #1c1f26
  outline-umber: #3b2616
  outline-chalk: #f1efe9

  # Stage materials. These are physical backdrops the user switches by hand, so they keep
  # the same values as DESIGN.md; only alpha-a / alpha-b follow the theme.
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
  alpha-a: #1a1e26
  alpha-b: #252a35

  # Scale-step aliases required by the mstar-design-md naming contract. Each equals the
  # semantic token it names; no colour exists only here.
  background-100: #13161c
  background-200: #1a1e26
  background-300: #232833
  gray-1000: #eef0f4
  gray-900: #98a1b2
  amber-700: #e5a94c
  red-700: #e06c65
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

<!-- COMPLETENESS_LEVEL: 1 — dark theme companion to DESIGN.md, last audited 2026-12-25 (Wave 16 Spatial Canvas Atelier v2 / p1) -->

# Pixel Atelier — Dark

## Overview

Pixel Atelier Dark is the dark theme companion to [Pixel Atelier](/DESIGN.md) and the default theme of PXS Studio: it matches the Antigravity Desktop dark shell, and its default stage backdrop is `darkroom`. Token names are identical to DESIGN.md; only the values change. Every token in the YAML frontmatter above has a corresponding entry in DESIGN.md.

This file uses the same structure as DESIGN.md. When DESIGN.md gains or renames a token, update this file with the dark-equivalent value in the same change.

Consumers reference tokens by name, not by value, so switching themes is a matter of loading this file's values in place of the Light ones.

## Colors

Token values are defined in the frontmatter `colors:` map. Dark inverts the neutral scale: `canvas` and `shell` are near-black blue-greys, `ink` is the lightest value. The brass accent shifts lighter to hold its contrast on dark surfaces, so `on-accent` is a deep brown instead of white.

- Alpha tokens (`line`, `line-strong`, `accent-soft`, `accent-ring`, the `*-soft` feedback fills, `float-*`) are white- or colour-based transparency, written as 8-digit hex.
- `line` stays a single white hairline; it never becomes an opaque border.
- The stage materials (`darkroom-*`, `paper-*`) and physical user-selected outline presets (`outline-charcoal`, `outline-umber`, `outline-chalk`) keep their Light values on purpose — they are backdrops or sprite outline presets the user picks, not theme surfaces. Only `alpha-a` / `alpha-b` and the backdrop-default `outline-auto` (`#090b10` on `darkroom`/`alpha`, `#231a10` on `paper`) follow the theme.
- Onion skin and review overlay accents (`onion-prev`, `onion-next`, `inspect-cyan`, `inspect-gold`) brighten on dark surfaces so cold cyan, warm amber and brass socket leader lines stay readable over `darkroom` and `alpha` backdrops.
- The scale-step aliases (`background-*`, `gray-*`, `amber-700`, `red-700`) resolve to the same dark semantic tokens. There is no purple token and no derived gray or accent scale, for the reason recorded in DESIGN.md.
- Zero purple, exactly as in the Light theme.

## Typography

Token values are defined in the frontmatter `typography:` map. Typography is identical to DESIGN.md; copy it verbatim unless a weight needs adjusting for dark backgrounds. Monospace tokens keep `font-variant-numeric: tabular-nums`.

## Spacing & Layout

Token values are defined in the frontmatter `spacing:` and `rounded:` maps. Spacing, radii, the host view layout table and the stage share targets are identical to DESIGN.md; refer to that file rather than duplicating them here.

### Breakpoints

Refer to the host view layout in DESIGN.md; do not duplicate it here. The dark theme inherits every layout token from the Light theme.

## Elevation & Depth

Shadows on dark surfaces are deeper and darker. Hierarchy still comes from tonal surfaces and the single hairline first.

### Shadows (dark theme)

| Element | Value |
|---------|-------|
| In-shell regions (level 0) | None; a 1px `line` separates regions |
| Popover, grouped menu, modal (level 1) | `0 12px 32px rgba(0, 0, 0, 0.5), 0 0 0 1px` + `line-strong` |
| Toast (level 2) | `0 8px 24px rgba(0, 0, 0, 0.35)` |

Level 1 pairs with `rounded.lg`; the toast pairs with `rounded.pill`. The modal scrim is `rgba(0, 0, 0, 0.34)`.

## Components

Component tokens are defined in the frontmatter `components:` map. They are the same sixteen components as DESIGN.md (including `rail-button`, `float-capsule` and `drawer` for the Wave 16 Spatial Canvas Workbench) and reference the dark `colors.*` values. Sizes, states, focus, capability gating, spatial canvas HUD/drawer geometry, review overlay, onion skin, 1px unified outline presets, Global Hub layout rhythm, inline preview-first card limits, and the dirty-state and conflict flows follow the rules in DESIGN.md, including the save-bar rule `dirty = Boolean(chosen) && chosen !== savedDefault`: Base body (`chosen === ""`) stays zero-write protected with `#dirty-dot` hidden, `#save-outfit` hidden and disabled, and only the quiet secondary note `Base body cannot be saved as default` / `基础素体不可设为默认装扮`; a different named outfit lights the dirty dot and enables `Save as Default Outfit` on writable hosts; conflict hides the save bar and clears any stale status.

On dark surfaces the `warn` fill equals the accent hue and `accent-soft` is the only selected-state fill; keep the two meanings apart by pairing a warning with its icon.

## Motion

Same as DESIGN.md — the single easing curve, the duration table, named-property transitions only, and the `prefers-reduced-motion` rule are theme-independent.

## Shapes

Same as DESIGN.md — the radius family is theme-independent.

## Icons

Same as DESIGN.md — 16×16 linear inline SVG at a 1.5 stroke, `aria-hidden`, no external `xmlns` URL.

## Voice & Content

Same as DESIGN.md. The copy follows the host language (`zh-CN` / `en-US`) in both themes, including the Wave 16 Spatial Canvas Workbench, outline preset and Global Hub labels.

## Accessibility

The focus ring is the brass `accent` of this theme with the same 2px outline and offset. Unlike the Light theme, Dark clears WCAG AA for every accent pair (`on-accent` on `accent`, `accent` as text on `shell` and on `accent-soft`). `ink-3` on `shell` still falls below 4.5:1 by prototype decision, exactly as in the Light theme — keep it to short metadata. Keyboard shortcuts (including arrow-key nudge `±1px` / `Shift+Arrow` `±5px` inside Component Tweak and `Esc` closing order `modal → menu → drawer → Refine`) match DESIGN.md.
