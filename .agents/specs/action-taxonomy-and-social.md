# Architecture: Action taxonomy and social sub-taxonomy

## Scope

This page covers the action taxonomy of `@pxs-gen/runtime`: the five action categories, the four social groups, the orthogonal metadata axes, the alias tables, the inference, resolution, listing and combo-chain helpers, the alias-aware `RigPlayer.play` and the weapon-aware `RigPlayer.playIntent`, and the optional `taxonomy` / `weaponClass` metadata on `pxs-rig-character/1` bundles. It also covers the Character Studio Viewer action deck that mirrors this contract.

It does not cover the rest of the bundle schema, gear composition or carry rules (see [NB3-Rig protocol and semantic layers](architecture/nb3-rig-protocol-and-layers.md)), nor the Viewer server, Slot Editor and `/api/slots` (see [Character Studio Viewer and slot calibration](architecture/viewer-and-slot-calibration.md)). VFX IDs are alias data only: nothing defines, plays or authors VFX.

## Current state

### Taxonomy model

`packages/runtime/src/action-taxonomy.ts` is zero-DOM and zero-dependency. It exports these types:

- `ActionCategory` = `locomotion` | `combat` | `defense` | `reaction` | `social`.
- `SocialGroup` = `greet` | `expression` | `activity` | `rest`.
- `WeaponClass` = `any` | `unarmed` | `sword` | `heavy` | `dual` | `polearm` | `bow` | `staff` | `rapier` | `scythe` | `whip` | `lantern`.
- `ActionStyleVariant` = `default` | `sticker`.
- `ActionCombo` = `{ group: string; step: number; total: number; next?: string }`.
- `ActionVfxRef` = `{ vfxId: string; layer: 'back' | 'front'; triggerFrame: number; endFrame?: number; anchor?: string | { x: number; y: number }; offset?: { x: number; y: number } }`.
- `ActionTaxonomySpec` = `{ canonicalId?, category, weaponClass?, combo?, styleVariant?, socialGroup?, vfxRefs?, aliases? }`; only `category` is required. It is the serialized form on an action.
- `ActionTaxonomy` = `{ canonicalId, category, weaponClass, styleVariant, aliases, combo?, socialGroup?, vfxRefs? }`. It is the resolved form; `weaponClass` and `styleVariant` are always present.
- `ActionIntent` = `ActionCategory | 'attack' | 'attack_heavy' | 'cast' | 'guard' | 'parry_recoil' | 'hit' | 'death' | 'idle' | 'walk' | 'run' | 'jump'`.
- `PlayIntentOptions` = `{ actionId?, socialGroup?, styleVariant? }`.

Weapon class, combo step, style variant, social group, VFX references and aliases are metadata axes on an action. They are never encoded into a top-level action ID.

### Canonical IDs and alias tables

A canonical ID contains no character name. Three exported constants carry the lookups:

- `LEGACY_ACTION_ALIASES`: 49 keys, the 35 PA action IDs and the 14 NB3 `uni_*` IDs, each mapped to its canonical ID.
- `SOCIAL_TAXONOMY`: the four social groups, each a list of `{ id, aliases }` in table order.
- `VFX_ID_ALIASES`: the four VFX ID mappings below. It is data only; no runtime or Viewer code reads it.

#### PA action IDs (35)

| Action ID | Canonical ID | Category | Weapon class | Combo | Style variant |
|---|---|---|---|---|---|
| `idle` | `idle` | locomotion | any | — | default |
| `walk` | `walk` | locomotion | any | — | default |
| `run` | `run` | locomotion | any | — | default |
| `walk_exhausted` | `walk_exhausted` | locomotion | any | — | default |
| `skid` | `skid` | locomotion | any | — | default |
| `jump` | `jump` | locomotion | any | — | default |
| `fall` | `fall` | locomotion | any | — | default |
| `roll` | `roll` | locomotion | any | — | default |
| `guard` | `guard` | defense | any | — | default |
| `parry_recoil` | `parry_recoil` | defense | any | — | default |
| `hit` | `hit` | reaction | any | — | default |
| `death` | `death` | reaction | any | — | default |
| `attack` | `attack` | combat | any | — | default |
| `attack_unarmed` | `attack_unarmed` | combat | unarmed | — | default |
| `attack_sword_1` | `attack_sword_1` | combat | sword | sword 1/3 | default |
| `attack_sword_2` | `attack_sword_2` | combat | sword | sword 2/3 | default |
| `attack_sword_3` | `attack_sword_3` | combat | sword | sword 3/3 | default |
| `attack_heavy` | `attack_heavy` | combat | heavy | heavy 1/4 | default |
| `attack_heavy_1` | `attack_heavy_1` | combat | heavy | heavy 2/4 | default |
| `attack_heavy_2` | `attack_heavy_2` | combat | heavy | heavy 3/4 | default |
| `attack_heavy_spin` | `attack_heavy_spin` | combat | heavy | heavy 4/4 | default |
| `attack_bow` | `attack_bow` | combat | bow | bow 1/4 | default |
| `attack_bow_1` | `attack_bow_1` | combat | bow | bow 2/4 | default |
| `attack_bow_2` | `attack_bow_2` | combat | bow | bow 3/4 | default |
| `attack_bow_3` | `attack_bow_3` | combat | bow | bow 4/4 | default |
| `attack_staff` | `attack_staff` | combat | staff | — | default |
| `attack_polearm` | `attack_polearm` | combat | polearm | — | default |
| `attack_dual` | `attack_dual` | combat | dual | — | default |
| `attack_vera_lantern` | `lantern_swing` | combat | lantern | — | default |
| `attack_vera_rapier` | `rapier_thrust` | combat | rapier | — | default |
| `attack_vera_scythe` | `scythe_cleave` | combat | scythe | — | default |
| `attack_vera_whip` | `whip_arc` | combat | whip | — | default |
| `idle_stk` | `idle` | locomotion | any | — | sticker |
| `walk_stk` | `walk` | locomotion | any | — | sticker |
| `attack_stk` | `attack` | combat | any | — | sticker |

A combo cell `group step/total` also carries `next`, the next bundle ID of the chain, on every step except the last.

`cast` is not one of the 35 PA IDs and has no alias entry. It is a known canonical ID: `inferActionTaxonomy('cast')` resolves to category `combat` and weapon class `any`.

#### NB3 social action IDs (14)

Every NB3 ID resolves to category `social`, weapon class `any` and style variant `default`.

| NB3 action ID | Canonical ID | Social group |
|---|---|---|
| `uni_bow_greet` | `bow` | greet |
| `uni_wave_beckon` | `wave` | greet |
| `uni_chat` | `chat` | greet |
| `uni_argue` | `argue` | greet |
| `uni_happy` | `happy` | expression |
| `uni_clap_cheer` | `clap` | expression |
| `uni_sad_sigh` | `sad` | expression |
| `uni_surprised` | `surprised` | expression |
| `uni_eat_bowl` | `eat` | activity |
| `uni_snack` | `snack` | activity |
| `uni_toast_tea` | `toast` | activity |
| `uni_stretch_yawn` | `stretch` | rest |
| `uni_nap_desk` | `nap` | rest |
| `uni_sleep_bed` | `sleep` | rest |

#### VFX ID aliases (4)

| Legacy VFX ID | Canonical VFX ID |
|---|---|
| `vfx_mercury_rapier_thrust` | `vfx_silver_rapier_thrust` |
| `vfx_mercury_reabsorb` | `vfx_silver_reabsorb` |
| `vfx_mercury_scythe_cleave` | `vfx_silver_scythe_cleave` |
| `vfx_mercury_whip_arc` | `vfx_silver_whip_arc` |

### Inference: `inferActionTaxonomy(actionId, spec?)`

An explicit `spec` field always wins over the inferred value. The resolved fields are:

1. `canonicalId`: `spec.canonicalId`, else `LEGACY_ACTION_ALIASES[actionId]`, else `actionId`.
2. `category`: `spec.category`, else `social` when the canonical ID is a social entry, else the category table for the canonical ID (`idle`, `walk`, `run`, `walk_exhausted`, `skid`, `jump`, `fall`, `roll` → `locomotion`; `guard`, `parry_recoil` → `defense`; `hit`, `death` → `reaction`; `cast`, `lantern_swing`, `rapier_thrust`, `scythe_cleave`, `whip_arc` → `combat`), else `combat` when the canonical ID or the action ID starts with `attack`, else `locomotion`.
3. `weaponClass`: `spec.weaponClass`, else the explicit action table checked against the canonical ID and then the action ID (`attack_unarmed`, `attack_staff`, `attack_polearm`, `attack_dual`, the four `attack_vera_*` IDs and the four canonical Vera IDs), else a prefix rule checked the same way (`attack_sword_` or `attack_sword` → `sword`, `attack_heavy` → `heavy`, `attack_bow_` or `attack_bow` → `bow`), else `any`.
4. `combo`: `spec.combo`, else the built-in chain table checked against the canonical ID and then the action ID. The built-in chains are `sword` = `attack_sword_1`, `attack_sword_2`, `attack_sword_3`; `heavy` = `attack_heavy`, `attack_heavy_1`, `attack_heavy_2`, `attack_heavy_spin`; `bow` = `attack_bow`, `attack_bow_1`, `attack_bow_2`, `attack_bow_3`. `step` starts at 1, `total` is the chain length and `next` is omitted on the last step. Absent when the action is in no chain.
5. `styleVariant`: `spec.styleVariant`, else `sticker` when the action ID or the canonical ID ends with `_stk`, else `default`.
6. `socialGroup`: present only when the resolved category is `social`; then `spec.socialGroup`, else the group of the canonical ID.
7. `aliases`: `spec.aliases`, else `[actionId]` when the action ID equals the canonical ID, else `[actionId, canonicalId]`.
8. `vfxRefs`: copied from `spec.vfxRefs` without validation; absent otherwise.

Every table read is an own-property check. Inherited names such as `toString`, `constructor`, `valueOf` and `__proto__` are never aliases: they resolve to themselves and fall through the `locomotion` / `any` / `default` fallbacks.

### Resolution: `resolveActionId(bundle, idOrAlias)`

Returns a playable bundle key, or `null`. The first rule that matches wins:

1. `idOrAlias` is an exact key of `bundle.actions`.
2. The canonical ID (`LEGACY_ACTION_ALIASES[idOrAlias]`, or the input itself when it has no entry) is an exact key of `bundle.actions`.
3. The first bundle action, in bundle order, whose inferred `canonicalId` equals that canonical ID.
4. The first bundle action whose inferred `aliases` include `idOrAlias` or that canonical ID.
5. `null`.

A bundle that carries both a legacy key and its canonical key therefore resolves each input to its own key, and an exact key wins over any alias declared by another action.

### Listing and combo chains

- `listActionsByCategory(bundle)` returns `Partial<Record<ActionCategory, string[]>>`. Each value holds actual bundle keys in bundle order; empty categories are omitted.
- `getComboChain(bundle, actionId)` returns `[actionId]` as given when the input does not resolve, `[resolvedId]` for an action without a combo, and otherwise every playable bundle key of the same `combo.group` sorted by ascending `step`. A partly present chain returns only the steps that exist.

### Intent playback: `RigPlayer.playIntent(intent, opts?)`

1. An `intent` that is neither an `ActionCategory` nor one of the eleven canonical intents throws `Unknown intent: <intent>`.
2. `opts.actionId` plays that ID through `play` and skips candidate selection. The intent check still runs first.
3. Candidates are the bundle actions, in bundle order, that match:
   - a category intent: `category === intent`;
   - `attack`: `category === 'combat'` and `canonicalId !== 'cast'`;
   - any other canonical intent: `canonicalId === intent`.
4. `opts.socialGroup` keeps only actions with that `socialGroup`; `opts.styleVariant` keeps only actions with that `styleVariant`. Both filters apply to every intent.
5. No candidate throws `Unknown intent: <intent>`.
6. The selection is the first candidate. For the four combat intents `attack`, `combat`, `attack_heavy` and `cast`, the first candidate whose `weaponClass` equals the equipped weapon class wins, then the first whose `weaponClass` is `any`, then the first candidate.
7. The selection plays through `play`.

The equipped weapon class is `any` when no weapon is set or the weapon ID is not in `bundle.weapons`; otherwise the explicit `SerializedGear.weaponClass`; otherwise the rightmost token of the lower-cased weapon ID, split on non-alphanumerics, that is a `WeaponClass`; otherwise `any`.

`attack` versus `cast`: `attack` never selects an action whose canonical ID is `cast`, whether the bundle key is `cast` or a custom key whose taxonomy canonicalizes to `cast`. `combat` and `cast` do select it, and `cast` entries take part in the weapon-class preference. `attack_heavy` is a canonical intent: it matches `canonicalId === 'attack_heavy'` only, and the other heavy attacks are reached through `attack` or `combat` plus the equipped weapon class.

`play(actionId)` resolves through `resolveActionId` and throws `Unknown action: <actionId>` when it returns `null`. Playing the current action before it has finished is a no-op; any other accepted ID resets playback.

### Serialized metadata

- `SerializedActionCommon.taxonomy?: ActionTaxonomySpec` on an action.
- `SerializedGear.weaponClass?: WeaponClass` on a weapon.

Both are optional. When absent, every taxonomy value is inferred from the ID, so a bundle without taxonomy needs no migration and keeps exact-key `play` and unchanged `setWeapon` behavior. The workspace compiler preserves authored `ActionSpec.taxonomy` on `SerializedActionCommon.taxonomy`, while absent metadata retains inference behavior.

### Viewer action deck

The Viewer does not import the runtime. `packages/viewer/assets/app.js` carries its own copy of the alias, category, weapon-class, combo and social tables and its own inference (`inferViewerActionTaxonomy`). The copy resolves `canonicalId`, `category`, `weaponClass`, `combo` and `socialGroup` with the runtime rules above. It has no `styleVariant`, `aliases` or `vfxRefs`, and its built-in combo entries carry only `group` and `step`. The deck always plays an actual bundle key.

Two pure helpers are module exports:

- `buildActionDeckModel(bundle)` returns `{ categories, primaryCount, groups, visibleActionIds }`:
  - `categories` lists only non-empty categories in the fixed order `locomotion`, `combat`, `defense`, `reaction`, `social`; each is `{ id, actions: [{ id, label }] }` with actions in bundle order.
  - `primaryCount` is `categories.length`.
  - `groups` lists, each only when it has members, `{ id, kind, folded: true, actions: [{ id, label }] }`: the social groups in the order `greet`, `expression`, `activity`, `rest`, then the combo groups `sword`, `heavy`, `bow`, then any other `combo.group` in order of first appearance. Combo members are sorted by ascending `step`.
  - `visibleActionIds` lists the actions that belong to no group.
- `combatActionsForWeapon(bundle, weaponId)` returns the combat action keys in a stable order: those with the equipped weapon class, then those with `any`, then the rest. The equipped class is resolved with the runtime rule.

Labels: an explicit `action.label` on the serialized action is the display label. Only the Viewer reads that field; `SerializedActionCommon` does not declare it. Otherwise the label is the canonical ID in Title Case (split on `_`, `-` and whitespace, each word capitalized, joined by one space): `attack_vera_rapier` → `Rapier Thrust`, `idle_stk` → `Idle`, `uni_bow_greet` → `Bow`.

`buildActions` renders into the existing `#action-tabs` container:

- One primary button per non-empty category, `button.action-category` with `data-primary-action="<category>"`; `aria-pressed` marks the active category. The active category is the category of the current action, or the first category.
- Secondary controls exist only for the active category:
  - `combat`: `div.action-filters` with `role="group"` and `aria-label="Weapon class"`, holding one `button.action-filter[data-weapon-class]` per weapon class other than `any` that occurs in the category; `aria-pressed` marks the active filter. The container is omitted when there is no such class.
  - Folded groups: `details.action-fold` whose `summary.action-fold-toggle` carries `data-social-group` or `data-combo-group` and whose text is the Title Case group name, followed by ` Combo` for a combo group. Whether the element is open follows the set of opened groups. Members are action buttons.
  - Actions outside every group render as plain action buttons.
- An action button carries `data-action="<bundle key>"` and `aria-pressed` for the current action. A combat action also carries `data-weapon-class`, and while a weapon is equipped and its class equals the action's class the button gets the `weapon-match` class and `data-weapon-match="true"`. A non-combat action never gets the weapon match.
- An action whose bundle key ends with `_stk` gets an appended empty `span.action-sticker-badge` with `role="img"` and `aria-label="Sticker variant"`. The badge is drawn by CSS, carries no text and leaves the label string unchanged.

Stable data attributes for the deck: `data-primary-action`, `data-action`, `data-weapon-class`, `data-weapon-match`, `data-social-group`, `data-combo-group`.

Interaction:

- Selecting an action sets it as current, resets the frame, opens the groups that contain it, refreshes the dependent controls, rebuilds the deck and starts playback.
- Clicking the active category does nothing. Clicking another category clears the weapon filter and selects the first action of that category, taken from `combatActionsForWeapon(bundle, state.weapon)` for `combat`.
- Clicking a weapon-class filter toggles it. When the filter becomes active and the weapon-ordered combat list holds an action of that class, that action is selected; otherwise only the deck is rebuilt. Actions of class `any` stay visible under every filter.
- Equipping a weapon (a weapon card click and the `Q` / `E` weapon cycle share `equipWeapon`) with the weapon that is already equipped returns immediately: the current action, the weapon filter and the open groups are untouched. Otherwise it clears the weapon filter, selects `combatActionsForWeapon(bundle, id)[0]` when the bundle has a combat action (the current action is kept when it has none), opens the groups that contain the selection and rebuilds the deck.
- Switching rigs clears the open groups and the weapon filter.
- Rebuilding the deck keeps keyboard focus: when the focused element is inside `#action-tabs`, the first defined data attribute of `action`, `primaryAction`, `weaponClass`, `socialGroup`, `comboGroup` is remembered and focus returns to the control with the same attribute value; failing that to the current action button; failing that to the active category button.
- The global Space shortcut does not toggle playback while the event target is inside a `button`, `summary`, `select`, `a[href]` or `[contenteditable="true"]`.

For the 35 PA plus 14 NB3 action set the deck shows five primary buttons and folds the fourteen social actions into four groups and the eleven sword, heavy and bow attacks into three groups. The 33-action `side_chibi_64_mvp` bundle shows four non-empty categories: `locomotion`, `combat`, `defense` and `reaction`; the one-action `cozy_48_pilot` and `studio_64_pilot` bundles show `locomotion` only.

## Invariants

- There are exactly five categories, four social groups, twelve weapon classes and two style variants. The player keeps the categories, the canonical intents and the weapon classes as lookup tables tied to `ActionCategory`, `ActionIntent` and `WeaponClass` by `satisfies`, so adding a member without extending the table fails to compile.
- `LEGACY_ACTION_ALIASES` covers exactly the 35 PA action IDs and the 14 NB3 IDs, `SOCIAL_TAXONOMY` covers exactly the 14 NB3 IDs under four groups, and `VFX_ID_ALIASES` holds exactly the four mappings above. No canonical ID contains a character name.
- `inferActionTaxonomy` always returns `weaponClass` and `styleVariant`, returns `socialGroup` only for category `social`, and lets an explicit `spec` field win over inference.
- Inherited property names are never aliases, canonical IDs, intents or weapon classes.
- `resolveActionId` prefers an exact bundle key over any alias.
- `listActionsByCategory` returns actual bundle keys in bundle order and omits empty categories; `getComboChain` returns playable keys ordered by `step` and a one-element array for an unresolvable or combo-less input.
- `playIntent('attack')` never selects `cast`; `playIntent('combat')` and `playIntent('cast')` can.
- An unknown intent, an intent with no matching action and an unresolvable action ID throw; `playIntent` never silently falls back to an unrelated action.
- A bundle without `taxonomy` or `weaponClass` metadata resolves every value from the action or gear ID, and `setWeapon` behaves as before the taxonomy existed.
- The runtime stays zero-DOM and zero-dependency, and the Viewer copy stays self-contained.
- The Viewer renders exactly one primary button per non-empty category, so `primaryCount` is at most five; an empty category, a group left empty by the weapon filter and an empty secondary container are never rendered.
- Folding never removes an action: every bundle action is in exactly one category, and folded members remain individually selectable by their actual bundle key.
- Equipping the already equipped weapon changes nothing. Any other equip, any category change and any rig switch clears the weapon filter.
- An action selected through the deck keeps keyboard focus across the rebuild and is rendered, not hidden inside a closed group.
- An explicit `action.label` always wins; the sticker badge is non-text and never changes a label.
- Space inside an interactive control keeps its native behavior.

## Where it lives

- `packages/runtime/src/action-taxonomy.ts` — types, `LEGACY_ACTION_ALIASES`, `VFX_ID_ALIASES`, `SOCIAL_TAXONOMY`, `inferActionTaxonomy`, `resolveActionId`, `listActionsByCategory`, `getComboChain`.
- `packages/runtime/src/rig-player.ts` — `RigPlayer.play`, `RigPlayer.playIntent`, the equipped weapon-class resolution.
- `packages/runtime/src/rig-types.ts` — `SerializedActionCommon.taxonomy`, `SerializedGear.weaponClass`.
- `packages/runtime/src/index.ts` — public exports of everything above.
- `packages/viewer/assets/app.js` — the mirrored tables and inference, `buildActionDeckModel`, `combatActionsForWeapon`, the deck rendering and interaction.
- `packages/viewer/assets/styles.css` — deck layout, `weapon-match` and the sticker badge.
- `packages/viewer/assets/index.html` — the `#action-tabs` container.
- `packages/runtime/test/action-taxonomy.test.ts`, `packages/viewer/test/action-taxonomy-ui.test.ts` — the acceptance tests for this contract.

## Change obligations

A change to any of the following must update this page and the matching acceptance test in the same change:

- a category, social group, weapon class, style variant, canonical ID or alias entry;
- the inference order, the built-in combo chains or the resolution precedence;
- the intent set, the `attack` versus `cast` rule, the candidate filters or the weapon-class preference;
- the optional `taxonomy` or `weaponClass` serialized fields;
- the Viewer deck model, its data attributes, the label fallback, the sticker badge, the weapon filter, the equip, focus or Space behavior.

The runtime tables and the Viewer copy must change together; a difference between them contradicts this spec. A change that makes an empty category render, drops a folded action or lets `attack` select `cast` contradicts the invariants above.
