# ADR: Conceptual character protocol and unified extensions model

Status: proposed — defines the representation-agnostic character model and unified extension boundary before implementation
Date: 2026-12-14

## Problem

`PixelAlchemist` couples character concepts tightly to a two-dimensional pixel grid: five overlapping slot/category enums (`BodySlotId`, `EquipSlotId`, `PartCategory`, `PartLayerRole`, `LayerGroupId`), hardcoded canvas-size anchor tables, a boolean `flipX` facing flag, procedural drawing order with implicit pelvis clipping, per-pixel `matter` chemistry fields, and a `PartSpec` / `PxsDocument` split that drops `attackOnly` on round-trip. Carrying those assumptions directly into `pxs-gen` would lock out three-dimensional voxel backends, duplicate authoring extensions alongside backend profiles, and force every consumer to learn pixel-specific shading and chemistry schemas.

## Proposal

Establish `pxs-gen/protocol` around a minimal conceptual character core (`RigArchetype`, `MaterialPalette`, `PartAsset`, `ActionSpec`, `ClipSpec`, `BehaviorTreeSpec`, `CharacterBundle`), explicit coordinate/capability contracts, and one unified `extensions` mechanism:

1. **Canonical coordinate and transform contract**: Define Rig-Local coordinates as a right-handed Y-up space anchored at the character feet `[0, 0, 0]` (`referenceHeight` normalized to unit height). Each `RigSocketDef` declares parent-local transform composition (`inheritTransform: 'full' | 'position' | 'none'`, `inheritPose`). Backends declare supported transform channels via a capability contract (`pxs-2d` quantizes integer XY deltas and rejects non-zero `rotate` or non-unit `scale` at validation time; `vox-3d` commits to rigid socket hierarchy plus optional discrete pose snapshots).
2. **Unified `RigArchetype` and `FacingSpec`**: Replace the five parallel slot taxonomies with a single socket/slot registry. Define canonical `DirectionId` (`e`, `w`, `n`, `s`, `ne`, `nw`, `se`, `sw`) and an explicit `fallbackMap`; `mirror2D` flips only assembled visual pixels while logical sockets and `ActionVolume` shapes transform mathematically, and asymmetric parts declare `mirrorPolicy` (`allow` | `warn` | `forbid`).
3. **Structured part visibility and polymorphic geometry**: `PartAsset` carries backend geometry strictly inside `representations` (`pxs-2d` or `vox-3d`) and replaces `attackOnly` / `hidesHair` with `visibility` predicates (`whenActionTags`, `poseIn`, `poseNotIn`, `hideWhenEquipmentHidden`) and `hidesSlots`. `PxsDocument` remains solely a 2D asset envelope and migration adapter, keeping props, tiles, and scene lights outside the character core.
4. **Minimal core materials + unified `extensions` boundary**: Core `MaterialSlotDef` stores only `baseColor` (`RGBA`), optional `tags`, and `slotColorOverrides` on characters/parts—the lowest common denominator across pixel grids and voxel indices. Eliminate parallel `profiles` blocks: all backend-specific shading, 2D layout/batching, and domain chemistry move into namespaced `extensions` validated via `registerExtensionValidator(namespace, schema)`:
   - `extensions['pxs.shading2d']` — 2D `ink`, outline style (`classic_ink`, `sel_out_unified`, `sticker_unified`), and optional multi-tier ramps (auto-derived from `baseColor` when omitted).
   - `extensions['pxs.pbr']` — 3D `roughness`, `metallic`, `emissive`, and silhouette flags (defaulting to flat/diffuse from `baseColor` when omitted).
   - `extensions['pxs.rig2d']` — 2D projection metrics (`cellWidth`, `cellHeight`, `groundY`, `pixelsPerUnit`), explicit ordered `RenderBatch2DDef[]` batches, and dynamic pelvis `clipRule` (`disableWhenTargetOverridden`).
   - `extensions['pxs.rig3d']` — optional 3D transparency sort ordering.
   - `extensions['pxs.matter']` — opaque passthrough for legacy `PixelAlchemist` IUPAC chemistry and physical traits, keeping rendering, actions, and behavior trees free of chemistry dependencies.
5. **Bundle integrity**: Enforce `recordKey === asset.id`, strict ID regex `^[a-z0-9][a-z0-9_.-]{0,63}$`, relative external asset references with SHA-256 `integrity` digests, and `RenderStyleDescriptor` capability checks (`supportedBackends`, `requiredExtensionNamespaces`, `fallbackStyle`).

## Alternatives considered

- **Port `PartSpec`, `CharacterRecipe`, and `PxsMatterSpec` verbatim**: Rejected because five slot enums, pixel-space anchors, `flipX`, and per-pixel `pixelZoneMap` cannot represent 3D voxels and force chemistry onto every runtime consumer.
- **Maintain separate `profiles` and `extensions` mechanisms**: Rejected because having two extension points splits validation, complicates authoring schemas, and forces authors to fill backend shading fields before seeing a character render.
- **Keep `ColorRamp` and `PBR` fields mandatory in core `MaterialSlotDef`**: Rejected because stylized multi-tier ramps and physical PBR parameters have no lossless 1:1 equivalence; keeping core at `slot -> baseColor` and isolating shading in `extensions` lets one bundle run on both media cleanly.

## Acceptance criteria

- A single `CharacterBundle` using only core `MaterialSlotDef.baseColor`, `RigArchetype`, `PartAsset` (with both `pxs-2d` and `vox-3d` representations), `ActionSpec`, and `ClipSpec` validates cleanly under both 2D and headless 3D capability checks with zero 2D-only fields in core types.
- `PixelAlchemist` assets—including `attackOnly` weapons, `large` rigs, `sel_out_unified` characters, and `matter`-annotated parts—migrate with `extensions['pxs.matter']` preserved untouched and render pixel-identical golden PNGs without loading any chemistry module.
- Clips containing arbitrary rotation or scale fail `pxs-2d` validation deterministically, and unknown extension namespaces or vocabularies are distinguished as `unknown_preserved` (error under `--strict`).

## Risks

- **Lossy cross-backend shading**: Auto-deriving 2D ramps from `baseColor` alone may look flat without `pxs.shading2d`. Mitigation: keep deterministic hue-shifted ramp derivation in `pxs-gen/pixel` as the default fallback while allowing explicit `pxs.shading2d` overrides.
- **Extension fragmentation**: Unchecked `extensions` keys could silently drift into undocumented private APIs. Mitigation: provide built-in JSON schemas for `pxs.*` namespaces and require `registerExtensionValidator` for strict validation.
