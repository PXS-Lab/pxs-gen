import { once } from 'node:events';

import { CliError } from './workspace-commands.ts';

const USAGE = 'Usage: pxs-gen preview [--port <n>] [--dist <dir>]';

interface PreviewServer {
  url: string;
  close(): Promise<void>;
}

interface PreviewViewerModule {
  createViewerServer(options?: { host?: '127.0.0.1'; port?: number; distDir?: string }): Promise<PreviewServer>;
}

function usage(message: string): CliError {
  return new CliError('USAGE', `${message}\n${USAGE}`, null, 1);
}

function parsePreviewArgs(args: readonly string[]): { port: number; distDir?: string } {
  let port = 4173;
  let distDir: string | undefined;
  let seenPort = false;
  let seenDist = false;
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
    if (argument === '--dist') {
      if (seenDist) throw usage('duplicate flag --dist');
      seenDist = true;
      const rawDist = args[index + 1];
      if (rawDist === undefined || rawDist.startsWith('--')) throw usage('missing value for --dist');
      distDir = rawDist;
      index += 1;
      continue;
    }
    if (argument.startsWith('--')) throw usage(`unknown flag "${argument}"`);
    throw usage('preview accepts no positional arguments');
  }
  return { port, ...(distDir === undefined ? {} : { distDir }) };
}

export async function runPreview(args: readonly string[], optionDistDir?: string): Promise<number> {
  const { port, distDir } = parsePreviewArgs(args);
  const resolvedDistDir = distDir ?? optionDistDir;
  // The static Viewer server contract lands with the Viewer migration; load it lazily so other CLI commands stay independent.
  const viewerSpecifier = '@pxs-gen/viewer';
  const { createViewerServer } = await import(viewerSpecifier) as PreviewViewerModule;
  let server: PreviewServer;
  try {
    server = await createViewerServer({ port, ...(resolvedDistDir === undefined ? {} : { distDir: resolvedDistDir }) });
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'VIEWER_DIST_MISSING') {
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
