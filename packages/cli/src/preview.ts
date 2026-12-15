import { once } from 'node:events';

import { createViewerServer, type ViewerServer } from '@pxs-gen/viewer';

import { CliError } from './workspace-commands.ts';

const USAGE = 'Usage: pxs-gen preview <workspace> [--port <n>]';

function usage(message: string): CliError {
  return new CliError('USAGE', `${message}\n${USAGE}`, null, 1);
}

function parsePreviewArgs(args: readonly string[]): { workspace: string; port: number } {
  let workspace: string | undefined;
  let port = 4173;
  let seenPort = false;
  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index];
    if (argument === '--port') {
      if (seenPort) throw usage('duplicate flag --port');
      seenPort = true;
      const rawPort = args[index + 1];
      if (rawPort === undefined || rawPort.startsWith('--')) throw usage('missing value for --port');
      port = Number(rawPort);
      if (!Number.isInteger(port) || port < 0 || port > 65535) throw usage('--port must be an integer from 0 to 65535');
      index += 1;
      continue;
    }
    if (argument.startsWith('--')) throw usage(`unknown flag "${argument}"`);
    if (workspace !== undefined) throw usage('preview accepts exactly one workspace');
    workspace = argument;
  }
  if (workspace === undefined) throw usage('missing workspace');
  return { workspace, port };
}

export async function runPreview(args: readonly string[], distDir?: string): Promise<number> {
  const { workspace, port } = parsePreviewArgs(args);
  let server: ViewerServer;
  try {
    server = await createViewerServer({ workspace, port, ...(distDir === undefined ? {} : { distDir }) });
  } catch (error) {
    if (error instanceof Error && (error as Error & { code?: string }).code === 'VIEWER_DIST_MISSING') {
      throw new CliError('VIEWER_DIST_MISSING', error.message);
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
