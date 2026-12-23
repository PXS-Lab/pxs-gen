# Architecture: Action taxonomy and social sub-taxonomy

## Scope

This page covers the action taxonomy of `@pxs-gen/runtime`: the five action categories, the four social groups, the orthogonal metadata axes, the alias tables, the inference, resolution, listing and combo-chain helpers, DNF slot requirements (`ActionSlotClause`, `ActionSlotRequirement`, `inferActionRequirements`, `evaluateActionAvailability`), the alias-aware `RigPlayer.play` and the unlocked-first, slot-aware `RigPlayer.playIntent`, and the optional `taxonomy` / `weaponClass` / `grip` metadata on `pxs-rig-character/1` bundles. It also covers the Character Studio Viewer Combat Loadout Bar, unlocked-only combat tree and locked-action drawer, and the pure action-deck model that mirrors this contract.

It does not cover the rest of the bundle schema, gear composition or carry rules (see [PXS-Rig protocol and semantic layers](nb3-rig-protocol-and-layers.md)), nor the Viewer server, Slot Editor and `/api/slots` (see [Character Studio Viewer and slot calibration](viewer-and-slot-calibration.md)). `VFX_ID_ALIASES` is alias data only and is never consulted by the VFX resolver; VFX asset and playback rules live in [VFX layer protocol](vfx-layer-protocol.md).

## Current state

### Taxonomy model

`packages/runtime/src/action-taxonomy.ts` is zero-DOM and zero-dependency. It exports these types:

- `ActionCategory` = `locomotion` | `combat` | `defense` | `reaction` | `social`.
- `SocialGroup` = `greet` | `expression` | `activity` | `rest`.
- `WeaponClass` = `any` | `unarmed` | `sword` | `heavy` | `dual` | `polearm` | `bow` | `staff` | `rapier` | `scythe` | `whip` | `lantern`.
- `ActionStyleVariant` = `default` | `sticker`.
- `ActionCombo` = `{ group: string; step: number; total: number; next?: string }`.
- `ActionVfxRef` = `{ vfxId: string; layer: 'back' | 'front'; triggerFrame: number; endFrame?: number; anchor?: string | { x: number; y: number }; offset?: { x: number; y: number } }`.
- `ActionSlotClause` = `{ slot: EquipmentSlotId; state: 'empty' | 'any_equipped' | WeaponClass | readonly WeaponClass[] }`, where `EquipmentSlotId` = `'hand_R' | 'hand_L' | 'weapon_float' | 'back' | 'headgear' | 'neck' | 'mouth'` (from `rig-types.ts`).
- `ActionSlotRequirement` = `readonly (readonly ActionSlotClause[])[]`: a Disjunctive Normal Form (DNF) formula that is an OR of inner AND-clause arrays. The formula is satisfied when any inner clause array is satisfied by every clause it contains.
- `ActionTaxonomySpec` = `{ canonicalId?, category, weaponClass?, combo?, styleVariant?, socialGroup?, vfxRefs?, aliases?, requirements?: ActionSlotRequirement }`; only `category` is required. It is the serialized form on an action.
- `ActionTaxonomy` = `{ canonicalId, category, weaponClass, styleVariant, aliases, combo?, socialGroup?, vfxRefs?, requirements? }`. It is the resolved form; `weaponClass` and `styleVariant` are always present.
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
9. `requirements`: copied from `spec.requirements` when present; absent otherwise (default inference for combat requirements is separate in `inferActionRequirements`, which consults `taxonomy.requirements` first).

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

### Slot requirements and action availability

`inferActionRequirements(actionId, taxonomy)` (in `packages/runtime/src/action-taxonomy.ts`, exported from `@pxs-gen/runtime`) returns an `ActionSlotRequirement` or `undefined`:

- If `inferActionTaxonomy(actionId, taxonomy).requirements` is defined, it returns that explicit `taxonomy.requirements` unchanged (an explicit `requirements: []` therefore stays an empty outer array and fails every loadout).
- Otherwise, when the resolved `category !== 'combat'`, it returns `undefined` — non-combat actions have no slot precondition and are always unlocked.
- Otherwise it infers a default combat requirement from a candidate id set containing `actionId`, resolved `canonicalId` and every entry of `resolved.aliases`. Matching is `hasId` (exact set membership against one or more listed ids) or `matches(regex)` (regex tested against each candidate id). The first rule in this priority order that matches wins:

Each outer array below is a literal `ActionSlotRequirement` value whose inner objects are `ActionSlotClause` entries.

| Priority rule | Default `ActionSlotRequirement` | Meaning |
|---|---|---|
| `hasId('attack_unarmed')` | `[[{ slot: 'hand_R', state: 'empty' }, { slot: 'hand_L', state: 'empty' }]]` | Both hands empty; `weapon_float` is not consulted, so an equipped floating item does not lock `attack_unarmed` |
| `hasId('attack_dual')` | `[[{ slot: 'hand_R', state: 'dual' }, { slot: 'hand_L', state: 'dual' }]]` | Strict `dual`: both hands hold `dual`-class gear (for example a custom `twin_dagger` rig); one dagger or cross-class mixing fails |
| `hasId('cast')` | `[[{ slot: 'weapon_float', state: 'any_equipped' }], [{ slot: 'hand_R', state: ['staff', 'lantern'] }], [{ slot: 'hand_L', state: 'lantern' }]]` | OR of three single-clause branches: any item in `weapon_float` (for example `spirit_grimoire` on `side_chibi_64_mvp`), or `staff`/`lantern` in `hand_R`, or `lantern` in `hand_L` |
| `hasId('lantern_swing', 'attack_lantern_swing', 'attack_vera_lantern')` | `[[{ slot: 'hand_R', state: 'lantern' }], [{ slot: 'hand_L', state: 'lantern' }]]` | `lantern` in `hand_R` OR `lantern` in `hand_L` |
| sword id match (`^attack_sword` end or `_` boundary, regex below table) | `[[{ slot: 'hand_R', state: 'sword' }]]` | `sword` in `hand_R` |
| `matches(/^attack_heavy/)` | `[[{ slot: 'hand_R', state: 'heavy' }]]` | `heavy` in `hand_R` |
| bow id match (`^attack_bow` end or `_` boundary, regex below table) | `[[{ slot: 'hand_R', state: 'bow' }]]` | `bow` in `hand_R` |
| `hasId('attack_polearm')` | `[[{ slot: 'hand_R', state: 'polearm' }]]` | `polearm` in `hand_R` |
| `hasId('attack_staff')` | `[[{ slot: 'hand_R', state: 'staff' }]]` | `staff` in `hand_R` |
| `hasId('attack_rapier_thrust', 'rapier_thrust', 'attack_vera_rapier')` | `[[{ slot: 'hand_R', state: 'rapier' }]]` | `rapier` in `hand_R` |
| `hasId('attack_scythe_cleave', 'scythe_cleave', 'attack_vera_scythe')` | `[[{ slot: 'hand_R', state: 'scythe' }]]` | `scythe` in `hand_R` |
| `hasId('attack_whip_arc', 'whip_arc', 'attack_vera_whip')` | `[[{ slot: 'hand_R', state: 'whip' }]]` | `whip` in `hand_R` |
| `hasId('attack')` | `[[{ slot: 'hand_R', state: 'any_equipped' }]]` | Any item in `hand_R` |
| None of the above (e.g. an unlisted custom combat id) | `undefined` | No precondition — always unlocked |

The exact `matches` regexes in source are `/^attack_sword(?:_|$)/` and `/^attack_bow(?:_|$)/` (stated outside the table so their alternation `|` does not split Markdown table cells). Each inner clause array is tested independently: an inner array is satisfied when all of its clauses are satisfied. Per-clause `state` evaluation (`clauseSatisfied`) reads `itemId = loadout[clause.slot] ?? null`:

- `'empty'` is satisfied iff `itemId === null`.
- For any other `state`, an empty `itemId` (`null`) fails. `state: 'any_equipped'` succeeds for any non-null `itemId`. Array states or `WeaponClass` strings are normalized to a class list; a list containing `'any'` succeeds for any non-null item.
- Otherwise the item is looked up in `bundle.weapons` then `bundle.hats` (`gearForItem`); the item's class is `gearWeaponClass(gear)` (`gear.weaponClass` when set, else the rightmost token of lower-cased `gear.id` split on `[^a-z0-9]+` that is a known `WeaponClass`, else `'any'`) when found, and the clause succeeds iff the class list includes that resolved class.

`evaluateActionAvailability(bundle, loadout)` (exported from `action-taxonomy.ts` and `packages/runtime/src/index.ts`; pure, synchronous, zero-DOM) iterates `Object.entries(bundle.actions)` in bundle order and returns `{ unlocked, locked }`:

- `unlocked` is `{ id: string; matchedBySlots: EquipmentSlotId[] }[]`. An action whose inferred requirement is `undefined` enters `unlocked` with `matchedBySlots: []`. For a non-`undefined` requirement, the first satisfied inner clause array determines membership and `matchedBySlots` is the deduplicated list of `clause.slot` values from that clause array in clause order (so an `attack_unarmed` match reports `['hand_R', 'hand_L']`, and a `cast` match via `weapon_float` reports `['weapon_float']` rather than listing every alternative branch's slot).
- `locked` is `{ id: string; missingReason: string }[]`. When no inner clause matches, `missingReason` joins the failure text of each failed inner clause with `' or '`, and each clause's failed conditions with `' and '`. A clause failure message is `<slot> must be empty (current: <itemId>)` when `state === 'empty'` on an occupied slot, `<slot> must be <expected> (current: empty)` when the slot is empty, and `<slot> must be <expected> (current: <itemId> (<class>))` otherwise (`<expected>` is the state string or `|` joined class list). An empty outer requirement (`[]`) fails with `missingReason: 'no requirement clause is declared'`.

None of the eight shipped bundles serialize `taxonomy.requirements`, but `evaluateActionAvailability` still calls `inferActionRequirements` for every `category === 'combat'` action. On `side_chibi_64_mvp` (which exposes `weapon_float` only), `attack_unarmed` remains unlocked because its `hand_R`/`hand_L` clauses have no slots to fail, whereas `cast` is conditionally unlocked only when `weapon_float` is equipped (matching `[[{ slot: 'weapon_float', state: 'any_equipped' }], ...]`). Custom bundles that declare `taxonomy.requirements` or ship combat ids matching the inferred table above enforce those DNF rules (including strict `attack_dual`, three-branch `cast` and bare-hands `attack_unarmed`). Slot compatibility metadata (`compatibleSlots`, `grip`) is separate from `evaluateActionAvailability`: a `sword` item placed in `hand_L` satisfies a `hand_L: 'sword'` clause if one is declared, but does not satisfy `hand_R: 'sword'` unless it is in `hand_R`.

### Intent playback: `RigPlayer.playIntent(intent, opts?)`

1. An `intent` that is neither an `ActionCategory` (`ACTION_CATEGORIES` lookup with `satisfies`) nor one of the eleven canonical intents (`CANONICAL_INTENTS` lookup with `satisfies`) throws `Unknown intent: <intent>`.
2. `opts.actionId` plays that ID through `play` and skips candidate and availability selection (so an explicit `opts.actionId` can play a currently locked action or an action with canonical id `cast` for the `attack` intent). The intent check still runs first, so an unknown intent still throws before `opts.actionId` is played.
3. Candidates are the bundle actions, in bundle order, whose inferred taxonomy matches:
   - a category intent: `category === intent`;
   - `attack`: `category === 'combat'` and `canonicalId !== 'cast'`;
   - any other canonical intent: `canonicalId === intent`.
4. `opts.socialGroup` keeps only actions with that `socialGroup`; `opts.styleVariant` keeps only actions with that `styleVariant`. Both filters apply to every intent.
5. Zero candidates after these filters throws `Unknown intent: <intent>`.
6. The pool is unlocked-first: `evaluateActionAvailability(bundle, slots)` computes the current loadout's unlocked action ids, `unlockedCandidates` filters `candidates` to ids in that set, and `pool` is `unlockedCandidates` when non-empty and all `candidates` otherwise. Thus `playIntent` prefers playable (unlocked) matches, and falls back to the matching candidates when every match is currently locked rather than throwing for lack of unlocked candidates. Within `pool`, `selected` starts at `pool[0]`; for the four combat intents `attack`, `combat`, `attack_heavy` and `cast` it becomes the first entry whose `weaponClass` equals `equippedWeaponClass()`, else the first entry whose `weaponClass` is `any`, else `pool[0]`. Non-unlocked entries outside `pool` are never chosen.
7. The selection plays through `play(selected.id)`.

`equippedWeaponClass()` in `rig-player.ts` scans the loadout slots `['hand_R', 'hand_L', 'weapon_float']` in that order, skipping slot ids absent from `slotSpecs` and slots holding `null`. For the first non-null slot item found via `findGear` (`bundle.weapons` then `bundle.hats`), it returns `gearWeaponClass(gear)` — the explicit `SerializedGear.weaponClass` when set, otherwise the rightmost token of the lower-cased gear id split on non-alphanumerics that is a `WeaponClass`, otherwise `any`. When no such slot item is found it returns `'any'`. The single-slot legacy carry override (`carryMode`) does not change `equippedWeaponClass()`: it reads the slot contents.

`attack` versus `cast`: without `opts.actionId`, `attack` never selects an action whose canonical ID is `cast` (either through candidate filtering or through the unlocked-first pool, which is a subset of `candidates`), whether the bundle key is `cast` or a custom key whose taxonomy canonicalizes to `cast`. `combat` and `cast` do select it, and `cast` entries take part in the weapon-class preference. `attack_heavy` is a canonical intent: it matches `canonicalId === 'attack_heavy'` only, and the other heavy attacks are reached through `attack` or `combat` plus the slot-derived equipped weapon class.

For a custom multi-weapon bundle with `hand_R`/`hand_L`/`weapon_float` sockets: with a `sword` item in `hand_R` and `spirit_grimoire` in `weapon_float`, `playIntent('attack')` selects `attack_sword_1` (unlocked `sword` match) and `cast` is also unlocked via its `weapon_float` branch while `attack_unarmed` is locked. With `spirit_grimoire` alone in `weapon_float` and both hands empty, `attack` (`hand_R: any_equipped`) is locked and `attack_unarmed` (`hand_R` and `hand_L` empty) is unlocked, so `playIntent('attack')` selects `attack_unarmed`. With a `dual` item in `hand_R` only, `attack_dual` is locked (strict `dual`); with `dual` items in both `hand_R` and `hand_L` it unlocks. On shipped `side_chibi_64_mvp` (14 actions, `slotSchema` exposing `weapon_float` only, no serialized `taxonomy.requirements`), `attack_unarmed` remains unlocked under any loadout because there are no `hand_R`/`hand_L` slots to fail, while `cast` unlocks only when `weapon_float` is equipped (satisfying its inferred `weapon_float: any_equipped` branch).

`play(actionId)` resolves through `resolveActionId` and throws `Unknown action: <actionId>` when it returns `null`. Playing the current action before it has finished is a no-op; any other accepted ID resets playback. `play` itself does not consult slot requirements; callers apply availability through `evaluateActionAvailability` (the Viewer's combat controls and `playIntent`'s unlocked-first pool preference).

### Serialized metadata

- `SerializedActionCommon.taxonomy?: ActionTaxonomySpec` on an action, including optional `taxonomy.requirements?: ActionSlotRequirement`.
- `SerializedGear.weaponClass?: WeaponClass` and `SerializedGear.grip?: WeaponGrip` on a gear item (`grip` is read by the `2h` slot-assignment rules; `weaponClass` by `gearWeaponClass`).

These fields are optional. When absent, every taxonomy value is inferred from the ID and combat slot requirements from `inferActionRequirements`, so a bundle without taxonomy or requirements needs no migration and keeps exact-key `play` behavior. `setWeapon(id)` routes to `slotSchema.primaryWeaponSlot` (resolved via `slotSpecs`, defaulting to `hand_R` when present and otherwise `weapon_float`) and preserves legacy carry behavior on `hand_R` as described in [PXS-Rig protocol and semantic layers](nb3-rig-protocol-and-layers.md). The workspace compiler preserves authored `ActionSpec.taxonomy` on `SerializedActionCommon.taxonomy` (including `requirements`), while absent metadata retains inference behavior.

### Viewer action deck

The Viewer does not import the runtime. `packages/viewer/assets/app.js` carries its own copy of alias, category, weapon-class, combo and social tables and its own `inferViewerActionTaxonomy(id, action)`. The copy resolves `canonicalId`, `category`, `weaponClass`, `combo` and `socialGroup` with the runtime rules above. Its returned object has no `styleVariant` or `vfxRefs`, and its built-in `COMBO_BY_ACTION` entries carry only `group` and `step`. The deck always plays an actual bundle key (`button[data-action]` handlers call `selectAction(id)` with that key).

For slot requirements, `app.js` mirrors the runtime separately from `inferViewerActionTaxonomy` and exports `inferActionRequirements(actionId, taxonomy)` and `evaluateActionAvailability(bundle, loadout)` (using internal `taxonomyForRequirements`, `requirementClauseSatisfied`, `describeRequirementFailure` and `evaluateSlotRequirement`): explicit `spec.requirements` wins, non-combat actions return `undefined`, and the default combat rule table and priority order (`attack_unarmed`, strict `attack_dual`, three-branch `cast`, lantern swing OR branches, sword/heavy/bow prefixes, polearm, staff, rapier, scythe, whip and generic `attack`) match the runtime rules above, including `missingReason` and `matchedBySlots` construction. The Viewer also exports `assignEquipmentSlot(bundle, loadout, slotId, itemId)` and `resolveSlotSchema(bundle)` (see [Character Studio Viewer and slot calibration](viewer-and-slot-calibration.md)).

Pure model and ordering helpers exported from `app.js` are:

- `buildActionDeckModel(bundle)` returns `{ categories, primaryCount, groups, visibleActionIds }`:
  - `categories` lists only non-empty categories in the fixed order `locomotion`, `combat`, `defense`, `reaction`, `social`; each is `{ id, actions: [{ id, label }] }` with actions in bundle order.
  - `primaryCount` is `categories.length`.
  - `groups` lists, each only when it has members, `{ id, kind, folded: true, actions: [{ id, label }] }`: social groups (`kind: 'social'`) in the order `greet`, `expression`, `activity`, `rest`, then combo groups (`kind: 'combo'`) `sword`, `heavy`, `bow`, then any other `combo.group` in order of first appearance. Combo members are sorted by ascending `step`.
  - `visibleActionIds` lists the category action ids (in category and action order) that belong to no entry of `groups`.
- `buildCombatActionTree(bundle)` builds weapon families over combat-category actions only, returning `{ id, label, combos: [{ id, kind: 'combo', folded, actions }], actions }[]`. Combo groups come from `buildActionDeckModel` combo groups filtered to combat ids; a combo's family id is the `weaponClass` of its first member when that is not `'any'`, otherwise the combo group id. Direct (non-combo-owned) combat actions map to family `taxonomy.weaponClass ?? 'any'`. Family order is: family `'any'` first when a direct action has class `any`, then families encountered through combo groups, then remaining direct-action families in first-appearance order. Family `label` is `'Intent'` for id `'any'` and `titleCase(id)` otherwise; combo members stay sorted by `step`. The rendered combat tree filters this tree's `combos` and `actions` to unlocked action ids, dropping combo folds and families left empty.
- `combatActionsForWeapon(bundle, weaponId)` returns combat action keys in stable order by class rank against `viewerWeaponClass(bundle, weaponId)` (rank 0: action `weaponClass` equals that class; rank 1: `any`; rank 2: the rest, breaking ties by original bundle index). `viewerWeaponClass` is module-local and reads `bundle.weapons[weaponId]`, returning its `weaponClass` or id-token class (else `'any'`, and `'any'` when no weapon is equipped). `combatActionsForWeapon` orders the quick-jump/affordance list; it does not by itself filter unlocked actions.
- `weaponActionAffordance(bundle, weaponId, currentActionId = null)` returns `{ matchingActionIds, quickJump }`: `matchingActionIds` is `[]` when `weaponId` is missing from `bundle.weapons` or its class is `'any'`, and otherwise `combatActionsForWeapon` entries of that exact class. `quickJump` is `{ id, label, text: 'Try <label> →' }` for the first `matchingActionIds` entry when it differs from `currentActionId`, else `null`.
- `combatLoadoutModel(bundle, loadout)` and `combatSlotBadge(actionId, matchedBySlots)` (also exported) supply the Combat Loadout Bar fields and the unlocked/locked combat lists with badges (`Unarmed` for `attack_unarmed`, `R`/`L`/`Float`/`Back`/`Head` short tags joined by `+`, `All` for empty `matchedBySlots`). `nextActionForLoadout` and `firstUnlockedCombatActionId` implement the loadout-change fallback described in the Viewer spec.

Labels: an explicit `action.label` on the serialized action is the display label (`actionLabel` reads `action?.label ?? titleCase(...)`). Only the Viewer reads that field; `SerializedActionCommon` does not declare it. Otherwise the label is the canonical ID in Title Case (split on `_`, `-` and whitespace, each word capitalized, joined by one space): `attack_vera_rapier` → `Rapier Thrust`, `idle_stk` → `Idle`, `uni_bow_greet` → `Bow`.

`buildActions()` renders into `#action-tabs`:

- `div.action-primary` holds one `button.action-category` with `data-primary-action="<category>"` per non-empty category; `aria-pressed` marks the active category (the inferred category of `state.action`, or `deck.categories[0]?.id`).
- `div.action-secondary` renders controls only for the active category:
  - `combat`: `#combat-loadout-bar` (`div.combat-loadout-bar` with `label.combat-loadout-field` and `<select data-combat-slot>` fields), `div.action-tree[data-unlocked-only="true"]` containing `section.action-family[data-weapon-family]` families and open-by-default combo `details.action-fold` folds (`summary.action-fold-toggle[data-combo-group]` with text `<Title Case group> Combo` and `.action-fold-actions` members) and loose-action `div.action-tree-actions` groups, the empty-state `<p class="vfx-bindings-empty">` when nothing is unlocked, and the collapsed `<details class="locked-actions-drawer" id="locked-actions-drawer">` drawer. There is no `div.action-filters` weapon-class filter container; filtering is slot-driven through the loadout.
  - Non-combat categories: for `social`, non-empty social groups render as `details.action-fold` whose `summary.action-fold-toggle` carries `data-social-group` and Title Case group text; `details.open` follows `openActionGroups` (`social:<id>`), and its `toggle` event updates that set. Actions outside the rendered groups render as plain action buttons appended to `secondary`. There are no combo folds outside `combat`.
- Unlocked combat action buttons inside `.action-tree` have classes `combat-action-btn` (plus `weapon-match` on weapon match) and attributes `data-action`, `data-weapon-class`, `data-unlocked="true"`, `data-matched-slots` (comma-joined `matchedBySlots`, empty string when none) and `aria-pressed`, with child `span.combat-action-label` and `span.combat-slot-badge`. Buttons outside `.action-tree` carry `data-action` and `aria-pressed` (and `data-weapon-class` when combat).
- `weaponMatch` is `taxonomy.category === 'combat' && matchingIds.has(id)`, where `matchingIds` is the set of `weaponActionAffordance(bundle, primaryLoadoutWeaponId(), state.action).matchingActionIds`. Only buttons with `weaponMatch` get the `weapon-match` class and `data-weapon-match="true"`; non-combat buttons never do. `primaryLoadoutWeaponId()` is `state.loadout[schema.primaryWeaponSlot]` when that slot is in `equipmentSlots`, falling back to `state.loadout.weapon_float`.
- An action whose bundle key ends with `_stk` gets an appended empty `span.action-sticker-badge` with `title="Sticker variant"`, `role="img"` and `aria-label="Sticker variant"`. The badge is drawn by CSS, carries no text and leaves the label string unchanged.
- Locked-drawer rows are `div.locked-action-item[data-action]` containers with `title` and child `span.locked-action-name`/`span.locked-action-reason` (`missingReason`), not `button` elements, so clicking a locked row cannot call `selectAction`.

Data attributes on deck and loadout controls include `data-primary-action`, `data-action`, `data-weapon-class`, `data-weapon-match`, `data-social-group`, `data-combo-group`, `data-unlocked`, `data-matched-slots`, `data-combat-slot`, `data-locked-count` and `data-weapon-family`.

Interaction:

- `selectAction(id)` sets `state.action` to `id` and `state.frame` to `0` through `applyAction` (also resolving a valid direction on multi-direction actions and syncing palette presets), opens containing groups through `revealAction` (adding `social:<group>` to `openActionGroups` and `combo:<group>` to `openActionGroups` while deleting `combo:<group>` from `combatClosedFolds`), refreshes dependent controls, rebuilds the deck (and Slot Editor controls when on the `slots` tab), calls `setPlaying(true)` and re-renders. Clicking an unlocked action button always routes through `selectAction`.
- Clicking the active category button does nothing. Clicking another category button selects `firstUnlockedCombatActionId(bundle, state.loadout) ?? category.actions[0].id` for `combat` and `category.actions[0].id` otherwise through `selectAction`. Clicking a category button also rebuilds the deck without clearing slot equipment.
- Loadout changes come from Wardrobe item cards (`equipSlotItem(slotId, item.id)`), Combat Loadout Bar `<select>` changes (`equipSlotItem(field.slotId, value || null)`), Slot Editor equipment selects (`equipSlotItem`) and the `Q`/`E` shortcut (`equipLegacyWeapon` after `cycleWeaponChoice` over `Object.keys(bundle.weapons)`, skipped when `Q`/`E` would return the same weapon id). All three explicit-slot paths and `equipLegacyWeapon` run `nextActionForLoadout` so a current combat action that stays unlocked under the loadout is kept, while a current combat action that becomes locked by the loadout change switches to the first unlocked combat action (fallback unlocked `attack_unarmed` or `idle`). They never jump to `combatActionsForWeapon()[0]` on every equip. When `equipSlotItem` produces no loadout change, it updates `syncEquipmentUi()` and `renderWardrobeGroups()` and returns without rebuilding the deck or changing the action. Fold open state and current action are preserved on loadout changes, except that when `nextActionForLoadout` picks a different replacement action the equip helper calls `applyAction` and `revealAction` for it, opening the folds containing the replacement action.
- Switching rigs (`applyRig`) clears `openActionGroups`, `combatClosedFolds` and `lockedDrawerOpen` (resetting all folds to their default open state and the locked drawer to closed), and filters `state.loadout` to slots valid in the new bundle's `equipmentSlots`.
- Rebuilding the deck preserves keyboard focus: when the focused element is inside `#action-tabs`, the first key with a defined `dataset` value among `action`, `primaryAction`, `weaponClass`, `socialGroup`, `comboGroup`, `combatSlot` is remembered, and after rebuild focus moves to the first `button, summary, select` in `#action-tabs` with the same `dataset` value, else the current action button, else the active category button. This also keeps focus on a focused `select[data-combat-slot]` across rebuilds.
- The global Space shortcut does not toggle playback while the event target is editable or inside a `button`, `summary`, `select`, `a[href]` or `[contenteditable="true"]`.

For the 35 PA plus 14 NB3 action set, `buildActionDeckModel` yields five primary categories, four social groups and three combo groups (`sword`, `heavy`, `bow` holding eleven combo steps in total); the rendered `combat` panel groups those unlocked members into weapon-family sections with combo folds and lists any locked ones in the drawer. The shipped 14-action `side_chibi_64_mvp` bundle shows four non-empty primary categories: `locomotion`, `combat` (`attack_unarmed` unlocked because no `hand_R`/`hand_L` slots exist to fail its inferred bare-hands clauses, and `cast` unlocked only when `weapon_float` is equipped via the inferred combat table), `defense` (`guard`, `parry_recoil`) and `reaction` (`hit`, `death`). All seven other shipped bundles declare only `walk` and show `locomotion` only.

## Invariants

- There are exactly five categories, four social groups, twelve weapon classes and two style variants. `rig-player.ts` keeps `ACTION_CATEGORIES` and `CANONICAL_INTENTS` as lookup tables tied to `ActionCategory` and `Exclude<ActionIntent, ActionCategory>` by `satisfies`, so adding a category or canonical intent without extending the table fails to compile; `action-taxonomy.ts` keeps the `WeaponClass` set (`WEAPON_CLASS_IDS`) for id-token class inference.
- `LEGACY_ACTION_ALIASES` covers exactly the 35 PA action IDs and the 14 NB3 IDs, `SOCIAL_TAXONOMY` covers exactly the 14 NB3 IDs under four groups, and `VFX_ID_ALIASES` holds exactly the four mappings above. No canonical ID contains a character name.
- `inferActionTaxonomy` always returns `weaponClass` and `styleVariant`, returns `socialGroup` only for category `social`, copies `requirements` from `spec` when present, and lets an explicit `spec` field win over inference.
- Inherited property names are never aliases, canonical IDs, intents or weapon classes (own-property checks via `Object.hasOwn`).
- `resolveActionId` prefers an exact bundle key over any alias.
- `listActionsByCategory` returns actual bundle keys in bundle order and omits empty categories; `getComboChain` returns playable keys ordered by `step` and a one-element array for an unresolvable or combo-less input.
- `ActionSlotRequirement` is DNF: an inner clause array holds only when all its clauses hold, and the outer requirement holds on the first inner array that holds, whose deduplicated slot list becomes `matchedBySlots`. Non-combat actions without explicit `requirements` and combat actions matching none of the inferred rules always evaluate to unlocked (`matchedBySlots: []`).
- Strict `dual` requires `hand_R` and `hand_L` both at class `dual`; `attack_unarmed` checks only `hand_R` and `hand_L` for `empty` (never `weapon_float`); `cast` unlocks on any one of `weapon_float` occupied, `staff`/`lantern` in `hand_R`, or `lantern` in `hand_L`.
- `playIntent('attack')` without `opts.actionId` never selects `cast`; `playIntent('combat')` and `playIntent('cast')` can. `playIntent` never picks outside its candidate filters (`category`/`canonicalId`, `socialGroup`, `styleVariant`): it chooses only from unlocked candidates when at least one matching candidate is unlocked, and only from the matching candidate set when all are locked. An unknown intent, an intent with zero matching candidates after filters and an unresolvable `opts.actionId` throw; all-locked matching candidates do not throw.
- A bundle without `taxonomy` or `weaponClass` metadata resolves every value from the action or gear ID, and `setWeapon` routes to `primaryWeaponSlot` (default `hand_R` when present).
- The runtime stays zero-DOM and zero-dependency, and the Viewer copy stays self-contained. Runtime and Viewer `inferActionRequirements` and `evaluateActionAvailability` keep the same explicit-requirement precedence, non-combat bypass, default combat rule priority, clause states and failure message formats; a change to one without the other contradicts this spec.
- The Viewer renders exactly one primary button per non-empty category (`primaryCount` is at most five in `buildActionDeckModel`); empty categories and empty post-filter family sections are never rendered.
- Non-combat folding never removes an action from its category: social-folded members remain in the deck model and render inside their group's fold. On the combat panel, locked actions are intentionally not rendered as action buttons in `.action-tree` and are listed only as non-button rows inside `#locked-actions-drawer` with `missingReason`.
- A loadout change keeps the current action when it remains unlocked; when it locks a playing combat action, the replacement comes only from the unlocked-first fallback chain (`unlockedActions[0]` → unlocked `attack_unarmed` → unlocked `idle`), never from locked candidates. An unchanged loadout from `equipSlotItem` leaves the current action and deck unchanged. Switching rigs resets `openActionGroups`, `combatClosedFolds` and `lockedDrawerOpen`.
- An action selected through the deck keeps keyboard focus across the rebuild, and social folds containing it are opened by `revealAction`; combat combo folds containing it are removed from `combatClosedFolds` so they render open.
- An explicit `action.label` always wins; the sticker badge is non-text and never changes a label.
- Space inside an interactive control keeps its native behavior.

## Where it lives

- `packages/runtime/src/action-taxonomy.ts` — types (including `ActionSlotClause`, `ActionSlotRequirement`, `ActionTaxonomySpec.requirements`), `LEGACY_ACTION_ALIASES`, `VFX_ID_ALIASES`, `SOCIAL_TAXONOMY`, `inferActionTaxonomy`, `gearWeaponClass` (module export used internally by the runtime player, not re-exported from the package index), `inferActionRequirements`, `evaluateActionAvailability`, `resolveActionId`, `listActionsByCategory`, `getComboChain`.
- `packages/runtime/src/rig-player.ts` — `RigPlayer.play`, `RigPlayer.playIntent` (unlocked-first pool and preference), `equippedWeaponClass` slot scan, `setSlot`/`setWeapon` loadout state and `slots` passed to `evaluateActionAvailability`, `ACTION_CATEGORIES` and `CANONICAL_INTENTS`.
- `packages/runtime/src/rig-types.ts` — `SerializedActionCommon.taxonomy`, `SerializedGear.weaponClass` and `SerializedGear.grip`, `EquipmentSlotId` and `EquipmentSlotLoadout`.
- `packages/runtime/src/index.ts` — public exports of the taxonomy types, `inferActionRequirements`, `evaluateActionAvailability`, `resolveSlotSchema` and the other helpers above (excluding `gearWeaponClass`).
- `packages/workspace/src/rig-pipeline.ts` — preserves `ActionSpec.taxonomy` (including `requirements`) on `SerializedActionCommon.taxonomy` and serializes `grip`/`weaponClass` on gear.
- `packages/viewer/assets/app.js` — the mirrored tables and inference (`inferViewerActionTaxonomy`), `inferActionRequirements` and `evaluateActionAvailability`, `assignEquipmentSlot`, `buildActionDeckModel`, `buildCombatActionTree`, `combatActionsForWeapon`, `weaponActionAffordance`, `combatLoadoutModel`, `combatSlotBadge`, `nextActionForLoadout`, `firstUnlockedCombatActionId`, and `buildActions` deck/loadout-bar/locked-drawer rendering and interaction.
- `packages/viewer/assets/styles.css` — deck layout, `combat-loadout-bar`, `action-tree`, `combat-slot-badge`, `locked-actions-drawer`, `weapon-match` and the sticker badge.
- `packages/viewer/assets/index.html` — the `#action-tabs` container.
- `packages/runtime/test/action-taxonomy.test.ts`, `packages/runtime/test/rig-player.test.ts`, `packages/viewer/test/action-taxonomy-ui.test.ts` and `packages/viewer/test/wave10-studio-ux.test.ts` — the acceptance tests for this contract.

## Change obligations

A change to any of the following must update this page and the matching acceptance test in the same change:

- a category, social group, weapon class, style variant, canonical ID or alias entry;
- the inference order, the built-in combo chains or the resolution precedence;
- `ActionSlotClause`/`ActionSlotRequirement` states, the `requirements` precedence or `inferActionRequirements` default table and priority order;
- `evaluateActionAvailability` unlocked/locked result shapes, `matchedBySlots` or `missingReason` formats (runtime and Viewer together);
- the intent set, the `attack` versus `cast` rule, the candidate filters, the unlocked-first `pool` rule, the `opts.actionId` bypass or the `equippedWeaponClass` slot scan and weapon-class preference;
- the optional `taxonomy` or `weaponClass`/`grip` serialized fields;
- the Viewer deck model (`buildActionDeckModel`, `buildCombatActionTree`), its data attributes, the Combat Loadout Bar fields or `#locked-actions-drawer` behavior, the label fallback, the sticker badge, the `equipSlotItem`/`equipLegacyWeapon`/`nextActionForLoadout` equip and fallback rules, focus or Space behavior.

The runtime tables and the Viewer's shared copies (`action-taxonomy.ts` with `inferActionRequirements`/`evaluateActionAvailability` and the Viewer mirrors in `app.js`) must change together; a difference in shared rules contradicts this spec. A change that makes an empty category render, lets a locked-drawer row play a locked action, relaxes strict `dual` or `attack_unarmed`/`cast` preconditions beyond their declared clauses, or lets `playIntent('attack')` without `opts.actionId` select `cast` contradicts the invariants above.
