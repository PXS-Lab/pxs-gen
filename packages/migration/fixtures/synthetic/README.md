# Synthetic migration fixtures

These fixtures are MIT-original synthetic legacy-format inputs authored for
`pxs-gen`. They are not derived from any external project's assets, grids,
palettes or animation data.

Coverage by fixture:

- `legacy/recipes/ember_scout.json`: `attackOnly` weapon, `hidesHair` helmet
  over equipped hair, weapon `animationOverrides`, implicit attack/guard/parry
  naming fan-out, explicit and inherited `bust` transforms, VFX `partOverride`,
  and legacy `matter` on a part.
- `legacy/recipes/titan_golem.json`: `rigProfile: "large"` anchors and default
  `animationMotionScale` 1.5, weapon-less `attack_<class>` fallback and
  `actionMap` routing.
- `legacy/recipes/sticker_sprite.json`: `sticker_unified` outline style.
- `legacy/recipes/selout_dryad.json`: `sel_out_unified` resolved from the
  palette `stylePreset`.
- `pxs/prop_crate_synthetic.pxs.json`: `kind: "prop"` document whose `matter`
  must pass through byte-equivalently with `part: null`.

`golden/` and `meta/` are generated snapshots of this repository's own
migration adapter plus Pixel compiler for the synthetic legacy inputs. They are
regression fixtures only; live parity against a local legacy checkout is
reported separately under the gitignored `.mstar/` directory.
