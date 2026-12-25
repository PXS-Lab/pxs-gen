import { once } from 'node:events';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

import type { RigCharacterBundle, VfxBank } from '@pxs-gen/runtime';
import { canonicalStringify } from '@pxs-gen/pipeline';

import { resolveBundledVfxBankPath } from './vfx-bank-asset.ts';
import { CliError } from './workspace-commands.ts';

const USAGE = [
  'Usage: pxs-gen preview [--port <n>] [--dist <dir>] [--slots-file <path>] [--bundle <file>] [--dir <dir>]',
  '       pxs-gen preview --bundle <rig.json> --out-html <file.html> [--vfx <vfx-bank.json>] [--with-default-vfx] [--title <str>]',
].join('\n');

const VIEWER_CLI_ERROR_CODES: Record<string, true> = {
  VIEWER_DIST_MISSING: true,
  VIEWER_SLOTS_PATH_INVALID: true,
  VIEWER_RIG_INVALID: true,
  VIEWER_RIG_PATH_INVALID: true,
  VIEWER_RIG_TOO_LARGE: true,
};

interface PreviewServer {
  url: string;
  close(): Promise<void>;
}

interface PreviewArgs {
  port: number;
  distDir?: string;
  slotsFile?: string;
  bundle?: string;
  dir?: string;
  outHtml?: string;
  vfx?: string;
  withDefaultVfx: boolean;
  title?: string;
  seenPort: boolean;
  seenDist: boolean;
  seenSlots: boolean;
  seenDir: boolean;
}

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
  const parsed: PreviewArgs = { port: 4173, withDefaultVfx: false, seenPort: false, seenDist: false, seenSlots: false, seenDir: false };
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
    if (argument === '--dir') {
      if (parsed.seenDir) throw usage('duplicate flag --dir');
      parsed.seenDir = true;
      parsed.dir = readFlagValue(args, index, '--dir');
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
    vfxBank = await loadVfxBank(resolveBundledVfxBankPath());
  }
  const { previewTitle, renderPreviewHtml } = await import('@pxs-gen/studio');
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
  const htmlOnlyFlagsUsed = parsed.vfx !== undefined || parsed.withDefaultVfx || parsed.title !== undefined;
  if (parsed.outHtml !== undefined) {
    if (parsed.seenPort || parsed.seenDist || parsed.seenSlots || parsed.dir !== undefined) {
      throw usage('cannot mix --out-html preview flags with server flags (--port/--dist/--slots-file/--dir)');
    }
    return await runPreviewHtml(parsed);
  }
  if (htmlOnlyFlagsUsed) {
    throw usage(parsed.bundle === undefined
      ? 'missing required flag --bundle for HTML-only flags (--vfx, --with-default-vfx, --title also require --out-html)'
      : 'missing required flag --out-html for HTML-only flags (--vfx, --with-default-vfx, --title)');
  }

  const { port, distDir, slotsFile, bundle, dir } = parsed;
  const resolvedDistDir = distDir ?? optionDistDir;
  // Load the Studio server lazily so other CLI commands stay independent.
  const { createStudioServer } = await import('@pxs-gen/studio');
  let server: PreviewServer;
  try {
    server = await createStudioServer({
      port,
      ...(resolvedDistDir === undefined ? {} : { distDir: resolvedDistDir }),
      ...(slotsFile === undefined ? {} : { slotsFile }),
      ...(bundle === undefined ? {} : { bundlePath: bundle }),
      ...(dir === undefined ? {} : { rigsDir: dir }),
    });
  } catch (error) {
    if (error instanceof Error && 'code' in error && VIEWER_CLI_ERROR_CODES[String(error.code)] === true) {
      throw new CliError(String(error.code), error.message, null, 1);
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
