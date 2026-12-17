/**
 * Executable documentation and showcase verification for pxs-gen/2.0.
 *
 * Checks README EN/ZH, shipped protocol-v2 guide, release docs, Skill, package
 * metadata, relative links, removed claims, and showcase asset provenance hashes.
 */

import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import { validateV2Bundle } from '../packages/protocol/src/index.ts';
import type { V2Bundle } from '../packages/protocol/src/index.ts';
import { renderWorkspacePreview } from '../packages/workspace/src/preview.ts';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ARCHETYPES = ['knight', 'mage', 'rogue', 'engineer', 'archer'] as const;
const CLI_COMMANDS = ['init', 'validate', 'render', 'build', 'checkpoint', 'undo', 'simulate', 'preview'] as const;
const MCP_TOOLS = ['pxs_init', 'pxs_validate', 'pxs_render', 'pxs_build', 'pxs_checkpoint', 'pxs_undo', 'pxs_preview'] as const;
const BODY_SLOTS = ['head', 'torso', 'bust', 'arms', 'legs'] as const;
const EQUIPMENT_SLOTS = ['hair', 'helmet', 'chest', 'arms_gear', 'legs_gear', 'cape', 'weapon', 'offhand'] as const;
const LAYER_GROUPS = ['cape', 'legs', 'torso', 'bust', 'head', 'arms', 'offhand', 'weapon', 'vfx'] as const;
const POSE_VARIANTS = [
  'default', 'idle_a', 'idle_b', 'walk_a', 'pass_a', 'walk_b', 'pass_b',
  'windup', 'strike', 'follow', 'thrust', 'guard_low', 'upward', 'back_swing',
] as const;
const PRESET_ACTIONS = [
  'idle', 'walk', 'run', 'walk_exhausted', 'skid', 'jump', 'fall', 'roll',
  'guard', 'parry_recoil', 'hit', 'death',
  'attack', 'attack_unarmed', 'attack_sword_1', 'attack_sword_2', 'attack_sword_3',
  'attack_heavy', 'attack_heavy_1', 'attack_heavy_2', 'attack_heavy_spin',
  'attack_bow', 'attack_bow_1', 'attack_bow_2', 'attack_bow_3',
  'attack_staff', 'attack_polearm', 'attack_dual',
] as const;
const DIAGNOSTIC_CODES = ['EDGE_OVERFLOW', 'ANCHOR_DRIFT', 'LAYER_CLIPPING', 'DETACHED_LIMB', 'POSE_MISSING', 'EMPTY_FRAME'] as const;
const DOC_FILES = [
  'README.md',
  'README.zh-CN.md',
  'docs/protocol-v2.md',
  'docs/releasing.md',
  'skills/pxs-character-gen/SKILL.md',
] as const;
const ASSET_FILES = [
  'pxs-gen-hero.png',
  'showcase-provenance.json',
  ...ARCHETYPES.flatMap((id) => [`showcase-${id}.png`, `showcase-${id}-idle.gif`]),
].sort();

export const CANONICAL_CLI_EXAMPLES: readonly string[] = [
  'pxs-gen init ./my-hero --template humanoid-64',
  'pxs-gen validate ./my-hero',
  'pxs-gen simulate --workspace ./my-hero --ticks 120 --action idle',
  'pxs-gen render ./my-hero --action idle --frame 0 --out ./preview.png',
  'pxs-gen build ./my-hero --out ./dist/my-hero',
  'pxs-gen checkpoint ./my-hero --message before-edit',
  'pxs-gen undo ./my-hero',
  'pxs-gen preview --port 4173',
];
const CLI_EXAMPLE_SURFACES = [
  'README.md',
  'README.zh-CN.md',
  'docs/protocol-v2.md',
  'scripts/build-release-packages.ts',
] as const;
const STALE_CLI_PATTERNS: readonly RegExp[] = [
  /\b(?:validate|render|build|checkpoint|undo)[^\n]*--workspace\b/,
  /\bcheckpoint\b[^\n]*--name\b/,
  /\bundo\b[^\n]*--id\b/,
  /\binit\b[^\n]*--template\s+starter-humanoid\b/,
  /\b(?:pxs-gen\s+)?(?:init|validate|render|build|checkpoint|undo|simulate)\b[^\n]*--dry-run\b/,
  /--(?:expected-revision|mode|manifest|overlay|craft|scale|part)\b/,
];

const REMOVED_TERM_PATTERNS: readonly RegExp[] = [
  /\bvoxel(?:-fixture)?\b/i,
  /\bbakery\b/i,
  /\bpro-vanguard\b/i,
  /\bbehavior tree\b/i,
  /BehaviorTree/,
  /BakedCharacterBank/,
  /\bmulti-tier\b/i,
  /pxs-gen\/1\.0/,
  /docs\/protocol-v1\.md/,
  /\b18 (?:MCP )?tools\b/i,
  /\b(?:ember-knight|moss-ranger|astral-mage|lantern-warden)\b/i,
  /showcase-(?:tiers|ember|moss|astral|lantern|concept)/i,
  /@pxs-gen\/(?:voxel|voxel-fixture|bakery|craft|matter|render-pixi|pro-vanguard)\b/i,
  /\b(?:bake-character|audit-craft|render-preview|export-aseprite|import-aseprite|compose-motion|patch-clip|set-tree|upsert-part|patch-part-region|patch-part-anchor|import-png)\b/i,
  /\bpxs_(?:workspace_open|upsert_part|patch_part_region|patch_part_anchor|patch_clip|import_png|set_tree|compose_motion|bake_character|audit_craft|simulate|render_preview|export_aseprite|import_aseprite)\b/,
  ...STALE_CLI_PATTERNS,
  /\bfreeze-report\b/i,
  /\bPixelAlchemist\b/i,
];

export interface VerificationResult {
  ok: boolean;
  checks: number;
  issues: string[];
  blindProof?: {
    path: string;
    meanScore: number;
    pairsDifferent: number;
    totalPairs: number;
    packetSha256: string;
  };
}

export interface BlindProofSummary {
  issues: string[];
  proofPath: string;
  meanScore: number;
  pairsDifferent: number;
  totalPairs: number;
  packetSha256: string;
}

interface ConvergenceProofLike {
  schema?: string;
  blind?: {
    meanScore?: number;
    pairsDifferent?: number;
    totalPairs?: number;
    packetSha256?: string;
    pairs?: Array<{ a?: string; b?: string; score?: number }>;
  };
}

interface BlindMappingLike {
  variant?: string;
  packetDir?: string;
  packetSha256?: string;
}

export interface ParsedLfsPointer {
  oid: string;
  size: number | null;
}

export function parseLfsPointer(text: string): ParsedLfsPointer | null {
  if (!text.startsWith('version https://git-lfs.github.com/spec/v1\n')) return null;
  const oid = /^oid sha256:([0-9a-f]{64})$/m.exec(text)?.[1];
  if (!oid) return null;
  const sizeMatch = /^size (\d+)$/m.exec(text);
  return { oid, size: sizeMatch ? Number(sizeMatch[1]) : null };
}

export function hashAsset(path: string): { sha256: string; lfs: boolean } {
  const bytes = readFileSync(path);
  const pointer = parseLfsPointer(bytes.toString('utf8'));
  if (pointer) return { sha256: pointer.oid, lfs: true };
  return { sha256: createHash('sha256').update(bytes).digest('hex'), lfs: false };
}

export function findRemovedDocTerms(text: string): string[] {
  const matches: string[] = [];
  for (const pattern of REMOVED_TERM_PATTERNS) {
    pattern.lastIndex = 0;
    const match = pattern.exec(text);
    if (match) matches.push(match[0]);
  }
  return matches;
}

export function findStaleCliSyntax(text: string): string[] {
  const matches: string[] = [];
  for (const pattern of STALE_CLI_PATTERNS) {
    pattern.lastIndex = 0;
    const match = pattern.exec(text);
    if (match) matches.push(match[0]);
  }
  return matches;
}

export function verifyGeneratedCliReadme(root: string): string[] {
  const path = join(root, 'dist-packages', 'cli', 'README.md');
  if (!existsSync(path)) return [];
  const text = readFileSync(path, 'utf8');
  const issues: string[] = [];
  for (const hit of findRemovedDocTerms(text)) issues.push(`dist-packages/cli/README.md retains removed term "${hit}"`);
  const commands = text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.startsWith('pxs-gen '));
  if (JSON.stringify(commands) !== JSON.stringify(CANONICAL_CLI_EXAMPLES)) {
    issues.push(`dist-packages/cli/README.md CLI examples must equal the ${CANONICAL_CLI_EXAMPLES.length} canonical shipped commands`);
  }
  return issues;
}

export function extractProtocolJsonExample(docText: string): string | null {
  const match = /```json\r?\n([\s\S]*?)```/.exec(docText);
  return match === null ? null : (match[1] ?? '');
}

export function verifyProtocolExampleText(jsonText: string): string[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch (error) {
    return [`protocol JSON example is malformed JSON: ${error instanceof Error ? error.message : String(error)}`];
  }
  const result = validateV2Bundle(parsed);
  return result.issues.map((issue) => `protocol JSON example invalid: ${issue.code} ${issue.path}: ${issue.message}`);
}

export function shippedRenderDimensions(): { width: number; height: number; scale: number } {
  const bundle = JSON.parse(
    readFileSync(join(REPO_ROOT, 'fixtures', 'starter-humanoid', 'character.json'), 'utf8'),
  ) as V2Bundle;
  const preview = renderWorkspacePreview(bundle, 1, { mode: 'single', actionId: 'idle', frameIndex: 0 });
  return { width: preview.width, height: preview.height, scale: preview.manifest.scale };
}

export function verifyRenderDocClaims(
  text: string,
  actual: { width: number; height: number; scale: number },
): string[] {
  const issues: string[] = [];
  if (!text.includes(`${actual.width}×${actual.height}`)) {
    issues.push(`missing render PNG dimensions ${actual.width}×${actual.height}`);
  }
  if (!text.includes(`scale ${actual.scale}`)) {
    issues.push(`missing default render scale ${actual.scale}`);
  }
  if (/64×64\s+PNG/.test(text)) {
    issues.push('claims render writes a 64×64 PNG instead of the scaled output');
  }
  return issues;
}

export function resolveConvergenceProofPath(root: string): string | null {
  const override = process.env.PXS_GEN_CONVERGENCE_PROOF;
  if (override) return resolve(override);
  const relativeProof = '.mstar/iterations/iter-6/guides/convergence-proof.json';
  const candidates = [
    join(root, relativeProof),
    resolve(root, '..', '..', 'pxs-gen', relativeProof),
  ];
  return candidates.find((candidate) => existsSync(candidate)) ?? null;
}

export function verifyBlindProofFile(proofPath: string): BlindProofSummary {
  const issues: string[] = [];
  let proof: ConvergenceProofLike;
  try {
    proof = JSON.parse(readFileSync(proofPath, 'utf8')) as ConvergenceProofLike;
  } catch (error) {
    return {
      issues: [`cannot parse convergence proof: ${error instanceof Error ? error.message : String(error)}`],
      proofPath,
      meanScore: 0,
      pairsDifferent: 0,
      totalPairs: 0,
      packetSha256: '',
    };
  }
  if (proof.schema !== 'pxs-gen/convergence-proof/1') {
    issues.push(`unexpected convergence proof schema "${String(proof.schema)}"`);
  }
  const blind = proof.blind;
  if (typeof blind !== 'object' || blind === null) {
    return { issues: [...issues, 'convergence proof is missing blind block'], proofPath, meanScore: 0, pairsDifferent: 0, totalPairs: 0, packetSha256: '' };
  }
  const pairs = Array.isArray(blind.pairs) ? blind.pairs : [];
  const scores: number[] = [];
  for (const pair of pairs) {
    if (typeof pair?.score !== 'number' || !Number.isFinite(pair.score)) {
      issues.push('blind proof contains a non-numeric pair score');
    } else {
      scores.push(pair.score);
    }
  }
  const totalPairs = scores.length;
  const meanScore = totalPairs > 0
    ? Math.round((scores.reduce((sum, score) => sum + score, 0) / totalPairs) * 10) / 10
    : 0;
  const pairsDifferent = scores.filter((score) => score >= 4).length;
  if (totalPairs === 0) issues.push('blind proof has no scored pairs');
  if (typeof blind.meanScore !== 'number' || !Number.isFinite(blind.meanScore)) {
    issues.push('blind.meanScore is missing');
  } else if (Math.abs(blind.meanScore - meanScore) > 1e-9) {
    issues.push(`blind.meanScore ${blind.meanScore} does not match recomputed ${meanScore}`);
  }
  if (blind.totalPairs !== totalPairs) {
    issues.push(`blind.totalPairs ${String(blind.totalPairs)} does not match ${totalPairs}`);
  }
  if (blind.pairsDifferent !== pairsDifferent) {
    issues.push(`blind.pairsDifferent ${String(blind.pairsDifferent)} does not match ${pairsDifferent}`);
  }
  if (meanScore < 4) issues.push(`blind mean ${meanScore}/5 is below the 4/5 threshold`);
  if (pairsDifferent < 8) issues.push(`blind pairsDifferent ${pairsDifferent}/${totalPairs} is below the 8/10 threshold`);
  const packetSha256 = typeof blind.packetSha256 === 'string' ? blind.packetSha256 : '';
  if (!/^[0-9a-f]{64}$/.test(packetSha256)) issues.push('blind.packetSha256 is not a SHA-256 hex digest');
  const dir = dirname(proofPath);
  const mappingFiles = existsSync(dir)
    ? readdirSync(dir).filter((name) => /^blind-mapping.*\.json$/.test(name)).sort()
    : [];
  let selected: BlindMappingLike | null = null;
  for (const name of mappingFiles) {
    try {
      const mapping = JSON.parse(readFileSync(join(dir, name), 'utf8')) as BlindMappingLike;
      if (mapping.packetSha256 === packetSha256) {
        selected = mapping;
        break;
      }
    } catch (error) {
      issues.push(`cannot parse ${name}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  if (selected === null) {
    issues.push('no blind mapping file matches the proof packet SHA-256');
  } else {
    const variant = typeof selected.variant === 'string' ? selected.variant : '';
    const packetDir = typeof selected.packetDir === 'string' ? selected.packetDir : '';
    if (!/neutral/i.test(variant) && !/neutral/i.test(packetDir)) {
      issues.push('active convergence proof mapping is not the neutral-palette packet');
    }
    const packetRoot = resolve(dir, packetDir);
    if (!existsSync(packetRoot)) {
      issues.push(`blind packet directory missing: ${packetDir}`);
    } else {
      const sheets = ['A.png', 'B.png', 'C.png', 'D.png', 'E.png'];
      const chunks: Buffer[] = [];
      let missing = false;
      for (const sheet of sheets) {
        const sheetPath = join(packetRoot, sheet);
        if (!existsSync(sheetPath)) {
          issues.push(`blind packet is missing ${sheet}`);
          missing = true;
        } else {
          chunks.push(readFileSync(sheetPath));
        }
      }
      if (!missing && chunks.length === 5) {
        const recomputed = createHash('sha256').update(Buffer.concat(chunks)).digest('hex');
        if (recomputed !== packetSha256) {
          issues.push(`blind packet SHA-256 mismatch: proof ${packetSha256} != recomputed ${recomputed}`);
        }
      }
    }
  }
  return { issues, proofPath, meanScore, pairsDifferent, totalPairs, packetSha256 };
}

export function verifyBlindDocClaims(
  docs: Record<string, string>,
  expected: Pick<BlindProofSummary, 'meanScore' | 'pairsDifferent' | 'totalPairs'> | null = null,
): string[] {
  const issues: string[] = [];
  const claimed = new Set<string>();
  const surfaces = ['README.md', 'README.zh-CN.md', 'docs/protocol-v2.md', 'skills/pxs-character-gen/SKILL.md'];
  for (const rel of surfaces) {
    const text = docs[rel] ?? '';
    if (!/neutral-palette/i.test(text)) issues.push(`${rel} must identify the neutral-palette blind review`);
    if (!/blind/i.test(text)) issues.push(`${rel} must describe the blind review`);
    if (!/10\s*\/\s*10/.test(text)) issues.push(`${rel} must state 10/10 pairs at least 4`);
    const matches = [...text.matchAll(/neutral-palette[^\n]*?(\d+(?:\.\d+)?)\s*\/\s*5/gi)].map((match) => Number(match[1]));
    if (matches.length === 0) issues.push(`${rel} is missing a neutral-palette blind mean X/5 claim`);
    for (const value of matches) claimed.add(String(value));
    if (expected !== null) {
      for (const value of matches) {
        if (Math.abs(value - expected.meanScore) > 1e-9) {
          issues.push(`${rel} blind mean ${value}/5 does not match active proof ${expected.meanScore}/5`);
        }
      }
      const pairsToken = `${expected.pairsDifferent}/${expected.totalPairs}`;
      if (!text.includes(pairsToken)) issues.push(`${rel} must state active proof pairs ${pairsToken}`);
    }
    if (/4\.8\s*\/\s*5/.test(text)) issues.push(`${rel} retains stale 4.8/5 blind mean`);
  }
  if (expected === null && claimed.size > 1) {
    issues.push(`neutral-palette blind mean claims disagree across docs: ${[...claimed].join(', ')}`);
  }
  return issues;
}

export function verifyDocContractClaims(docs: Record<string, string>): string[] {
  const issues: string[] = [];
  const protocol = docs['docs/protocol-v2.md'] ?? '';
  const checks: Array<[string, string, readonly string[]]> = [
    ['docs/protocol-v2.md', protocol, [
      'frames: {}', 'partAnchorPx', 'occupiedBBoxPx', 'inspect', 'per-frame cell origins',
      'checkpoint-<newRevision>', 'checkpoint-1', 'checkpoint-2', 'never overwritten',
      'restores only the latest checkpoint', 'pxs_undo { workspace, checkpointId }', 'CharacterWorkspace.undo(id)',
      'does not create `.pxs-gen`', 'RECOVERY_REQUIRED', 'pending commit journal',
      'writes no files', 'reads revision metadata', 'revision 1',
    ]],
    ['README.md', docs['README.md'] ?? '', [
      'checkpoint-<newRevision>', 'checkpoint-1', 'checkpoint-2', 'never overwritten',
      'only the latest checkpoint', 'pxs_undo { workspace, checkpointId }', 'CharacterWorkspace.undo(id)',
      'does not create `.pxs-gen`', 'RECOVERY_REQUIRED',
      'writes no files', 'reads revision metadata', 'revision 1',
    ]],
    ['README.zh-CN.md', docs['README.zh-CN.md'] ?? '', [
      'checkpoint-<newRevision>', 'checkpoint-1', 'checkpoint-2', '不会覆盖',
      'CLI `undo` 仅恢复', 'pxs_undo { workspace, checkpointId }', 'CharacterWorkspace.undo(id)',
      '不会创建 `.pxs-gen`', 'RECOVERY_REQUIRED', '不写入文件', 'revision 元数据', 'revision 1',
    ]],
    ['skills/pxs-character-gen/SKILL.md', docs['skills/pxs-character-gen/SKILL.md'] ?? '', [
      'checkpoint-<newRevision>', 'checkpoint-1', 'checkpoint-2', 'never overwritten',
      'only the latest checkpoint', 'pxs_undo { workspace, checkpointId }', 'CharacterWorkspace.undo(id)',
      'does not create `.pxs-gen`', 'RECOVERY_REQUIRED',
      'writes no files', 'reads revision metadata', 'revision 1',
    ]],
  ];
  for (const [rel, text, tokens] of checks) {
    for (const token of tokens) {
      if (!text.includes(token)) issues.push(`${rel} is missing contract claim "${token}"`);
    }
  }
  if (/`frames`: per slot\/frame placed/.test(protocol)) {
    issues.push('docs/protocol-v2.md retains stale single-mode frames geometry description');
  }
  const allDocs = Object.values(docs).join('\n');
  if (/`undo`:?\s+restores\s+the\s+latest\s+or\s+named/i.test(allDocs) || /CLI\s+`undo`[^\n]*(?:latest or named|最近或指定)/i.test(allDocs)) {
    issues.push('docs imply the CLI undo command can select a named checkpoint by id');
  }
  if (/pxs-gen\s+undo[^\n]*(?:--id|checkpointId)\b/i.test(allDocs)) {
    issues.push('docs imply pxs-gen undo accepts a checkpoint id selector');
  }
  if (/reads only `character\.json`|仅读取 `character\.json`/i.test(allDocs)) {
    issues.push('docs must not claim pxs_preview reads only character.json; describe revision metadata and pending journal checks');
  }
  return issues;
}

export function extractMarkdownLinks(text: string): string[] {
  const links: string[] = [];
  const seen = new Set<string>();
  const add = (raw: string): void => {
    const trimmed = raw.trim();
    if (trimmed.length === 0 || trimmed.startsWith('#') || /^[a-z][a-z0-9+.-]*:/i.test(trimmed)) return;
    if (seen.has(trimmed)) return;
    seen.add(trimmed);
    links.push(trimmed);
  };
  for (const match of text.matchAll(/\]\(([^)\s]+)(?:\s+[^)]*)?\)/g)) {
    add(match[1] ?? '');
  }
  for (const match of text.matchAll(/<(?:img|a)\b[^>]*\b(?:src|href)="([^"]+)"/gi)) {
    add(match[1] ?? '');
  }
  return links;
}

export function verifyDocLinks(root: string, files: readonly string[] = DOC_FILES): string[] {
  const issues: string[] = [];
  for (const rel of files) {
    const path = join(root, rel);
    if (!existsSync(path)) {
      issues.push(`missing doc file ${rel}`);
      continue;
    }
    const text = readFileSync(path, 'utf8');
    for (const raw of extractMarkdownLinks(text)) {
      const target = raw.split('#')[0]!.split('?')[0]!;
      if (target.length === 0) continue;
      if (isAbsolute(target)) {
        issues.push(`${rel}: absolute link ${raw}`);
        continue;
      }
      const resolved = resolve(dirname(path), target);
      const relToRoot = relative(root, resolved);
      if (relToRoot === '..' || relToRoot.startsWith(`..${sep}`) || isAbsolute(relToRoot)) {
        issues.push(`${rel}: link escapes repository ${raw}`);
        continue;
      }
      if (!existsSync(resolved)) issues.push(`${rel}: broken link ${raw}`);
    }
  }
  return issues;
}

function parsePngDimensions(bytes: Uint8Array): { width: number; height: number } | null {
  const signature = [137, 80, 78, 71, 13, 10, 26, 10];
  if (bytes.length < 24 || signature.some((value, index) => bytes[index] !== value)) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return { width: view.getUint32(16, false), height: view.getUint32(20, false) };
}

function parseGifInfo(bytes: Uint8Array): { width: number; height: number; frameCount: number } | null {
  const header = String.fromCharCode(...bytes.subarray(0, 6));
  if (header !== 'GIF89a' && header !== 'GIF87a') return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const width = view.getUint16(6, true);
  const height = view.getUint16(8, true);
  const packed = bytes[10]!;
  let offset = 13;
  if ((packed & 0x80) !== 0) offset += (1 << ((packed & 0x07) + 1)) * 3;
  let frameCount = 0;
  const skipSubBlocks = (): boolean => {
    while (offset < bytes.length) {
      const length = bytes[offset]!;
      offset += 1;
      if (length === 0) return true;
      offset += length;
    }
    return false;
  };
  while (offset < bytes.length) {
    const marker = bytes[offset]!;
    offset += 1;
    if (marker === 0x3b) break;
    if (marker === 0x21) {
      offset += 1;
      if (!skipSubBlocks()) return null;
      continue;
    }
    if (marker !== 0x2c) return null;
    if (offset + 9 > bytes.length) return null;
    offset += 4;
    offset += 4;
    const imagePacked = bytes[offset]!;
    offset += 1;
    if ((imagePacked & 0x80) !== 0) offset += (1 << ((imagePacked & 0x07) + 1)) * 3;
    offset += 1;
    if (!skipSubBlocks()) return null;
    frameCount += 1;
  }
  return { width, height, frameCount };
}

interface ProvenanceArchetype {
  id: string;
  bundle: string;
  bundleSha256: string;
  png: { path: string; sha256: string; width: number; height: number; action: string; frame: number; scale: number };
  gif: { path: string; sha256: string; width: number; height: number; action: string; frameCount: number; delayMs: number; scale: number };
}

interface ProvenanceManifest {
  schema: string;
  renderer: string;
  sourceKind: string;
  license: string;
  author: string;
  archetypes: ProvenanceArchetype[];
  hero: { path: string; sha256: string; width: number; height: number; scale: number };
}

function verifyProvenanceRecord(root: string, manifest: ProvenanceManifest): string[] {
  const issues: string[] = [];
  if (manifest.schema !== 'pxs-gen/showcase-provenance/1') issues.push('provenance schema is not pxs-gen/showcase-provenance/1');
  if (manifest.renderer !== 'scripts/render-v2-showcase.ts') issues.push('provenance renderer is not scripts/render-v2-showcase.ts');
  if (manifest.sourceKind !== 'original') issues.push('provenance sourceKind must be original');
  if (manifest.license !== 'MIT') issues.push('provenance license must be MIT');
  if (typeof manifest.author !== 'string' || manifest.author.length === 0) issues.push('provenance author is missing');
  if (!Array.isArray(manifest.archetypes) || manifest.archetypes.length !== ARCHETYPES.length) {
    issues.push('provenance must list the five verified archetypes');
    return issues;
  }
  if (manifest.archetypes.map((entry) => entry.id).join(',') !== ARCHETYPES.join(',')) {
    issues.push(`provenance archetype order must be ${ARCHETYPES.join(',')}`);
  }
  for (const entry of manifest.archetypes) {
    const expectedBundle = `examples/characters/${entry.id}/character.json`;
    if (entry.bundle !== expectedBundle) issues.push(`provenance ${entry.id} bundle path must be ${expectedBundle}`);
    const bundlePath = join(root, expectedBundle);
    if (!existsSync(bundlePath)) {
      issues.push(`missing bundle ${expectedBundle}`);
    } else {
      const digest = hashAsset(bundlePath).sha256;
      if (entry.bundleSha256 !== digest) issues.push(`bundle hash mismatch for ${entry.id}`);
    }
    const expectedPng = `docs/assets/showcase-${entry.id}.png`;
    const expectedGif = `docs/assets/showcase-${entry.id}-idle.gif`;
    if (entry.png.path !== expectedPng) issues.push(`provenance ${entry.id} png path must be ${expectedPng}`);
    if (entry.gif.path !== expectedGif) issues.push(`provenance ${entry.id} gif path must be ${expectedGif}`);
    if (entry.png.width !== 256 || entry.png.height !== 256 || entry.png.scale !== 4 || entry.png.action !== 'idle' || entry.png.frame !== 0) {
      issues.push(`provenance ${entry.id} png dimensions/selection invalid`);
    }
    if (entry.gif.width !== 256 || entry.gif.height !== 256 || entry.gif.scale !== 4 || entry.gif.action !== 'idle' || entry.gif.delayMs !== 200) {
      issues.push(`provenance ${entry.id} gif dimensions/selection invalid`);
    }
    if (!/^[0-9a-f]{64}$/.test(entry.png.sha256) || !/^[0-9a-f]{64}$/.test(entry.gif.sha256)) {
      issues.push(`provenance ${entry.id} asset hashes must be SHA-256 hex`);
    }
    const pngPath = join(root, expectedPng);
    if (!existsSync(pngPath)) {
      issues.push(`missing asset ${expectedPng}`);
    } else {
      const hash = hashAsset(pngPath);
      if (entry.png.sha256 !== hash.sha256) issues.push(`asset hash mismatch for ${expectedPng}`);
      if (!hash.lfs) {
        const dims = parsePngDimensions(readFileSync(pngPath));
        if (!dims || dims.width !== entry.png.width || dims.height !== entry.png.height) issues.push(`PNG dimensions mismatch for ${expectedPng}`);
      }
    }
    const gifPath = join(root, expectedGif);
    if (!existsSync(gifPath)) {
      issues.push(`missing asset ${expectedGif}`);
    } else {
      const hash = hashAsset(gifPath);
      if (entry.gif.sha256 !== hash.sha256) issues.push(`asset hash mismatch for ${expectedGif}`);
      if (!hash.lfs) {
        const info = parseGifInfo(readFileSync(gifPath));
        if (!info || info.width !== entry.gif.width || info.height !== entry.gif.height || info.frameCount !== entry.gif.frameCount) {
          issues.push(`GIF structure mismatch for ${expectedGif}`);
        }
      }
    }
  }
  const heroPath = 'docs/assets/pxs-gen-hero.png';
  if (manifest.hero.path !== heroPath) issues.push(`provenance hero path must be ${heroPath}`);
  if (manifest.hero.width !== 1280 || manifest.hero.height !== 320 || manifest.hero.scale !== 4) {
    issues.push('provenance hero dimensions must be 1280x320 at scale 4');
  }
  if (!/^[0-9a-f]{64}$/.test(manifest.hero.sha256)) issues.push('provenance hero hash must be SHA-256 hex');
  const heroAbsolute = join(root, heroPath);
  if (!existsSync(heroAbsolute)) {
    issues.push(`missing asset ${heroPath}`);
  } else {
    const hash = hashAsset(heroAbsolute);
    if (manifest.hero.sha256 !== hash.sha256) issues.push(`asset hash mismatch for ${heroPath}`);
    if (!hash.lfs) {
      const dims = parsePngDimensions(readFileSync(heroAbsolute));
      if (!dims || dims.width !== manifest.hero.width || dims.height !== manifest.hero.height) {
        issues.push(`PNG dimensions mismatch for ${heroPath}`);
      }
    }
  }
  return issues;
}

export function verifyAssetManifest(root: string): string[] {
  const issues: string[] = [];
  const assetsDir = join(root, 'docs', 'assets');
  if (!existsSync(assetsDir) || !statSync(assetsDir).isDirectory()) return ['missing docs/assets directory'];
  const actual = readdirSync(assetsDir).sort();
  if (JSON.stringify(actual) !== JSON.stringify(ASSET_FILES)) {
    issues.push(`docs/assets must contain exactly ${ASSET_FILES.join(', ')}; found ${actual.join(', ')}`);
  }
  const manifestPath = join(assetsDir, 'showcase-provenance.json');
  if (!existsSync(manifestPath)) return [...issues, 'missing docs/assets/showcase-provenance.json'];
  let manifest: ProvenanceManifest;
  try {
    manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as ProvenanceManifest;
  } catch (error) {
    return [...issues, `showcase-provenance.json is malformed: ${error instanceof Error ? error.message : String(error)}`];
  }
  if (typeof manifest !== 'object' || manifest === null || Array.isArray(manifest)) {
    return [...issues, 'showcase-provenance.json must be an object'];
  }
  return [...issues, ...verifyProvenanceRecord(root, manifest)];
}

function requireTokens(issues: string[], checks: { count: number }, label: string, text: string, tokens: readonly string[]): void {
  for (const token of tokens) {
    checks.count += 1;
    if (!text.includes(token)) issues.push(`${label} is missing required content "${token}"`);
  }
}

export function verifyDocs(root: string = REPO_ROOT): VerificationResult {
  const issues: string[] = [];
  const checks = { count: 0 };

  for (const rel of [...DOC_FILES, ...ASSET_FILES.map((name) => `docs/assets/${name}`)]) {
    checks.count += 1;
    if (!existsSync(join(root, rel))) issues.push(`missing required file ${rel}`);
  }
  const texts = new Map<string, string>();
  for (const rel of DOC_FILES) {
    const path = join(root, rel);
    if (!existsSync(path)) continue;
    texts.set(rel, readFileSync(path, 'utf8'));
  }

  for (const rel of DOC_FILES) {
    const text = texts.get(rel);
    if (text === undefined) continue;
    checks.count += 1;
    for (const hit of findRemovedDocTerms(text)) issues.push(`${rel} retains removed term "${hit}"`);
  }
  for (const rel of ['package.json', 'packages/cli/package.json', 'packages/mcp/package.json']) {
    const path = join(root, rel);
    if (!existsSync(path)) continue;
    checks.count += 1;
    for (const hit of findRemovedDocTerms(readFileSync(path, 'utf8'))) issues.push(`${rel} retains removed term "${hit}"`);
  }

  checks.count += 1;
  issues.push(...verifyDocLinks(root));

  for (const rel of CLI_EXAMPLE_SURFACES) {
    const text = rel === 'scripts/build-release-packages.ts'
      ? (existsSync(join(root, rel)) ? readFileSync(join(root, rel), 'utf8') : '')
      : (texts.get(rel) ?? '');
    if (rel === 'scripts/build-release-packages.ts') {
      checks.count += 1;
      for (const hit of findStaleCliSyntax(text)) issues.push(`${rel} retains stale CLI syntax "${hit}"`);
    }
    for (const example of CANONICAL_CLI_EXAMPLES) {
      checks.count += 1;
      if (!text.includes(example)) issues.push(`${rel} is missing canonical CLI example "${example}"`);
    }
  }
  if (existsSync(join(root, 'dist-packages', 'cli', 'README.md'))) {
    checks.count += 1;
    issues.push(...verifyGeneratedCliReadme(root));
  }

  for (const rel of ['README.md', 'README.zh-CN.md', 'skills/pxs-character-gen/SKILL.md']) {
    const text = texts.get(rel) ?? '';
    checks.count += 1;
    if (!text.includes('starter-humanoid')) issues.push(`${rel} must document the starter-humanoid starter bundle`);
    requireTokens(issues, checks, rel, text, CLI_COMMANDS);
    requireTokens(issues, checks, rel, text, MCP_TOOLS);
    requireTokens(issues, checks, rel, text, ARCHETYPES);
    requireTokens(issues, checks, rel, text, ['humanoid-64', 'pxs-gen/2.0']);
  }
  for (const rel of ['README.md', 'README.zh-CN.md']) {
    const text = texts.get(rel) ?? '';
    const assets = ['pxs-gen-hero.png', 'showcase-provenance.json', ...ARCHETYPES.flatMap((id) => [`showcase-${id}.png`, `showcase-${id}-idle.gif`])];
    requireTokens(issues, checks, rel, text, assets.map((name) => `./docs/assets/${name}`));
    requireTokens(issues, checks, rel, text, ['Viewer', 'drop', 'ZIP', 'onion-skin', 'side-by-side', 'auto-cycle']);
  }

  const protocol = texts.get('docs/protocol-v2.md') ?? '';
  checks.count += 1;
  const protocolExample = extractProtocolJsonExample(protocol);
  if (protocolExample === null) {
    issues.push('docs/protocol-v2.md is missing a fenced JSON bundle example');
  } else {
    checks.count += 1;
    for (const issue of verifyProtocolExampleText(protocolExample)) {
      issues.push(`docs/protocol-v2.md ${issue}`);
    }
  }
  const actualRender = shippedRenderDimensions();
  checks.count += 1;
  for (const rel of ['README.md', 'README.zh-CN.md', 'docs/protocol-v2.md'] as const) {
    checks.count += 1;
    for (const issue of verifyRenderDocClaims(texts.get(rel) ?? '', actualRender)) {
      issues.push(`${rel} ${issue}`);
    }
  }
  requireTokens(issues, checks, 'docs/protocol-v2.md', protocol, [
    'pxs-gen/2.0', 'pxs-action-ext/2.0', 'humanoid-64', '1.0.0', '64×64', '28', 'delta',
    ...BODY_SLOTS, ...EQUIPMENT_SLOTS, ...LAYER_GROUPS, ...POSE_VARIANTS, ...PRESET_ACTIONS,
    ...DIAGNOSTIC_CODES, ...MCP_TOOLS, ...CLI_COMMANDS,
    'pxs-gen/spatial-manifest/2.0', 'pxs-gen/build/2.0', 'createV2Playback', 'compileV2Character',
    'drawFrame', 'definePxsCharacter', 'onion-skin', 'side-by-side', 'auto-cycle', 'ZIP',
  ]);

  const docsMap: Record<string, string> = {
    'README.md': texts.get('README.md') ?? '',
    'README.zh-CN.md': texts.get('README.zh-CN.md') ?? '',
    'docs/protocol-v2.md': protocol,
    'skills/pxs-character-gen/SKILL.md': texts.get('skills/pxs-character-gen/SKILL.md') ?? '',
  };
  checks.count += 1;
  issues.push(...verifyDocContractClaims(docsMap));

  const proofPath = resolveConvergenceProofPath(root);
  let blindProof: BlindProofSummary | null = null;
  checks.count += 1;
  if (proofPath !== null) {
    blindProof = verifyBlindProofFile(proofPath);
    for (const issue of blindProof.issues) issues.push(`convergence proof: ${issue}`);
  }
  checks.count += 1;
  issues.push(...verifyBlindDocClaims(docsMap, blindProof));

  const releasing = texts.get('docs/releasing.md') ?? '';
  requireTokens(issues, checks, 'docs/releasing.md', releasing, [
    '3 lockstep-versioned public packages', '6 internal workspace modules', 'Viewer server + assets',
    'pxs-gen', '@pxs-gen/cli', '@pxs-gen/mcp',
  ]);

  const rootPath = join(root, 'package.json');
  if (existsSync(rootPath)) {
    const rootManifest = JSON.parse(readFileSync(rootPath, 'utf8')) as {
      description?: string;
      keywords?: string[];
      exports?: Record<string, unknown>;
      files?: string[];
      dependencies?: Record<string, string>;
    };
    checks.count += 1;
    if (!/\b64x64\b/.test(rootManifest.description ?? '')) issues.push('root package description must state 64x64');
    if (!/2\.0/.test(rootManifest.description ?? '')) issues.push('root package description must state 2.0');
    if (rootManifest.keywords?.includes('pixel-art') !== true || rootManifest.keywords?.includes('canvas2d') !== true) {
      issues.push('root package keywords must include pixel-art and canvas2d');
    }
    checks.count += 1;
    if (JSON.stringify(Object.keys(rootManifest.exports ?? {}).sort()) !== JSON.stringify(['./pixel', './protocol', './render-canvas2d', './runtime'])) {
      issues.push('root package exports must be exactly the four 2.0 core subpaths');
    }
    if (JSON.stringify(rootManifest.files) !== JSON.stringify(['dist'])) issues.push('root package files must be ["dist"]');
    if (rootManifest.dependencies && Object.keys(rootManifest.dependencies).length > 0) issues.push('root package must stay dependency-free');
  }
  for (const rel of ['packages/cli/package.json', 'packages/mcp/package.json']) {
    const path = join(root, rel);
    if (!existsSync(path)) continue;
    const manifest = JSON.parse(readFileSync(path, 'utf8')) as {
      description?: string;
      keywords?: string[];
      exports?: Record<string, unknown>;
    };
    checks.count += 1;
    if (!manifest.description || !/\b64x64\b/.test(manifest.description) || !/2\.0/.test(manifest.description)) {
      issues.push(`${rel} description must state 64x64 and 2.0`);
    }
    if (manifest.keywords?.includes('pxs-gen') !== true || manifest.keywords?.includes('pixel-art') !== true) {
      issues.push(`${rel} keywords must include pxs-gen and pixel-art`);
    }
    if (!manifest.exports || !Object.hasOwn(manifest.exports, '.')) issues.push(`${rel} must export the root entry`);
  }
  const lockPath = join(root, 'package-lock.json');
  if (existsSync(lockPath)) {
    const lock = JSON.parse(readFileSync(lockPath, 'utf8')) as { packages?: Record<string, { name?: string; dependencies?: Record<string, string> }> };
    const workspaceNames = Object.keys(lock.packages ?? {})
      .filter((key) => key.startsWith('packages/'))
      .map((key) => key.slice('packages/'.length))
      .sort();
    checks.count += 1;
    if (JSON.stringify(workspaceNames) !== JSON.stringify(['cli', 'mcp', 'pixel', 'protocol', 'render-canvas2d', 'runtime', 'viewer', 'workspace'])) {
      issues.push(`package-lock workspace set must match retained packages; found ${workspaceNames.join(', ')}`);
    }
  }

  checks.count += 1;
  issues.push(...verifyAssetManifest(root));

  const result: VerificationResult = { ok: issues.length === 0, checks: checks.count, issues };
  if (blindProof !== null) {
    result.blindProof = {
      path: blindProof.proofPath,
      meanScore: blindProof.meanScore,
      pairsDifferent: blindProof.pairsDifferent,
      totalPairs: blindProof.totalPairs,
      packetSha256: blindProof.packetSha256,
    };
  }
  return result;
}

const invokedPath = process.argv[1] ? resolve(process.argv[1]) : '';
if (invokedPath === fileURLToPath(import.meta.url)) {
  const result = verifyDocs();
  process.stdout.write(`${JSON.stringify(result)}\n`);
  if (!result.ok) process.exitCode = 1;
}
