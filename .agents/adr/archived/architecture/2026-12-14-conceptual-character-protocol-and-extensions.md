# ADR: Conceptual character protocol and unified extensions model

Status: implemented — the stable core, capability contract and namespaced extensions are implemented and proven across Pixel and headless Voxel
Date: 2026-12-14
Archived: 2026-12-17 — superseded by pixel-only fixed 64x64 humanoid convergence
Superseded-by: .agents/adr/implemented/architecture/2026-12-17-pixel-only-fixed-64x64-humanoid-convergence.md

## Problem

Pixel-specific slot taxonomies, pixel-space anchors, implicit drawing order, per-pixel chemistry and a PartSpec/PxsDocument split either leak 2D assumptions into core or drop legacy semantics such as attackOnly. Separate profile and extension mechanisms would duplicate validation and force backend authoring fields on every consumer.

## Decision

The protocol uses a flat `CharacterBundle` of representation-agnostic concepts: `RigArchetype`, `MaterialPalette`, `PartAsset`, `ActionSpec`, `ClipSpec`, equipment and explicit action maps. Canonical Rig-Local coordinates are right-handed Y-up with feet origin. Geometry lives only under backend `representations`; core materials expose only `baseColor`.

One extension registry carries all backend and domain payloads: `pxs.shading2d`, `pxs.rig2d`, `pxs.pbr`, `pxs.rig3d` and opaque `pxs.matter`. Validators register by namespace; unknown namespaces are preserved in lenient mode and rejected in strict mode. Core never executes extension behavior.

Capabilities make backend fitness executable: 2D rejects arbitrary rotation/scale/Z translation, while 3D accepts full affine/TRS transforms through `translate3D`, `rotateEuler` and `scale3D`. Structured visibility replaces attackOnly; `hidesSlots` replaces hidesHair. Action and clip routing is explicit and deterministic, with legacy naming fan-out confined to the migration adapter.

The shared-media fixture proves one frozen bundle drives Pixel and headless Voxel with identical `ClipState` before the `pxs-gen/1.0` schema is marked stable.

## Alternatives considered

- Port legacy PartSpec, CharacterRecipe and matter structures verbatim: rejected because pixel anchors, five slot enums and chemistry fields would block 3D and burden every consumer.
- Maintain separate profiles and extensions: rejected because it creates two validation and authoring paths.
- Require ramps and PBR in core materials: rejected because 2D and 3D shading are not losslessly equivalent; baseColor is the common denominator.
- Defer Voxel validation until a real renderer exists: rejected because a thin headless contract proof catches core leakage before downstream runtime/tooling work.

## Consequences

- Core is smaller but requires explicit capability and extension validation.
- Legacy migration is lossless for the scoped recipes only when unsupported legacy branches fail closed rather than silently rendering different output.
- PixelAlchemist assets remain local parity inputs; tracked fixtures are original synthetic data.
- Schema 1.0 is stable, so later changes must update the public protocol document, shared fixture and ADR together.
