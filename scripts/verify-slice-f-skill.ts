import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';

import { bakeCharacter, validateBakeSpec } from '@pxs-gen/bakery';
import { TIER_DETAIL, auditBundleCraft, craftFramesFromBundle, detectNaiveUpscale, measureDetailDensity, type BundleCraftAudit, type CraftFrame, type CraftTier } from '@pxs-gen/craft';
import { compilePixelCharacter } from '@pxs-gen/pixel';
import { canonicalStringify, validateBundle } from '@pxs-gen/protocol';
import type { CharacterBundle, PartAsset, Pxs2DRepresentation, RGBA } from '@pxs-gen/protocol';
import { CharacterWorkspace, decodePng } from '@pxs-gen/workspace';

import { TOOLS } from '../packages/mcp/src/tools.ts';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CLI_BIN = join(REPO_ROOT, 'packages/cli/src/bin.ts');
const SKILL_PATH = join(REPO_ROOT, 'skills/pxs-character-gen/SKILL.md');
const REPORT_PATH = join(REPO_ROOT, 'examples/slice-f/showcase-report.json');
const TRACKED_BLIND_RATING_PATH = join(REPO_ROOT, 'examples/slice-f/blind-rating.md');
const EXAMPLES_ROOT = join(REPO_ROOT, 'examples/slice-f/characters');

interface ExampleSpec {
  readonly id: string;
  readonly tier: CraftTier;
  readonly sourceKind: 'template' | 'concept';
  readonly sourceName: string;
}

const EXAMPLES: readonly ExampleSpec[] = [
  { id: 'ember-knight-48', tier: 48, sourceKind: 'template', sourceName: 'pro-vanguard-48' },
  { id: 'ember-knight-128', tier: 128, sourceKind: 'template', sourceName: 'pro-vanguard-128' },
  { id: 'moss-ranger-72', tier: 72, sourceKind: 'concept', sourceName: 'concept-moss-ranger-1024.png' },
  { id: 'lantern-warden-256', tier: 256, sourceKind: 'concept', sourceName: 'concept-gemini-1024.png' },
];

export interface SkillRegistries {
  readonly cliCommands: Readonly<Record<string, readonly string[]>>;
  readonly mcpTools: Readonly<Record<string, readonly string[]>>;
}

export interface SkillValidationResult {
  readonly ok: boolean;
  readonly failures: string[];
  readonly documentedCommands: Array<{ command: string; flags: string[] }>;
  readonly documentedMcpTools: string[];
}

function sha256(value: string | Uint8Array): string {
  return createHash('sha256').update(value).digest('hex');
}

function listExampleFiles(root: string, relative = ''): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(join(root, relative), { withFileTypes: true })) {
    if (entry.name === '.pxs-gen') continue;
    const path = relative ? `${relative}/${entry.name}` : entry.name;
    if (entry.isDirectory()) out.push(...listExampleFiles(root, path));
    else if (entry.isFile()) out.push(path);
  }
  return out.sort();
}

function directoryDigest(root: string): string {
  return sha256(canonicalStringify(Object.fromEntries(listExampleFiles(root).map((path) => [path, sha256(readFileSync(join(root, path)))]))));
}

export function loadRegistries(repoRoot = REPO_ROOT): SkillRegistries {
  const workspaceSource = readFileSync(join(repoRoot, 'packages/cli/src/workspace-commands.ts'), 'utf8');
  const commonMatch = /const COMMON_VALUES = \[([^\]]*)\]/.exec(workspaceSource);
  const commonFlags = (commonMatch?.[1] ?? '').match(/--[a-z][a-z0-9-]*/g) ?? [];
  const blockStart = workspaceSource.indexOf('const COMMAND_FLAGS');
  const blockEnd = workspaceSource.indexOf('\n};', blockStart);
  const block = workspaceSource.slice(blockStart, blockEnd);
  const cliCommands: Record<string, string[]> = {};
  for (const match of block.matchAll(/(?:^|\n)\s*(?:'([a-z0-9-]+)'|([a-z][a-z0-9-]*))\s*:\s*\{([^}]*)\}/g)) {
    const command = match[1] ?? match[2];
    if (!command) continue;
    const own = match[3].match(/--[a-z][a-z0-9-]*/g) ?? [];
    cliCommands[command] = [...new Set([...own, ...commonFlags, '--dry-run'])].sort();
  }
  cliCommands.init = ['--template'];
  const cliSource = readFileSync(join(repoRoot, 'packages/cli/src/cli.ts'), 'utf8');
  const simulateFlagsMatch = /const SIMULATE_FLAGS = \[([^\]]*)\]/.exec(cliSource);
  const simulateFlags = simulateFlagsMatch?.[1].match(/--[a-z][a-z0-9-]*/g) ?? [];
  cliCommands.simulate = [...new Set([...simulateFlags, '--strict'])].sort();
  const previewSource = existsSync(join(repoRoot, 'packages/cli/src/preview.ts'))
    ? readFileSync(join(repoRoot, 'packages/cli/src/preview.ts'), 'utf8')
    : '';
  cliCommands.preview = [...new Set(previewSource.match(/--[a-z][a-z0-9-]*/g) ?? [])].sort();
  const mcpTools: Record<string, string[]> = {};
  for (const tool of TOOLS) mcpTools[tool.name] = Object.keys(tool.inputSchema.properties).sort();
  return { cliCommands, mcpTools };
}

export function validateSkillDocument(skill: string, registries: SkillRegistries): SkillValidationResult {
  const failures: string[] = [];
  const frontmatter = /^---\n([\s\S]*?)\n---/.exec(skill)?.[1];
  if (!frontmatter) failures.push('missing frontmatter');
  if (!/^name: pxs-character-gen$/m.test(frontmatter ?? '')) failures.push('frontmatter name must be pxs-character-gen');
  const description = /^description:\s*(.+)$/m.exec(frontmatter ?? '')?.[1]?.toLowerCase() ?? '';
  for (const trigger of ['creat', 'generat', 'edit', 'character workspace', 'pixel', 'voxel']) {
    if (!description.includes(trigger)) failures.push(`frontmatter description missing trigger "${trigger}"`);
  }
  for (let step = 1; step <= 6; step += 1) {
    if (!new RegExp(`^## Step ${step}\\b`, 'm').test(skill)) failures.push(`missing "## Step ${step}" heading`);
  }
  const required: Array<[string, RegExp]> = [
    ['six-pillar 60-30-10', /60-30-10/],
    ['silhouette pillar', /\bsilhouette\b/i],
    ['roughness pillar', /\broughness\b/i],
    ['three material families hue-shifted ramps', /three or more material families[\s\S]{0,200}hue-shifted/i],
    ['trim and hardware pillar', /trim and hardware/i],
    ['readable face pillar', /readable face/i],
    ['folds/detail pillar', /folds and native-tier detail/i],
    ['flagship template order', /pro-vanguard-48[\s\S]*pro-vanguard-72[\s\S]*pro-vanguard-128[\s\S]*pro-vanguard-256/],
    ['concept adaptive import', /import-png[\s\S]{0,200}--mode concept[\s\S]{0,200}--color-mode adaptive/],
    ['structural under-drawing', /structural under-drawing/i],
    ['motion composer', /compose-motion/],
    ['aseprite export', /export-aseprite/],
    ['bakery source', /bake-character/],
    ['tier guidance 48/72/128/256', /`48`[\s\S]*`72`[\s\S]*`128`[\s\S]*`256`/],
    ['mandatory craft gates', /audit-craft[\s\S]*outer2pxPct[\s\S]*lCornerDoubles[\s\S]*orphanColorPct[\s\S]*flatBlobPct[\s\S]*minShadesPerPrimary[\s\S]*nonStaticFrameDelta/],
    ['strict craft validation', /validate --workspace <dir> --strict --craft/],
    ['strict simulation', /simulate --workspace <dir> --ticks 300 --seed 42 --strict/],
    ['tier detail + naive upscale', /TIER_DETAIL[\s\S]*meetsTierDetail[\s\S]*detectNaiveUpscale/],
    ['spatial acceptance', /part_aligned[\s\S]*--mode inspect[\s\S]*checkpoint --name aligned/],
    ['legacy starter-humanoid note', /starter-humanoid[^\n]*legacy 16×16 template/i],
  ];
  for (const [label, pattern] of required) {
    if (!pattern.test(skill)) failures.push(`missing required section content: ${label}`);
  }
  const retired: Array<[string, RegExp]> = [
    ['face-guard flag', /--face-guard/i],
    ['face-guard wording', /face[-\s]?guard/i],
    ['FACE_DETAIL gate', /FACE_DETAIL/],
    ['template-only rule', /template-only/i],
    ['starter-humanoid sole rule', /\b(?:only|sole)\b[^\n.]{0,50}starter-humanoid|starter-humanoid[^\n.]{0,50}\b(?:only|sole)\b/i],
    ['16x16-only instruction', /\b(?:only|sole)\b[^\n.]{0,40}16\s*[x×]\s*16|16\s*[x×]\s*16[^\n.]{0,40}\b(?:only|sole)\b/i],
    ['uniformBlockRatioVs48 ceiling', /uniformBlockRatioVs48\s*(?:<=|≤|ceiling)/i],
    ['never hand-written rule', /never hand-written/i],
  ];
  for (const [label, pattern] of retired) {
    if (pattern.test(skill)) failures.push(`retired wording present: ${label}`);
  }

  const body = skill.replace(/^---\n[\s\S]*?\n---\n?/, '');
  const commandFlags = new Map<string, Set<string>>();
  for (const match of body.matchAll(/pxs-gen\s+([a-z][a-z0-9-]*)([^\n`]*)/g)) {
    const command = match[1];
    if (!Object.hasOwn(registries.cliCommands, command)) {
      failures.push(`unknown CLI command "${command}"`);
      continue;
    }
    const allowed = new Set(registries.cliCommands[command]);
    const flags = commandFlags.get(command) ?? new Set<string>();
    for (const flag of match[2].match(/--[a-z][a-z0-9-]*/g) ?? []) {
      if (!allowed.has(flag)) failures.push(`unknown flag "${flag}" for CLI command "${command}"`);
      flags.add(flag);
    }
    commandFlags.set(command, flags);
  }

  const documentedMcpTools = new Set<string>();
  for (const match of body.matchAll(/\b(pxs_[a-z][a-z0-9_]*)\b/g)) {
    const tool = match[1];
    documentedMcpTools.add(tool);
    if (!Object.hasOwn(registries.mcpTools, tool)) failures.push(`unknown MCP tool "${tool}"`);
  }
  for (const match of body.matchAll(/\b(pxs_[a-z][a-z0-9_]*)\s*\{([^}]*)\}/g)) {
    const tool = match[1];
    const properties = registries.mcpTools[tool];
    if (!properties) continue;
    const allowed = new Set(properties);
    for (const segment of match[2].split(',')) {
      const key = /^\s*([a-zA-Z_][a-zA-Z0-9_]*)\??\s*(?::|$)/.exec(segment)?.[1];
      if (key && !allowed.has(key)) failures.push(`unknown option "${key}" for MCP tool "${tool}"`);
    }
  }

  return {
    ok: failures.length === 0,
    failures,
    documentedCommands: [...commandFlags.entries()]
      .map(([command, flags]) => ({ command, flags: [...flags].sort() }))
      .sort((left, right) => left.command.localeCompare(right.command)),
    documentedMcpTools: [...documentedMcpTools].sort(),
  };
}

function runCli<T>(args: readonly string[]): T {
  const child = spawnSync(process.execPath, [CLI_BIN, ...args], { cwd: REPO_ROOT, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
  if (child.status !== 0) {
    throw new Error(`CLI ${args.join(' ')} exited ${String(child.status)}\n${child.stderr}\n${child.stdout.slice(0, 2000)}`);
  }
  try {
    return JSON.parse(child.stdout) as T;
  } catch (error) {
    throw new Error(`CLI ${args.join(' ')} returned non-JSON: ${error instanceof Error ? error.message : String(error)}`);
  }
}

function resolveConceptPath(name: string): string {
  const candidates = [
    process.env.PXS_CONCEPT_DIR ? join(process.env.PXS_CONCEPT_DIR, name) : undefined,
    join(REPO_ROOT, '.mstar/projects/_default/research/aesthetic-poc/concept', name),
    join(REPO_ROOT, '..', '..', 'pxs-gen', '.mstar/projects/_default/research/aesthetic-poc/concept', name),
    join(REPO_ROOT, '..', 'pxs-gen', '.mstar/projects/_default/research/aesthetic-poc/concept', name),
  ].filter((entry): entry is string => entry !== undefined);
  const found = candidates.find((candidate) => existsSync(candidate));
  if (!found) throw new Error(`concept source "${name}" was not found; set PXS_CONCEPT_DIR`);
  return found;
}

interface BlindSheetRating {
  readonly sheet: string;
  readonly tier: string;
  readonly mean: number;
  readonly notes: string;
}

interface BlindRatingRecord {
  readonly status: 'pending-independent-verifier' | 'rated';
  readonly rater: string | null;
  readonly date: string | null;
  readonly overallMean: number | null;
  readonly gate: 'pass' | 'fail' | 'pending';
  readonly sheets: BlindSheetRating[];
}

function resolveBlindRatingPath(): string | undefined {
  const candidates = [
    process.env.PXS_BLIND_RATING_FILE,
    join(REPO_ROOT, '.mstar/projects/_default/research/aesthetic-poc/checkpoint2/blind-rating.md'),
    join(REPO_ROOT, '..', '..', 'pxs-gen', '.mstar/projects/_default/research/aesthetic-poc/checkpoint2/blind-rating.md'),
    join(REPO_ROOT, '..', 'pxs-gen', '.mstar/projects/_default/research/aesthetic-poc/checkpoint2/blind-rating.md'),
    TRACKED_BLIND_RATING_PATH,
  ].filter((entry): entry is string => entry !== undefined);
  return candidates.find((candidate) => existsSync(candidate));
}

export function parseBlindRatingText(text: string): BlindRatingRecord | null {
  const rater = /^\s*-\s*Rater:\s*(.+?)\s*$/m.exec(text)?.[1] ?? null;
  const date = /^\s*-\s*Date:\s*(.+?)\s*$/m.exec(text)?.[1] ?? null;
  const overallMatch = /Overall mean:\s*\*?\*?\s*([0-9]+(?:\.[0-9]+)?)/.exec(text);
  const overallMean = overallMatch ? Number(overallMatch[1]) : null;
  const gatePass = /Gate[^\n]*\[x\]\s*PASS/i.test(text);
  const gateFail = /Gate[^\n]*\[x\]\s*FAIL/i.test(text);
  const sheets: BlindSheetRating[] = [];
  for (const line of text.split(/\r?\n/)) {
    if (!line.startsWith('|')) continue;
    const cells = line.split('|').map((cell) => cell.trim());
    if (cells.length < 10) continue;
    const sheet = /^`?([^`]+\.png)`?$/.exec(cells[1])?.[1];
    const mean = Number(cells[8]);
    if (!sheet || !cells[8] || !Number.isFinite(mean)) continue;
    sheets.push({ sheet, tier: cells[2], mean, notes: cells[9] });
  }
  if (overallMean === null || sheets.length === 0) return null;
  return {
    status: 'rated', rater, date, overallMean,
    gate: gatePass ? 'pass' : gateFail ? 'fail' : 'pending',
    sheets,
  };
}

function loadBlindRating(): BlindRatingRecord {
  const pending: BlindRatingRecord = {
    status: 'pending-independent-verifier', rater: null, date: null, overallMean: null, gate: 'pending', sheets: [],
  };
  const path = resolveBlindRatingPath();
  if (path) {
    const parsed = parseBlindRatingText(readFileSync(path, 'utf8'));
    if (parsed) return parsed;
  }
  try {
    const existing = JSON.parse(readFileSync(REPORT_PATH, 'utf8')) as { blindRating?: Partial<BlindRatingRecord> };
    const block = existing.blindRating;
    if (block?.status === 'rated' && typeof block.overallMean === 'number' && Array.isArray(block.sheets) && block.sheets.length > 0) {
      return {
        status: 'rated', rater: block.rater ?? null, date: block.date ?? null,
        overallMean: block.overallMean, gate: block.gate ?? 'pending', sheets: block.sheets,
      };
    }
  } catch {
    // No prior report: fall through to pending.
  }
  return pending;
}

function findRampPart(bundle: CharacterBundle): { slot: string; partId: string; materialSlot: string } {
  for (const partId of Object.keys(bundle.parts).sort()) {
    const part = bundle.parts[partId];
    const payload = part.representations['pxs-2d'] as Pxs2DRepresentation | undefined;
    for (const symbol of Object.values(payload?.symbols ?? {})) {
      if (symbol.kind !== 'ink' && symbol.slot !== undefined && symbol.rgba === undefined) {
        const equipment = Object.entries(bundle.equipment).find(([, equipped]) => equipped === partId);
        if (equipment) return { slot: equipment[0], partId, materialSlot: symbol.slot };
      }
    }
  }
  throw new Error(`bundle ${bundle.id} has no ramp-based symbol for the runtime recolor/equipment check`);
}

function runtimeChecks(bundle: CharacterBundle, manifest: {
  width: number;
  height: number;
  socketsScreenPx: Record<string, { x: number; y: number }>;
  partAnchorPx: Record<string, { x: number; y: number; cell: [number, number] }>;
  occupiedBBoxPx: { parts: Record<string, { x0: number; y0: number; x1: number; y1: number }> };
  volumesScreenRects: Array<{ id: string; kind: string; rect: { x0: number; y0: number; x1: number; y1: number } }>;
}) {
  const original = compilePixelCharacter(bundle);
  const originalHex = Buffer.from(original.frames.idle[0].rgba).toString('hex');
  const ramp = findRampPart(bundle);

  const recolored = structuredClone(bundle);
  const green: RGBA = [26, 132, 86, 255];
  recolored.palette.slots[ramp.materialSlot] = { ...recolored.palette.slots[ramp.materialSlot], baseColor: green };
  const shading = recolored.palette.extensions?.['pxs.shading2d'] as { slotRamps?: Record<string, unknown> } | undefined;
  if (shading) {
    shading.slotRamps = {
      ...(shading.slotRamps ?? {}),
      [ramp.materialSlot]: {
        deep: [8, 46, 32, 255], dark: [16, 84, 54, 255], mid: green,
        light: [62, 180, 122, 255], highlight: [174, 238, 204, 255],
      },
    };
  }
  const recoloredHex = Buffer.from(compilePixelCharacter(recolored).frames.idle[0].rgba).toString('hex');
  if (recoloredHex === originalHex) throw new Error(`${bundle.id}: palette recoloring did not change the compiled frame`);
  for (const partId of Object.keys(bundle.parts)) {
    const before = bundle.parts[partId].representations['pxs-2d'] as Pxs2DRepresentation;
    const after = recolored.parts[partId].representations['pxs-2d'] as Pxs2DRepresentation;
    if (JSON.stringify(before.anchor) !== JSON.stringify(after.anchor)) throw new Error(`${bundle.id}: recolor changed anchor ${partId}`);
  }

  const swapped = structuredClone(bundle);
  const basePart = swapped.parts[ramp.partId];
  const basePayload = basePart.representations['pxs-2d'] as Pxs2DRepresentation;
  const altId = `${ramp.partId}_alt`;
  const altBase: RGBA = [186, 74, 122, 255];
  const altPart: PartAsset = {
    ...structuredClone(basePart),
    id: altId,
    name: `${basePart.name} alternate`,
    slotColorOverrides: { [ramp.materialSlot]: { baseColor: altBase } },
  };
  swapped.parts[altId] = altPart;
  swapped.equipment[ramp.slot] = altId;
  const swappedValidation = validateBundle(swapped, 'strict');
  if (!swappedValidation.ok) throw new Error(`${bundle.id}: equipment swap bundle is invalid: ${JSON.stringify(swappedValidation.issues)}`);
  const swappedHex = Buffer.from(compilePixelCharacter(swapped).frames.idle[0].rgba).toString('hex');
  if (swappedHex === originalHex) throw new Error(`${bundle.id}: equipment swap did not change the compiled frame`);
  const altPayload = altPart.representations['pxs-2d'] as Pxs2DRepresentation;
  if (JSON.stringify(altPayload.anchor) !== JSON.stringify(basePayload.anchor)) throw new Error(`${bundle.id}: equipment swap drifted anchor`);

  const anchors: Record<string, { anchor: [number, number]; cell: [number, number]; socket: string; expectedCell: [number, number]; bboxInsideFrame: boolean }> = {};
  for (const [slot, partId] of Object.entries(bundle.equipment).sort(([left], [right]) => left.localeCompare(right))) {
    const part = bundle.parts[partId];
    const payload = part.representations['pxs-2d'] as Pxs2DRepresentation | undefined;
    const anchor = payload?.anchor;
    if (!Array.isArray(anchor) || anchor.length !== 2 || !anchor.every(Number.isInteger)) {
      throw new Error(`${bundle.id}: part ${partId} has an invalid anchor`);
    }
    const slotDef = bundle.rig.slots[slot];
    const socketScreen = manifest.socketsScreenPx[slotDef.socket];
    if (!socketScreen) throw new Error(`${bundle.id}: manifest missing socket ${slotDef.socket}`);
    const entry = manifest.partAnchorPx[partId];
    if (!entry) continue;
    const expectedCell: [number, number] = [socketScreen.x - anchor[0], socketScreen.y - anchor[1]];
    if (entry.cell[0] !== expectedCell[0] || entry.cell[1] !== expectedCell[1]) {
      throw new Error(`${bundle.id}: anchor cell drift for ${partId}: ${JSON.stringify(entry.cell)} vs ${JSON.stringify(expectedCell)}`);
    }
    const bbox = manifest.occupiedBBoxPx.parts[partId];
    if (!bbox) throw new Error(`${bundle.id}: manifest missing occupied bbox for ${partId}`);
    const bboxInsideFrame = bbox.x0 >= 0 && bbox.y0 >= 0 && bbox.x1 <= manifest.width && bbox.y1 <= manifest.height;
    if (!bboxInsideFrame) throw new Error(`${bundle.id}: occupied bbox for ${partId} leaves the frame: ${JSON.stringify(bbox)}`);
    anchors[partId] = { anchor: [anchor[0], anchor[1]], cell: entry.cell, socket: slotDef.socket, expectedCell, bboxInsideFrame };
  }
  const volumeCount = Object.values(bundle.actions).reduce((sum, action) => sum + (action.volumes?.length ?? 0), 0);
  if (volumeCount === 0) throw new Error(`${bundle.id}: bundle declares no action volumes`);
  for (const volume of manifest.volumesScreenRects) {
    const rect = volume.rect;
    if (rect.x0 < 0 || rect.y0 < 0 || rect.x1 > manifest.width || rect.y1 > manifest.height) {
      throw new Error(`${bundle.id}: volume ${volume.id} leaves the frame`);
    }
  }
  return {
    recolor: { slot: ramp.materialSlot, partId: ramp.partId, changed: true, anchorsStable: true },
    equipment: { slot: ramp.slot, basePart: ramp.partId, altPart: altId, changed: true, strictValid: true, anchorStable: true },
    anchors: { parts: anchors, volumes: volumeCount, manifestVolumeRects: manifest.volumesScreenRects.length, bboxInsideFrame: true },
  };
}

async function verifyExample(spec: ExampleSpec) {
  const startedAt = performance.now();
  const exampleDir = join(EXAMPLES_ROOT, spec.id);
  const files = Object.fromEntries(listExampleFiles(exampleDir).map((path) => [path, sha256(readFileSync(join(exampleDir, path)))]));
  const manifestRaw = readFileSync(join(exampleDir, 'LICENSE-MANIFEST.json'));
  const manifestSha256 = sha256(manifestRaw);
  const license = JSON.parse(manifestRaw.toString('utf8')) as {
    schema: string; packId: string; license: string; author: string; provenance: string; attestation: string;
    files: Array<{ path: string; assetId: string; source: string; license: string; sha256: string; notes: string }>;
  };
  if (license.schema !== 'pxs-gen/license-manifest/1') throw new Error(`${spec.id}: wrong manifest schema`);
  if (license.packId !== spec.id) throw new Error(`${spec.id}: manifest packId mismatch`);
  if (license.license !== 'MIT' || license.provenance !== 'fresh') throw new Error(`${spec.id}: manifest is not fresh MIT`);
  if (license.author !== 'pxs-gen contributors') throw new Error(`${spec.id}: manifest author mismatch`);
  if (license.attestation !== 'Every file in this pack was authored for the pxs-gen repository and is not derived from any third-party asset.') {
    throw new Error(`${spec.id}: manifest attestation mismatch`);
  }
  const actualFiles = listExampleFiles(exampleDir).filter((path) => path !== 'LICENSE-MANIFEST.json');
  const listed = license.files.map((entry) => entry.path).sort();
  if (JSON.stringify(listed) !== JSON.stringify(actualFiles)) throw new Error(`${spec.id}: manifest listed files do not match actual files`);
  for (const entry of license.files) {
    if (entry.source !== 'fresh' || entry.license !== 'MIT') throw new Error(`${spec.id}: ${entry.path} is not fresh MIT`);
    if (entry.sha256 !== files[entry.path]) throw new Error(`${spec.id}: manifest hash mismatch for ${entry.path}`);
    if (/PixelAlchemist|CC-BY-SA|\bGPL\b/.test(readFileSync(join(exampleDir, entry.path), 'utf8'))) {
      throw new Error(`${spec.id}: ${entry.path} contains forbidden third-party license text`);
    }
  }

  let source: Record<string, unknown>;
  if (spec.sourceKind === 'template') {
    const templateDir = join(REPO_ROOT, 'fixtures/templates', spec.sourceName);
    source = { kind: 'template', template: spec.sourceName, directorySha256: directoryDigest(templateDir) };
  } else {
    const conceptPath = resolveConceptPath(spec.sourceName);
    const bytes = new Uint8Array(readFileSync(conceptPath));
    const decoded = decodePng(bytes, { maxDimension: 4096 });
    if (decoded.width !== 1024 || decoded.height !== 1024) throw new Error(`${spec.id}: concept source must be 1024x1024`);
    source = { kind: 'concept', file: spec.sourceName, sha256: sha256(bytes), width: decoded.width, height: decoded.height, colorMode: 'adaptive' };
  }

  const tempRoot = mkdtempSync(join(tmpdir(), `pxs-verify-${spec.id}-`));
  try {
    const workspacePath = join(tempRoot, 'workspace');
    cpSync(exampleDir, workspacePath, {
      recursive: true,
      filter: (src) => !src.split('/').includes('.pxs-gen'),
    });
    const validation = runCli<{ ok: boolean; issues: Array<{ code: string; severity: string }>; craft?: BundleCraftAudit }>([
      'validate', '--workspace', workspacePath, '--strict', '--craft',
    ]);
    if (!validation.ok || validation.craft?.passed !== true) throw new Error(`${spec.id}: strict craft validation failed`);
    for (const code of ['RAGGED_ROW', 'UNKNOWN_SYMBOL']) {
      if (validation.issues.some((issue) => issue.code === code && issue.severity === 'error')) throw new Error(`${spec.id}: validation reported ${code}`);
    }
    const simulation = runCli<{ tickCount: number; eventHash: string; stats: { duplicateTriggers: number; rejectedIntents: number; playActionIntents: number } }>([
      'simulate', '--workspace', workspacePath, '--ticks', '300', '--seed', '42', '--strict',
    ]);
    if (simulation.stats.duplicateTriggers !== 0 || simulation.stats.rejectedIntents !== 0 || simulation.stats.playActionIntents <= 0) {
      throw new Error(`${spec.id}: strict simulation failed: ${JSON.stringify(simulation.stats)}`);
    }
    const audit = runCli<BundleCraftAudit>(['audit-craft', '--workspace', workspacePath, '--strict', '--json']);
    if (!audit.passed) throw new Error(`${spec.id}: audit-craft gate failed`);

    const previewPng = join(tempRoot, 'inspect.png');
    const previewJson = join(tempRoot, 'inspect.json');
    const preview = runCli<{
      schema: string; mode: string; width: number; height: number; revision: number;
      socketsScreenPx: Record<string, { x: number; y: number }>;
      partAnchorPx: Record<string, { x: number; y: number; cell: [number, number] }>;
      occupiedBBoxPx: { parts: Record<string, { x0: number; y0: number; x1: number; y1: number }> };
      volumesScreenRects: Array<{ id: string; kind: string; rect: { x0: number; y0: number; x1: number; y1: number } }>;
    }>([
      'render-preview', '--mode', 'inspect', '--workspace', workspacePath, '--out', previewPng, '--manifest', previewJson,
    ]);
    if (preview.schema !== 'pxs-gen/spatial-manifest/1' || JSON.stringify(preview) !== JSON.stringify(JSON.parse(readFileSync(previewJson, 'utf8')))) {
      throw new Error(`${spec.id}: preview manifest mismatch`);
    }
    const buildDir = join(tempRoot, 'dist');
    runCli(['build', '--workspace', workspacePath, '--out', buildDir]);
    const builtFiles = ['character.source.json', 'character.baked.json'].map((name) => {
      const path = join(buildDir, name);
      if (!existsSync(path)) throw new Error(`${spec.id}: build missing ${name}`);
      return [name, sha256(readFileSync(path))] as const;
    });
    const asepritePath = join(tempRoot, 'idle.aseprite');
    const exported = runCli<{ bytes: string; sha256: string }>([
      'export-aseprite', '--workspace', workspacePath, '--out', asepritePath, '--action', 'idle',
    ]);
    const asepriteSha = readFileSync(asepritePath);
    if (sha256(asepriteSha) !== exported.sha256) throw new Error(`${spec.id}: aseprite hash mismatch`);

    const workspace = await CharacterWorkspace.open(workspacePath);
    const bundle = workspace.readBundle();
    const bundleAudit = auditBundleCraft(bundle);
    if (!bundleAudit.passed) throw new Error(`${spec.id}: library craft audit failed`);
    const frames = craftFramesFromBundle(bundle);
    const detailFrames: Array<Record<string, unknown>> = [];
    for (const action of frames) {
      for (const [frameIndex, frame] of action.frames.entries()) {
        const detail = measureDetailDensity(frame, spec.tier);
        const naiveUpscale = {
          2: detectNaiveUpscale(frame, null, 2),
          3: detectNaiveUpscale(frame, null, 3),
          4: detectNaiveUpscale(frame, null, 4),
        };
        if (!detail.meetsTierDetail) throw new Error(`${spec.id}: ${action.actionId}.${frameIndex} fails TIER_DETAIL ${JSON.stringify(detail)}`);
        if (naiveUpscale[2] || naiveUpscale[3] || naiveUpscale[4]) throw new Error(`${spec.id}: ${action.actionId}.${frameIndex} fails naive upscale detection`);
        if (frame.width !== spec.tier || frame.height !== spec.tier) throw new Error(`${spec.id}: unexpected frame size`);
        detailFrames.push({
          action: action.actionId, frame: frameIndex, meetsTierDetail: detail.meetsTierDetail,
          boundaryTurns: detail.boundaryTurns, headShadePairs: detail.headShadePairs,
          foldSegments: detail.foldSegments, hardwareBlobs: detail.hardwareBlobs,
          stairRunLengths: detail.stairRunLengths, uniformBlockRatioVs48: detail.uniformBlockRatioVs48,
          naiveUpscale,
        });
      }
    }
    if (detailFrames.length === 0) throw new Error(`${spec.id}: no craft frames`);
    const minimum = TIER_DETAIL[spec.tier];
    if (!detailFrames.every((entry) => Number(entry.boundaryTurns) >= minimum.boundaryTurns
      && Number(entry.headShadePairs) >= minimum.headShadePairs
      && Number(entry.foldSegments) >= minimum.foldSegments
      && Number(entry.hardwareBlobs) >= minimum.hardwareBlobs
      && Number(entry.stairRunLengths) >= minimum.stairRunLengths)) {
      throw new Error(`${spec.id}: frame detail below TIER_DETAIL minimums`);
    }
    const runtime = runtimeChecks(bundle, preview);

    let bake: Record<string, unknown> | null = null;
    const specPath = join(exampleDir, 'rig.spec.json');
    if (existsSync(specPath)) {
      const specRaw = readFileSync(specPath);
      const baked = bakeCharacter(validateBakeSpec(JSON.parse(specRaw.toString('utf8')) as unknown));
      if (!baked.craft.passed) throw new Error(`${spec.id}: bake craft audit failed`);
      if (!(baked.timingMs < 5000)) throw new Error(`${spec.id}: bake exceeded 5000 ms (${baked.timingMs.toFixed(1)})`);
      const speckleMax = Math.max(...baked.cel.map((cel) => cel.specklePct));
      if (baked.cel.length === 0 || baked.cel.some((cel) => cel.specklePct > 1)) throw new Error(`${spec.id}: cel speckle ${speckleMax} > 1`);
      bake = {
        specSha256: sha256(specRaw), hash: baked.hash, craftPassed: baked.craft.passed,
        timingMs: baked.timingMs, celFrames: baked.cel.length, celSpeckleMax: speckleMax, under5000ms: true,
      };
    }

    const bakeTimingMs = bake === null ? null : (bake.timingMs as number);
    return {
      id: spec.id,
      tier: spec.tier,
      timingMs: bakeTimingMs ?? Math.round((performance.now() - startedAt) * 100) / 100,
      source,
      files,
      bundleHash: sha256(canonicalStringify(bundle)),
      license: { manifestSha256, files: license.files.length, license: 'MIT', provenance: 'fresh' },
      validation: {
        strict: true, craft: true, ok: validation.ok, craftPassed: validation.craft?.passed === true,
        issues: validation.issues.length, errors: validation.issues.filter((issue) => issue.severity === 'error').length,
      },
      simulation: {
        ticks: simulation.tickCount, seed: 42, eventHash: simulation.eventHash,
        duplicateTriggers: simulation.stats.duplicateTriggers,
        rejectedIntents: simulation.stats.rejectedIntents,
        playActionIntents: simulation.stats.playActionIntents,
      },
      craft: {
        passed: bundleAudit.passed,
        actions: Object.fromEntries(Object.entries(bundleAudit.actions).map(([actionId, actionAudit]) => [
          actionId, { passed: actionAudit.passed, sequenceGate: actionAudit.sequence.gate, worst: actionAudit.worst },
        ])),
      },
      detail: { tier: spec.tier, frames: detailFrames },
      runtime,
      preview: {
        mode: preview.mode, width: preview.width, height: preview.height,
        pngSha256: sha256(readFileSync(previewPng)), manifestSha256: sha256(readFileSync(previewJson)),
      },
      build: Object.fromEntries(builtFiles),
      aseprite: { action: 'idle', sha256: exported.sha256 },
      bake,
    };
  } finally {
    rmSync(tempRoot, { recursive: true, force: true });
  }
}

interface ReportExampleShape {
  readonly timingMs?: number;
  readonly bake?: Record<string, unknown> | null;
  readonly [key: string]: unknown;
}

interface ShowcaseReportShape {
  readonly examples?: readonly ReportExampleShape[];
  readonly [key: string]: unknown;
}

export function normalizedReportDigest(report: ShowcaseReportShape): string {
  const normalized = {
    ...report,
    examples: (report.examples ?? []).map((example) => {
      const { timingMs: _timingMs, ...rest } = example;
      if (rest.bake !== null && typeof rest.bake === 'object') {
        const { timingMs: _bakeTimingMs, ...bake } = rest.bake;
        return { ...rest, bake };
      }
      return rest;
    }),
  };
  return sha256(canonicalStringify(normalized));
}

export async function main(): Promise<void> {
  const registries = loadRegistries(REPO_ROOT);
  const skillText = readFileSync(SKILL_PATH, 'utf8');
  const skill = validateSkillDocument(skillText, registries);
  if (!skill.ok) throw new Error(`SKILL.md validation failed:\n${skill.failures.join('\n')}`);
  const blind = loadBlindRating();
  const examples = [];
  for (const spec of EXAMPLES) {
    const { id, tier, timingMs, ...rest } = await verifyExample(spec);
    const sheet = blind.sheets.find((entry) => entry.sheet === `slice-f-${id}.png`);
    examples.push({ id, tier, timingMs, blindMean: sheet?.mean ?? null, ...rest });
  }
  const report = {
    schema: 'pxs-gen/showcase-report/1',
    generatedBy: 'scripts/verify-slice-f-skill.ts',
    skill: {
      path: 'skills/pxs-character-gen/SKILL.md',
      sha256: sha256(skillText),
      documentedCommands: skill.documentedCommands,
      documentedMcpTools: skill.documentedMcpTools,
      retiredWording: [],
    },
    examples,
    blindRating: {
      source: 'checkpoint2/blind-rating.md',
      status: blind.status,
      rater: blind.rater,
      date: blind.date,
      overallMean: blind.overallMean,
      gate: blind.gate,
      sheets: blind.sheets,
      note: blind.status === 'pending-independent-verifier'
        ? 'Checkpoint 2 assets await fresh independent verifier blind rating; no scores recorded or fabricated.'
        : 'Populated only from the recorded Checkpoint 2 independent verifier blind-rating.md.',
    },
  };
  const reportText = `${JSON.stringify(report, null, 2)}\n`;
  mkdirSync(dirname(REPORT_PATH), { recursive: true });
  writeFileSync(REPORT_PATH, reportText);
  process.stdout.write(`${canonicalStringify({
    ok: true,
    report: 'examples/slice-f/showcase-report.json',
    reportSha256: sha256(reportText),
    normalizedReportSha256: normalizedReportDigest(report),
    skillSha256: report.skill.sha256,
    examples: examples.map((example) => ({
      id: example.id,
      tier: example.tier,
      bundleHash: example.bundleHash,
      craftPassed: example.craft.passed,
      frames: example.detail.frames.length,
      naiveUpscaleFalse: true,
      bakeUnder5000ms: example.bake === null ? null : true,
    })),
  })}\n`);
}

const isMain = process.argv[1] !== undefined && fileURLToPath(import.meta.url) === resolve(process.argv[1]);
if (isMain) {
  await main();
}
