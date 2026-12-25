/**
 * Static Global Hub reference metadata (zero bundled rig JSONs).
 * Supports the 5 skills, 19 VFX filters/labels, 8 starter template specs,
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
    descEn: 'End-to-end character creation & app integration from one prompt',
    descZh: '一句话生成角色并集成进项目',
    promptEn: 'Use pxs-create to generate a 64px side-view adventurer with idle, run and attack actions and wire it into this web app.',
    promptZh: '用 pxs-create 帮我生成一个横版 64px 像素冒险者角色，含待机、跑动、攻击动作并接入当前网页项目。',
  },
  {
    id: 'pxs-character-gen',
    descEn: 'Step-by-step CLI pipeline for ref cards & rig pack',
    descZh: '分步调用 CLI 生成参考卡与角色包',
    promptEn: 'Use pxs-character-gen to build a studio_64_iso8 8-way swordsman via ref cards -> image gen -> rig pack.',
    promptZh: '用 pxs-character-gen 按参考卡 -> 生图 -> rig pack 流程创建一个 studio_64_iso8 等距 8 向剑士。',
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

export interface StarterTemplateSpec {
  id: string;
  profile: string;
  persp: 'side' | 'iso8' | 'quad' | 'heroic';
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
    cliCommand: 'npx -y @pxs-gen/cli rig starter --profile side_chibi_64',
  },
  {
    id: 'cozy_48_pilot',
    profile: 'cozy_48',
    persp: 'side',
    labelEn: 'Cozy 48',
    labelZh: '舒适横版 48',
    descEn: 'Compact side-scroller pixel sprite',
    descZh: '轻量横版像素角色',
    cell: 48,
    viewportW: 48,
    viewportH: 60,
    actionCount: 1,
    directions: ['S', 'E', 'N'],
    weapons: [],
    hats: ['cozy_hat'],
    outfits: ['cozy_tunic'],
    cliCommand: 'npx -y @pxs-gen/cli rig starter --profile cozy_48',
  },
  {
    id: 'studio_64_pilot',
    profile: 'studio_64',
    persp: 'side',
    labelEn: 'Studio 64',
    labelZh: '工作室横版 64',
    descEn: 'Detailed 64px side-view proportions',
    descZh: '精细横版比例',
    cell: 64,
    viewportW: 64,
    viewportH: 80,
    actionCount: 1,
    directions: ['S', 'E', 'N'],
    weapons: ['jade_sword'],
    hats: ['jade_crown'],
    outfits: ['xianxia_robe'],
    cliCommand: 'npx -y @pxs-gen/cli rig starter --profile studio_64',
  },
  {
    id: 'cozy_48_iso8',
    profile: 'cozy_48_iso8',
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
    cliCommand: 'npx -y @pxs-gen/cli rig starter --profile cozy_48_iso8',
  },
  {
    id: 'studio_64_iso8',
    profile: 'studio_64_iso8',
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
    cliCommand: 'npx -y @pxs-gen/cli rig starter --profile studio_64_iso8',
  },
  {
    id: 'chibi_32_iso8',
    profile: 'chibi_32_iso8',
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
    cliCommand: 'npx -y @pxs-gen/cli rig starter --profile chibi_32_iso8',
  },
  {
    id: 'heroic_128_pilot',
    profile: 'heroic_128',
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
    cliCommand: 'npx -y @pxs-gen/cli rig starter --profile heroic_128',
  },
  {
    id: 'quad_pet_64_shiba',
    profile: 'quad_pet_64',
    persp: 'quad',
    labelEn: 'Quad Pet 64 Shiba',
    labelZh: '四足柴犬 64',
    descEn: '5-way quadruped + dual weapon slots',
    descZh: '5 向四足 + 双武器挂点',
    cell: 64,
    viewportW: 64,
    viewportH: 72,
    actionCount: 1,
    directions: ['S', 'SE', 'E', 'NE', 'N'],
    weapons: ['mini_pack', 'spirit_bell'],
    hats: ['tiny_crown'],
    outfits: ['adventure_bandana'],
    cliCommand: 'npx -y @pxs-gen/cli rig starter --profile quad_pet_64',
  },
];

export const PERSPECTIVE_LABELS: Record<StarterTemplateSpec['persp'], { en: string; zh: string }> = {
  side: { en: 'Side', zh: '横版' },
  iso8: { en: 'Iso 8-way', zh: '等距 8 向' },
  quad: { en: 'Quadruped', zh: '四足' },
  heroic: { en: 'Heroic', zh: '高精立绘' },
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

export function buildStarterPrompt(spec: StarterTemplateSpec, locale: Locale = 'en-US'): string {
  const persp = PERSPECTIVE_LABELS[spec.persp];
  return locale === 'zh-CN'
    ? `用 pxs-create 基于 ${spec.profile} (${spec.viewportW}×${spec.viewportH} ${persp.zh}) 规格生成一个像素角色，包含待机与行走动作。`
    : `Use pxs-create with profile ${spec.profile} (${spec.viewportW}×${spec.viewportH} ${persp.en}) to generate a pixel character with idle and walk actions.`;
}
