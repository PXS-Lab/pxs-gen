import { once } from 'node:events';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import type { RigCharacterBundle, VfxBank } from '@pxs-gen/runtime';
import { canonicalStringify } from '@pxs-gen/workspace';

import { previewTitle, renderPreviewHtml } from './preview-html.ts';
import { CliError } from './workspace-commands.ts';

const USAGE = [
  'Usage: pxs-gen preview [--port <n>] [--dist <dir>] [--slots-file <path>]',
  '       pxs-gen preview --bundle <rig.json> --out-html <file.html> [--vfx <vfx-bank.json>] [--with-default-vfx] [--title <str>]',
].join('\n');

interface PreviewServer {
  url: string;
  close(): Promise<void>;
}

interface PreviewArgs {
  port: number;
  distDir?: string;
  slotsFile?: string;
  bundle?: string;
  outHtml?: string;
  vfx?: string;
  withDefaultVfx: boolean;
  title?: string;
  seenPort: boolean;
  seenDist: boolean;
  seenSlots: boolean;
}

const VFX_BANK_CANDIDATES = [
  'vfx-bank.json',
  join('assets', 'vfx-bank.json'),
  join('viewer', 'assets', 'vfx-bank.json'),
  join('viewer', 'vfx-bank.json'),
  join('packages', 'viewer', 'assets', 'vfx-bank.json'),
];

function usage(message: string): CliError {
  return new CliError('USAGE', `${message}\n${USAGE}`, null, 1);
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function readFlagValue(args: readonly string[], index: number, flag: string): string {
  const value = args[index + 1];
  if (value === undefined || value.startsWith('--') || value.length === 0) throw usage(`missing value for ${flag}`);
  return value;
}

function parsePreviewArgs(args: readonly string[]): PreviewArgs {
  const parsed: PreviewArgs = { port: 4173, withDefaultVfx: false, seenPort: false, seenDist: false, seenSlots: false };
  const seen = new Set<string>();
  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index]!;
    if (argument === '--port') {
      if (parsed.seenPort) throw usage('duplicate flag --port');
      parsed.seenPort = true;
      const rawPort = args[index + 1];
      if (rawPort === undefined || rawPort.startsWith('--')) throw usage('missing value for --port');
      const port = Number(rawPort);
      if (!Number.isInteger(port) || port < 0 || port > 65535) throw usage('--port must be an integer from 0 to 65535');
      parsed.port = port;
      index += 1;
      continue;
    }
    if (argument === '--slots-file') {
      if (parsed.seenSlots) throw usage('duplicate flag --slots-file');
      parsed.seenSlots = true;
      parsed.slotsFile = readFlagValue(args, index, '--slots-file');
      index += 1;
      continue;
    }
    if (argument === '--dist') {
      if (parsed.seenDist) throw usage('duplicate flag --dist');
      parsed.seenDist = true;
      const rawDist = args[index + 1];
      if (rawDist === undefined || rawDist.startsWith('--')) throw usage('missing value for --dist');
      parsed.distDir = rawDist;
      index += 1;
      continue;
    }
    if (argument === '--with-default-vfx') {
      if (seen.has(argument)) throw usage('duplicate flag --with-default-vfx');
      seen.add(argument);
      parsed.withDefaultVfx = true;
      continue;
    }
    if (argument === '--bundle' || argument === '--out-html' || argument === '--vfx' || argument === '--title') {
      if (seen.has(argument)) throw usage(`duplicate flag ${argument}`);
      seen.add(argument);
      const value = readFlagValue(args, index, argument);
      if (argument === '--bundle') parsed.bundle = value;
      else if (argument === '--out-html') parsed.outHtml = value;
      else if (argument === '--vfx') parsed.vfx = value;
      else parsed.title = value;
      index += 1;
      continue;
    }
    if (argument.startsWith('--')) throw usage(`unknown flag "${argument}"`);
    throw usage('preview accepts no positional arguments');
  }
  return parsed;
}

/** Finds the bundled vfx bank from source or staged CLI layouts, mirroring the rig vfx-bank lookup. */
function resolveDefaultVfxBankPath(): string {
  const start = dirname(fileURLToPath(import.meta.url));
  let dir = start;
  for (let depth = 0; depth < 10; depth += 1) {
    for (const relative of VFX_BANK_CANDIDATES) {
      const candidate = join(dir, relative);
      if (existsSync(candidate)) return candidate;
    }
    const parent = dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  throw new CliError('INPUT_INVALID', `bundled vfx-bank asset not found near ${start} (expected vfx-bank.json)`);
}

async function readJsonFile(path: string, label: string): Promise<unknown> {
  let text: string;
  try {
    text = await readFile(path, 'utf8');
  } catch (error) {
    throw new CliError('INPUT_INVALID', `cannot read ${label} "${path}": ${errorMessage(error)}`);
  }
  try {
    return JSON.parse(text) as unknown;
  } catch (error) {
    throw new CliError('INPUT_INVALID', `${label} "${path}" is not valid JSON: ${errorMessage(error)}`);
  }
}

async function loadBundle(path: string): Promise<RigCharacterBundle> {
  const parsed = await readJsonFile(path, 'rig bundle');
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new CliError('INPUT_INVALID', `rig bundle "${path}" is not a pxs-rig-character/1 document`);
  }
  const candidate = parsed as Partial<RigCharacterBundle>;
  if (candidate.schemaVersion !== 'pxs-rig-character/1') {
    throw new CliError('INPUT_INVALID', `rig bundle "${path}" is not a pxs-rig-character/1 document`);
  }
  if (candidate.actions === null || typeof candidate.actions !== 'object' || Array.isArray(candidate.actions)) {
    throw new CliError('INPUT_INVALID', `rig bundle "${path}" has no actions object`);
  }
  return parsed as RigCharacterBundle;
}

async function loadVfxBank(path: string): Promise<VfxBank> {
  const parsed = await readJsonFile(path, 'vfx bank');
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new CliError('INPUT_INVALID', `vfx bank "${path}" is not a vfx-bank/1 document`);
  }
  const candidate = parsed as Partial<VfxBank>;
  if (candidate.schemaVersion !== 'vfx-bank/1') {
    throw new CliError('INPUT_INVALID', `vfx bank "${path}" is not a vfx-bank/1 document`);
  }
  if (candidate.assets === null || typeof candidate.assets !== 'object' || Array.isArray(candidate.assets)) {
    throw new CliError('INPUT_INVALID', `vfx bank "${path}" has no assets object`);
  }
  return parsed as VfxBank;
}

async function runPreviewHtml(args: PreviewArgs): Promise<number> {
  if (args.bundle === undefined) throw usage('missing required flag --bundle');
  if (args.outHtml === undefined) throw usage('missing required flag --out-html');
  if (args.vfx !== undefined && args.withDefaultVfx) throw usage('use either --vfx or --with-default-vfx, not both');
  const bundle = await loadBundle(args.bundle);
  let vfxBank: VfxBank | undefined;
  if (args.vfx !== undefined) {
    vfxBank = await loadVfxBank(args.vfx);
  } else if (args.withDefaultVfx) {
    vfxBank = await loadVfxBank(resolveDefaultVfxBankPath());
  }
  const title = previewTitle(bundle, args.title);
  const html = renderPreviewHtml({
    bundle,
    title,
    ...(vfxBank === undefined ? {} : { vfxBank }),
  });
  const outHtml = args.outHtml;
  await mkdir(dirname(resolve(outHtml)), { recursive: true });
  await writeFile(outHtml, html, 'utf8');
  process.stdout.write(`${canonicalStringify({ out: outHtml, bytes: Buffer.byteLength(html, 'utf8'), title })}\n`);
  return 0;
}

export async function runPreview(args: readonly string[], optionDistDir?: string): Promise<number> {
  const parsed = parsePreviewArgs(args);
  const htmlFlagsUsed = parsed.bundle !== undefined
    || parsed.outHtml !== undefined
    || parsed.vfx !== undefined
    || parsed.withDefaultVfx
    || parsed.title !== undefined;
  const serverFlagsUsed = parsed.seenPort || parsed.seenDist || parsed.seenSlots;
  if (htmlFlagsUsed && serverFlagsUsed) {
    throw usage('cannot mix --out-html preview flags with server flags (--port/--dist/--slots-file)');
  }
  if (htmlFlagsUsed) return await runPreviewHtml(parsed);

  const { port, distDir, slotsFile } = parsed;
  const resolvedDistDir = distDir ?? optionDistDir;
  // Load the Viewer lazily so other CLI commands stay independent.
  const { createViewerServer } = await import('@pxs-gen/viewer');
  let server: PreviewServer;
  try {
    server = await createViewerServer({
      port,
      ...(resolvedDistDir === undefined ? {} : { distDir: resolvedDistDir }),
      ...(slotsFile === undefined ? {} : { slotsFile }),
    });
  } catch (error) {
    if (error instanceof Error && 'code' in error && (error.code === 'VIEWER_DIST_MISSING' || error.code === 'VIEWER_SLOTS_PATH_INVALID')) {
      throw new CliError(String(error.code), error.message);
    }
    throw error;
  }

  process.stdout.write(`${server.url}\n`);
  const shutdown = new AbortController();
  try {
    await Promise.race([
      once(process, 'SIGINT', { signal: shutdown.signal }),
      once(process, 'SIGTERM', { signal: shutdown.signal }),
    ]);
  } finally {
    shutdown.abort();
    await server.close();
  }
  return 0;
}
