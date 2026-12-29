export { canonicalStringify } from './canonical-json.ts';
export { decodeGridFromPng, decodePng, encodePng } from './png.ts';
export { encodeGif } from './gif.ts';
export { encodeZip } from './zip.ts';
export type { ExportFile, ExportFormat, ExportOptions } from './export-types.ts';
export { WorkspaceError, sha256 } from './errors.ts';
export type { WorkspaceErrorCode } from './errors.ts';
export type { GifFrame, GifOptions } from './gif.ts';
export { extractNb3, extractFromPng, sampleVirtualGrid, sampleVirtualGridRgba, hasTransparentBackground, removeMagentaAndDefringe, encodeRgbaPng, ARCH_GRID, ARCH_GRID_1X2, ARCH_GRID_2X4, LOW_PITCH_THRESHOLD, FLOATING_FOOT_TOLERANCE_PX } from './extract.ts';
export type { ExtractOptions, ExtractResult, ExtractTelemetry, Archetype, ExtractLayout, FrameStat, GridConfig1x2, RgbaImage } from './extract.ts';
export { composeRef1Card, composeActionCard, composePartCard, buildPrompt, FACE_BUDGET, HEROIC_128_2X4_SLOTS, HEROIC_256_1X2_SLOTS } from './ref-card.ts';
export type { RefCardOutput, RefCardMeta, BuiltPrompt, PromptRequest, Nb3Settings } from './ref-card.ts';
export {
  quantizeToIndexed,
  encodeIndexedPng,
  encodePaletteLut,
  decodePaletteLut,
  applyPaletteSwap,
  renderIndexedRgba,
  buildPaletteLuts,
  renderPresetRgba,
  partJsonFromRgba,
  PALETTE_PRESET_NAMES,
  SEMANTIC_GROUPS,
} from './indexed-palette.ts';
export type { IndexedImage, PaletteEntry, PartMaskPrior, PartJson, PalettePresetName, PaletteLutSet, SemanticGroup } from './indexed-palette.ts';
export { SIDE_CHIBI_64_PROFILE, COZY_48_PROFILE, COZY_48_ISO8_PROFILE, STUDIO_64_ISO8_PROFILE, CHIBI_32_PROFILE, CHIBI_32_ISO8_PROFILE, HEROIC_128_PROFILE, HEROIC_128_ISO8_PROFILE, HEROIC_256_PROFILE, HEROIC_256_ISO8_PROFILE, QUAD_PET_64_PROFILE, RIG_PROFILES, getRigProfile, MAX_PALETTE_COLORS_DEFAULT, MAX_PALETTE_COLORS_FINE, maxPaletteColorsForProfile, HAIR_OCCLUSION_MODES, WEAPON_CARRY_MODES, ACTION_WEAPON_SOCKETS, SOCKET_IDS } from './rig-profile.ts';
export type { ActionWeaponSocket, BundleSlotSchema, EquipmentSlotId, EquipmentSlotSpec, HairOcclusionMode, HeadHairSplit, RigBoxRatios, RigProfile, RigProfileId, RigViewport, SocketId, SocketLayer, WeaponCarryMode, WeaponGrip } from './rig-profile.ts';
export { emitAction, renderSide2Frame, solve2BoneIkYZ, encodePartMask, PART_MASK_LAYERS, PART_MASK_LEGEND } from './ik-emitter.ts';
export type { ActionSpec, ActionKeyframe, EmittedAction, ActionSockets, FrameSockets, SocketPose } from './ik-emitter.ts';
export { SIDE_CHIBI_64_ACTION_PRESETS } from './action-presets.ts';
export { QUAD_PET_SPECIES, listRefProfiles, synthesizeRef1, synthesizeRefAction } from './mannequin-assets.ts';
export type { QuadPetSpecies, RefProfileCatalog, RefSynthesisResult } from './mannequin-assets.ts';
export { parseRigPackSpecs, buildRigPack } from './rig-pack.ts';
export type { RigPackOptions, RigPackSummary, RigPackPathResolver } from './rig-pack.ts';
export { composeRigFrame, composeRigStrip, applyUnifiedOutline, resizeNearest, mirrorRgbaX, drawGear } from './rig-compositor.ts';
export { closeFullHeadSeam, occludeFullHeadBase } from './full-head-outfit.ts';
export type { RgbaSprite, GearSprite, HairLayerSprite, HairLayerSprites, HairLayerVisibility, Attachment, ComposeOptions, HairTopTransform } from './rig-compositor.ts';
export { compileRigCharacter, extractGearSticker, serializedToIndexed, renderSerialized, renderHairLayer, renderOutfitLayer, renderIndexedLayer, serializeIndexed, resolveActionDirection, PROFILE_ARCHETYPE } from './rig-pipeline.ts';
export type { CompileRigInput, RawActionInput, RawActionDirectionInput, RawOutfitInput, ResolvedActionDirection, RigCharacterBundle, RigLayerKey, SerializedAction, SerializedActionDirection, SerializedActionMulti, SerializedActionSingle, SerializedGear, SerializedHairFrame, SerializedHairLayers, SerializedIndexedLayer, SerializedIndexedSprite, SerializedLayerSet, SerializedOutfitInfo, RigTelemetry } from './rig-pipeline.ts';
export { exportRigCharacter } from './rig-export.ts';
export type { RigExportManifest, RigExportResult } from './rig-export.ts';
export {
  applySlotOverrides,
  defaultWeaponCarry,
  emptySlotOverrides,
  resolveGearSlot,
  resolveHairTopSlot,
  resolveWeaponCarry,
  validateSlotOverrides,
  weaponSlotForCarry,
  weaponSocketForCarry,
  RIG_SLOT_IDS,
  SLOT_OVERRIDES_SCHEMA,
} from './rig-slots.ts';
export type {
  FrameSlotOverride,
  GearAllOverride,
  GearSlotGeometry,
  GearSlotSocket,
  ResolvedGearTransform,
  ResolvedHairTopTransform,
  RigSlotId,
  SlotOverride,
  SlotOverrides,
  SlotPoint,
  SlotValidationIssue,
  SlotValidationOptions,
} from './rig-slots.ts';
export {
  resolveBuiltinModularAssetsDir,
  loadModularAssetDir,
  loadModularAssetDatabase,
  resolveColorRamp,
  resolvePixelTokenRgba,
  resolveSelOutColor,
  createDefaultSymbolMap,
  parsePartSpec,
  getVariantGrid,
  STANDARD_LAYER_ANCHORS,
  LARGE_LAYER_ANCHORS,
  resolveRecipeLayerAnchors,
  renderPoseFrame,
  resolveRecipeWeaponClass,
  resolveAnimationSpec,
  compileModularAnimation,
  compileModularCharacter,
  compileModularToRigBundle,
  createPixelSurface,
  tracePixelPerfectLine,
  stripLCorners,
  drawOrganicClump,
  drawPixelPerfectArc,
  pruneOrphanPixels,
  compositeWithSelectiveOutline,
} from './modular/index.ts';
export type {
  PixelSurface,
  ModularRenderOptions,
  ModularCompileOptions,
  RGBA,
  ShadeLevel,
  ColorRamp,
  ResolvedColorRamp,
  PaletteSpec,
  SymbolDef,
  SymbolMapping,
  Point2D,
  PixelToken,
  ParsedGrid,
  PartLayerRole,
  BodySlotId,
  EquipSlotId,
  PartCategory,
  PoseVariant,
  PartSpec,
  ParsedPart,
  LayerGroupId,
  LayerFrameTransform,
  KeyframeSpec,
  ModularAnimationSpec,
  CharacterOutlineStyle,
  CharacterRecipe,
  ModularAssetRegistry,
  ModularAssetDatabase,
  RenderedFrame,
  CompiledModularAnimation,
  CompiledModularCharacter,
} from './modular/index.ts';
