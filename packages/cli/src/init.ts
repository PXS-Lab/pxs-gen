import { existsSync, statSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import { CharacterWorkspace } from '@pxs-gen/workspace';

import { CliError, parseArgs, type WorkspaceCommandResult } from './workspace-commands.ts';

const STARTER_PACK = fileURLToPath(new URL('../../../fixtures/starter-humanoid/', import.meta.url));

function usage(message: string): CliError {
  return new CliError('USAGE', `${message}\nUsage: pxs-gen init <dir> --template starter-humanoid`, null, 1);
}

async function readStarterPack(): Promise<Record<string, string>> {
  const files: Record<string, string> = {};
  for (const path of await readdir(STARTER_PACK, { recursive: true, encoding: 'utf8' })) {
    const absolute = join(STARTER_PACK, path);
    if (!statSync(absolute).isFile()) continue;
    files[path.split(sep).join('/')] = await readFile(absolute, 'utf8');
  }
  return files;
}

export async function initWorkspace(args: readonly string[]): Promise<WorkspaceCommandResult> {
  const positional: string[] = [];
  const flags: string[] = [];
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === '--template') {
      flags.push(arg);
      const value = args[index + 1];
      if (value !== undefined) flags.push(value);
      index += 1;
    } else if (arg.startsWith('--')) {
      flags.push(arg);
    } else {
      positional.push(arg);
    }
  }
  if (positional.length !== 1) throw usage('init requires exactly one directory');
  const { values } = parseArgs(flags, ['--template']);
  const template = values.get('--template');
  if (template === undefined) throw usage('missing required flag --template');
  if (template !== 'starter-humanoid') {
    throw new CliError('TEMPLATE_UNKNOWN', `unknown template "${template}"`, { template });
  }

  const root = resolve(positional[0]);
  if (existsSync(root)) {
    if (!statSync(root).isDirectory()) {
      throw new CliError('WORKSPACE_INVALID', `workspace path "${root}" is not a directory`, { path: root });
    }
    if ((await readdir(root)).length > 0) {
      throw new CliError('INIT_DIR_NOT_EMPTY', `workspace directory "${root}" is not empty`, { path: root });
    }
  }

  const workspace = await CharacterWorkspace.create(root, await readStarterPack(), { checkpointName: 'init' });
  return {
    result: {
      path: workspace.path,
      template,
      revision: workspace.revision,
      checkpoints: workspace.listCheckpoints(),
    },
    exitCode: 0,
  };
}
