export type RGBA = [number, number, number, number];

export type ShadeLevel = 0 | 1 | 2 | 3 | 4 | 5;

export interface ColorRamp {
  outline?: RGBA;
  deep?: RGBA;
  dark: RGBA;
  mid: RGBA;
  light: RGBA;
  highlight?: RGBA;
}

export interface ResolvedColorRamp {
  outline: RGBA;
  deep: RGBA;
  dark: RGBA;
  mid: RGBA;
  light: RGBA;
  highlight: RGBA;
}

export interface PaletteSpec {
  id: string;
  uid?: string;
  name: string;
  ink: RGBA;
  stylePreset?: 'sunlit_craft' | 'retro_dungeon' | 'vintage_ink';
  slots: Record<string, ColorRamp>;
}

export type SymbolDef =
  | { kind: 'ink'; rgba?: RGBA }
  | { kind: 'color'; slot: string; shade: ShadeLevel; rgba?: RGBA };

export type SymbolMapping = Record<string, SymbolDef>;

export interface Point2D {
  x: number;
  y: number;
}

export type PixelToken =
  | { kind: 'ink'; rgba?: RGBA }
  | { kind: 'color'; slot: string; shade: ShadeLevel; rgba?: RGBA };

export interface ParsedGrid {
  width: number;
  height: number;
  anchor: Point2D;
  pixels: (PixelToken | null)[];
}

export type PartLayerRole = 'body' | 'equipment' | 'vfx';

export type BodySlotId = 'head' | 'torso' | 'bust' | 'arms' | 'legs';

export type EquipSlotId =
  | 'hair'
  | 'helmet'
  | 'chest'
  | 'arms_gear'
  | 'legs_gear'
  | 'cape'
  | 'weapon'
  | 'offhand';

export type PartCategory =
  | 'body_head'
  | 'body_torso'
  | 'body_bust'
  | 'body_arms'
  | 'body_legs'
  | 'equip_hair'
  | 'equip_helmet'
  | 'equip_chest'
  | 'equip_arms_gear'
  | 'equip_legs_gear'
  | 'equip_cape'
  | 'equip_weapon'
  | 'equip_offhand'
  | 'vfx';

export type PoseVariant =
  | 'default'
  | 'idle_a'
  | 'idle_b'
  | 'walk_a'
  | 'pass_a'
  | 'walk_b'
  | 'pass_b'
  | 'windup'
  | 'strike'
  | 'follow'
  | 'thrust'
  | 'guard_low'
  | 'upward'
  | 'back_swing';

export type WeaponClass =
  | 'unarmed'
  | 'sword'
  | 'heavy'
  | 'bow'
  | 'staff'
  | 'polearm'
  | 'dual';

export interface PartSpec {
  id: string;
  uid?: string;
  name: string;
  category: PartCategory;
  role: PartLayerRole;
  weaponClass?: WeaponClass;
  animationOverrides?: Partial<Record<string, string>>;
  anchor: Point2D;
  symbols?: SymbolMapping;
  noOutline?: boolean;
  hidesHair?: boolean;
  attackOnly?: boolean;
  grid: string[];
  variants?: Partial<Record<PoseVariant, { anchor?: Point2D; grid: string[] }>>;
  tags?: string[];
  extensions?: Record<string, unknown>;
}

export interface ParsedPart {
  id: string;
  category: PartCategory;
  role: PartLayerRole;
  noOutline: boolean;
  hidesHair: boolean;
  attackOnly: boolean;
  defaultGrid: ParsedGrid;
  variants: Partial<Record<PoseVariant, ParsedGrid>>;
}

export type LayerGroupId =
  | 'cape'
  | 'legs'
  | 'torso'
  | 'bust'
  | 'head'
  | 'arms'
  | 'offhand'
  | 'weapon'
  | 'vfx';

export interface LayerFrameTransform {
  dx?: number;
  dy?: number;
  variant?: PoseVariant;
  partOverride?: string | null;
  hidden?: boolean;
}

export interface KeyframeSpec {
  durationMs: number;
  layers: Partial<Record<LayerGroupId, LayerFrameTransform>>;
}

export interface ModularAnimationSpec {
  id: string;
  uid?: string;
  name: string;
  loop: boolean;
  frames: KeyframeSpec[];
}

export type CharacterOutlineStyle = 'classic_ink' | 'sel_out_unified' | 'sticker_unified';

export interface CharacterRecipe {
  id: string;
  uid?: string;
  name: string;
  paletteId: string;
  cellWidth: number;
  cellHeight: number;
  groundY: number;
  rigProfile?: 'standard' | 'large';
  outlineStyle?: CharacterOutlineStyle;
  animationMotionScale?: number;
  layerAnchors?: Partial<Record<LayerGroupId, Point2D>>;
  slotPaletteOverrides?: Partial<Record<EquipSlotId, Partial<Record<string, ColorRamp>>>>;
  body: {
    head: string;
    torso: string;
    bust?: string | null;
    arms: string;
    legs: string;
  };
  equipment: Partial<Record<EquipSlotId, string | null>>;
  animations: string[];
}

export interface ModularAssetRegistry {
  palettes: Record<string, PaletteSpec>;
  parts: Record<string, PartSpec>;
  animations: Record<string, ModularAnimationSpec>;
}

export interface ModularAssetDatabase extends ModularAssetRegistry {
  recipes: Record<string, CharacterRecipe>;
}

export interface RenderedFrame {
  width: number;
  height: number;
  durationMs: number;
  rgba: Uint8ClampedArray;
}

export interface CompiledModularAnimation {
  id: string;
  name: string;
  loop: boolean;
  frames: RenderedFrame[];
  spec: ModularAnimationSpec;
}

export interface CompiledModularCharacter {
  recipe: CharacterRecipe;
  animations: CompiledModularAnimation[];
  sheetWidth: number;
  sheetHeight: number;
  sheetRgba: Uint8ClampedArray;
}
