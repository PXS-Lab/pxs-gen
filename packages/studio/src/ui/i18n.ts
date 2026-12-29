/// <reference lib="dom" />

/**
 * Pixel Atelier bilingual dictionary (zh-CN / en-US), locale detection, and live switching.
 */

import { isRecord } from './guards.ts';
import { sanitizeIdentifier } from './bridge.ts';

export type Locale = 'zh-CN' | 'en-US';

export const SUPPORTED_LOCALES: readonly Locale[] = ['zh-CN', 'en-US'];
export const DEFAULT_LOCALE: Locale = 'en-US';

export interface NavigatorLocaleLike {
  languages?: readonly unknown[] | null;
  language?: unknown;
}

/**
 * Resolves hostContext.locale -> navigator.languages[0] / navigator.language.
 * Any zh* tag maps to Simplified Chinese (zh-CN); every other non-empty tag maps to en-US.
 */
export function resolveLocale(
  hostLocale?: unknown,
  navigatorLike?: NavigatorLocaleLike | null,
): Locale {
  const nav = navigatorLike !== undefined
    ? navigatorLike
    : (typeof navigator !== 'undefined' ? navigator : undefined);
  const candidates: unknown[] = [hostLocale];
  if (nav) {
    if (Array.isArray(nav.languages) && nav.languages.length > 0) candidates.push(nav.languages[0]);
    candidates.push(nav.language);
  }
  for (const candidate of candidates) {
    if (typeof candidate !== 'string') continue;
    const trimmed = candidate.trim();
    if (!trimmed) continue;
    return /^zh/i.test(trimmed) ? 'zh-CN' : 'en-US';
  }
  return DEFAULT_LOCALE;
}

export function resolveLocaleFromContext(
  context: unknown,
  navigatorLike?: NavigatorLocaleLike | null,
): Locale {
  const record = isRecord(context) ? context : {};
  return resolveLocale(record.locale, navigatorLike);
}

const EN_US = {
  useInProject: 'Use in Project',
  refine: 'Refine…',
  getCode: 'Get Code',
  details: 'Details',
  send: 'Send',
  cancel: 'Cancel',
  copy: 'Copy',
  copied: 'Copied',
  close: 'Close',
  play: 'Play',
  pause: 'Pause',
  prevFrame: 'Previous frame',
  nextFrame: 'Next frame',
  flip: 'Flip horizontal',
  zoomOut: 'Zoom out',
  zoomIn: 'Zoom in',
  zoomAuto: 'Auto fit',
  backdrop: 'Backdrop',
  bdDarkroom: 'Darkroom backdrop',
  bdPaper: 'Warm paper backdrop',
  bdAlpha: 'Alpha grid backdrop',
  motion: 'Motion',
  direction: 'Direction',
  dirMirroredFrom: 'Mirrored from {dir}',
  palette: 'Palette',
  outfit: 'Outfit',
  baseOutfit: 'Base body',
  layers: 'Layers',
  weapon: 'Weapon',
  headgear: 'Headgear',
  vfx: 'VFX',
  vfxHintOn: 'VFX overlay enabled',
  vfxHintIdle: 'Visible on run, skid, roll, exhaust, attack, cast',
  fullHeadHint: 'Full-head outfit covers standard headgear slot',
  frameOf: 'Frame {i} / {n}',
  defaultOutfitClean: 'Matches saved default outfit',
  dirtyOutfitLabel: 'Unsaved default outfit change',
  baseBodyCannotSave: 'Base body cannot be saved as default',
  readOnlySaveHint: 'Host is read-only — cannot save',
  timelineLabel: 'Frame timeline',
  frameLabel: 'Frame {n}',
  saveDefaultOutfit: 'Save as Default Outfit',
  saving: 'Saving…',
  savedDefaultOutfit: 'Saved as default outfit',
  saveOverrides: 'Save',
  savedOverrides: 'Saved overrides',
  saveReadOnlyBuiltin: 'Built-in demo is read-only',
  saveConflict: 'File changed on disk — reload first',
  conflictTitle: 'File changed on disk since you opened it.',
  reloadFile: 'Reload File',
  conflictReloaded: 'Reloaded latest file from disk',
  emptyTitle: 'No project characters yet',
  emptyDesc: 'Ask the agent to generate a character, or browse a Starter Demo to test playback right away.',
  emptyCta: 'Open Starter Demo',
  refinePlaceholder: 'Describe what to adjust…',
  chipSilhouette: 'Silhouette',
  chipMotion: 'Motion',
  chipColors: 'Colors',
  chipOutfit: 'Outfit',
  catLocomotion: 'Locomotion',
  catCombat: 'Combat',
  catDefense: 'Defense',
  catReaction: 'Reaction',
  catOther: 'Other',
  palOriginal: 'Original',
  palEmber: 'Ember',
  palFrost: 'Frost',
  palForest: 'Forest',
  tabHtml: 'HTML <pxs-rig>',
  tabJs: 'JavaScript',
  tabReact: 'React',
  relPathNote: 'Relative path from workspace',
  builtinCodeNote: 'Built-in demo (not a workspace file)',
  specTitle: 'Specs',
  specId: 'ID',
  specPipeline: 'Pipeline',
  pipelineModular: 'Zero-AIGC Modular 64×64',
  pipelineNb3: 'PXS-Rig (AIGC-Native / Starter)',
  specProfile: 'Profile',
  specCell: 'Cell',
  specViewport: 'Viewport',
  specActions: 'Actions',
  specOutfits: 'Outfits',
  specFrameDuration: 'Frame Duration',
  specSchema: 'Format',
  specSize: 'File Size',
  specPath: 'Path',
  shortcutsTitle: 'Shortcuts',
  kbSpace: 'Play / Pause',
  kbArrows: 'Step frames',
  kbFlip: 'Flip',
  kbBg: 'Backdrop',
  kbEsc: 'Close panel',
  kbEnter: 'Send note',
  yourProject: 'Your Project',
  starterDemos: 'Starter Demos',
  refresh: 'Refresh list',
  switchChar: 'Switch character',
  switchAction: 'Switch motion',
  projectRigs: 'Project Rigs',
  library: 'Library',
  open1to1: 'Inspect 1:1',
  openInWorkbench: 'Playtest in Workbench',
  backToHub: '← Global Hub',
  modularRefBadge: 'Zero-AIGC Modular 64',
  modularGroupLabel: 'Zero-AIGC Modular 64×64',
  hubTitle: 'PXS Global Hub',
  hubSubtitle: 'Cross-project shared assets & skills · no workspace needed',
  hubWorkspace: 'Your Project',
  hubWorkspaceDesc: 'Rigs discovered in your active workspace. Click to open in Workbench.',
  hubWorkspaceBadge: 'Workspace',
  hubTabsLabel: 'Studio hub views',
  hubTabGlobal: 'Global Hub',
  hubTabWorkspace: 'Your Project',
  hubWorkspaceRefresh: 'Refresh',
  hubWorkspaceEmptyTitle: 'No project rigs discovered yet',
  hubWorkspaceEmptyDesc: 'Place compiled rig.json or .pxsrig bundles under .pxs-gen/, public/rigs/, or assets/rigs/, or create one with pxs-create, then refresh.',
  secPipelines: 'Two Creation Pipelines · One PXS-Rig Protocol',
  secPipelinesDesc: 'Both pipelines emit identical .pxsrig bundles for Studio and runtime',
  secModular: 'Zero-AIGC 64×64 Modular Recipes',
  secModularDesc: 'Compiled live · 11 listed → 13 compiled actions · zero AIGC calls',
  secSkills: 'Skills Quick Start',
  secSkillsDesc: 'One-click starter prompts to paste into chat',
  copyPrompt: 'Copy Prompt',
  secVfx: 'Shared VFX Library',
  secVfxDesc: '19 public pxs-vfx assets · animated grid',
  vfxFilterAll: 'All',
  vfxFilterLoop: 'Loop',
  vfxFilterOnce: 'Once',
  vfxFilterCombat: 'Combat',
  vfxFilterMove: 'Move & Env',
  secProfiles: 'AIGC-Native Starter Templates',
  secProfilesDesc: '9 built-in specs · grouped by direction · loaded on demand',
  starterRefBadge: 'Starter reference',
  starterCliLabel: 'CLI command',
  copyCliCmd: 'Copy CLI Command',
  secRef: 'Shared Reference',
  secActions: 'Action Categories (14)',
  secPalettes: 'Shared Palettes (4)',
  vfxLoop: 'Loop',
  vfxOnce: 'One-shot',
  vfxFrames: '{n} frames',
  vfxDuration: '{ms} ms/frame',
  vfxCopyId: 'Copy VFX ID',
  vfxCopyBind: 'Copy Binding JSON',
  appearance: 'Appearance',
  appearanceCollapse: 'Collapse appearance panel',
  appearanceExpand: 'Expand appearance panel',
  speed: 'Playback speed',
  loopToggle: 'Loop playback',
  scrubTimeline: 'Scrub frame timeline',
  railVfx: 'Shared VFX Library',
  railTweak: 'Socket & Layer Tweak',
  railOnion: 'Onion Skin',
  railInspect: 'Inspect Overlay',
  railExport: 'Export PNG & GIF',
  vfxDrawerEmpty: 'Select a VFX card to overlay it live on the character.',
  vfxSocket: 'Socket',
  vfxLayer: 'Layer',
  vfxTriggerFrame: 'Trigger frame',
  vfxClear: 'Clear Overlay',
  vfxSendBind: 'Send Binding JSON',
  tweakTargetGear: 'Target gear',
  tweakDragHint: 'Drag on canvas or use Arrow keys (±1px / Shift ±5px)',
  tweakLayer: 'Layer',
  layerBack: 'Back',
  layerFront: 'Front',
  tweakOutline: '1px Outline',
  outlineNone: 'None',
  outlineAuto: 'Auto',
  outlineCharcoal: 'Charcoal',
  outlineUmber: 'Umber',
  outlineChalk: 'Chalk',
  hairLayersTitle: 'Hair Layers',
  hairLayersEmpty: 'No separate hairLayers in this rig.',
  hairBack: 'Back hair',
  hairBangs: 'Bangs',
  hairTop: 'Top hair',
  tweakCompare: 'Hold to Compare',
  tweakComparing: 'Showing original',
  tweakReset: 'Reset',
  tweakCopyDelta: 'Copy Delta JSON',
  tweakSendDelta: 'Send Delta JSON',
  tweakNoGear: 'No equipped gear to tweak on this rig.',
  exportTitle: 'Export PNG & GIF',
  exportFormat: 'Format',
  exportFmtPng: 'PNG Strip',
  exportFmtGif: 'Transparent GIF',
  exportScale: 'Export scale',
  exportDownload: 'Download PNG Strip',
  exportDownloadGif: 'Download GIF',
  inspectBase: 'base y={y}',
  inspectGridHint: 'Pixel grid enabled at ≥4×',
  kbNudge: 'Nudge gear ±1px (Tweak open)',
  kbNudgeFast: 'Nudge gear ±5px',
  copiedItem: 'Copied {item}',
  sentToChat: 'Sent to chat',
  slotAll: 'None',
} as const;

export type I18nKey = keyof typeof EN_US;

const ZH_CN: Record<I18nKey, string> = {
  useInProject: '集成到项目',
  refine: '微调…',
  getCode: '获取代码',
  details: '详情',
  send: '发送',
  cancel: '取消',
  copy: '复制',
  copied: '已复制',
  close: '关闭',
  play: '播放',
  pause: '暂停',
  prevFrame: '上一帧',
  nextFrame: '下一帧',
  flip: '水平翻转',
  zoomOut: '缩小',
  zoomIn: '放大',
  zoomAuto: '自适应',
  backdrop: '背景',
  bdDarkroom: '暗房背景',
  bdPaper: '暖纸草稿背景',
  bdAlpha: '透明棋盘格',
  motion: '动作',
  direction: '方向',
  dirMirroredFrom: '镜像自 {dir}',
  palette: '配色',
  outfit: '装扮',
  baseOutfit: '基础素体',
  layers: '图层',
  weapon: '武器',
  headgear: '头饰',
  vfx: '特效',
  vfxHintOn: '已开启特效叠加',
  vfxHintIdle: '在奔跑、急停、翻滚、力竭、攻击、施法动作中生效',
  fullHeadHint: '当前为全头盔装扮，会覆盖常规头饰槽位',
  frameOf: '帧 {i} / {n}',
  defaultOutfitClean: '当前与默认装扮一致',
  dirtyOutfitLabel: '默认装扮尚未保存',
  baseBodyCannotSave: '基础素体不可设为默认装扮',
  readOnlySaveHint: '宿主为只读，无法保存',
  timelineLabel: '帧时间轴',
  frameLabel: '第 {n} 帧',
  saveDefaultOutfit: '设为默认装扮',
  saving: '保存中…',
  savedDefaultOutfit: '已设为默认装扮',
  saveOverrides: '保存',
  savedOverrides: '已保存配置',
  saveReadOnlyBuiltin: '内置示例只读',
  saveConflict: '文件已被修改，请先重新加载',
  conflictTitle: '文件在打开后已被磁盘上的其他修改更新。',
  reloadFile: '重新加载',
  conflictReloaded: '已重新加载最新文件',
  emptyTitle: '当前项目还没有角色',
  emptyDesc: '可以在对话中让 Agent 生成角色，或先打开内置示例体验播放效果。',
  emptyCta: '打开内置示例',
  refinePlaceholder: '输入你想调整的细节…',
  chipSilhouette: '轮廓',
  chipMotion: '动作',
  chipColors: '配色',
  chipOutfit: '装扮',
  catLocomotion: '移动',
  catCombat: '战斗',
  catDefense: '防御',
  catReaction: '受击',
  catOther: '其他',
  palOriginal: '原色',
  palEmber: '余烬',
  palFrost: '霜蓝',
  palForest: '林绿',
  tabHtml: 'HTML <pxs-rig>',
  tabJs: 'JavaScript',
  tabReact: 'React',
  relPathNote: '相对工作区路径',
  builtinCodeNote: '内置示例（非工作区文件）',
  specTitle: '技术规格',
  specId: '标识 ID',
  specPipeline: '生产管线',
  pipelineModular: '零 AIGC 模块化 64×64',
  pipelineNb3: 'PXS-Rig（AIGC 原生 / 内置模板）',
  specProfile: '规格档位',
  specCell: '单格尺寸',
  specViewport: '视口尺寸',
  specActions: '动作数量',
  specOutfits: '装扮数量',
  specFrameDuration: '帧间隔',
  specSchema: '格式版本',
  specSize: '文件大小',
  specPath: '文件路径',
  shortcutsTitle: '键盘快捷键',
  kbSpace: '播放 / 暂停',
  kbArrows: '逐帧',
  kbFlip: '翻转',
  kbBg: '背景',
  kbEsc: '关闭浮层',
  kbEnter: '发送微调',
  yourProject: '项目角色',
  starterDemos: '内置示例',
  refresh: '刷新列表',
  switchChar: '切换角色',
  switchAction: '切换动作',
  projectRigs: '项目角色',
  library: '角色库',
  open1to1: '1:1 查看',
  openInWorkbench: '在工作台试玩',
  backToHub: '← 返回总控台',
  modularRefBadge: '零 AIGC 模块化 64',
  modularGroupLabel: '零 AIGC 模块化 64×64',
  hubTitle: 'PXS 全局工具箱',
  hubSubtitle: '跨项目共享资产与技能 · 无需打开工作区',
  hubWorkspace: '当前项目',
  hubWorkspaceDesc: '当前工作区发现的角色资产，点击直接进入工作台预览与操控。',
  hubWorkspaceBadge: '当前项目',
  hubTabsLabel: '工具箱视图',
  hubTabGlobal: '全局资产',
  hubTabWorkspace: '当前项目',
  hubWorkspaceRefresh: '刷新',
  hubWorkspaceEmptyTitle: '当前仓库暂未发现角色资产',
  hubWorkspaceEmptyDesc: '将编译好的 rig.json 或 .pxsrig 放到 .pxs-gen/、public/rigs/ 或 assets/rigs/ 下，或用 pxs-create 创建后点击刷新即可在此查看。',
  secPipelines: '两条创作管线 · 同一 PXS-Rig 协议',
  secPipelinesDesc: '两条管线输出完全相同的 .pxsrig 包，共用同一 Studio 与运行时',
  secModular: '零 AIGC 64×64 模块化配方',
  secModularDesc: '实时编译 · 配方 11 项 → 编译 13 动作 · 零 AIGC 调用',
  secSkills: '技能速查',
  secSkillsDesc: '一键复制起手 Prompt 粘贴至对话',
  copyPrompt: '复制 Prompt',
  secVfx: '公共特效库',
  secVfxDesc: '19 个公共特效 · 实时动画预览',
  vfxFilterAll: '全部',
  vfxFilterLoop: '循环',
  vfxFilterOnce: '单次',
  vfxFilterCombat: '战斗斩击',
  vfxFilterMove: '移动与环境',
  secProfiles: 'AIGC 原生内置模板',
  secProfilesDesc: '9 套内置规格 · 按方向分组 · 按需加载',
  starterRefBadge: '选型参考模板',
  starterCliLabel: 'CLI 命令',
  copyCliCmd: '复制 CLI 命令',
  secRef: '共享参考',
  secActions: '动作分类 (14)',
  secPalettes: '共享配色 (4)',
  vfxLoop: '循环',
  vfxOnce: '单次',
  vfxFrames: '{n} 帧',
  vfxDuration: '{ms} ms/帧',
  vfxCopyId: '复制 ID',
  vfxCopyBind: '复制绑定 JSON',
  appearance: '外观',
  appearanceCollapse: '收起外观面板',
  appearanceExpand: '展开外观面板',
  speed: '播放倍速',
  loopToggle: '循环播放',
  scrubTimeline: '拖拽搓帧时间轴',
  railVfx: '公共特效库',
  railTweak: '组件微调',
  railOnion: '洋葱皮',
  railInspect: '审片辅助',
  railExport: '导出 PNG 与透明 GIF',
  vfxDrawerEmpty: '点击任意特效卡片即可实时试挂到当前角色。',
  vfxSocket: '挂点',
  vfxLayer: '层级',
  vfxTriggerFrame: '触发帧',
  vfxClear: '清除试挂',
  vfxSendBind: '发送绑定 JSON',
  tweakTargetGear: '目标组件',
  tweakDragHint: '画布直接拖拽，或方向键微调（±1px / Shift ±5px）',
  tweakLayer: '前后层级',
  layerBack: '后层',
  layerFront: '前层',
  tweakOutline: '1px 外描边',
  outlineNone: '无',
  outlineAuto: '自适应深色',
  outlineCharcoal: '炭黑',
  outlineUmber: '深褐',
  outlineChalk: '浅粉笔色',
  hairLayersTitle: '头发三层显隐',
  hairLayersEmpty: '当前角色无独立 hairLayers。',
  hairBack: '后发',
  hairBangs: '刘海',
  hairTop: '头顶',
  tweakCompare: '按住对比原态',
  tweakComparing: '正在显示原态',
  tweakReset: '复位',
  tweakCopyDelta: '复制 Delta JSON',
  tweakSendDelta: '发送 Delta JSON',
  tweakNoGear: '当前未佩戴可微调组件。',
  exportTitle: '导出 PNG 与透明 GIF',
  exportFormat: '格式',
  exportFmtPng: 'PNG 条带',
  exportFmtGif: '透明 GIF',
  exportScale: '导出倍率',
  exportDownload: '下载 PNG 条带',
  exportDownloadGif: '下载透明 GIF',
  inspectBase: '基准 y={y}',
  inspectGridHint: '≥4× 缩放自动开启像素网格',
  kbNudge: '微调挂点 ±1px（微调抽屉打开时）',
  kbNudgeFast: '微调挂点 ±5px',
  copiedItem: '已复制 {item}',
  sentToChat: '已发送至对话',
  slotAll: '无',
};

export const DICTIONARIES: Record<Locale, Record<I18nKey, string>> = {
  'en-US': EN_US,
  'zh-CN': ZH_CN,
};

export function translate(locale: Locale, key: string, vars?: Record<string, string | number>): string {
  const table: Record<string, string> = DICTIONARIES[locale] || DICTIONARIES[DEFAULT_LOCALE];
  const fallback: Record<string, string> = EN_US;
  let text = table[key] ?? fallback[key] ?? key;
  if (vars) {
    for (const name of Object.keys(vars)) {
      text = text.split(`{${name}}`).join(String(vars[name]));
    }
  }
  return text;
}

const ACTION_LABELS: Record<string, { en: string; zh: string }> = {
  idle: { en: 'Idle', zh: '待机' },
  walk: { en: 'Walk', zh: '行走' },
  run: { en: 'Run', zh: '奔跑' },
  walk_exhausted: { en: 'Exhausted Walk', zh: '力竭慢走' },
  skid: { en: 'Skid', zh: '急停' },
  jump: { en: 'Jump', zh: '跳跃' },
  fall: { en: 'Fall', zh: '下落' },
  roll: { en: 'Roll', zh: '翻滚' },
  guard: { en: 'Guard', zh: '防御' },
  parry_recoil: { en: 'Parry Recoil', zh: '格挡后仰' },
  hit: { en: 'Hit', zh: '受击' },
  death: { en: 'KO', zh: '倒下' },
  attack_unarmed: { en: 'Unarmed Strike', zh: '空手攻击' },
  cast: { en: 'Cast', zh: '施法' },
};

const OUTFIT_LABELS: Record<string, { en: string; zh: string }> = {
  adventurer_tunic: { en: 'Adventurer Tunic', zh: '冒险者外衣' },
  adventure_bandana: { en: 'Adventure Bandana', zh: '冒险头巾' },
  paladin_armor: { en: 'Paladin Armor', zh: '圣骑士铠甲' },
  paladin_helm_armor: { en: 'Paladin Helm Armor', zh: '圣骑士全盔甲' },
};

export function actionDisplayName(name: string, locale: Locale): string {
  const entry = ACTION_LABELS[name];
  if (entry) return locale === 'zh-CN' ? entry.zh : entry.en;
  return String(name).replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export function outfitDisplayName(
  id: string | null | undefined,
  rig?: { outfits?: Record<string, { label?: string } | undefined> } | null,
  locale: Locale = 'en-US',
): string {
  if (!id) return translate(locale, 'baseOutfit');
  const entry = OUTFIT_LABELS[id];
  if (entry) return locale === 'zh-CN' ? entry.zh : entry.en;
  const label = rig?.outfits?.[id]?.label;
  if (typeof label === 'string' && label.trim()) return label;
  return id.replace(/_/g, ' ');
}

export function paletteDisplayName(key: string, locale: Locale): string {
  const map: Record<string, I18nKey> = { original: 'palOriginal', ember: 'palEmber', frost: 'palFrost', forest: 'palForest' };
  const mapped = map[key];
  return mapped ? translate(locale, mapped) : key;
}

function humanizeRigName(value: string): string {
  return value
    .replace(/(?:\.pxsrig|\.rig\.json|\.json)$/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .replace(/\s+/g, ' ')
    .trim();
}

function isRawIdentifierLabel(label: string, refs: string[]): boolean {
  if (refs.includes(label)) return true;
  if (/\.(?:pxsrig|rig\.json|json)$/i.test(label)) return true;
  return /^[^\s/]+(?:_[^\s/]+)+$/.test(label);
}

/**
 * Human-friendly top-bar title: `source.label` or listing label first, then workspace
 * filename stem, then humanized id. The raw rig id stays in the Details spec popover.
 */
export function rigDisplayTitle(options: {
  source?: { kind?: unknown; label?: unknown; path?: unknown; id?: unknown } | null;
  entryLabel?: unknown;
  entryPath?: unknown;
  rigId?: unknown;
  path?: unknown;
  fallback?: string;
}): string {
  // Never ellipsis-truncate paths/labels here: cutting rawPath at 80 chars turned deep paths into "Varian...".
  const clean = (value: unknown): string =>
    String(value ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();
  const sourceLabel = clean(options.source && options.source.label);
  const entryLabel = clean(options.entryLabel);
  const rigId = clean(options.rigId) || clean(options.source && options.source.id);
  const sourcePath = clean(options.source && options.source.path);
  const entryPath = clean(options.entryPath);
  const rawPath = sourcePath || entryPath || clean(options.path);
  const rawRefs = [rigId, sourcePath, entryPath].filter((v) => v.length > 0);

  for (const label of [sourceLabel, entryLabel]) {
    if (label && !isRawIdentifierLabel(label, rawRefs)) return label;
  }
  if (rawPath) {
    const parts = rawPath.split(/[\\/]/).filter(Boolean);
    const base = parts[parts.length - 1] || rawPath;
    if (/^rig\.json$/i.test(base)) {
      const parent = parts.length >= 2 ? parts[parts.length - 2]! : '';
      const parentPretty = parent && parent !== '.' && parent !== '..' ? humanizeRigName(parent) : '';
      if (parentPretty) return parentPretty;
    }
    const pretty = humanizeRigName(base);
    if (pretty) return pretty;
  }
  if (rigId) {
    const pretty = humanizeRigName(rigId);
    if (pretty) return pretty;
  }
  return options.fallback || 'PXS Rig';
}

export function markUntranslated(element: unknown): void {
  if (!element || typeof element !== 'object') return;
  const el = element as { setAttribute?: (name: string, value: string) => void; translate?: boolean };
  if (typeof el.setAttribute === 'function') el.setAttribute('translate', 'no');
  el.translate = false;
}

export interface I18nController {
  readonly locale: Locale;
  readonly t: (key: string, vars?: Record<string, string | number>) => string;
  setLocale(locale: Locale): void;
  applyHostContext(context: unknown, navigatorLike?: NavigatorLocaleLike | null): Locale;
  subscribe(listener: (locale: Locale, t: I18nController['t']) => void): () => void;
  applyToDom(root?: Document | ParentNode | null): void;
}

export function createI18n(options: {
  locale?: Locale;
  hostContext?: unknown;
  navigatorLike?: NavigatorLocaleLike | null;
} = {}): I18nController {
  const navLike = options.navigatorLike;
  let current: Locale = options.locale
    ?? (options.hostContext !== undefined ? resolveLocaleFromContext(options.hostContext, navLike) : resolveLocale(undefined, navLike));
  const listeners = new Set<(locale: Locale, t: I18nController['t']) => void>();

  const controller: I18nController = {
    get locale() {
      return current;
    },
    t(key, vars) {
      return translate(current, key, vars);
    },
    setLocale(locale) {
      if (locale !== 'zh-CN' && locale !== 'en-US') return;
      const changed = current !== locale;
      current = locale;
      if (typeof document !== 'undefined' && document.documentElement) {
        document.documentElement.lang = locale;
        document.documentElement.dataset.locale = locale;
      }
      if (changed) for (const listener of [...listeners]) listener(current, controller.t);
    },
    applyHostContext(context, navOverride) {
      const next = resolveLocaleFromContext(context, navOverride !== undefined ? navOverride : navLike);
      controller.setLocale(next);
      return current;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    applyToDom(root) {
      const scope: ParentNode | null | undefined = root
        ?? (typeof document !== 'undefined' ? document : undefined);
      if (!scope || typeof scope.querySelectorAll !== 'function') return;
      const applyAttr = (selector: string, attr: string, mode: 'text' | 'attr') => {
        const nodes = scope.querySelectorAll(selector);
        for (let i = 0; i < nodes.length; i++) {
          const node = nodes[i] as Element;
          if (typeof node.getAttribute === 'function' && node.getAttribute('translate') === 'no') continue;
          const key = node.getAttribute(attr);
          if (!key) continue;
          const value = translate(current, key);
          if (mode === 'text') node.textContent = value;
          else if (attr === 'data-i18n-placeholder') node.setAttribute('placeholder', value);
          else if (attr === 'data-i18n-title') node.setAttribute('title', value);
          else if (attr === 'data-i18n-aria') node.setAttribute('aria-label', value);
        }
      };
      applyAttr('[data-i18n]', 'data-i18n', 'text');
      applyAttr('[data-i18n-placeholder]', 'data-i18n-placeholder', 'attr');
      applyAttr('[data-i18n-title]', 'data-i18n-title', 'attr');
      applyAttr('[data-i18n-aria]', 'data-i18n-aria', 'attr');
      if (typeof document !== 'undefined' && document.documentElement) {
        document.documentElement.lang = current;
        document.documentElement.dataset.locale = current;
      }
    },
  };
  return controller;
}
