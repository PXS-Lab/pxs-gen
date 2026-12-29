/**
 * Static Global Hub reference metadata (zero bundled rig JSONs).
 * Supports the 4 skills, 19 VFX filters/labels, 9 starter template specs,
 * 14 action taxonomy descriptions, and 4 shared RGB LUT swatch strips.
 */

import type { Locale } from './i18n.ts';
import type { VfxAsset } from './player.ts';
import type { ActionCategory } from './gating.ts';

export interface HubSkillSpec {
  id: string;
  descEn: string;
  descZh: string;
  promptEn: string;
  promptZh: string;
}

export const HUB_SKILLS: readonly HubSkillSpec[] = [
  {
    id: 'pxs-create',
    descEn: 'AIGC-Native or Zero-AIGC modular creation, CLI authoring & integration',
    descZh: 'AIGC 原生与零 AIGC 模块化创作、分步 CLI 及项目接入',
    promptEn: 'Use pxs-create to generate a 64px side-view adventurer with idle, run and attack actions and wire it into this web app.',
    promptZh: '用 pxs-create 帮我生成一个横版 64px 像素冒险者角色，含待机、跑动、攻击动作并接入当前网页项目。',
  },
  {
    id: 'pxs-action-create',
    descEn: 'Author & compile custom pxs-action/1 keyframe specs',
    descZh: '编写并编译自定义关键帧动作',
    promptEn: 'Use pxs-action-create to add a double-slash combat action bound to vfx_dual_cross.',
    promptZh: '用 pxs-action-create 为当前角色新增一个二连斩 combat 动作并绑定 vfx_dual_cross 特效。',
  },
  {
    id: 'pxs-character-export',
    descEn: 'Export PNG sequences, sprite sheets, GIF & engine metadata',
    descZh: '导出 PNG、图集、GIF 与引擎数据',
    promptEn: 'Use pxs-character-export to export this .pxsrig as 2x sprite sheets, GIF previews and Godot metadata.',
    promptZh: '用 pxs-character-export 把当前 .pxsrig 导出为 2× 精灵图集、GIF 预览和 Godot 元数据。',
  },
  {
    id: 'pxs-use',
    descEn: '60-second starter integration into React, Vue or Phaser',
    descZh: '60 秒接入 React、Vue 或 Phaser',
    promptEn: 'Use pxs-use to embed builtin side_chibi_64_mvp into a playable React Canvas component.',
    promptZh: '用 pxs-use 把内置示例 side_chibi_64_mvp 接入到一个带方向键移动的 React Canvas 组件。',
  },
];

export const VFX_FILTER_KEYS = ['all', 'loop', 'once', 'combat', 'move'] as const;
export type VfxFilterKey = (typeof VFX_FILTER_KEYS)[number];

export const VFX_COMBAT_IDS: ReadonlySet<string> = new Set([
  'vfx_slash_arc',
  'vfx_slash_after',
  'vfx_cast_charge',
  'vfx_cast_burst',
  'vfx_arrow_shot',
  'vfx_dual_cross',
  'vfx_heavy_smash',
  'vfx_lance_thrust',
  'vfx_punch_burst',
  'vfx_silver_rapier_thrust',
  'vfx_silver_scythe_cleave',
  'vfx_silver_whip_arc',
  'vfx_silver_reabsorb',
]);

const VFX_ZH_LABELS: Record<string, string> = {
  vfx_slash_arc: '斩击弧光',
  vfx_slash_after: '斩击残影',
  vfx_cast_charge: '施法蓄力',
  vfx_cast_burst: '施法迸发',
  vfx_roll_ball: '翻滚气团',
  vfx_skid_dust: '急停扬尘',
  vfx_arrow_shot: '风矢拖尾',
  vfx_dual_cross: '双刃十字斩',
  vfx_exhaust_sweat: '力竭喘息汗珠',
  vfx_heavy_smash: '重劈冲击',
  vfx_lance_thrust: '螺旋突刺',
  vfx_punch_burst: '疾拳爆点',
  vfx_sprint_legs: '疾跑风火轮',
  vfx_sprint_wind: '冲刺速度线',
  vfx_torch_flame_stk: '贴纸火炬焰',
  vfx_silver_rapier_thrust: '银镜刺剑流',
  vfx_silver_scythe_cleave: '银月镰刃波',
  vfx_silver_whip_arc: '银鞭离心弧',
  vfx_silver_reabsorb: '银丝回收',
};

export function vfxDisplayName(id: string, asset?: VfxAsset | null, locale: Locale = 'en-US'): string {
  if (locale === 'zh-CN' && VFX_ZH_LABELS[id]) return VFX_ZH_LABELS[id]!;
  return typeof asset?.label === 'string' && asset.label.trim() ? asset.label : id;
}

export function vfxMatchesFilter(id: string, asset: VfxAsset | null | undefined, filter: VfxFilterKey): boolean {
  if (filter === 'all') return true;
  if (filter === 'loop') return asset?.loop !== false;
  if (filter === 'once') return asset?.loop === false;
  if (filter === 'combat') return VFX_COMBAT_IDS.has(id);
  return !VFX_COMBAT_IDS.has(id);
}

export type StarterDirectionGroup = 'side2' | 'dir4' | 'dir8';

export interface StarterDirectionGroupSpec {
  id: StarterDirectionGroup;
  titleEn: string;
  titleZh: string;
  descEn: string;
  descZh: string;
}

export const STARTER_DIRECTION_GROUPS: readonly StarterDirectionGroupSpec[] = [
  {
    id: 'side2',
    titleEn: 'Side-View 2-Way',
    titleZh: '横版两向',
    descEn: 'R / L (mirrored) · side-scrolling & platformer',
    descZh: '左右 2 向（镜像翻转）· 横版动作 / 平台跳跃',
  },
  {
    id: 'dir4',
    titleEn: '4-Way Top-Down',
    titleZh: '四向',
    descEn: 'S / E / N + mirrored W · top-down RPG & fine heroic portraits',
    descZh: 'S / E / N + 镜像 W · 俯视 4 向与高精立绘',
  },
  {
    id: 'dir8',
    titleEn: '8-Way Isometric & Quadruped',
    titleZh: '八向',
    descEn: '5 canonical (S / SE / E / NE / N) + 3 mirrored · iso8 & quadruped',
    descZh: '5 主向（S / SE / E / NE / N）+ 3 镜像 · 等距 8 向与四足',
  },
];

export interface StarterTemplateSpec {
  id: string;
  profile: string;
  dirGroup: StarterDirectionGroup;
  persp: 'side' | 'topdown4' | 'iso8' | 'quad' | 'heroic';
  labelEn: string;
  labelZh: string;
  descEn: string;
  descZh: string;
  cell: number;
  viewportW: number;
  viewportH: number;
  actionCount: number;
  directions: readonly string[];
  weapons: readonly string[];
  hats: readonly string[];
  outfits: readonly string[];
  cliCommand: string;
}

export const STARTER_TEMPLATE_SPECS: readonly StarterTemplateSpec[] = [
  {
    id: 'side_chibi_64_mvp',
    profile: 'side_chibi_64',
    dirGroup: 'side2',
    persp: 'side',
    labelEn: 'Side Chibi 64',
    labelZh: '横版 Q 版 64',
    descEn: '14-action full MVP starter',
    descZh: '14 动作完整 MVP 示例',
    cell: 64,
    viewportW: 64,
    viewportH: 80,
    actionCount: 14,
    directions: [],
    weapons: ['spirit_grimoire'],
    hats: [],
    outfits: ['adventurer_tunic'],
    cliCommand: 'npx -y @pxs-gen/cli rig starter --id side_chibi_64_mvp --out public/rigs/side_chibi_64_mvp --with-vfx',
  },
  {
    id: 'cozy_48_pilot',
    profile: 'cozy_48',
    dirGroup: 'dir4',
    persp: 'topdown4',
    labelEn: 'Cozy 48',
    labelZh: '舒适四向 48',
    descEn: 'Compact 4-way top-down pixel sprite',
    descZh: '轻量 4 向俯视像素角色',
    cell: 48,
    viewportW: 48,
    viewportH: 60,
    actionCount: 1,
    directions: ['S', 'E', 'N'],
    weapons: [],
    hats: ['cozy_hat'],
    outfits: ['cozy_tunic'],
    cliCommand: 'npx -y @pxs-gen/cli rig starter --id cozy_48_pilot --out public/rigs/cozy_48_pilot --with-vfx',
  },
  {
    id: 'studio_64_pilot',
    profile: 'studio_64',
    dirGroup: 'dir4',
    persp: 'topdown4',
    labelEn: 'Studio 64',
    labelZh: '工作室四向 64',
    descEn: 'Detailed 64px 4-way proportions',
    descZh: '精细 4 向角色比例',
    cell: 64,
    viewportW: 64,
    viewportH: 80,
    actionCount: 1,
    directions: ['S', 'E', 'N'],
    weapons: ['jade_sword'],
    hats: ['jade_crown'],
    outfits: ['xianxia_robe'],
    cliCommand: 'npx -y @pxs-gen/cli rig starter --id studio_64_pilot --out public/rigs/studio_64_pilot --with-vfx',
  },
  {
    id: 'heroic_128_pilot',
    profile: 'heroic_128',
    dirGroup: 'dir4',
    persp: 'heroic',
    labelEn: 'Heroic 128',
    labelZh: '高精立绘 128',
    descEn: 'Two outfits + full-helm slot cover',
    descZh: '双装扮 + 全头盔覆盖槽位',
    cell: 128,
    viewportW: 128,
    viewportH: 148,
    actionCount: 1,
    directions: ['S', 'E', 'N'],
    weapons: [],
    hats: ['paladin_circlet'],
    outfits: ['paladin_armor', 'paladin_helm_armor'],
    cliCommand: 'npx -y @pxs-gen/cli rig starter --id heroic_128_pilot --out public/rigs/heroic_128_pilot --with-vfx',
  },
  {
    id: 'heroic_256_pilot',
    profile: 'heroic_256',
    dirGroup: 'dir4',
    persp: 'heroic',
    labelEn: 'Heroic 256',
    labelZh: '高精细像素 256',
    descEn: 'Fine-pixel 256px CC0 mannequin starter',
    descZh: '256px 细像素 CC0 灰模示例',
    cell: 256,
    viewportW: 256,
    viewportH: 296,
    actionCount: 1,
    directions: ['S', 'E', 'N'],
    weapons: [],
    hats: [],
    outfits: [],
    cliCommand: 'npx -y @pxs-gen/cli rig starter --id heroic_256_pilot --out public/rigs/heroic_256_pilot --with-vfx',
  },
  {
    id: 'chibi_32_iso8',
    profile: 'chibi_32_iso8',
    dirGroup: 'dir8',
    persp: 'iso8',
    labelEn: 'Chibi 32 Iso8',
    labelZh: '迷你等距 32',
    descEn: 'Retro 32px 8-way sprite',
    descZh: '复古 32px 8 向精灵',
    cell: 32,
    viewportW: 32,
    viewportH: 40,
    actionCount: 1,
    directions: ['S', 'SE', 'E', 'NE', 'N'],
    weapons: ['chibi_wand'],
    hats: ['chibi_beret'],
    outfits: ['urban_jacket'],
    cliCommand: 'npx -y @pxs-gen/cli rig starter --id chibi_32_iso8 --out public/rigs/chibi_32_iso8 --with-vfx',
  },
  {
    id: 'cozy_48_iso8',
    profile: 'cozy_48_iso8',
    dirGroup: 'dir8',
    persp: 'iso8',
    labelEn: 'Cozy 48 Iso8',
    labelZh: '舒适等距 48',
    descEn: '8-way isometric RPG starter',
    descZh: '8 向等距视角 RPG',
    cell: 48,
    viewportW: 48,
    viewportH: 60,
    actionCount: 1,
    directions: ['S', 'SE', 'E', 'NE', 'N'],
    weapons: [],
    hats: ['cozy_hat'],
    outfits: ['cozy_tunic'],
    cliCommand: 'npx -y @pxs-gen/cli rig starter --id cozy_48_iso8 --out public/rigs/cozy_48_iso8 --with-vfx',
  },
  {
    id: 'studio_64_iso8',
    profile: 'studio_64_iso8',
    dirGroup: 'dir8',
    persp: 'iso8',
    labelEn: 'Studio 64 Iso8',
    labelZh: '工作室等距 64',
    descEn: '8-way detailed isometric fighter',
    descZh: '8 向精细等距角色',
    cell: 64,
    viewportW: 64,
    viewportH: 80,
    actionCount: 1,
    directions: ['S', 'SE', 'E', 'NE', 'N'],
    weapons: ['jade_sword'],
    hats: ['jade_crown'],
    outfits: ['xianxia_robe'],
    cliCommand: 'npx -y @pxs-gen/cli rig starter --id studio_64_iso8 --out public/rigs/studio_64_iso8 --with-vfx',
  },
  {
    id: 'quad_pet_64_shiba',
    profile: 'quad_pet_64',
    dirGroup: 'dir8',
    persp: 'quad',
    labelEn: 'Quad Pet 64 Shiba',
    labelZh: '四足柴犬 64',
    descEn: '8-way quadruped (5 canonical) + dual weapon slots',
    descZh: '8 向四足（5 主向）+ 双武器挂点',
    cell: 64,
    viewportW: 64,
    viewportH: 72,
    actionCount: 1,
    directions: ['S', 'SE', 'E', 'NE', 'N'],
    weapons: ['mini_pack', 'spirit_bell'],
    hats: ['tiny_crown'],
    outfits: ['adventure_bandana'],
    cliCommand: 'npx -y @pxs-gen/cli rig starter --id quad_pet_64_shiba --out public/rigs/quad_pet_64_shiba --with-vfx',
  },
];

export const PERSPECTIVE_LABELS: Record<StarterTemplateSpec['persp'], { en: string; zh: string }> = {
  side: { en: 'Side 2-way', zh: '横版 2 向' },
  topdown4: { en: '4-way', zh: '俯视 4 向' },
  iso8: { en: 'Iso 8-way', zh: '等距 8 向' },
  quad: { en: 'Quad 8-way', zh: '四足 8 向' },
  heroic: { en: 'Heroic 4-way', zh: '高精 4 向' },
};

export interface ActionTaxonomySpec {
  id: string;
  category: ActionCategory;
  descEn: string;
  descZh: string;
}

export const ACTION_CATEGORY_SPECS: readonly ActionTaxonomySpec[] = [
  { id: 'idle', category: 'locomotion', descEn: 'Looping breathing pose', descZh: '循环呼吸待机' },
  { id: 'walk', category: 'locomotion', descEn: 'Steady walk cycle', descZh: '匀速行走循环' },
  { id: 'run', category: 'locomotion', descEn: 'Fast sprint stride', descZh: '快速奔跑循环' },
  { id: 'walk_exhausted', category: 'locomotion', descEn: 'Fatigued slow walk', descZh: '力竭慢走循环' },
  { id: 'skid', category: 'locomotion', descEn: 'Stop-slide brake', descZh: '急停滑步刹车' },
  { id: 'jump', category: 'locomotion', descEn: 'Upward launch arc', descZh: '起跳上升帧' },
  { id: 'fall', category: 'locomotion', descEn: 'Airborne descent', descZh: '空中下落帧' },
  { id: 'roll', category: 'locomotion', descEn: 'Dodge roll burst', descZh: '翻滚闪避动作' },
  { id: 'attack_unarmed', category: 'combat', descEn: 'Quick melee strike', descZh: '空手近战打击' },
  { id: 'cast', category: 'combat', descEn: 'Charge & spell release', descZh: '施法蓄力释放' },
  { id: 'guard', category: 'defense', descEn: 'Sustained block stance', descZh: '持盾/架势格挡' },
  { id: 'parry_recoil', category: 'defense', descEn: 'Block knockback', descZh: '弹反后仰硬直' },
  { id: 'hit', category: 'reaction', descEn: 'Damage flinch frame', descZh: '受击闪避反应' },
  { id: 'death', category: 'reaction', descEn: 'Defeat collapse pose', descZh: '倒地终结姿态' },
];

export interface SharedLutStrip {
  key: 'original' | 'ember' | 'frost' | 'forest';
  swatches: readonly string[];
  descEn: string;
  descZh: string;
}

export const SHARED_LUT_STRIPS: readonly SharedLutStrip[] = [
  { key: 'original', swatches: ['#9f4b45', '#ca685a', '#c8ab93', '#fdb495', '#fdbea4'], descEn: 'Default balanced ramp', descZh: '默认原始色阶' },
  { key: 'ember', swatches: ['#703119', '#e9aa7f', '#8e2826', '#f7d0b0', '#f9d4b5'], descEn: 'Warm forged amber', descZh: '暖炽余烬色阶' },
  { key: 'frost', swatches: ['#517596', '#e3bab0', '#366da2', '#f5ded4', '#f7e2d8'], descEn: 'Cool slate & glacier', descZh: '清冷霜蓝色阶' },
  { key: 'forest', swatches: ['#5c391c', '#e3b487', '#4a7c41', '#f2d0ae', '#f4d4b3'], descEn: 'Earthy moss & bark', descZh: '自然林绿色阶' },
];

export interface PipelineSpec {
  id: 'ai-nb3' | 'modular-64';
  badgeEn: string;
  badgeZh: string;
  titleEn: string;
  titleZh: string;
  descEn: string;
  descZh: string;
  cliCommand: string;
  promptEn: string;
  promptZh: string;
}

export const PIPELINE_SPECS: readonly PipelineSpec[] = [
  {
    id: 'ai-nb3',
    badgeEn: 'AIGC-Native',
    badgeZh: 'AIGC 原生',
    titleEn: 'NB3 Native-Alpha Pipeline',
    titleZh: 'NB3 原生透明管线',
    descEn: '12 profiles, multi-direction (iso8 / topdown4 / 128px / 256px / quadruped), default transparent RGBA cards, Pilot Gate.',
    descZh: '12 档规格、多视角（等距 8 向 / 俯视 4 向 / 128px / 256px 细像素高精 / 四足）、默认原生透明底卡与 Pilot Gate 审核。',
    cliCommand: 'npx -y @pxs-gen/cli ref --ref1 --profile side_chibi_64 --out ./.pxs-gen/hero/ref1',
    promptEn: 'Use pxs-create to generate a custom pixel character via NB3 native-alpha cards and integrate it into this project.',
    promptZh: '用 pxs-create 走 NB3 原生透明管线生成一个自定义像素角色，并接入当前项目。',
  },
  {
    id: 'modular-64',
    badgeEn: 'Zero-AIGC · 64×64',
    badgeZh: '零 AIGC · 64×64',
    titleEn: 'Modular 64×64 & base-dress',
    titleZh: '64×64 模块化与非破坏叠穿',
    descEn: 'Deterministic local compiler (28 animations, 2 palettes, zero image generation) plus non-destructive base-dress overlays.',
    descZh: '确定性本地编译（28 套内置动画、2 套调色板、零图像生成调用），支持在素体上非破坏性叠穿换装。',
    cliCommand: 'npx -y @pxs-gen/cli modular compile --recipe base_female --out base_female.pxsrig',
    promptEn: 'Use pxs-create with the Zero-AIGC base-dress / modular 64x64 pipeline to compile a deterministic character into .pxsrig.',
    promptZh: '用 pxs-create 走零 AIGC 的 64×64 模块化 / base-dress 管线编译一个确定性像素角色并输出为 .pxsrig。',
  },
];

export interface ModularRecipeSpec {
  id: string;
  recipeId: string;
  profile: string;
  paletteId: string;
  labelEn: string;
  labelZh: string;
  cell: number;
  viewportW: number;
  viewportH: number;
  actionCount: number;
  listedActions: number;
  cliCommand: string;
}

export const MODULAR_RECIPE_SPECS: readonly ModularRecipeSpec[] = [
  {
    id: 'modular:base_female',
    recipeId: 'base_female',
    profile: 'side_chibi_64',
    paletteId: 'crimson_valkyrie',
    labelEn: 'Base Female',
    labelZh: '女性素体',
    cell: 64,
    viewportW: 64,
    viewportH: 80,
    actionCount: 13,
    listedActions: 11,
    cliCommand: 'npx -y @pxs-gen/cli modular compile --recipe base_female --out base_female.pxsrig',
  },
  {
    id: 'modular:base_male',
    recipeId: 'base_male',
    profile: 'side_chibi_64',
    paletteId: 'dungeon_knight',
    labelEn: 'Base Male',
    labelZh: '男性素体',
    cell: 64,
    viewportW: 64,
    viewportH: 80,
    actionCount: 13,
    listedActions: 11,
    cliCommand: 'npx -y @pxs-gen/cli modular compile --recipe base_male --out base_male.pxsrig',
  },
];

export function buildModularPrompt(spec: ModularRecipeSpec, locale: Locale = 'en-US'): string {
  return locale === 'zh-CN'
    ? `用 pxs-create 走零 AIGC 64×64 模块化管线编译配方 ${spec.recipeId}（${spec.paletteId}，${spec.listedActions}→${spec.actionCount} 动作）为 .pxsrig，或在此素体上执行 base-dress 叠穿换装。`
    : `Use pxs-create with the Zero-AIGC modular 64x64 pipeline to compile recipe ${spec.recipeId} (${spec.paletteId}, ${spec.listedActions}→${spec.actionCount} actions) to .pxsrig, or layer gear on it with base-dress.`;
}

export function buildStarterPrompt(spec: StarterTemplateSpec, locale: Locale = 'en-US'): string {
  const persp = PERSPECTIVE_LABELS[spec.persp];
  return locale === 'zh-CN'
    ? `用 pxs-create 基于 ${spec.profile} (${spec.viewportW}×${spec.viewportH} ${persp.zh}) 规格生成一个像素角色，包含待机与行走动作。`
    : `Use pxs-create with profile ${spec.profile} (${spec.viewportW}×${spec.viewportH} ${persp.en}) to generate a pixel character with idle and walk actions.`;
}
